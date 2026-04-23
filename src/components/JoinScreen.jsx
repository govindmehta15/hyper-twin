import { useState } from 'react'
import './JoinScreen.css'

const STYLES = [
  { id: 'explorer',  icon: '🧭', label: 'Explorer',  desc: 'Roam freely across the globe' },
  { id: 'hacker',   icon: '💻', label: 'Hacker',    desc: 'Dig into the world\'s data' },
  { id: 'navigator',icon: '🗺️', label: 'Navigator', desc: 'Chart new territories' },
  { id: 'sentinel', icon: '🛡️', label: 'Sentinel',  desc: 'Guard the digital realm' },
  { id: 'architect',icon: '🏗️', label: 'Architect', desc: 'Build the future world' },
]

export default function JoinScreen({ onJoin }) {
  const [name, setName] = useState('')
  const [style, setStyle] = useState('explorer')

  const join = () => {
    const n = name.trim() || `Explorer_${Math.floor(Math.random() * 9999)}`
    onJoin(n, style)
  }

  return (
    <div className="join-overlay">
      <div className="join-card">
        <div className="join-logo">
          <div className="join-globe">🌍</div>
          <h1>HYPER<span>TWIN</span></h1>
          <p>The Living Digital Earth</p>
        </div>

        <div className="join-field">
          <label>YOUR NAME</label>
          <input
            placeholder="Enter your explorer name..."
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && join()}
            maxLength={24}
            autoFocus
          />
        </div>

        <div className="join-field">
          <label>CHOOSE YOUR CLASS</label>
          <div className="style-grid">
            {STYLES.map(s => (
              <button
                key={s.id}
                className={`style-card ${style === s.id ? 'active' : ''}`}
                onClick={() => setStyle(s.id)}
              >
                <span className="style-icon">{s.icon}</span>
                <span className="style-label">{s.label}</span>
                <span className="style-desc">{s.desc}</span>
              </button>
            ))}
          </div>
        </div>

        <button className="join-btn" onClick={join}>
          <span>⚡ ENTER THE WORLD</span>
        </button>

        <div className="join-note">
          Click anywhere on the globe to teleport · Chat with other players · Post from your location
        </div>
      </div>
    </div>
  )
}
