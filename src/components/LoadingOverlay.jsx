import { useEffect, useState, useMemo } from 'react'
import { useWorldStore } from '../store/worldStore'

export default function LoadingOverlay() {
  const loadingStatus = useWorldStore(s => s.loadingStatus)
  const isLoaded = loadingStatus.textures && loadingStatus.data && loadingStatus.visuals
  const [show, setShow] = useState(true)
  const [opacity, setOpacity] = useState(1)
  const [logs, setLogs] = useState([])

  // Random data generation for futuristic feel
  const dataParticles = useMemo(() => {
    return Array.from({ length: 40 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100 + '%',
      top: Math.random() * 100 + '%',
      delay: Math.random() * 5 + 's',
      duration: 3 + Math.random() * 4 + 's',
      char: ['0', '1', 'Σ', 'λ', 'Δ', 'Ω', 'ℵ'][Math.floor(Math.random() * 7)]
    }))
  }, [])

  useEffect(() => {
    const techLogs = [
      'Initializing Neural Lattice...',
      'Mapping Spacetime Coordinates...',
      'Synchronizing Quantum Flux...',
      'Establishing Secure Uplink...',
      'Decoding Planetary Mesh...',
      'Vectorizing Atmospheric Data...',
      'Link Status: STABLE'
    ]

    let i = 0
    const interval = setInterval(() => {
      if (i < techLogs.length) {
        setLogs(prev => [...prev.slice(-3), techLogs[i]])
        i++
      } else {
        clearInterval(interval)
      }
    }, 800)

    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (isLoaded) {
      const t = setTimeout(() => {
        setOpacity(0)
        setTimeout(() => setShow(false), 1200)
      }, 1000)
      return () => clearTimeout(t)
    }
  }, [isLoaded])

  if (!show) return null

  return (
    <div className="loading-overlay" style={{ opacity }}>
      {/* ── Background Particles (Time travel tunnel feel) ── */}
      <div className="particle-container">
        {dataParticles.map(p => (
          <div
            key={p.id}
            className="data-particle"
            style={{
              left: p.left,
              top: p.top,
              animationDelay: p.delay,
              animationDuration: p.duration
            }}
          >
            {p.char}
          </div>
        ))}
      </div>

      <div className="loading-portal">
        <div className="portal-ring portal-ring-1"></div>
        <div className="portal-ring portal-ring-2"></div>
        <div className="portal-ring portal-ring-3"></div>
      </div>

      <div className="loading-content">
        <div className="glitch-wrapper">
          <div className="loading-glitch" data-text="HYPERTWIN">HYPERTWIN</div>
        </div>
        <div className="loading-sub">TIME TRAVEL PROTOCOL ACTIVE</div>

        <div className="loading-bars">
          <LoadingBar label="PLANETARY GEOMETRY" active={loadingStatus.textures} color="#63b3ed" />
          <LoadingBar label="QUANTUM TEMPORAL DATA" active={loadingStatus.data} color="#68d391" />
          <LoadingBar label="SYNAPTIC NETWORK" active={loadingStatus.multiplayer || true} color="#f6ad55" />
        </div>

        <div className="tech-logs">
          {logs.map((log, i) => (
            <div key={i} className="log-line">
              <span className="log-prefix">&gt;</span> {log}
            </div>
          ))}
        </div>

        <div className="loading-footer">
          BORN IN THE FUTURE · 2026.04.23
          <div className="scanline"></div>
        </div>
      </div>

      {/* Hexagon overlay */}
      <div className="hex-overlay"></div>
    </div>
  )
}

function LoadingBar({ label, active, color }) {
  return (
    <div className="loading-row">
      <div className="loading-row-info">
        <span>{label}</span>
        <span style={{ color, textShadow: active ? `0 0 10px ${color}` : 'none' }}>
          {active ? 'SYNCHRONIZED' : 'CALIBRATING...'}
        </span>
      </div>
      <div className="loading-bar-bg">
        <div
          className={`loading-bar-fill ${active ? 'active' : ''}`}
          style={{ width: active ? '100%' : '20%', background: color }}
        >
          <div className="bar-glow"></div>
        </div>
      </div>
    </div>
  )
}
