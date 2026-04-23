import { useEffect, useRef, useState, useCallback } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { StreetCharacterLayer } from './StreetCharacterLayer'
import { useWorldStore } from '../../store/worldStore'
import { sendMove } from '../../hooks/useMultiplayer'
import GameHUD from './GameHUD'
import FutureFX from './FutureFX'
import './StreetWorld.css'

const NOW_YEAR = new Date().getFullYear()

// ── Map style — dark night/futuristic theme ───────────────────────────────────
const MAPTILER_KEY = import.meta.env.VITE_MAPTILER_KEY
const MAP_STYLE_URL = MAPTILER_KEY
  ? `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${MAPTILER_KEY}`
  : 'https://tiles.openfreemap.org/styles/liberty'

const H = ['coalesce', ['get', 'render_height'], ['get', 'height'], 8]
const BASE = ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0]

// ── Layer factories ───────────────────────────────────────────────────────────

// 1. Main building mass — dark concrete/glass body
function makeBuildingBody(src) {
  return {
    id: 'ht-building-body',
    type: 'fill-extrusion',
    source: src, 'source-layer': 'building', minzoom: 14,
    paint: {
      'fill-extrusion-color': [
        'interpolate', ['linear'], H,
        0,   '#0d1117',   // ground — near black
        8,   '#111820',   // low rise — dark concrete
        20,  '#0e1c2a',   // mid — dark blue-grey
        50,  '#091624',   // high rise — deep midnight blue
        100, '#060e1a',   // skyscraper — near-void black
        200, '#040b14',
      ],
      'fill-extrusion-height': H,
      'fill-extrusion-base': BASE,
      'fill-extrusion-opacity': 0.95,
      'fill-extrusion-vertical-gradient': true,
    },
  }
}

// 2. Window glow — warm amber/yellow simulating lit windows
function makeBuildingWindows(src) {
  return {
    id: 'ht-building-windows',
    type: 'fill-extrusion',
    source: src, 'source-layer': 'building', minzoom: 15,
    paint: {
      'fill-extrusion-color': [
        'interpolate', ['linear'], H,
        0,   '#ff9944',
        20,  '#ffcc66',
        60,  '#88ccff',   // upper floors → cooler blue-white office light
        150, '#aaddff',
      ],
      'fill-extrusion-height': H,
      'fill-extrusion-base': BASE,
      'fill-extrusion-opacity': [
        'interpolate', ['linear'], ['zoom'],
        15, 0.08,
        17, 0.14,
        19, 0.18,
      ],
      'fill-extrusion-vertical-gradient': true,
    },
  }
}

// 3. Rooftop edge glow — cyan rim light on skyscrapers
function makeBuildingRoofGlow(src) {
  return {
    id: 'ht-building-roof',
    type: 'fill-extrusion',
    source: src, 'source-layer': 'building', minzoom: 15,
    filter: ['>=', H, 30],
    paint: {
      'fill-extrusion-color': [
        'interpolate', ['linear'], H,
        30,  '#00ccff',
        80,  '#0088ff',
        150, '#aa44ff',   // supertalls → violet crown
      ],
      'fill-extrusion-height': ['+', H, 0.8],
      'fill-extrusion-base': H,
      'fill-extrusion-opacity': [
        'interpolate', ['linear'], ['zoom'], 15, 0.4, 18, 0.7,
      ],
    },
  }
}

// 4. Road glow — wide blurred line underneath road markings
function makeRoadGlow(src) {
  return {
    id: 'ht-road-glow',
    type: 'line',
    source: src, 'source-layer': 'transportation', minzoom: 14,
    filter: ['in', ['get', 'class'], ['literal', ['motorway','trunk','primary','secondary','tertiary','residential']]],
    paint: {
      'line-color': [
        'match', ['get', 'class'],
        'motorway', '#ff6600',
        'trunk',    '#ff6600',
        'primary',  '#0077ff',
        'secondary','#0055cc',
        '#003399',
      ],
      'line-opacity': 0.25,
      'line-width': ['interpolate', ['linear'], ['zoom'], 14, 8, 18, 28],
      'line-blur': 12,
    },
  }
}

// 5. Road surface — bright neon centerline
function makeRoadNeon(src) {
  return {
    id: 'ht-road-neon',
    type: 'line',
    source: src, 'source-layer': 'transportation', minzoom: 15,
    filter: ['in', ['get', 'class'], ['literal', ['primary','secondary','tertiary','residential']]],
    paint: {
      'line-color': '#1a66ff',
      'line-opacity': 0.55,
      'line-width': ['interpolate', ['linear'], ['zoom'], 15, 1, 18, 2.5],
    },
  }
}

// ─── helpers ─────────────────────────────────────────────────────────────────
function throttle(fn, ms) {
  let last = 0
  return (...a) => { const n = Date.now(); if (n - last >= ms) { last = n; fn(...a) } }
}

// Project a point `dist` metres ahead of (lat, lng) in direction `bearingDeg`
function projectAhead(lat, lng, bearingDeg, distM) {
  const R      = 6378137
  const dLat   = (distM / R) * Math.cos((bearingDeg * Math.PI) / 180)
  const dLng   = (distM / (R * Math.cos((lat * Math.PI) / 180))) * Math.sin((bearingDeg * Math.PI) / 180)
  return {
    lat: lat + dLat * (180 / Math.PI),
    lng: lng + dLng * (180 / Math.PI),
  }
}

export default function StreetWorld({ startLat, startLng, onExit }) {
  const containerRef = useRef(null)
  const mapRef       = useRef(null)
  const layerRef     = useRef(null)
  const keysRef      = useRef(new Set())
  const stateRef     = useRef({
    lat: startLat, lng: startLng,
    bearing: 0,
    pitch: 68,        // high pitch = looking forward, ground visible
    zoom: 18.8,
    camOffsetM: 12,   // how many metres the camera lags behind character
    action: 'idle',
    pointerLocked: false,
  })
  const lastRef     = useRef(null)
  const rafRef      = useRef(null)
  const geocodeRef  = useRef(null)

  const [locked,  setLocked]  = useState(false)
  const [bearing, setBearing] = useState(0)
  const [speed,   setSpeed]   = useState('idle')
  const [address, setAddress] = useState('')
  const [zoom,    setZoom]    = useState(18.8)

  const self     = useWorldStore(s => s.self)
  const players  = useWorldStore(s => s.players)
  const speaking = useWorldStore(s => s.speaking)
  const timeYear = useWorldStore(s => s.timeYear) ?? NOW_YEAR

  const reverseGeocode = useCallback((lat, lng) => {
    clearTimeout(geocodeRef.current)
    geocodeRef.current = setTimeout(async () => {
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&format=json`,
          { headers: { 'Accept-Language': 'en' } }
        )
        const d = await r.json()
        const a = d.address || {}
        setAddress(
          [a.road || a.pedestrian || a.footway,
           a.suburb || a.neighbourhood,
           a.city || a.town || a.village || a.county]
          .filter(Boolean).slice(0, 2).join(', ')
        )
      } catch {}
    }, 2000)
  }, [])

  // ── Map init ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const s   = stateRef.current
    const map = new maplibregl.Map({
      container: containerRef.current,
      style:     MAP_STYLE_URL,
      center:    [startLng, startLat],
      zoom:      s.zoom,
      pitch:     s.pitch,
      bearing:   s.bearing,
      antialias: true,
      maxZoom:   20,
    })
    mapRef.current = map

    map.on('load', () => {
      const styleLayers = map.getStyle().layers

      // ── Detect vector sources ─────────────────────────────────────────────────
      let buildingSource = null, roadSource = null
      for (const l of styleLayers) {
        if (l['source-layer'] === 'building' && l.source) buildingSource = l.source
        if (l['source-layer'] === 'transportation' && l.source) roadSource = l.source
      }

      // ── Remove flat building layers ───────────────────────────────────────────
      for (const l of styleLayers) {
        if (l['source-layer'] === 'building' || l.id.toLowerCase().includes('building')) {
          try { map.removeLayer(l.id) } catch {}
        }
      }

      // ── Inject futuristic lighting layers (order matters — back to front) ─────
      const tryAdd = (layer) => { try { map.addLayer(layer) } catch(e) { console.warn(layer.id, e.message) } }

      if (roadSource) {
        tryAdd(makeRoadGlow(roadSource))    // wide blurred glow under roads
        tryAdd(makeRoadNeon(roadSource))    // bright neon centerlines
      }
      if (buildingSource) {
        tryAdd(makeBuildingBody(buildingSource))       // dark mass
        tryAdd(makeBuildingWindows(buildingSource))    // warm window glow
        tryAdd(makeBuildingRoofGlow(buildingSource))   // cyan/violet roof rim
        console.log('✓ Futuristic buildings from source:', buildingSource)
      }

      // ── Three.js character layer (renders on top) ─────────────────────────────
      const layer = new StreetCharacterLayer('chars')
      layerRef.current = layer
      map.addLayer(layer)

      layer.spawnNPCsAround(startLat, startLng)
      reverseGeocode(startLat, startLng)
    })

    const canvas = map.getCanvas()

    // ── Pointer lock ──────────────────────────────────────────────────────────
    const onPLChange = () => {
      const isLocked = document.pointerLockElement === canvas
      s.pointerLocked = isLocked
      setLocked(isLocked)
    }
    document.addEventListener('pointerlockchange', onPLChange)
    canvas.addEventListener('click', () => {
      if (!s.pointerLocked) canvas.requestPointerLock()
    })

    // ── Mouse look ────────────────────────────────────────────────────────────
    const SENS = 0.20
    const onMouseMove = (e) => {
      if (!s.pointerLocked) return
      s.bearing = ((s.bearing + e.movementX * SENS) + 360) % 360
      s.pitch   = Math.max(40, Math.min(78, s.pitch - e.movementY * SENS * 0.5))
      setBearing(s.bearing)

      // Update map view for third-person: center is slightly ahead of player
      const ahead = projectAhead(s.lat, s.lng, s.bearing, s.camOffsetM * 0.8)
      map.setBearing(s.bearing)
      map.setPitch(s.pitch)
      map.setCenter([ahead.lng, ahead.lat])
    }
    document.addEventListener('mousemove', onMouseMove)

    // ── Scroll zoom ───────────────────────────────────────────────────────────
    const onWheel = (e) => {
      e.preventDefault()
      s.zoom = Math.max(16.5, Math.min(20.5, s.zoom + (e.deltaY > 0 ? -0.35 : 0.35)))
      // Also change cam offset (zoom in = closer behind player)
      s.camOffsetM = Math.max(3, Math.min(30, s.camOffsetM - (e.deltaY > 0 ? -1.5 : 1.5)))
      map.setZoom(s.zoom)
      setZoom(s.zoom)
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })

    // ── Keyboard ──────────────────────────────────────────────────────────────
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase()
      if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '].includes(k)) {
        keysRef.current.add(k); e.preventDefault()
      }
      if (k === 'escape') {
        if (document.pointerLockElement) { document.exitPointerLock(); return }
        onExit()
      }
    }
    const onKeyUp = (e) => keysRef.current.delete(e.key.toLowerCase())
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup',   onKeyUp)

    // ── Walk loop ─────────────────────────────────────────────────────────────
    const WALK_SPD   = 0.0000045   // ~5 km/h in degrees/ms
    const SPRINT_SPD = 0.0000145   // ~16 km/h

    const emitMove = throttle((lat, lng, brng, action) => {
      sendMove(lat, lng, action, brng)
      reverseGeocode(lat, lng)
    }, 100)

    const tick = () => {
      rafRef.current = requestAnimationFrame(tick)
      const now = performance.now()
      const dt  = Math.min(now - (lastRef.current || now), 60)
      lastRef.current = now

      const keys   = keysRef.current
      const sprint = keys.has('shift')
      const spd    = sprint ? SPRINT_SPD : WALK_SPD
      let dx = 0, dz = 0

      if (keys.has('w') || keys.has('arrowup'))    dz -= 1
      if (keys.has('s') || keys.has('arrowdown'))  dz += 1
      if (keys.has('a') || keys.has('arrowleft'))  dx -= 1
      if (keys.has('d') || keys.has('arrowright')) dx += 1

      let action = 'idle'
      if (dx !== 0 || dz !== 0) {
        const len  = Math.sqrt(dx * dx + dz * dz)
        dx /= len; dz /= len
        const bRad = (s.bearing * Math.PI) / 180
        // Move character position
        s.lng = ((s.lng + (Math.sin(bRad) * (-dz) + Math.cos(bRad) * dx) * spd * dt + 180) % 360) - 180
        s.lat = Math.max(-85, Math.min(85, s.lat + (Math.cos(bRad) * (-dz) - Math.sin(bRad) * dx) * spd * dt))
        action = sprint ? 'running' : 'walking'

        // THIRD-PERSON: center map slightly ahead of character
        const ahead = projectAhead(s.lat, s.lng, s.bearing, s.camOffsetM * 0.8)
        map.setCenter([ahead.lng, ahead.lat])
        map.setBearing(s.bearing)

        emitMove(s.lat, s.lng, s.bearing, action)
      }
      s.action = action
      setSpeed(action)

      // Update Three.js character layer
      layerRef.current?.updateSelf(s.lat, s.lng, s.bearing, action, self?.color)
    }
    tick()

    return () => {
      cancelAnimationFrame(rafRef.current)
      document.removeEventListener('pointerlockchange', onPLChange)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup',   onKeyUp)
      canvas.removeEventListener('wheel', onWheel)
      clearTimeout(geocodeRef.current)
      map.remove()
    }
  }, [startLat, startLng])

  // ── Sync other players ─────────────────────────────────────────────────────
  useEffect(() => {
    layerRef.current?.updatePlayers(Object.values(players), self?.id)
  }, [players, self?.id])

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    for (const [id, data] of Object.entries(speaking)) {
      if (data.until > Date.now()) {
        const p = players[id]
        layer.setSpeaking(id, data.text, p?.color || '#63b3ed')
      }
    }
  }, [speaking])

  // ── Future year: shift building / road paint properties ───────────────────
  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.isStyleLoaded()) return
    const isFuture = timeYear > NOW_YEAR
    const t = Math.min(1, Math.max(0, (timeYear - NOW_YEAR) / 76))

    const set = (id, prop, val) => { try { map.setPaintProperty(id, prop, val) } catch {} }

    if (isFuture) {
      // Building body → dark purple-blue shift
      const bodyColor = t < 0.4
        ? '#0d0f22'
        : t < 0.7 ? '#0b0a1e' : '#100818'
      set('ht-building-body', 'fill-extrusion-color', [
        'interpolate', ['linear'], H,
        0, bodyColor,
        50, t < 0.5 ? '#0a0a1c' : '#0f0520',
        150, t < 0.7 ? '#080616' : '#0c0218',
      ])
      // Windows → cyan/purple neon
      const winColor = t < 0.4 ? '#00ffcc' : t < 0.7 ? '#aa44ff' : '#ff44aa'
      set('ht-building-windows', 'fill-extrusion-color', [
        'interpolate', ['linear'], H,
        0, winColor,
        60, t < 0.5 ? '#00ccff' : '#cc44ff',
        150, '#ffffff',
      ])
      set('ht-building-windows', 'fill-extrusion-opacity', [
        'interpolate', ['linear'], ['zoom'],
        15, 0.12 + t * 0.18,
        17, 0.22 + t * 0.22,
        19, 0.30 + t * 0.25,
      ])
      // Roof glow → more vivid
      const roofColor = t < 0.5 ? '#00ffcc' : t < 0.75 ? '#cc44ff' : '#ff44aa'
      set('ht-building-roof', 'fill-extrusion-color', [
        'interpolate', ['linear'], H,
        30, roofColor,
        80, t < 0.5 ? '#0088ff' : '#aa00ff',
        150, '#ff44aa',
      ])
      set('ht-building-roof', 'fill-extrusion-opacity', [
        'interpolate', ['linear'], ['zoom'], 15, 0.5 + t * 0.3, 18, 0.85,
      ])
      // Road glow → teal/magenta
      set('ht-road-glow', 'line-color', [
        'match', ['get', 'class'],
        'motorway', t < 0.5 ? '#00ffaa' : '#ff00cc',
        'trunk',    t < 0.5 ? '#00ffaa' : '#ff00cc',
        'primary',  '#00ccff',
        'secondary','#aa44ff',
        '#6600ff',
      ])
      set('ht-road-glow', 'line-opacity', 0.35 + t * 0.2)
      set('ht-road-neon', 'line-color', t < 0.5 ? '#00ffcc' : '#cc44ff')
      set('ht-road-neon', 'line-opacity', 0.7 + t * 0.2)
    } else {
      // Reset to present-day defaults
      set('ht-building-body', 'fill-extrusion-color', [
        'interpolate', ['linear'], H,
        0, '#0d1117', 8, '#111820', 20, '#0e1c2a', 50, '#091624', 100, '#060e1a', 200, '#040b14',
      ])
      set('ht-building-windows', 'fill-extrusion-color', [
        'interpolate', ['linear'], H,
        0, '#ff9944', 20, '#ffcc66', 60, '#88ccff', 150, '#aaddff',
      ])
      set('ht-building-windows', 'fill-extrusion-opacity', [
        'interpolate', ['linear'], ['zoom'], 15, 0.08, 17, 0.14, 19, 0.18,
      ])
      set('ht-building-roof', 'fill-extrusion-color', [
        'interpolate', ['linear'], H, 30, '#00ccff', 80, '#0088ff', 150, '#aa44ff',
      ])
      set('ht-building-roof', 'fill-extrusion-opacity', [
        'interpolate', ['linear'], ['zoom'], 15, 0.4, 18, 0.7,
      ])
      set('ht-road-glow', 'line-color', [
        'match', ['get', 'class'],
        'motorway', '#ff6600', 'trunk', '#ff6600', 'primary', '#0077ff', 'secondary', '#0055cc', '#003399',
      ])
      set('ht-road-glow', 'line-opacity', 0.25)
      set('ht-road-neon', 'line-color', '#1a66ff')
      set('ht-road-neon', 'line-opacity', 0.55)
    }
  }, [timeYear])

  const handleZoomChange = useCallback((z) => {
    const clamped = Math.max(16.5, Math.min(20.5, z))
    stateRef.current.zoom = clamped
    mapRef.current?.setZoom(clamped)
    setZoom(clamped)
  }, [])

  return (
    <div className="street-world">
      {/* Real-world map canvas */}
      <div ref={containerRef} className="street-map" />

      {/* Ambient city glow — bottom horizon bloom */}
      <div className="street-ambient-glow" />
      {/* Ground fog layer */}
      <div className="street-ground-fog" />

      {/* Future year visual effects overlay */}
      <FutureFX year={timeYear} />

      {/* Game HUD */}
      <GameHUD
        bearing={bearing}
        speed={speed}
        address={address}
        zoom={zoom}
        onZoomChange={handleZoomChange}
      />

      <div className="street-attr">
        © <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> &nbsp;|&nbsp;
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors
      </div>

      {/* Click-to-lock overlay */}
      {!locked && (
        <div className="street-lock-overlay" onClick={() => mapRef.current?.getCanvas().requestPointerLock()}>
          <div className="street-lock-card">
            <div className="street-lock-icon">🎮</div>
            <div className="street-lock-title">STREET MODE</div>
            <div className="street-lock-sub">Click anywhere to lock cursor and walk</div>
            <div className="street-lock-controls">
              <div><kbd>W A S D</kbd> Walk</div>
              <div><kbd>Shift</kbd> Sprint</div>
              <div><kbd>Mouse</kbd> Look around</div>
              <div><kbd>Scroll</kbd> Zoom in / out</div>
              <div><kbd>Esc</kbd> Unlock / Exit</div>
            </div>
          </div>
        </div>
      )}

      {/* Exit */}
      <button className="street-exit-btn" onClick={onExit}>🌍 Globe View</button>

      {/* Crosshair */}
      {locked && (
        <div className="street-crosshair">
          <div className="ch-h" /><div className="ch-v" />
          <div className="ch-dot" />
        </div>
      )}
    </div>
  )
}
