import { useEffect, useRef } from 'react'
import { io } from 'socket.io-client'
import { useWorldStore } from '../store/worldStore'

// Probe ports 3001-3005 on the given host
async function findServer() {
  // Allow explicit override via .env VITE_SERVER_URL
  if (import.meta.env.VITE_SERVER_URL) return import.meta.env.VITE_SERVER_URL

  // If the page was opened from another device, use that host (not localhost)
  const host = window.location.hostname
  const hosts = host === 'localhost' || host === '127.0.0.1'
    ? ['localhost']
    : [host, 'localhost']   // try actual host first, fallback to localhost

  for (const h of hosts) {
    for (const port of [3001, 3002, 3003, 3004, 3005]) {
      try {
        const r = await fetch(`http://${h}:${port}/health`, { signal: AbortSignal.timeout(800) })
        if (r.ok) return `http://${h}:${port}`
      } catch {}
    }
  }
  return `http://${host}:3001`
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
  } = useWorldStore()

  const nameRef = useRef(playerName)
  nameRef.current = playerName

  useEffect(() => {
    let cancelled = false

    serverPromise.then(url => {
      if (cancelled) return

      socket = io(url, { transports: ['websocket'] })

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

      socket.on('world:state', ({ players, messages, posts, quakes, flights, iss, wildfires }) => {
        setPlayers(players)
        setMessages(messages)
        setPosts(posts.reverse())
        setQuakes(quakes)
        setFlights(flights)
        if (iss) setISS(iss)
        if (wildfires) setWildfires(wildfires)
        // Signal that initial sync is complete
        useWorldStore.getState().setLoadingStatus('data', true)
      })
      socket.on('iss:update',       (d) => setISS(d))
      socket.on('wildfires:update', (w) => setWildfires(w))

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
