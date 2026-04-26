import { useEffect, useRef, useState, useCallback } from 'react'
import { getSocket } from './useMultiplayer'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  // Free TURN relay — handles NAT traversal when direct P2P fails
  { urls: 'turn:openrelay.metered.ca:80',  username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
]

// call states: idle | calling | incoming | connected
class MediaRTCManager {
  constructor() {
    this._calls   = new Map()   // peerId → { pc, localStream, remoteStream, callType, state }
    this._incoming = null        // { from, callerName, callerColor, offer, callType }
    this._listeners = new Set()
    this._selfId = null
  }

  _notify() { this._listeners.forEach(fn => fn()) }

  subscribe(fn)   { this._listeners.add(fn);    return () => this._listeners.delete(fn) }

  getSnapshot()   { return { calls: new Map(this._calls), incoming: this._incoming } }

  init(selfId) {
    if (this._selfId === selfId) return
    this._selfId = selfId
    const socket = getSocket()
    if (!socket) return

    socket.on('call:offer', async ({ from, callerName, callerColor, offer, callType }) => {
      this._incoming = { from, callerName, callerColor, offer, callType }
      this._notify()
    })

    socket.on('call:answer', async ({ from, answer }) => {
      const entry = this._calls.get(from)
      if (!entry?.pc) return
      try { await entry.pc.setRemoteDescription(new RTCSessionDescription(answer)) } catch {}
    })

    socket.on('call:ice', async ({ from, candidate }) => {
      const entry = this._calls.get(from)
      if (!entry?.pc) return
      try { await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)) } catch {}
    })

    socket.on('call:rejected', ({ from }) => {
      this._cleanupCall(from, 'rejected')
    })

    socket.on('call:ended', ({ from }) => {
      this._cleanupCall(from, 'ended')
    })
  }

  async startCall(peerId, callType = 'voice') {
    if (this._calls.has(peerId)) return
    const socket = getSocket()
    if (!socket) return

    let localStream
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video',
      })
    } catch (e) {
      console.warn('MediaRTC: getUserMedia failed', e)
      return
    }

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream))

    const entry = { pc, localStream, remoteStream: null, callType, state: 'calling' }
    this._calls.set(peerId, entry)

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit('call:ice', { to: peerId, candidate })
    }
    pc.ontrack = (e) => {
      entry.remoteStream = e.streams[0] || null
      this._notify()
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') { entry.state = 'connected'; this._notify() }
      if (['disconnected','failed','closed'].includes(pc.connectionState)) this._cleanupCall(peerId, 'ended')
    }

    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    socket.emit('call:offer', { to: peerId, offer: pc.localDescription, callType })
    this._notify()
  }

  async acceptCall() {
    const inc = this._incoming
    if (!inc) return
    const socket = getSocket()
    if (!socket) return

    let localStream
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: inc.callType === 'video',
      })
    } catch (e) {
      console.warn('MediaRTC: getUserMedia failed', e)
      return
    }

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    localStream.getTracks().forEach(t => pc.addTrack(t, localStream))

    const entry = { pc, localStream, remoteStream: null, callType: inc.callType, state: 'connected' }
    this._calls.set(inc.from, entry)

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) socket.emit('call:ice', { to: inc.from, candidate })
    }
    pc.ontrack = (e) => {
      entry.remoteStream = e.streams[0] || null
      this._notify()
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') { entry.state = 'connected'; this._notify() }
      if (['disconnected','failed','closed'].includes(pc.connectionState)) this._cleanupCall(inc.from, 'ended')
    }

    await pc.setRemoteDescription(new RTCSessionDescription(inc.offer))
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    socket.emit('call:answer', { to: inc.from, answer: pc.localDescription })

    this._incoming = null
    this._notify()
  }

  rejectCall() {
    if (!this._incoming) return
    const socket = getSocket()
    socket?.emit('call:reject', { to: this._incoming.from })
    this._incoming = null
    this._notify()
  }

  endCall(peerId) {
    const socket = getSocket()
    socket?.emit('call:end', { to: peerId })
    this._cleanupCall(peerId, 'ended')
  }

  _cleanupCall(peerId, _reason) {
    const entry = this._calls.get(peerId)
    if (!entry) return
    entry.localStream?.getTracks().forEach(t => t.stop())
    try { entry.pc.close() } catch {}
    this._calls.delete(peerId)
    this._notify()
  }

  dismissIncoming() { this._incoming = null; this._notify() }
}

export const mediaRTCManager = new MediaRTCManager()

export function useMediaRTC(selfId) {
  const [snap, setSnap] = useState(() => mediaRTCManager.getSnapshot())
  const ref = useRef(snap)

  useEffect(() => {
    if (selfId) mediaRTCManager.init(selfId)
    return mediaRTCManager.subscribe(() => {
      const s = mediaRTCManager.getSnapshot()
      ref.current = s
      setSnap({ ...s })
    })
  }, [selfId])

  const startCall = useCallback((peerId, callType) => mediaRTCManager.startCall(peerId, callType), [])
  const acceptCall = useCallback(() => mediaRTCManager.acceptCall(), [])
  const rejectCall = useCallback(() => mediaRTCManager.rejectCall(), [])
  const endCall    = useCallback((peerId) => mediaRTCManager.endCall(peerId), [])

  return { calls: snap.calls, incoming: snap.incoming, startCall, acceptCall, rejectCall, endCall }
}
