import { useState, useEffect, useRef } from 'react'
import { useWorldStore } from '../../store/worldStore'
import { AudioFX } from '../../utils/AudioFX'
import './GameHUD.css'

const COMPASS_DIRS = ['N','NE','E','SE','S','SW','W','NW']

function Compass({ bearing }) {
  const dirs = []
  for (let i = -4; i <= 4; i++) {
    const deg = ((bearing + i * 10) % 360 + 360) % 360
    const label = COMPASS_DIRS[Math.round(deg / 45) % 8]
    const isCard = deg % 45 < 10
    dirs.push({ deg, label: isCard ? label : Math.round(deg / 10) * 10, isCard, key: i })
  }

  return (
    <div className="hud-compass">
      <div className="compass-track">
        {Array.from({ length: 36 }, (_, i) => {
          const deg = i * 10
          const diff = ((deg - bearing) % 360 + 360) % 360
          const offset = diff > 180 ? diff - 360 : diff
          if (Math.abs(offset) > 55) return null
          const label = deg % 90 === 0 ? COMPASS_DIRS[deg / 45] : (deg % 45 === 0 ? COMPASS_DIRS[deg / 45] : null)
          return (
            <div
              key={deg}
              className={`compass-tick ${label ? 'compass-major' : ''} ${Math.abs(offset) < 5 ? 'compass-center' : ''}`}
              style={{ transform: `translateX(${offset * 4.5}px)` }}
            >
              {label && <span>{label}</span>}
            </div>
          )
        })}
        <div className="compass-pointer">▼</div>
      </div>
    </div>
  )
}

function HealthBar({ hp = 100, maxHp = 100 }) {
  return (
    <div className="hud-bar-wrap">
      <div className="hud-bar hud-hp" style={{ width: `${(hp / maxHp) * 100}%` }} />
    </div>
  )
}

function XPBar({ xp = 0, level = 1 }) {
  const xpForLevel = level * level * 100
  const xpForNext  = (level + 1) * (level + 1) * 100
  const pct = Math.min(100, ((xp - xpForLevel) / (xpForNext - xpForLevel)) * 100) || 0
  return (
    <div className="hud-bar-wrap xp-wrap">
      <div className="hud-bar hud-xp" style={{ width: `${pct}%` }} />
      <span className="hud-xp-label">{xp.toLocaleString()} / {xpForNext.toLocaleString()} XP</span>
    </div>
  )
}

const QUESTS = [
  { id: 1, title: 'Urban Explorer', task: 'Visit 5 cities', progress: 0, total: 5 },
  { id: 2, title: 'Social Butterfly', task: 'Chat with 3 players', progress: 0, total: 3 },
  { id: 3, title: 'Globe Trotter', task: 'Travel 100km on foot', progress: 0, total: 100 },
]

export default function GameHUD({
  bearing = 0,
  speed = 'idle',
  address = '',
  zoom = 18,
  onZoomChange,
  coords,
  isGpsSynced,
  onGpsToggle,
  cameraMode,
  setCameraMode,
  speedMode,
  setSpeedMode
}) {
  const self    = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const [hp]    = useState(100)
  const [questIdx] = useState(0)
  const [showHints, setShowHints] = useState(true)

  const nearbyCount = Object.values(players).filter(p => {
    if (!self) return false
    return Math.hypot(p.lat - (self.lat || 0), p.lng - (self.lng || 0)) < 0.005
  }).length

  const prevNearbyRef = useRef(nearbyCount)
  useEffect(() => {
    if (nearbyCount > prevNearbyRef.current) {
      AudioFX.playProximityPing()
    }
    prevNearbyRef.current = nearbyCount
  }, [nearbyCount])

  return (
    <div className="game-hud">

      {/* ── TOP LEFT — Character card ── */}
      <div className="hud-char-card">
        <div className="hud-portrait" style={{ background: self?.color || '#2244aa' }}>
          <span className="hud-portrait-icon">
            {self?.style === 'explorer' ? '🧭' : self?.style === 'hacker' ? '💻' :
             self?.style === 'navigator' ? '🗺️' : self?.style === 'sentinel' ? '🛡️' : '🏗️'}
          </span>
        </div>
        <div className="hud-char-info">
          <div className="hud-char-name" style={{ color: self?.color || '#63b3ed' }}>
            {self?.name || 'Player'}
          </div>
          <div className="hud-char-level">Lv. {self?.level || 1}</div>
          <HealthBar hp={hp} maxHp={100} />
        </div>
      </div>

      {/* ── TOP CENTER — Compass ── */}
      <Compass bearing={bearing} />

      {/* ── TOP RIGHT — Location + nearby ── */}
      <div className="hud-location">
        {address && <div className="hud-address-tag">📍 {address}</div>}
        <div className="hud-coords-tag">
          📡 {coords?.lat?.toFixed(5)}, {coords?.lng?.toFixed(5)}
        </div>
        <div className="hud-nearby">
          <span className="hud-nearby-dot" />
          {nearbyCount} players nearby
        </div>
      </div>

      {/* ── LEFT — Active quest ── */}
      <div className="hud-quest">
        <div className="hud-quest-header">
          <span className="hud-quest-diamond">◆</span>
          {QUESTS[questIdx].title}
        </div>
        <div className="hud-quest-task">· {QUESTS[questIdx].task}</div>
        <div className="hud-quest-progress">
          ({QUESTS[questIdx].progress}/{QUESTS[questIdx].total})
        </div>
      </div>

      {/* ── BOTTOM CENTER — XP bar + level ── */}
      <div className="hud-bottom-center">
        <div className="hud-level-badge">Lv. {self?.level || 1}</div>
        <XPBar xp={self?.xp || 0} level={self?.level || 1} />
        <div className="hud-level-badge">Lv. {(self?.level || 1) + 1}</div>
      </div>

      {/* ── BOTTOM LEFT — Hotkeys ── */}
      {showHints && (
        <div className="hud-hotkeys">
          {[
            ['WASD', 'Move'],
            ['Shift', 'Sprint'],
            ['Q/E', 'Tilt Up/Dn'],
            ['C', 'Cam Mode'],
            ['V', 'Speed Mode'],
            ['Z', 'Reset Zoom'],
            ['Esc', 'Globe View']
          ].map(([k, v]) => (
            <div key={k} className="hud-hotkey">
              <kbd>{k}</kbd>
              <span>{v}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── BOTTOM RIGHT — Action slots ── */}
      <div className="hud-action-slots">
        <div className={`hud-slot ${isGpsSynced ? 'active' : ''}`} onClick={onGpsToggle} title="Sync Live GPS">
          <span className="hud-slot-icon">🛰️</span>
          <span className="hud-slot-key">GPS</span>
        </div>

        {/* Camera Modes */}
        <div className={`hud-slot ${cameraMode === 'first-person' ? 'active' : ''}`} onClick={() => setCameraMode('first-person')} title="1st Person View">
          <span className="hud-slot-icon">👁️</span>
          <span className="hud-slot-key">FPV</span>
        </div>
        <div className={`hud-slot ${cameraMode === 'third-person' ? 'active' : ''}`} onClick={() => setCameraMode('third-person')} title="3rd Person View">
          <span className="hud-slot-icon">👤</span>
          <span className="hud-slot-key">3PV</span>
        </div>
        <div className={`hud-slot ${cameraMode === 'orbital' ? 'active' : ''}`} onClick={() => setCameraMode('orbital')} title="Orbital Drone View">
          <span className="hud-slot-icon">🚁</span>
          <span className="hud-slot-key">ORB</span>
        </div>
        <div className={`hud-slot ${cameraMode === 'cinematic-back' ? 'active' : ''}`} onClick={() => setCameraMode('cinematic-back')} title="Cinematic Wide Follow">
          <span className="hud-slot-icon">🎬</span>
          <span className="hud-slot-key">CINE</span>
        </div>

        {/* Speed Modes */}
        <div className={`hud-slot ${speedMode === 'walk' ? 'active' : ''}`} onClick={() => setSpeedMode('walk')} title="Walking Speed">
          <span className="hud-slot-icon">🚶</span>
          <span className="hud-slot-key">WLK</span>
        </div>
        <div className={`hud-slot ${speedMode === 'jog' ? 'active' : ''}`} onClick={() => setSpeedMode('jog')} title="Jogging Speed">
          <span className="hud-slot-icon">🏃</span>
          <span className="hud-slot-key">JOG</span>
        </div>
        <div className={`hud-slot ${speedMode === 'sprint' ? 'active' : ''}`} onClick={() => setSpeedMode('sprint')} title="Hyper Sprint">
          <span className="hud-slot-icon">⚡</span>
          <span className="hud-slot-key">SPRT</span>
        </div>
      </div>

      {/* ── ZOOM controls ── */}
      <div className="hud-zoom">
        <button className="hud-zoom-btn" onClick={() => onZoomChange(zoom + 0.5)} title="Zoom in">+</button>
        <div className="hud-zoom-label">{zoom.toFixed(1)}×</div>
        <button className="hud-zoom-btn" onClick={() => onZoomChange(zoom - 0.5)} title="Zoom out">−</button>
      </div>

      {/* ── Speed indicator ── */}
      <div className={`hud-speed-indicator ${speed !== 'idle' ? 'visible' : ''}`}>
        {speed === 'running' ? '⚡ SPRINT' : speed === 'walking' ? '● WALKING' : ''}
      </div>

    </div>
  )
}
