import { useState, useEffect, useRef } from 'react'
import { useWorldStore } from '../store/worldStore'
import './TimeControl.css'

const NOW_YEAR = new Date().getFullYear()
const FUTURE_YEARS = [NOW_YEAR, NOW_YEAR+1, 2030, 2035, 2040, 2050, 2075, 2100]

const FUTURE_LABELS = {
  [NOW_YEAR]:   { icon:'📡', label:'Present',   color:'#63b3ed', desc:'Live Earth data' },
  [NOW_YEAR+1]: { icon:'🔭', label:'Near Future', color:'#68d391', desc:'+1 year projection' },
  2030:         { icon:'🌱', label:'2030',        color:'#68d391', desc:'UN climate goals' },
  2035:         { icon:'⚡', label:'2035',        color:'#f6ad55', desc:'EV transition peak' },
  2040:         { icon:'🏙️', label:'2040',        color:'#f6ad55', desc:'Smart cities era' },
  2050:         { icon:'🌊', label:'2050',        color:'#fc8181', desc:'+1.5°C threshold' },
  2075:         { icon:'🤖', label:'2075',        color:'#b794f4', desc:'AI civilization' },
  2100:         { icon:'🌌', label:'2100',        color:'#f6e05e', desc:'End of century' },
}

function getFutureInfo(year) {
  return FUTURE_LABELS[year] || { icon:'🔭', label:`${year}`, color:'#94a3b8', desc:'Projection' }
}

export default function TimeControl() {
  const timeYear  = useWorldStore(s => s.timeYear)
  const setTimeYear = useWorldStore(s => s.setTimeYear)
  const [expanded, setExpanded] = useState(false)
  const [animating, setAnimating] = useState(false)
  const timerRef = useRef(null)

  const info = getFutureInfo(timeYear)
  const isPast = timeYear === NOW_YEAR
  const delta = timeYear - NOW_YEAR

  const travelTo = (year) => {
    setAnimating(true)
    setTimeYear(year)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setAnimating(false), 800)
    setExpanded(false)
  }

  return (
    <div className={`time-control ${animating ? 'time-traveling' : ''}`}>
      {/* Main button */}
      <button className="time-main-btn" onClick={() => setExpanded(e => !e)} style={{ '--acc': info.color }}>
        <span className="time-icon">{info.icon}</span>
        <div className="time-label-wrap">
          <span className="time-year" style={{ color: info.color }}>{timeYear}</span>
          <span className="time-sublabel">{info.label}</span>
        </div>
        {!isPast && <span className="time-future-badge">FUTURE</span>}
        <span className="time-chevron">{expanded ? '▲' : '▼'}</span>
      </button>

      {/* Time travel stats strip */}
      {!isPast && (
        <div className="time-delta-strip" style={{ borderColor: info.color + '55' }}>
          <span style={{ color: info.color }}>+{delta}y</span>
          <span>🌊 +{(delta*0.6).toFixed(0)}cm sea</span>
          <span>🌡️ +{(delta*0.028).toFixed(1)}°C</span>
          <span>👥 {(8.1+delta*0.07).toFixed(1)}B pop</span>
        </div>
      )}

      {/* Expanded time picker */}
      {expanded && (
        <div className="time-picker">
          <div className="time-picker-title">⏱ TIME TRAVEL</div>
          <div className="time-picker-grid">
            {FUTURE_YEARS.map(y => {
              const fi = getFutureInfo(y)
              return (
                <button
                  key={y}
                  className={`time-year-btn ${timeYear === y ? 'selected' : ''}`}
                  style={{ '--yacc': fi.color }}
                  onClick={() => travelTo(y)}
                >
                  <span className="ty-icon">{fi.icon}</span>
                  <span className="ty-year" style={{ color: fi.color }}>{y}</span>
                  <span className="ty-desc">{fi.desc}</span>
                </button>
              )
            })}
          </div>
          <div className="time-picker-note">
            Future years show projected simulation overlays based on current scientific models
          </div>
        </div>
      )}

      {/* Traveling animation */}
      {animating && (
        <div className="time-travel-flash" />
      )}
    </div>
  )
}
