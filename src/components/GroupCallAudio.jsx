import { useEffect, useRef } from 'react'
import { useGroupRTC } from '../hooks/useGroupRTC'

function PeerAudio({ stream }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current || !stream) return
    ref.current.srcObject = stream
    ref.current.play().catch(e => console.warn('Group audio auto-play blocked', e))
  }, [stream])

  return <audio ref={ref} autoPlay playsInline style={{ display: 'none' }} />
}

export default function GroupCallAudio() {
  const { peers } = useGroupRTC()

  return (
    <div style={{ display: 'none' }}>
      {[...peers.entries()].map(([peerId, entry]) => (
        entry.stream && <PeerAudio key={peerId} stream={entry.stream} />
      ))}
    </div>
  )
}
