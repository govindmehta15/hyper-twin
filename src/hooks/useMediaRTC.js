import { useEffect, useState, useCallback } from 'react'
import { getSocket, serverPromise } from './useMultiplayer'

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
} else {
  ICE_SERVERS.push(
    { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
    { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' }
  )
}

class MediaRTCManager {
  constructor() {
    this._calls     = new Map()   // peerId → { pc, localStream, remoteStream, callType, state, iceBuf }
    this._incoming  = null
    this._listeners = new Set()
    this._registered = false
  }

  _notify() { this._listeners.forEach(fn => fn()) }

  subscribe(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn) }

  getSnapshot() { return { calls: new Map(this._calls), incoming: this._incoming } }

  // Called once socket is ready — safe to call multiple times
  ensureRegistered() {
    const socket = getSocket()
    if (!socket || this._registered) return
    this._registered = true

    socket.on('call:offer', ({ from, callerName, callerColor, offer, callType }) => {
      // Replace any stale incoming
      this._incoming = { from, callerName, callerColor, offer, callType }
      this._notify()
    })

    socket.on('call:answer', async ({ from, answer }) => {
      const entry = this._calls.get(from)
      if (!entry?.pc) return
      try {
        await entry.pc.setRemoteDescription(new RTCSessionDescription(answer))
        // Flush buffered ICE candidates
        for (const c of entry.iceBuf) {
          try { await entry.pc.addIceCandidate(new RTCIceCandidate(c)) } catch {}
        }
        entry.iceBuf = []
      } catch (e) { console.warn('call:answer error', e) }
    })

    socket.on('call:ice', async ({ from, candidate }) => {
      const entry = this._calls.get(from)
      if (!entry?.pc) return
      if (!entry.pc.remoteDescription) {
        // Buffer until remote description is set
        entry.iceBuf.push(candidate)
      } else {
        try { await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)) } catch {}
      }
    })

    socket.on('call:rejected', ({ from }) => this._cleanupCall(from))
    socket.on('call:ended',   ({ from }) => this._cleanupCall(from))

    // Re-register on reconnect
    socket.on('disconnect', () => { this._registered = false })
  }

  _makePc(peerId, socket) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    const entry = this._calls.get(peerId)

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit('call:ice', { to: peerId, candidate })
    }

    pc.ontrack = (e) => {
      // Build stream from track if e.streams is empty
      let stream = e.streams?.[0]
      if (!stream) {
        if (!entry.remoteStream) entry.remoteStream = new MediaStream()
        entry.remoteStream.addTrack(e.track)
        stream = entry.remoteStream
      }
      entry.remoteStream = stream
      this._notify()
    }

    pc.onconnectionstatechange = () => {
      console.log(`[call] ${peerId} state: ${pc.connectionState}`)
      if (pc.connectionState === 'connected') { entry.state = 'connected'; this._notify() }
      if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) this._cleanupCall(peerId)
    }

    pc.onicegatheringstatechange = () => {
      console.log(`[ice] gathering: ${pc.iceGatheringState}`)
    }

    return pc
  }

  async startCall(peerId, callType = 'voice') {
    if (this._calls.has(peerId)) return
    const socket = getSocket()
    if (!socket) { console.warn('MediaRTC: no socket'); return }
    this.ensureRegistered()

    let localStream
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: callType === 'video' })
    } catch (e) {
      console.warn('MediaRTC: getUserMedia failed', e.name, e.message)
      alert(`Camera/mic access denied: ${e.message}`)
      return
    }

    const entry = { pc: null, localStream, remoteStream: null, callType, state: 'calling', iceBuf: [] }
    this._calls.set(peerId, entry)
    entry.pc = this._makePc(peerId, socket)
    localStream.getTracks().forEach(t => entry.pc.addTrack(t, localStream))

    const offer = await entry.pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: callType === 'video' })
    await entry.pc.setLocalDescription(offer)
    socket.emit('call:offer', { to: peerId, offer: entry.pc.localDescription, callType })
    this._notify()
  }

  async acceptCall() {
    const inc = this._incoming
    if (!inc) return
    const socket = getSocket()
    if (!socket) return
    this.ensureRegistered()

    let localStream
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: inc.callType === 'video' })
    } catch (e) {
      console.warn('MediaRTC: getUserMedia failed', e.name, e.message)
      alert(`Camera/mic access denied: ${e.message}`)
      return
    }

    const entry = { pc: null, localStream, remoteStream: null, callType: inc.callType, state: 'connected', iceBuf: [] }
    this._calls.set(inc.from, entry)
    entry.pc = this._makePc(inc.from, socket)
    localStream.getTracks().forEach(t => entry.pc.addTrack(t, localStream))

    await entry.pc.setRemoteDescription(new RTCSessionDescription(inc.offer))
    const answer = await entry.pc.createAnswer()
    await entry.pc.setLocalDescription(answer)
    socket.emit('call:answer', { to: inc.from, answer: entry.pc.localDescription })

    this._incoming = null
    this._notify()
  }

  rejectCall() {
    if (!this._incoming) return
    getSocket()?.emit('call:reject', { to: this._incoming.from })
    this._incoming = null
    this._notify()
  }

  endCall(peerId) {
    getSocket()?.emit('call:end', { to: peerId })
    this._cleanupCall(peerId)
  }

  _cleanupCall(peerId) {
    const entry = this._calls.get(peerId)
    if (!entry) return
    entry.localStream?.getTracks().forEach(t => t.stop())
    try { entry.pc?.close() } catch {}
    this._calls.delete(peerId)
    this._notify()
  }
}

export const mediaRTCManager = new MediaRTCManager()

export function useMediaRTC(selfId) {
  const [snap, setSnap] = useState(() => mediaRTCManager.getSnapshot())

  useEffect(() => {
    if (!selfId) return
    // Wait for socket to be ready, then register listeners
    serverPromise.then(() => {
      mediaRTCManager.ensureRegistered()
      setSnap({ ...mediaRTCManager.getSnapshot() })
    })
    return mediaRTCManager.subscribe(() => setSnap({ ...mediaRTCManager.getSnapshot() }))
  }, [selfId])

  const startCall  = useCallback((peerId, callType) => mediaRTCManager.startCall(peerId, callType), [])
  const acceptCall = useCallback(() => mediaRTCManager.acceptCall(), [])
  const rejectCall = useCallback(() => mediaRTCManager.rejectCall(), [])
  const endCall    = useCallback((peerId) => mediaRTCManager.endCall(peerId), [])

  return { calls: snap.calls, incoming: snap.incoming, startCall, acceptCall, rejectCall, endCall }
}
