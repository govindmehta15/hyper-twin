import { useEffect, useState, useCallback } from 'react'
import { getSocket, serverPromise } from './useMultiplayer'
import { useWorldStore } from '../store/worldStore'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

if (import.meta.env.VITE_TURN_URL) {
  ICE_SERVERS.push({
    urls: import.meta.env.VITE_TURN_URL,
    username: import.meta.env.VITE_TURN_USERNAME,
    credential: import.meta.env.VITE_TURN_CREDENTIAL
  })
}

class GroupRTCManager {
  constructor() {
    this._roomId = null
    this._peers = new Map() // peerId -> { pc, stream, state, iceBuf }
    this._localStream = null
    this._listeners = new Set()
    this._registered = false
  }

  _notify() { this._listeners.forEach(fn => fn()) }
  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn) }

  getSnapshot() { 
    return { peers: new Map(this._peers), localStream: this._localStream } 
  }

  ensureRegistered() {
    const socket = getSocket()
    if (!socket || this._registered) return
    this._registered = true

    socket.on('room:offer', async ({ from, offer }) => {
      let entry = this._peers.get(from)
      if (!entry) entry = this._createPeer(from, socket)
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(offer))
        const answer = await entry.pc.createAnswer()
        await entry.pc.setLocalDescription(answer)
        socket.emit('room:answer', { roomId: this._roomId, to: from, answer: entry.pc.localDescription })
        this._flushIce(entry)
      } catch (e) { console.warn('GroupRTC: offer error', e) }
    })

    socket.on('room:answer', async ({ from, answer }) => {
      const entry = this._peers.get(from)
      if (!entry?.pc) return
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(answer))
        this._flushIce(entry)
      } catch (e) { console.warn('GroupRTC: answer error', e) }
    })

    socket.on('room:ice', async ({ from, candidate }) => {
      const entry = this._peers.get(from)
      if (!entry?.pc) return
      if (!entry.pc.remoteDescription) {
        entry.iceBuf.push(candidate)
      } else {
        try { await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)) } catch {}
      }
    })
    
    socket.on('player:left', (id) => this._cleanupPeer(id))
    socket.on('disconnect', () => { this._registered = false; this.leaveRoom() })
  }

  async _flushIce(entry) {
    for (const c of entry.iceBuf) {
      try { await entry.pc.addIceCandidate(new RTCIceCandidate(c)) } catch {}
    }
    entry.iceBuf = []
  }

  _createPeer(peerId, socket) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    const entry = { pc, stream: null, state: 'connecting', iceBuf: [] }
    this._peers.set(peerId, entry)

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit('room:ice', { roomId: this._roomId, to: peerId, candidate })
    }

    pc.ontrack = (e) => {
      entry.stream = e.streams[0] || new MediaStream([e.track])
      this._notify()
    }

    pc.onconnectionstatechange = () => {
      entry.state = pc.connectionState
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        this._cleanupPeer(peerId)
      }
      this._notify()
    }

    if (this._localStream) {
      this._localStream.getTracks().forEach(t => pc.addTrack(t, this._localStream))
    }

    this._notify()
    return entry
  }

  async joinRoom(roomId, membersList) {
    if (this._roomId) this.leaveRoom()
    this._roomId = roomId
    
    const socket = getSocket()
    if (!socket) return
    this.ensureRegistered()

    // Create offers for all existing members
    for (const peerId of membersList) {
      if (peerId === socket.id) continue
      const entry = this._createPeer(peerId, socket)
      try {
        const offer = await entry.pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: false })
        await entry.pc.setLocalDescription(offer)
        socket.emit('room:offer', { roomId, to: peerId, offer: entry.pc.localDescription })
      } catch (e) {
        console.warn('GroupRTC: failed to create offer for', peerId, e)
      }
    }
  }

  async activateMic() {
    if (this._localStream) return
    try {
      this._localStream = await navigator.mediaDevices.getUserMedia({ audio: true })
      
      // Add tracks to all existing peer connections and renegotiate
      for (const [peerId, entry] of this._peers) {
        this._localStream.getTracks().forEach(t => entry.pc.addTrack(t, this._localStream))
        
        // Renegotiate offer
        const socket = getSocket()
        const offer = await entry.pc.createOffer()
        await entry.pc.setLocalDescription(offer)
        socket.emit('room:offer', { roomId: this._roomId, to: peerId, offer: entry.pc.localDescription })
      }
      this._notify()
    } catch (e) {
      console.warn('GroupRTC: mic access denied', e)
    }
  }

  _cleanupPeer(peerId) {
    const entry = this._peers.get(peerId)
    if (!entry) return
    try { entry.pc?.close() } catch {}
    this._peers.delete(peerId)
    this._notify()
  }

  leaveRoom() {
    this._localStream?.getTracks().forEach(t => t.stop())
    this._localStream = null
    for (const peerId of this._peers.keys()) {
      this._cleanupPeer(peerId)
    }
    this._roomId = null
    this._notify()
  }
}

export const groupRTCManager = new GroupRTCManager()

export function useGroupRTC() {
  const [snap, setSnap] = useState(() => groupRTCManager.getSnapshot())
  const activeRoom = useWorldStore(s => s.activeRoom)
  const rooms = useWorldStore(s => s.rooms)

  useEffect(() => {
    serverPromise.then(() => {
      groupRTCManager.ensureRegistered()
    })
    return groupRTCManager.subscribe(() => setSnap({ ...groupRTCManager.getSnapshot() }))
  }, [])

  // Auto-connect mesh when activeRoom changes
  useEffect(() => {
    if (activeRoom) {
      const room = rooms.find(r => r.id === activeRoom)
      if (room) {
        groupRTCManager.joinRoom(activeRoom, room.members)
      }
    } else {
      groupRTCManager.leaveRoom()
    }
  }, [activeRoom]) // We only want to trigger on activeRoom change to avoid re-connecting.
  // Wait, if a new member joins, we just receive an offer from them! We don't need to create an offer for them here.

  const activateMic = useCallback(() => groupRTCManager.activateMic(), [])

  return { peers: snap.peers, localStream: snap.localStream, activateMic }
}
