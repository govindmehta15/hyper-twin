import { useEffect, useRef } from 'react'
import { useMediaRTC, mediaRTCManager } from '../hooks/useMediaRTC'
import { useWorldStore } from '../store/worldStore'
import { teleportTo } from '../hooks/useAppActions'
import { AudioFX } from '../utils/AudioFX'
import './VideoCall.css'

function RemoteVideo({ stream, callType }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current || !stream) return
    ref.current.srcObject = stream
    // Explicit play() — browsers block autoPlay on media elements
    ref.current.play().catch(e => console.warn('remote play failed', e))
  }, [stream])

  if (callType === 'voice') {
    return <audio ref={ref} autoPlay playsInline style={{ display: 'none' }} />
  }
  return <video ref={ref} autoPlay playsInline className="vc-remote-video" />
}

function LocalVideo({ stream }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current || !stream) return
    ref.current.srcObject = stream
    ref.current.play().catch(() => {})
  }, [stream])

  return <video ref={ref} autoPlay playsInline muted className="vc-local-pip" />
}

function ActiveCallWindow({ peerId, entry, players }) {
  const player = players[peerId]
  const name   = player?.name  ?? 'Unknown'
  const color  = player?.color ?? '#63b3ed'
  const lat    = player?.lat
  const lng    = player?.lng

  const isVideo = entry.callType === 'video'

  return (
    <div className="vc-call-window" style={{ '--call-color': color }}>

      <div className="vc-call-header">
        <div className="vc-call-avatar" style={{ background: color }}>{name[0]?.toUpperCase()}</div>
        <div className="vc-call-info">
          <div className="vc-call-name" style={{ color }}>{name}</div>
          <div className="vc-call-state">
            {entry.state === 'calling' ? '⟳ Calling…' : '● Connected'}
            {' · '}{isVideo ? '📹 Video' : '🎤 Voice'}
          </div>
        </div>
      </div>

      {/* Remote stream — always render audio for voice; video element for video calls */}
      {entry.remoteStream
        ? <RemoteVideo stream={entry.remoteStream} callType={entry.callType} />
        : isVideo
          ? <div className="vc-no-video">Waiting for video…</div>
          : <div className="vc-no-video" style={{ height: 36 }}>Connecting audio…</div>
      }

      {/* Local PIP for video calls */}
      {isVideo && entry.localStream && <LocalVideo stream={entry.localStream} />}

      {/* Live location */}
      {lat != null && lng != null && (
        <div className="vc-location">
          <span className="vc-location-label">📍</span>
          <span className="vc-location-coords">{lat.toFixed(4)}, {lng.toFixed(4)}</span>
          <button className="vc-goto-btn" onClick={() => teleportTo(lat, lng)}>Go there</button>
        </div>
      )}

      <div className="vc-call-controls">
        <button className="vc-ctrl-btn vc-end" onClick={() => mediaRTCManager.endCall(peerId)}>
          ✕ End call
        </button>
      </div>
    </div>
  )
}

export default function VideoCallDock() {
  const self    = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const { calls, incoming, acceptCall, rejectCall } = useMediaRTC(self?.id)

  // Play incoming ringtone
  useEffect(() => {
    if (incoming) {
      AudioFX.playRingtone(true)
    } else {
      AudioFX.stopRingtone()
    }
    return () => AudioFX.stopRingtone()
  }, [incoming])

  // Play outgoing ringback tone
  useEffect(() => {
    const isCalling = [...calls.values()].some(c => c.state === 'calling')
    if (isCalling && !incoming) {
      AudioFX.playRingtone(false)
    } else if (!incoming) {
      AudioFX.stopRingtone()
    }
  }, [calls, incoming])

  return (
    <>
      {/* ── Incoming call modal ── */}
      {incoming && (
        <div className="vc-incoming-overlay">
          <div className="vc-incoming-modal" style={{ '--call-color': incoming.callerColor }}>
            <div className="vc-incoming-avatar" style={{ background: incoming.callerColor }}>
              {incoming.callerName[0]?.toUpperCase()}
            </div>
            <div className="vc-incoming-name" style={{ color: incoming.callerColor }}>
              {incoming.callerName}
            </div>
            <div className="vc-incoming-type">
              {incoming.callType === 'video' ? '📹 Incoming video call' : '🎤 Incoming voice call'}
            </div>
            <div className="vc-incoming-btns">
              <button className="vc-accept-btn" onClick={acceptCall}>✓ Accept</button>
              <button className="vc-reject-btn" onClick={rejectCall}>✕ Decline</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Active call windows ── */}
      <div className="vc-dock">
        {[...calls.entries()].map(([peerId, entry]) => (
          <ActiveCallWindow
            key={peerId}
            peerId={peerId}
            entry={entry}
            players={players}
          />
        ))}
      </div>
    </>
  )
}
