import { useState, useEffect, useRef } from 'react'
import { useWorldStore } from '../store/worldStore'
import { apiFetch } from '../hooks/useMultiplayer'
import './LiveStats.css'

// Weather condition codes → emoji (WMO codes)
function weatherEmoji(code) {
  if (code === 0) return '☀️'
  if (code <= 3)  return '⛅'
  if (code <= 49) return '🌫️'
  if (code <= 59) return '🌦️'
  if (code <= 69) return '🌧️'
  if (code <= 79) return '🌨️'
  if (code <= 82) return '🌧️'
  if (code <= 99) return '⛈️'
  return '🌡️'
}

function Counter({ target, duration = 2000, decimals = 0 }) {
  const [val, setVal] = useState(0)
  const startRef = useRef(null)
  const fromRef  = useRef(0)

  useEffect(() => {
    fromRef.current = val
    startRef.current = null
    const raf = (ts) => {
      if (!startRef.current) startRef.current = ts
      const progress = Math.min((ts - startRef.current) / duration, 1)
      const ease = 1 - Math.pow(1 - progress, 3)
      setVal(fromRef.current + (target - fromRef.current) * ease)
      if (progress < 1) requestAnimationFrame(raf)
    }
    const id = requestAnimationFrame(raf)
    return () => cancelAnimationFrame(id)
  }, [target])

  return <>{val.toLocaleString(undefined, { maximumFractionDigits: decimals })}</>
}

export default function LiveStats() {
  const quakes    = useWorldStore(s => s.quakes)
  const flights   = useWorldStore(s => s.flights)
  const wildfires = useWorldStore(s => s.wildfires)
  const iss       = useWorldStore(s => s.iss)
  const players   = useWorldStore(s => s.players)
  const weather   = useWorldStore(s => s.weather)
  const [stats, setStats]     = useState(null)
  const [tick, setTick]       = useState(0)

  // Fetch world stats from server
  useEffect(() => {
    const load = async () => {
      try {
        const r = await apiFetch('/api/world-stats')
        if (r.ok) setStats(await r.json())
      } catch {}
    }
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [])

  // Tick every second for live counters
  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), 1000)
    return () => clearInterval(t)
  }, [])

  // Live population ticks +2.3/s
  const livePop = stats ? stats.population + tick * 2.3 : null

  const statCards = [
    { label: 'World Population', value: livePop, icon: '👥', color: '#68d391', decimals: 0, suffix: '' },
    { label: 'CO₂ (ppm)', value: stats?.co2ppm, icon: '🌫️', color: '#f6ad55', decimals: 1, suffix: '' },
    { label: 'Active Flights', value: flights.length, icon: '✈️', color: '#63b3ed', decimals: 0, suffix: '' },
    { label: 'Earthquakes (24h)', value: quakes.length, icon: '🌍', color: '#fc8181', decimals: 0, suffix: '' },
    { label: 'Active Wildfires', value: wildfires?.length || 0, icon: '🔥', color: '#ff6600', decimals: 0, suffix: '' },
    { label: 'Satellites in Orbit', value: stats?.satellites || 8800, icon: '🛸', color: '#b794f4', decimals: 0, suffix: '' },
    { label: 'Players Online', value: Object.keys(players).length + 1, icon: '🧑‍🚀', color: '#76e4f7', decimals: 0, suffix: '' },
    { label: 'ISS Altitude', value: iss?.alt || 408, icon: '🚀', color: '#f6e05e', decimals: 0, suffix: 'km' },
  ]

  return (
    <div className="live-stats">
      <div className="stats-header">
        <span className="stats-pulse" />
        LIVE EARTH DATA
      </div>

      <div className="stats-grid">
        {statCards.map(card => (
          <div key={card.label} className="stat-card" style={{ '--accent': card.color }}>
            <div className="stat-icon">{card.icon}</div>
            <div className="stat-value" style={{ color: card.color }}>
              {card.value != null ? <Counter target={card.value} decimals={card.decimals} /> : '—'}
              {card.suffix && <span className="stat-suffix">{card.suffix}</span>}
            </div>
            <div className="stat-label">{card.label}</div>
          </div>
        ))}
      </div>

      {/* ISS live position */}
      {iss && (
        <div className="iss-bar">
          <span className="iss-icon">🛸</span>
          <span className="iss-info">
            ISS: {Math.abs(iss.lat).toFixed(2)}°{iss.lat>=0?'N':'S'} &nbsp;
            {Math.abs(iss.lng).toFixed(2)}°{iss.lng>=0?'E':'W'} &nbsp;
            · {iss.alt}km alt · {(iss.speed/1000).toFixed(1)}km/s
          </span>
          <span className="iss-live">LIVE</span>
        </div>
      )}

      {/* Weather at current location */}
      {weather && (
        <div className="weather-bar">
          <span>{weatherEmoji(weather.code)}</span>
          <span style={{ color:'#e2e8f0', fontWeight:600 }}>{weather.temp?.toFixed(1)}{weather.unit}</span>
          <span style={{ color:'#94a3b8' }}>💨 {weather.wind?.toFixed(0)} km/h</span>
          <span style={{ color:'#94a3b8' }}>💧 {weather.humidity}%</span>
        </div>
      )}

      {/* Top earthquakes */}
      {quakes.length > 0 && (
        <div className="stats-section">
          <div className="stats-section-title">⚡ STRONGEST QUAKES</div>
          {quakes
            .slice().sort((a,b) => (b.mag||0)-(a.mag||0))
            .slice(0,4)
            .map(q => (
              <div key={q.id} className="quake-row">
                <span className="quake-mag" style={{ color: q.mag>=5?'#fc8181':q.mag>=4?'#f6ad55':'#faf089' }}>
                  M{(q.mag||0).toFixed(1)}
                </span>
                <span className="quake-place">{q.place?.split(',')[0] || 'Unknown'}</span>
                <span className="quake-depth">{q.depth?.toFixed(0)}km</span>
              </div>
            ))}
        </div>
      )}

      {/* Active wildfires */}
      {wildfires?.length > 0 && (
        <div className="stats-section">
          <div className="stats-section-title">🔥 ACTIVE WILDFIRES</div>
          {wildfires.slice(0,4).map(f => (
            <div key={f.id} className="quake-row">
              <span style={{ color:'#ff6600' }}>🔥</span>
              <span className="quake-place">{f.title?.slice(0,35) || 'Wildfire'}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
