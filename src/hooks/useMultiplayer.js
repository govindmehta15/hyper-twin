import { useEffect, useRef } from 'react'
import { io } from 'socket.io-client'
import { useWorldStore } from '../store/worldStore'

// Resolve server URL — works in dev (LAN) and production (deployed)
async function findServer() {
  // 1. Explicit env override — ALWAYS set this in production (Railway/Vercel env vars)
  //    e.g. VITE_SERVER_URL=https://hypertwin-server.up.railway.app
  if (import.meta.env.VITE_SERVER_URL) return import.meta.env.VITE_SERVER_URL

  // 2. Same origin — works when frontend + server are in one Railway service
  try {
    const r = await fetch('/health', { signal: AbortSignal.timeout(1000) })
    if (r.ok) return window.location.origin
  } catch {}

  // 3. Local dev only — probe LAN + localhost
  const host = window.location.hostname
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168') || host.startsWith('10.')
  if (!isLocal) {
    // On a deployed domain with no VITE_SERVER_URL set — can't find server
    console.error('[HyperTwin] VITE_SERVER_URL is not set! Players will not connect. Set it in Railway env vars and redeploy.')
    return window.location.origin
  }

  const hosts = host === 'localhost' || host === '127.0.0.1' ? ['localhost'] : [host, 'localhost']
  for (const h of hosts) {
    for (const port of [3001, 3002, 3003, 3004, 3005]) {
      try {
        const r = await fetch(`http://${h}:${port}/health`, { signal: AbortSignal.timeout(800) })
        if (r.ok) return `http://${h}:${port}`
      } catch {}
    }
  }
  return `http://localhost:3001`
}
export const serverPromise = findServer()

let socket = null
let resolvedServerUrl = 'http://localhost:3001'
serverPromise.then(url => { resolvedServerUrl = url })

export function getSocket() { return socket }
export function getServerUrl() { return resolvedServerUrl }

// Wrapper: resolves server URL then fetches
export async function apiFetch(path) {
  const base = await serverPromise
  return fetch(`${base}${path}`)
}

export function useMultiplayer(playerName) {
  const {
    setSelf, setPlayers, upsertPlayer, removePlayer,
    addMessage, setMessages, setQuakes, setFlights,
    setPosts, addPost, updatePost, setSpeaking, setRecentAchievement,
    setISS, setWildfires,
    setRooms, addRoomMessage, clearRoomMessages, setActiveRoom
  } = useWorldStore()

  const nameRef = useRef(playerName)
  nameRef.current = playerName

  useEffect(() => {
    let cancelled = false

    serverPromise.then(url => {
      if (cancelled) return

      socket = io(url, {
        transports: ['polling', 'websocket'],  // polling first — required for Railway/proxies
        upgrade: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      })

      socket.on('connect', () => {
        // Use stored position if valid (on land), otherwise let server assign spawn city
        const storedLat = parseFloat(localStorage.getItem('ht_lat'))
        const storedLng = parseFloat(localStorage.getItem('ht_lng'))
        const hasValidPos = !isNaN(storedLat) && !isNaN(storedLng)
        socket.emit('player:join', {
          name: nameRef.current,
          ...(hasValidPos ? { lat: storedLat, lng: storedLng } : {}),
        })
      })

      socket.on('world:state', ({ players, messages, posts, quakes, flights, iss, wildfires, rooms }) => {
        setPlayers(players)
        setMessages(messages)
        setPosts(posts.reverse())
        setQuakes(quakes)
        setFlights(flights)
        if (iss) setISS(iss)
        if (wildfires) setWildfires(wildfires)
        if (rooms) setRooms(rooms)
        // Signal that initial sync is complete
        useWorldStore.getState().setLoadingStatus('data', true)
      })
      socket.on('iss:update',       (d) => setISS(d))
      socket.on('wildfires:update', (w) => setWildfires(w))
      socket.on('rooms:update',     (r) => setRooms(r))
      socket.on('room:chat_message',(m) => addRoomMessage(m))
      socket.on('room:closed',      () => {
        setActiveRoom(null)
        clearRoomMessages()
      })

      socket.on('player:joined', (p) => {
        if (p.id === socket.id) setSelf(p)
        upsertPlayer(p)
      })

      socket.on('player:moved',   (data)         => upsertPlayer(data))
      socket.on('player:left',    (id)            => removePlayer(id))
      socket.on('player:emote',   ({ id, emote }) => upsertPlayer({ id, action: emote }))
      socket.on('player:speaking',({ id, text })  => setSpeaking(id, text))
      socket.on('chat:message',   (msg)           => addMessage(msg))
      socket.on('quakes:update',  (q)             => setQuakes(q))
      socket.on('flights:update', (f)             => setFlights(f))
      socket.on('post:new',       (p)             => addPost(p))
      socket.on('post:updated',   (p)             => updatePost(p))
      socket.on('achievement:unlocked', (a)       => setRecentAchievement(a))
    })

    return () => {
      cancelled = true
      socket?.disconnect()
      socket = null
    }
  }, [])
}

// ── Helper actions ────────────────────────────────────────────────────────────
export function sendMove(lat, lng, action = 'walking', heading = 0) {
  if (!socket) return
  socket.emit('player:move', { lat, lng, action, heading })
  localStorage.setItem('ht_lat', lat)
  localStorage.setItem('ht_lng', lng)
}

export function sendChat(text, type = 'global', target = null) {
  socket?.emit('chat:send', { text, type, target })
}

export function sendEmote(emote) {
  socket?.emit('player:emote', { emote })
}

export function createPost(text, tags = []) {
  socket?.emit('post:create', { text, tags })
}

export function reactToPost(postId, emoji) {
  socket?.emit('post:react', { postId, emoji })
}

export function commentOnPost(postId, text) {
  socket?.emit('post:comment', { postId, text })
}

export function unlockAchievement(id, label, xpReward) {
  socket?.emit('achievement:unlock', { id, label, xpReward })
}

// ── Room Actions ──────────────────────────────────────────────────────────────
export function createRoom() {
  socket?.emit('room:create')
}

export function joinRoom(roomId) {
  socket?.emit('room:join', { roomId })
  useWorldStore.getState().setActiveRoom(roomId)
}

export function leaveRoom(roomId) {
  socket?.emit('room:leave', { roomId })
  useWorldStore.getState().setActiveRoom(null)
  useWorldStore.getState().clearRoomMessages()
}

export function requestMic(roomId) {
  socket?.emit('room:request_mic', { roomId })
}

export function grantMic(roomId, peerId) {
  socket?.emit('room:grant_mic', { roomId, peerId })
}

export function sendRoomChat(roomId, text) {
  socket?.emit('room:chat', { roomId, text })
}
