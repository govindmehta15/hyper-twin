import { useState, useEffect } from 'react'
import './StatsPanel.css'

function AnimatedNumber({ value, decimals = 0 }) {
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    setDisplay(value)
  }, [value])

  if (value > 1e9) return <span>{(value / 1e9).toFixed(2)}B</span>
  if (value > 1e6) return <span>{(value / 1e6).toFixed(1)}M</span>
  return <span>{Number(display).toLocaleString()}</span>
}

const GLOBAL_STATS = [
  { label: 'World Population', getValue: () => 8100000000 + Math.floor(Date.now() / 3000) % 1000, color: '#68d391', icon: '◈' },
  { label: 'Internet Users', getValue: () => 5400000000, color: '#63b3ed', icon: '◈' },
  { label: 'Active Connections', getValue: () => Math.floor(2.1e9 + Math.sin(Date.now() / 5000) * 1e7), color: '#9f7aea', icon: '◈' },
  { label: 'CO₂ ppm', getValue: () => (422.8 + Math.sin(Date.now() / 10000) * 0.1).toFixed(2) * 1, color: '#f6ad55', icon: '◈' },
]

export default function StatsPanel({ stats }) {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 2000)
    return () => clearInterval(t)
  }, [])

  return (
    <>
      <div className="panel-section">
        <div className="panel-title">Live Data</div>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#63b3ed' }}>{stats.flights}</div>
            <div className="stat-label">Active Flights</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#fc8181' }}>{stats.events}</div>
            <div className="stat-label">Seismic Events</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#68d391' }}>{stats.cities}</div>
            <div className="stat-label">Cities Tracked</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#9f7aea', fontSize: 14 }}>8.1B</div>
            <div className="stat-label">World Population</div>
          </div>
        </div>
      </div>

      <div className="panel-section">
        <div className="panel-title">Earth Status</div>
        <div className="earth-stats">
          {GLOBAL_STATS.map(({ label, getValue, color, icon }) => (
            <div key={label} className="earth-stat">
              <span className="earth-stat-label">{label}</span>
              <span className="earth-stat-value" style={{ color }}>
                <AnimatedNumber value={getValue()} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel-section">
        <div className="panel-title">Signal Quality</div>
        <div className="signal-bars">
          {['OSM Tiles', 'Seismic API', 'Flight Feed', 'Weather Grid'].map((s, i) => (
            <div key={s} className="signal-row">
              <span className="signal-name">{s}</span>
              <div className="signal-bar-wrap">
                <div
                  className="signal-bar-fill"
                  style={{ width: `${75 + Math.sin(tick * 0.7 + i) * 20}%` }}
                />
              </div>
              <span className="signal-pct">{Math.round(75 + Math.sin(tick * 0.7 + i) * 20)}%</span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
