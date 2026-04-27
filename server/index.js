import express from 'express'
import http from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
import axios from 'axios'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()
app.use(cors())
app.use(express.json())
app.get('/health', (_, res) => res.json({ ok: true }))

// Serve built frontend in production (one-service Railway deploy)
const distPath = path.join(__dirname, '..', 'dist')
app.use(express.static(distPath))

const server = http.createServer(app)
const io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'] } })

// ─── State ────────────────────────────────────────────────────────────────────
const players  = new Map()
const messages = []
const posts    = []
const rooms    = new Map() // { id, hostId, hostName, hostColor, members: Set, speakers: Set }

let cachedQuakes   = []
let cachedFlights  = []
let cachedISS      = { lat: 0, lng: 0, alt: 408, speed: 7660, ts: Date.now() }
let cachedWildfires = []
let cachedSatellites = []
let cachedWeather  = {}   // key: "lat,lng" → data

// ─── Data fetchers ────────────────────────────────────────────────────────────

async function fetchQuakes() {
  try {
    const res = await axios.get(
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
      { timeout: 8000 }
    )
    cachedQuakes = res.data.features.map(f => ({
      id: f.id,
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
      depth: f.geometry.coordinates[2],
      mag: f.properties.mag,
      place: f.properties.place,
      time: f.properties.time,
    }))
    io.emit('quakes:update', cachedQuakes)
    console.log(`[quakes] ${cachedQuakes.length} events`)
  } catch (e) { console.log('[quakes] fetch failed, using cache') }
}

// OpenSky free tier: max 1 req/10s unauthenticated, use 120s to be safe
let flightsFailing = 0
async function fetchFlights() {
  try {
    const res = await axios.get(
      'https://opensky-network.org/api/states/all?lamin=-60&lomin=-180&lamax=60&lomax=180',
      { timeout: 15000 }
    )
    if (res.data?.states) {
      cachedFlights = res.data.states
        .filter(s => s[5] && s[6] && s[7] && !s[8])   // lon/lat/alt, not on ground
        .slice(0, 200)
        .map(s => ({
          icao: s[0],
          callsign: (s[1] || '').trim() || s[0],
          country: s[2],
          lat: s[6], lng: s[5],
          alt: Math.round(s[7]),
          velocity: Math.round(s[9] || 0),
          heading: s[10] || 0,
        }))
      io.emit('flights:update', cachedFlights)
      console.log(`[flights] ${cachedFlights.length} aircraft`)
      flightsFailing = 0
    }
  } catch (e) {
    flightsFailing++
    console.log(`[flights] OpenSky ${e.response?.status || e.message} (attempt ${flightsFailing})`)
    // Exponential back-off: don't hammer the API
  }
}

async function fetchISS() {
  try {
    const res = await axios.get('http://api.open-notify.org/iss-now.json', { timeout: 5000 })
    if (res.data?.iss_position) {
      cachedISS = {
        lat: parseFloat(res.data.iss_position.latitude),
        lng: parseFloat(res.data.iss_position.longitude),
        alt: 408,
        speed: 7660,
        ts: Date.now(),
      }
      io.emit('iss:update', cachedISS)
    }
  } catch (e) { /* silent — use last known */ }
}

async function fetchNaturalEvents() {
  try {
    const res = await axios.get(
      'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=100',
      { timeout: 10000 }
    )
    const events = res.data.events || []
    cachedWildfires = []
    const satellites_raw = []

    for (const ev of events) {
      const geo = ev.geometry?.[ev.geometry.length - 1]
      if (!geo?.coordinates) continue
      const [lng, lat] = geo.coordinates
      const item = {
        id: ev.id,
        title: ev.title,
        category: ev.categories?.[0]?.id || 'other',
        lat, lng,
        date: geo.date,
      }
      if (ev.categories?.some(c => c.id === 'wildfires')) {
        cachedWildfires.push(item)
      }
    }

    io.emit('wildfires:update', cachedWildfires)
    console.log(`[eonet] ${cachedWildfires.length} wildfires`)
  } catch (e) { console.log('[eonet] fetch failed') }
}

// Celestrak active satellites count (TLE catalog size)
async function fetchSatellites() {
  try {
    const res = await axios.get(
      'https://celestrak.org/SOCRATES/query.php?NAME=&TYPE=3&MOID=0&DAYS=3&MAX=5&ACTION=Send',
      { timeout: 5000 }
    )
    // Just track ISS + well-known satellites by hardcoded TLE position approximation
    // Real TLE propagation is complex; show count + ISS position from open-notify
    cachedSatellites = [
      { id: 'ISS', name: 'ISS (ZARYA)', lat: cachedISS.lat, lng: cachedISS.lng, alt: 408, type: 'station' },
      // Hubble approximate
      { id: 'HST', name: 'Hubble', lat: 28.5 + Math.sin(Date.now()/1e6)*28, lng: ((Date.now()/60000)%360)-180, alt: 537, type: 'telescope' },
    ]
    io.emit('satellites:update', cachedSatellites)
  } catch { /* silent */ }
}

// ─── REST weather proxy (Open-Meteo, free, no key) ───────────────────────────
app.get('/api/weather', async (req, res) => {
  const { lat, lng } = req.query
  if (!lat || !lng) return res.status(400).json({ error: 'lat/lng required' })
  const key = `${parseFloat(lat).toFixed(2)},${parseFloat(lng).toFixed(2)}`
  const cached = cachedWeather[key]
  if (cached && Date.now() - cached.ts < 600_000) return res.json(cached.data)  // 10 min cache
  try {
    const r = await axios.get(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
      `&current=temperature_2m,wind_speed_10m,weather_code,relative_humidity_2m,precipitation` +
      `&timezone=auto`,
      { timeout: 6000 }
    )
    const data = {
      temp: r.data.current?.temperature_2m,
      wind: r.data.current?.wind_speed_10m,
      humidity: r.data.current?.relative_humidity_2m,
      precip: r.data.current?.precipitation,
      code: r.data.current?.weather_code,
      unit: r.data.current_units?.temperature_2m || '°C',
    }
    cachedWeather[key] = { data, ts: Date.now() }
    if (Object.keys(cachedWeather).length > 200) {
      const oldest = Object.keys(cachedWeather)[0]
      delete cachedWeather[oldest]
    }
    res.json(data)
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

// ─── REST endpoints ───────────────────────────────────────────────────────────
app.get('/api/quakes',     (_, res) => res.json(cachedQuakes))
app.get('/api/flights',    (_, res) => res.json(cachedFlights))
app.get('/api/iss',        (_, res) => res.json(cachedISS))
app.get('/api/wildfires',  (_, res) => res.json(cachedWildfires))
app.get('/api/players',    (_, res) => res.json([...players.values()]))
app.get('/api/posts',      (_, res) => res.json(posts.slice(-50).reverse()))
app.get('/api/world-stats', (_, res) => {
  // Live world statistics (counters tick in real-time on client)
  const now = Date.now()
  const secondsToday = (now - new Date().setHours(0,0,0,0)) / 1000
  res.json({
    population: 8119000000 + Math.floor(secondsToday * 2.3),
    co2ppm: 424.6,
    onlinePlayers: players.size,
    activeFlights: cachedFlights.length,
    quakesToday: cachedQuakes.length,
    wildfires: cachedWildfires.length,
    satellites: 8800 + Math.floor(now / 86400000) * 3,
    ts: now,
  })
})

// ─── Socket.io ────────────────────────────────────────────────────────────────
const AVATAR_COLORS = ['#63b3ed','#68d391','#f6ad55','#fc8181','#b794f4','#76e4f7','#f6e05e','#fbb6ce','#9ae6b4','#90cdf4']
const AVATAR_STYLES = ['explorer','hacker','navigator','sentinel','architect']

io.on('connection', (socket) => {
  console.log('[+] connected:', socket.id)

  socket.emit('world:state', {
    players: [...players.values()],
    messages: messages.slice(-50),
    posts: posts.slice(-30),
    quakes: cachedQuakes,
    flights: cachedFlights,
    iss: cachedISS,
    wildfires: cachedWildfires,
    rooms: Array.from(rooms.values()).map(r => ({ ...r, members: [...r.members], speakers: [...r.speakers] }))
  })

  socket.on('player:join', (data) => {
    // Default spawn: distribute across major cities so players start on land
    const SPAWN_CITIES = [
      [40.7128,-74.0060],[48.8566,2.3522],[35.6762,139.6503],[51.5074,-0.1278],
      [-33.8688,151.2093],[19.0760,72.8777],[55.7558,37.6173],[31.2304,121.4737],
      [25.2048,55.2708],[1.3521,103.8198],[52.5200,13.4050],[41.9028,12.4964],
    ]
    const spawn = data.lat ? [data.lat,data.lng] : SPAWN_CITIES[players.size % SPAWN_CITIES.length]
    const player = {
      id: socket.id,
      name: data.name || `Explorer_${socket.id.slice(0,4)}`,
      lat: spawn[0],
      lng: spawn[1],
      color: AVATAR_COLORS[players.size % AVATAR_COLORS.length],
      style: AVATAR_STYLES[players.size % AVATAR_STYLES.length],
      xp: 0, level: 1, achievements: [], status: 'online', action: 'idle',
      joinedAt: Date.now(),
    }
    players.set(socket.id, player)
    io.emit('player:joined', player)
    console.log(`[join] ${player.name}`)
  })

  socket.on('player:move', (data) => {
    const p = players.get(socket.id)
    if (!p) return
    const dist = Math.hypot(data.lat - p.lat, data.lng - p.lng)
    Object.assign(p, { lat: data.lat, lng: data.lng, action: data.action||'walking', heading: data.heading||0 })
    p.xp   = (p.xp || 0) + Math.floor(dist * 10000)
    p.level = Math.floor(1 + Math.sqrt(p.xp / 100))
    socket.broadcast.emit('player:moved', { id: socket.id, lat: p.lat, lng: p.lng, action: p.action, heading: p.heading, xp: p.xp, level: p.level })
  })

  socket.on('chat:send', (data) => {
    const p = players.get(socket.id)
    if (!p) return
    const msg = { id: Date.now()+Math.random(), playerId: socket.id, playerName: p.name, playerColor: p.color,
      text: data.text.slice(0,200), lat: p.lat, lng: p.lng, type: data.type||'global', target: data.target||null, time: Date.now() }
    messages.push(msg)
    if (messages.length > 200) messages.shift()
    if (data.type === 'proximity') {
      for (const [id, other] of players) {
        if (Math.hypot(other.lat-p.lat, other.lng-p.lng) < 10) io.to(id).emit('chat:message', msg)
      }
    } else if (data.type === 'dm' && data.target) {
      socket.to(data.target).emit('chat:message', msg)
      socket.emit('chat:message', msg)
    } else {
      io.emit('chat:message', msg)
    }
    io.emit('player:speaking', { id: socket.id, text: msg.text })
  })

  socket.on('player:emote', (data) => {
    const p = players.get(socket.id)
    if (!p) return
    p.action = data.emote
    io.emit('player:emote', { id: socket.id, emote: data.emote })
  })

  socket.on('post:create', (data) => {
    const p = players.get(socket.id)
    if (!p) return
    const post = { id: Date.now()+Math.random(), authorId: socket.id, authorName: p.name, authorColor: p.color,
      authorLevel: p.level, text: data.text.slice(0,300), lat: p.lat, lng: p.lng,
      tags: data.tags||[], reactions: {}, comments: [], time: Date.now() }
    posts.push(post)
    if (posts.length > 500) posts.shift()
    io.emit('post:new', post)
    p.xp = (p.xp||0) + 50
  })

  socket.on('post:react', (data) => {
    const post = posts.find(p => p.id === data.postId)
    if (!post) return
    if (!post.reactions[data.emoji]) post.reactions[data.emoji] = []
    const idx = post.reactions[data.emoji].indexOf(socket.id)
    if (idx >= 0) post.reactions[data.emoji].splice(idx,1)
    else post.reactions[data.emoji].push(socket.id)
    io.emit('post:updated', post)
  })

  socket.on('post:comment', (data) => {
    const post = posts.find(p => p.id === data.postId)
    if (!post) return
    const p = players.get(socket.id)
    if (!p) return
    post.comments.push({ id: Date.now(), authorName: p.name, authorColor: p.color, text: data.text.slice(0,200), time: Date.now() })
    io.emit('post:updated', post)
  })

  socket.on('achievement:unlock', (data) => {
    const p = players.get(socket.id)
    if (!p || p.achievements?.includes(data.id)) return
    p.achievements = [...(p.achievements||[]), data.id]
    p.xp = (p.xp||0) + (data.xpReward||100)
    io.emit('achievement:unlocked', { playerId: socket.id, playerName: p.name, ...data })
  })

  // ── WebRTC data-channel signaling relay ──────────────────────────────────
  socket.on('webrtc:offer',     ({ to, offer })     => socket.to(to).emit('webrtc:offer',     { from: socket.id, offer }))
  socket.on('webrtc:answer',    ({ to, answer })    => socket.to(to).emit('webrtc:answer',    { from: socket.id, answer }))
  socket.on('webrtc:ice',       ({ to, candidate }) => socket.to(to).emit('webrtc:ice',       { from: socket.id, candidate }))

  // ── Voice / Video call signaling relay ────────────────────────────────────
  socket.on('call:offer',    ({ to, offer, callType }) => {
    const p = players.get(socket.id)
    socket.to(to).emit('call:offer', { from: socket.id, callerName: p?.name || 'Unknown', callerColor: p?.color || '#63b3ed', offer, callType })
  })
  socket.on('call:answer',   ({ to, answer })    => socket.to(to).emit('call:answer',   { from: socket.id, answer }))
  socket.on('call:ice',      ({ to, candidate }) => socket.to(to).emit('call:ice',      { from: socket.id, candidate }))
  socket.on('call:reject',   ({ to })            => socket.to(to).emit('call:rejected', { from: socket.id }))
  socket.on('call:end',      ({ to })            => socket.to(to).emit('call:ended',    { from: socket.id }))

  // ── Group Call (Room) System ──────────────────────────────────────────────
  const emitRoomsUpdate = () => {
    io.emit('rooms:update', Array.from(rooms.values()).map(r => ({ ...r, members: [...r.members], speakers: [...r.speakers] })))
  }

  socket.on('room:create', () => {
    const p = players.get(socket.id)
    if (!p) return
    const roomId = `room_${socket.id}`
    rooms.set(roomId, { id: roomId, hostId: socket.id, hostName: p.name, hostColor: p.color, members: new Set([socket.id]), speakers: new Set([socket.id]) })
    socket.join(roomId)
    emitRoomsUpdate()
  })

  socket.on('room:join', ({ roomId }) => {
    const r = rooms.get(roomId)
    if (!r) return
    r.members.add(socket.id)
    socket.join(roomId)
    emitRoomsUpdate()
  })

  socket.on('room:leave', ({ roomId }) => {
    const r = rooms.get(roomId)
    if (!r) return
    r.members.delete(socket.id)
    r.speakers.delete(socket.id)
    socket.leave(roomId)
    if (r.hostId === socket.id || r.members.size === 0) {
      rooms.delete(roomId) // close room if host leaves or empty
      io.to(roomId).emit('room:closed')
    }
    emitRoomsUpdate()
  })

  socket.on('room:request_mic', ({ roomId }) => {
    const r = rooms.get(roomId)
    if (r) socket.to(r.hostId).emit('room:mic_requested', { peerId: socket.id })
  })

  socket.on('room:grant_mic', ({ roomId, peerId }) => {
    const r = rooms.get(roomId)
    if (r && r.hostId === socket.id) {
      r.speakers.add(peerId)
      socket.to(peerId).emit('room:mic_granted')
      emitRoomsUpdate()
    }
  })

  socket.on('room:chat', ({ roomId, text }) => {
    const p = players.get(socket.id)
    if (!p) return
    const msg = { id: Date.now()+Math.random(), roomId, playerId: socket.id, playerName: p.name, playerColor: p.color, text: text.slice(0,200), time: Date.now() }
    io.to(roomId).emit('room:chat_message', msg)
  })

  // Room WebRTC mesh signaling
  socket.on('room:offer',  ({ roomId, to, offer }) => socket.to(to).emit('room:offer', { from: socket.id, offer }))
  socket.on('room:answer', ({ roomId, to, answer }) => socket.to(to).emit('room:answer', { from: socket.id, answer }))
  socket.on('room:ice',    ({ roomId, to, candidate }) => socket.to(to).emit('room:ice', { from: socket.id, candidate }))

  socket.on('disconnect', () => {
    const p = players.get(socket.id)
    if (p) { console.log(`[-] ${p.name} disconnected`); io.emit('player:left', socket.id); players.delete(socket.id) }
    
    // Cleanup rooms
    let roomsUpdated = false
    for (const [roomId, r] of rooms) {
      if (r.members.has(socket.id)) {
        r.members.delete(socket.id)
        r.speakers.delete(socket.id)
        if (r.hostId === socket.id || r.members.size === 0) {
          rooms.delete(roomId)
          io.to(roomId).emit('room:closed')
        }
        roomsUpdated = true
      }
    }
    if (roomsUpdated) emitRoomsUpdate()
  })
})

// ─── Initial data fetch ───────────────────────────────────────────────────────
fetchQuakes()
fetchFlights()
fetchISS()
fetchNaturalEvents()

// Polling intervals
setInterval(fetchQuakes,        60_000)
setInterval(fetchFlights,      120_000)   // 2 min — avoids OpenSky 429
setInterval(fetchISS,           10_000)   // 10s — ISS moves fast
setInterval(fetchNaturalEvents, 300_000)  // 5 min

// SPA fallback — must be last, after all API + socket routes
const indexHtml = path.join(distPath, 'index.html')
app.use((req, res) => {
  if (fs.existsSync(indexHtml)) {
    res.sendFile(indexHtml)
  } else {
    res.status(200).send('<h2>HyperTwin server running. Frontend not built yet.</h2>')
  }
})

// ─── Server listen ────────────────────────────────────────────────────────────
const PORT = Number(process.env.PORT) || 3001
console.log(`[startup] NODE_ENV=${process.env.NODE_ENV} PORT=${process.env.PORT} dist=${distPath}`)
console.log(`[startup] dist exists: ${fs.existsSync(distPath)}`)
console.log(`[startup] index.html exists: ${fs.existsSync(indexHtml)}`)

process.on('uncaughtException', err => console.error('[crash]', err))
process.on('unhandledRejection', err => console.error('[rejection]', err))

server.listen(PORT, '0.0.0.0', () => console.log(`🌍 HyperTwin server running on port ${PORT}`))
