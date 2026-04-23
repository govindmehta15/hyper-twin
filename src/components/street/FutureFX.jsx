import { useEffect, useRef, useState } from 'react'
import './FutureFX.css'

const NOW = new Date().getFullYear()

// How intense effects are (0 = present, 1 = 2100)
function futureIntensity(year) {
  const delta = Math.max(0, year - NOW)
  return Math.min(1, delta / 76)   // 2100 - 2024 = 76 years → full intensity
}

function yearLabel(year) {
  if (year <= NOW + 1) return null
  if (year <= 2030) return { text: 'NEAR FUTURE', color: '#00ffcc' }
  if (year <= 2040) return { text: 'SMART CITY ERA', color: '#00ccff' }
  if (year <= 2050) return { text: 'CLIMATE SHIFT', color: '#ff6b35' }
  if (year <= 2075) return { text: 'AI CIVILIZATION', color: '#cc44ff' }
  return { text: 'END OF CENTURY', color: '#ff44aa' }
}

// ── Particle canvas ────────────────────────────────────────────────────────────
function ParticleCanvas({ intensity, year }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    const resize = () => {
      canvas.width  = canvas.offsetWidth
      canvas.height = canvas.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Particle colours shift with year
    const PALETTES = {
      near:   ['#00ffcc', '#00ccff', '#ffffff', '#88ffee'],
      mid:    ['#00aaff', '#0066ff', '#aa44ff', '#00ffcc'],
      far:    ['#cc44ff', '#ff44aa', '#ff6b35', '#ffaa00'],
      end:    ['#ff44aa', '#ff0066', '#cc00ff', '#ffcc00'],
    }
    const getPalette = () => {
      if (year <= 2035) return PALETTES.near
      if (year <= 2050) return PALETTES.mid
      if (year <= 2075) return PALETTES.far
      return PALETTES.end
    }

    const COUNT = Math.floor(60 + intensity * 140)
    const palette = getPalette()

    const particles = Array.from({ length: COUNT }, () => ({
      x:    Math.random() * canvas.width,
      y:    Math.random() * canvas.height,
      vy:   -(0.3 + Math.random() * 1.2 * intensity),   // float upward
      vx:   (Math.random() - 0.5) * 0.3,
      r:    0.5 + Math.random() * 2.5,
      life: Math.random(),
      maxLife: 0.4 + Math.random() * 0.6,
      color: palette[Math.floor(Math.random() * palette.length)],
      trail: [],
    }))

    // Data stream beams (vertical columns of light)
    const BEAMS = Math.floor(2 + intensity * 6)
    const beams = Array.from({ length: BEAMS }, () => ({
      x:     Math.random() * canvas.width,
      y:     canvas.height * (0.3 + Math.random() * 0.7),
      speed: 1.5 + Math.random() * 3,
      height: 60 + Math.random() * 200,
      width:  1 + Math.random() * 3,
      color: palette[Math.floor(Math.random() * palette.length)],
      alpha: 0.3 + Math.random() * 0.5,
    }))

    let raf
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // ── Data stream beams ────────────────────────────────────────────────────
      beams.forEach(b => {
        b.y -= b.speed
        if (b.y + b.height < 0) {
          b.y = canvas.height + b.height
          b.x = Math.random() * canvas.width
        }
        const grad = ctx.createLinearGradient(b.x, b.y + b.height, b.x, b.y)
        grad.addColorStop(0, 'transparent')
        grad.addColorStop(0.4, b.color + Math.floor(b.alpha * 255).toString(16).padStart(2,'0'))
        grad.addColorStop(1, 'transparent')
        ctx.fillStyle = grad
        ctx.fillRect(b.x - b.width/2, b.y, b.width, b.height)
      })

      // ── Floating particles ───────────────────────────────────────────────────
      particles.forEach(p => {
        p.life += 0.008
        p.x += p.vx
        p.y += p.vy

        if (p.life > p.maxLife || p.y < -10) {
          p.x    = Math.random() * canvas.width
          p.y    = canvas.height * 0.5 + Math.random() * canvas.height * 0.5
          p.life = 0
          p.color = palette[Math.floor(Math.random() * palette.length)]
        }

        const alpha = Math.sin((p.life / p.maxLife) * Math.PI) * 0.9
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = p.color + Math.floor(alpha * 255).toString(16).padStart(2,'0')
        ctx.fill()

        // Glow halo
        if (p.r > 1.5) {
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2)
          ctx.fillStyle = p.color + Math.floor(alpha * 0.15 * 255).toString(16).padStart(2,'0')
          ctx.fill()
        }
      })

      // ── Holographic rings on ground ──────────────────────────────────────────
      if (intensity > 0.3) {
        const cx = canvas.width / 2
        const cy = canvas.height * 0.72   // ground plane horizon
        const t  = Date.now() / 1000
        for (let i = 1; i <= 4; i++) {
          const r   = (80 + i * 55) * intensity
          const rx  = r * 2.8  // ellipse x radius
          const ry  = r * 0.55 // ellipse y radius
          const alpha = (0.25 - i * 0.04) * intensity
          const phase = (t * 0.4 + i * 0.3) % (Math.PI * 2)
          ctx.beginPath()
          ctx.ellipse(cx, cy, rx + Math.sin(phase) * 8, ry + Math.sin(phase) * 3, 0, 0, Math.PI * 2)
          ctx.strokeStyle = palette[0] + Math.floor(alpha * 255).toString(16).padStart(2,'0')
          ctx.lineWidth = 1 + intensity
          ctx.stroke()
        }
      }

      raf = requestAnimationFrame(draw)
    }
    draw()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [intensity, year])

  return <canvas ref={canvasRef} className="fx-canvas" />
}

// ── Holographic grid ───────────────────────────────────────────────────────────
function HoloGrid({ intensity }) {
  if (intensity < 0.05) return null
  return (
    <div className="fx-grid" style={{ opacity: intensity * 0.55 }}>
      <div className="fx-grid-inner" />
    </div>
  )
}

// ── Floating data panels ────────────────────────────────────────────────────────
function DataPanels({ year, intensity }) {
  if (intensity < 0.1) return null
  const panels = [
    { label: 'NEURAL NET', value: `${(intensity * 847).toFixed(0)}T params`, x: 8,  y: 30, color: '#00ffcc' },
    { label: 'QUANTUM OPS', value: `${(intensity * 99.9).toFixed(1)}%`,      x: 80, y: 28, color: '#aa44ff' },
    { label: 'CARBON PPM', value: `${(424 + (year-NOW)*1.2).toFixed(1)}`,    x: 8,  y: 58, color: '#ff6b35' },
    { label: 'POP DENSITY', value: `+${((year-NOW)*7).toFixed(0)}%`,         x: 80, y: 56, color: '#00ccff' },
  ]
  return (
    <>
      {panels.map(p => (
        <div key={p.label} className="fx-panel" style={{ left:`${p.x}%`, top:`${p.y}%`, '--pc': p.color, opacity: intensity * 0.85 }}>
          <div className="fx-panel-label">{p.label}</div>
          <div className="fx-panel-value" style={{ color: p.color }}>{p.value}</div>
        </div>
      ))}
    </>
  )
}

// ── Year transition flash ───────────────────────────────────────────────────────
function TransitionFlash({ year }) {
  const [show, setShow] = useState(false)
  const prevYear = useRef(year)

  useEffect(() => {
    if (year !== prevYear.current) {
      prevYear.current = year
      setShow(true)
      const t = setTimeout(() => setShow(false), 1200)
      return () => clearTimeout(t)
    }
  }, [year])

  if (!show) return null
  return <div className="fx-transition-flash" />
}

// ── Sky color gradient overlay ─────────────────────────────────────────────────
function SkyOverlay({ year, intensity }) {
  if (intensity <= 0) return null
  const gradients = {
    near: 'linear-gradient(to bottom, rgba(5,15,60,0.35) 0%, transparent 60%)',
    mid:  'linear-gradient(to bottom, rgba(20,0,60,0.45) 0%, transparent 60%)',
    far:  'linear-gradient(to bottom, rgba(40,0,80,0.55) 0%, transparent 65%)',
    end:  'linear-gradient(to bottom, rgba(60,0,40,0.55) 0%, transparent 65%)',
  }
  const bg = year <= 2035 ? gradients.near : year <= 2050 ? gradients.mid : year <= 2075 ? gradients.far : gradients.end
  return <div className="fx-sky" style={{ background: bg, opacity: intensity }} />
}

// ── Main export ────────────────────────────────────────────────────────────────
export default function FutureFX({ year }) {
  const intensity = futureIntensity(year)
  const label     = yearLabel(year)
  const isFuture  = year > NOW

  if (!isFuture) return null

  return (
    <div className="future-fx">
      <TransitionFlash year={year} />
      <SkyOverlay year={year} intensity={intensity} />
      <HoloGrid intensity={intensity} />
      <ParticleCanvas intensity={intensity} year={year} />
      <DataPanels year={year} intensity={intensity} />

      {/* Year badge */}
      {label && (
        <div className="fx-era-badge" style={{ '--ec': label.color }}>
          <span className="fx-era-year">{year}</span>
          <span className="fx-era-label">{label.text}</span>
        </div>
      )}

      {/* Neon vignette pulse */}
      <div className="fx-neon-vignette" style={{
        opacity: intensity * 0.6,
        '--vc': year <= 2050 ? '#0044ff' : '#cc00ff',
      }} />

      {/* Glitch overlay (kicks in at high intensity) */}
      {intensity > 0.6 && <div className="fx-glitch" style={{ opacity: (intensity - 0.6) * 0.4 }} />}
    </div>
  )
}
