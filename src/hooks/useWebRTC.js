/**
 * WebRTC peer-to-peer data channel manager.
 * Uses Socket.io as the signaling channel.
 * Deterministic offer/answer: the peer with the lexicographically
 * smaller socket ID always creates the offer.
 */

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

// Add custom TURN server from .env if available, otherwise fallback to public demo (which may be rate-limited)
if (import.meta.env.VITE_TURN_URL) {
  ICE_SERVERS.push({
    urls: import.meta.env.VITE_TURN_URL,
    username: import.meta.env.VITE_TURN_USERNAME,
    credential: import.meta.env.VITE_TURN_CREDENTIAL
  })
} else {
  ICE_SERVERS.push(
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
  )
}

// ── Singleton manager (persists across component re-renders) ─────────���──────

class WebRTCManager {
  constructor() {
    this.selfId        = null
    this.socket        = null
    this.peers         = new Map()   // peerId → { conn, channel, state }
    this._msgListeners = new Set()
    this._stateListeners = new Set()
  }

  init(selfId, socket) {
    if (this.selfId === selfId && this.socket === socket) return
    this.selfId = selfId
    this.socket = socket
  }

  onMessage(fn) {
    this._msgListeners.add(fn)
    return () => this._msgListeners.delete(fn)
  }

  onStateChange(fn) {
    this._stateListeners.add(fn)
    return () => this._stateListeners.delete(fn)
  }

  _notifyMsg(msg)       { for (const h of this._msgListeners)   h(msg) }
  _notifyState(id, st)  { for (const h of this._stateListeners) h(id, st) }

  // ── Create offer to peer (we are the offerer) ─────────────────────────────
  async _createOffer(peerId) {
    if (this.peers.has(peerId)) return
    const conn = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    const entry = { conn, channel: null, state: 'connecting' }
    this.peers.set(peerId, entry)

    // Offerer creates the data channel
    const ch = conn.createDataChannel('htchat', { ordered: true })
    this._wireChannel(ch, peerId, entry)

    conn.onicecandidate = ({ candidate }) => {
      if (candidate) this.socket.emit('webrtc:ice', { to: peerId, candidate })
    }
    conn.onconnectionstatechange = () => {
      if (conn.connectionState === 'failed' || conn.connectionState === 'disconnected') {
        this._closePeer(peerId)
      }
    }

    try {
      const offer = await conn.createOffer()
      await conn.setLocalDescription(offer)
      this.socket.emit('webrtc:offer', { to: peerId, offer })
    } catch (e) {
      console.warn('[WebRTC] offer failed', peerId, e)
      this._closePeer(peerId)
    }
  }

  // ── Handle incoming offer (we are the answerer) ───────────────────────────
  async handleOffer(peerId, offer) {
    if (this.peers.has(peerId)) return
    const conn = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    const entry = { conn, channel: null, state: 'connecting' }
    this.peers.set(peerId, entry)

    // Answerer receives the data channel via ondatachannel
    conn.ondatachannel = ({ channel }) => {
      entry.channel = channel
      this._wireChannel(channel, peerId, entry)
    }

    conn.onicecandidate = ({ candidate }) => {
      if (candidate) this.socket.emit('webrtc:ice', { to: peerId, candidate })
    }
    conn.onconnectionstatechange = () => {
      if (conn.connectionState === 'failed' || conn.connectionState === 'disconnected') {
        this._closePeer(peerId)
      }
    }

    try {
      await conn.setRemoteDescription(offer)
      const answer = await conn.createAnswer()
      await conn.setLocalDescription(answer)
      this.socket.emit('webrtc:answer', { to: peerId, answer })
    } catch (e) {
      console.warn('[WebRTC] answer failed', peerId, e)
      this._closePeer(peerId)
    }
  }

  async handleAnswer(peerId, answer) {
    const peer = this.peers.get(peerId)
    if (!peer) return
    try { await peer.conn.setRemoteDescription(answer) } catch (e) {
      console.warn('[WebRTC] setRemoteDescription (answer) failed', e)
    }
  }

  async handleICE(peerId, candidate) {
    const peer = this.peers.get(peerId)
    if (!peer) return
    try { await peer.conn.addIceCandidate(candidate) } catch {}
  }

  _wireChannel(ch, peerId, entry) {
    entry.channel = ch
    ch.onopen = () => {
      entry.state = 'connected'
      this._notifyState(peerId, 'connected')
    }
    ch.onclose = () => {
      entry.state = 'disconnected'
      this._notifyState(peerId, 'disconnected')
    }
    ch.onerror = () => {
      entry.state = 'disconnected'
      this._notifyState(peerId, 'disconnected')
    }
    ch.onmessage = ({ data }) => {
      try {
        const msg = JSON.parse(data)
        this._notifyMsg({ ...msg, from: peerId })
      } catch {}
    }
  }

  // ── Send a DM over the data channel ──────────────────────────���───────────
  send(peerId, text) {
    const peer = this.peers.get(peerId)
    if (peer?.channel?.readyState === 'open') {
      peer.channel.send(JSON.stringify({ text, time: Date.now() }))
      return true
    }
    return false
  }

  getState(peerId) {
    return this.peers.get(peerId)?.state ?? 'none'
  }

  // ── Connect to a peer using deterministic offerer rule ────────────────────
  connectToPeer(peerId) {
    if (!this.selfId || peerId === this.selfId) return
    if (this.peers.has(peerId)) return
    // Smaller socket ID creates the offer
    if (this.selfId < peerId) this._createOffer(peerId)
    // else: wait — the other side will offer us
  }

  _closePeer(peerId) {
    const peer = this.peers.get(peerId)
    if (peer) {
      try { peer.conn.close() } catch {}
      this.peers.delete(peerId)
      this._notifyState(peerId, 'none')
    }
  }

  removePeer(peerId) {
    this._closePeer(peerId)
  }

  closeAll() {
    for (const id of [...this.peers.keys()]) this._closePeer(id)
  }
}

const manager = new WebRTCManager()
export { manager as webRTCManager }

// ── React hook ─────────────────────────────────────────────��──────────────────

import { useEffect, useState, useCallback, useRef } from 'react'
import { getSocket } from './useMultiplayer'
import { useWorldStore } from '../store/worldStore'

export function useWebRTC() {
  const self    = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)

  const [peerStates, setPeerStates]   = useState({})
  // { peerId: [{ text, time, fromSelf }] }
  const [dmMessages, setDmMessages]   = useState({})
  const initializedRef = useRef(false)

  // ── Init once we have self.id and a socket ────────────────────────────────
  useEffect(() => {
    if (!self?.id) return
    const socket = getSocket()
    if (!socket) return

    manager.init(self.id, socket)

    // Connect to everyone already in the room
    for (const peerId of Object.keys(players)) {
      if (peerId !== self.id) manager.connectToPeer(peerId)
    }
    initializedRef.current = true

    // ── Signaling handlers ────────��───────────────────────────────────────
    const onOffer  = ({ from, offer })     => manager.handleOffer(from, offer)
    const onAnswer = ({ from, answer })    => manager.handleAnswer(from, answer)
    const onICE    = ({ from, candidate }) => manager.handleICE(from, candidate)
    const onJoined = (p) => {
      if (p.id === self.id) return
      manager.connectToPeer(p.id)
    }
    const onLeft   = (id) => manager.removePeer(id)

    socket.on('webrtc:offer',  onOffer)
    socket.on('webrtc:answer', onAnswer)
    socket.on('webrtc:ice',    onICE)
    socket.on('player:joined', onJoined)
    socket.on('player:left',   onLeft)

    // ── Manager event listeners ───────────────────────────────────────────
    const unsubMsg = manager.onMessage((msg) => {
      setDmMessages(prev => ({
        ...prev,
        [msg.from]: [...(prev[msg.from] || []), { text: msg.text, time: msg.time, fromSelf: false, read: false }],
      }))
    })

    const unsubState = manager.onStateChange((id, state) => {
      setPeerStates(prev => ({ ...prev, [id]: state }))
    })

    return () => {
      socket.off('webrtc:offer',  onOffer)
      socket.off('webrtc:answer', onAnswer)
      socket.off('webrtc:ice',    onICE)
      socket.off('player:joined', onJoined)
      socket.off('player:left',   onLeft)
      unsubMsg()
      unsubState()
    }
  }, [self?.id])

  // Re-connect when new players appear in store
  useEffect(() => {
    if (!self?.id || !initializedRef.current) return
    for (const peerId of Object.keys(players)) {
      if (peerId !== self.id) manager.connectToPeer(peerId)
    }
  }, [Object.keys(players).join(',')])

  const sendDM = useCallback((peerId, text) => {
    const sent = manager.send(peerId, text)
    const msg  = { text, time: Date.now(), fromSelf: true, read: true }
    setDmMessages(prev => ({
      ...prev,
      [peerId]: [...(prev[peerId] || []), msg],
    }))
    return sent   // true = WebRTC, false = must fall back to Socket.io
  }, [])

  const markRead = useCallback((peerId) => {
    setDmMessages(prev => {
      const msgs = (prev[peerId] || []).map(m => ({ ...m, read: true }))
      return { ...prev, [peerId]: msgs }
    })
  }, [])

  const unreadCount = (peerId) =>
    (dmMessages[peerId] || []).filter(m => !m.fromSelf && !m.read).length

  const totalUnread = Object.values(dmMessages)
    .reduce((s, msgs) => s + msgs.filter(m => !m.fromSelf && !m.read).length, 0)

  return { peerStates, dmMessages, sendDM, markRead, unreadCount, totalUnread }
}
