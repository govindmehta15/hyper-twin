import { useEffect, useRef } from 'react'
import { useMediaRTC, mediaRTCManager } from '../hooks/useMediaRTC'
import { useWorldStore } from '../store/worldStore'
import { teleportTo } from '../hooks/useAppActions'
import './VideoCall.css'

function RemoteVideo({ stream, callType }) {
  const videoRef = useRef(null)
  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream
  }, [stream])
  if (callType === 'voice') {
    return <audio ref={videoRef} autoPlay playsInline style={{ display:'none' }} />
  }
  return <video ref={videoRef} autoPlay playsInline className="vc-remote-video" />
}

function LocalVideo({ stream }) {
  const videoRef = useRef(null)
  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream
  }, [stream])
  return <video ref={videoRef} autoPlay playsInline muted className="vc-local-pip" />
}

function ActiveCallWindow({ peerId, entry, players, self }) {
  const player  = players[peerId]
  const name    = player?.name  ?? 'Unknown'
  const color   = player?.color ?? '#63b3ed'
  const lat     = player?.lat
  const lng     = player?.lng

  return (
    <div className="vc-call-window" style={{ '--call-color': color }}>
      <div className="vc-call-header">
        <div className="vc-call-avatar" style={{ background: color }}>{name[0]?.toUpperCase()}</div>
        <div className="vc-call-info">
          <div className="vc-call-name" style={{ color }}>{name}</div>
          <div className="vc-call-state">
            {entry.state === 'calling' ? '⟳ Calling…' : '● Connected'}
            {entry.callType === 'video' ? ' · Video' : ' · Voice'}
          </div>
        </div>
      </div>

      {entry.callType === 'video' && entry.remoteStream ? (
        <RemoteVideo stream={entry.remoteStream} callType="video" />
      ) : entry.callType === 'video' ? (
        <div className="vc-no-video">Waiting for video…</div>
      ) : entry.remoteStream ? (
        <RemoteVideo stream={entry.remoteStream} callType="voice" />
      ) : null}

      {entry.callType === 'video' && entry.localStream && (
        <LocalVideo stream={entry.localStream} />
      )}

      {lat != null && lng != null && (
        <div className="vc-location">
          <span className="vc-location-label">📍 Live location:</span>
          <span className="vc-location-coords">{lat.toFixed(4)}, {lng.toFixed(4)}</span>
          <button className="vc-goto-btn" onClick={() => teleportTo(lat, lng)}>Go there</button>
        </div>
      )}

      <div className="vc-call-controls">
        <button
          className="vc-ctrl-btn vc-end"
          onClick={() => mediaRTCManager.endCall(peerId)}
          title="End call"
        >✕ End</button>
      </div>
    </div>
  )
}

export default function VideoCallDock() {
  const self    = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const { calls, incoming, acceptCall, rejectCall } = useMediaRTC(self?.id)

  const callWindows = []
  calls.forEach((entry, peerId) => {
    callWindows.push(
      <ActiveCallWindow
        key={peerId}
        peerId={peerId}
        entry={entry}
        players={players}
        self={self}
      />
    )
  })

  return (
    <>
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
              {incoming.callType === 'video' ? '📹 Video call' : '🎤 Voice call'}
            </div>
            <div className="vc-incoming-btns">
              <button className="vc-accept-btn" onClick={acceptCall}>Accept</button>
              <button className="vc-reject-btn" onClick={rejectCall}>Decline</button>
            </div>
          </div>
        </div>
      )}

      <div className="vc-dock">
        {callWindows}
      </div>
    </>
  )
}
