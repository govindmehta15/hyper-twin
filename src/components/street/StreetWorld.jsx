import { useEffect, useRef, useState, useCallback } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { StreetCharacterLayer } from './StreetCharacterLayer'
import { useWorldStore } from '../../store/worldStore'
import { sendMove } from '../../hooks/useMultiplayer'
import GameHUD from './GameHUD'
import FutureFX from './FutureFX'
import { getAllBillboards } from '../../data/billboards'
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

// 1. Building Base - Dark metal/carbon fiber body
function makeBuildingBody(src) {
  return {
    id: 'ht-building-body',
    type: 'fill-extrusion',
    source: src, 'source-layer': 'building', minzoom: 14,
    paint: {
      'fill-extrusion-color': [
        'interpolate', ['linear'], H,
        0, '#001a2c',   // obsidian base
        40, '#090214',   // refractive core
        150, '#12011c',   // titan peak
      ],
      'fill-extrusion-height': H,
      'fill-extrusion-base': BASE,
      'fill-extrusion-opacity': [
        'interpolate', ['linear'], ['zoom'],
        14, 0.45,
        18, 0.82
      ],
      'fill-extrusion-vertical-gradient': true,
    },
  }
}

// 1b. Foundational Base Glow - The energy pad of the structure
function makeBuildingBaseGlow(src) {
  return {
    id: 'ht-building-base-glow',
    type: 'fill-extrusion',
    source: src, 'source-layer': 'building', minzoom: 15,
    paint: {
      'fill-extrusion-color': [
        'interpolate', ['linear'], H,
        0, '#00f0ff',   // residential → cyan base
        50, '#ff00ea5e',   // tall → magenta base
        150, '#ffff00',   // titanic → gold base
      ],
      'fill-extrusion-height': ['+', BASE, 0.6],
      'fill-extrusion-base': BASE,
      'fill-extrusion-opacity': 0.85,
    },
  }
}

// 1c. Structural "Ribs" - Height-aware light ribs
function makeBuildingRibs(src) {
  return {
    id: 'ht-building-ribs',
    type: 'fill-extrusion',
    source: src, 'source-layer': 'building', minzoom: 16,
    paint: {
      'fill-extrusion-color': [
        'interpolate', ['linear'], H,
        0, '#00ffea',
        40, '#ae00ff',
        150, '#ff9900',
      ],
      'fill-extrusion-height': ['*', ['floor', ['/', H, 12]], 12.1],
      'fill-extrusion-base': ['*', ['floor', ['/', H, 12]], 12],
      'fill-extrusion-opacity': 0.8,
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
        0, '#ff9944',
        2, '#ff9944',
        5, '#ff9944',
        7, '#ff9944',
        10, '#ff9944',
        15, '#ff9944',
        20, '#ffcc66',
        30, '#ffcc66',
        40, '#ffcc66',
        50, '#ffcc66',
        60, '#88ccff',   // upper floors → cooler blue-white office light
        70, '#88ccff',
        80, '#88ccff',
        90, '#88ccff',
        100, '#88ccff',
        110, '#88ccff',
        120, '#88ccff',
        130, '#88ccff',
        140, '#88ccff',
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
        0, '#00ffe1',   // small shops → glowing teal
        8, '#00d4ff',   // residential → electric azure
        25, '#7000ff',   // mid-rise → deep violet
        60, '#ff00ea',   // skyscrapers → hot magenta
        120, '#00ffff',   // supertalls → bright cyber-cyan
        250, '#ffffff',   // megastructures → pure aether white
      ],
      'fill-extrusion-height': ['+', H, 1.2],
      'fill-extrusion-base': H,
      'fill-extrusion-opacity': [
        'interpolate', ['linear'], ['zoom'],
        15, 0.55,
        18, 0.95
      ],
    },
  }
}

// 4. Road Core - The actual asphalt / energy bed
function makeRoadGlow(src) {
  return {
    id: 'ht-road-glow',
    type: 'line',
    source: src, 'source-layer': 'transportation', minzoom: 14,
    filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'pedestrian', 'track', 'footway', 'cycleway', 'path', 'bridleway', 'steps', 'pier']]],
    paint: {
      'line-color': [
        'match', ['get', 'class'],
        'motorway', '#00ffee',
        'trunk', '#00ffee',
        'primary', '#009dff',
        'secondary', '#bd00ff',
        'tertiary', '#ff00d9',
        'residential', '#8c00ff',
        'service', '#ff6600',   // service → orange glow
        'track', '#00ff00',   // track → toxic green
        'pedestrian', '#00ffa2',
        'cycleway', '#ffff00',   // cycle → yellow glow
        'path', '#00ffff',
        'steps', '#ffffff',   // steps → white neon
        'pier', '#00ccff',
        '#6366f1',
      ],
      'line-opacity': [
        'interpolate', ['linear'], ['zoom'],
        14, 0.08,   // Minimal glow when high
        16, 0.35,
        18, 0.65    // High-fidelity glow when near
      ],
      'line-width': ['interpolate', ['linear'], ['zoom'], 14, 4, 16, 12, 18, 48],
      'line-blur': [
        'interpolate', ['linear'], ['zoom'],
        14, 1,      // Sharper when out
        16, 8,
        18, 22
      ],
    },
  }
}

// 5. Road Data Conduits - Pulsing double lines
function makeRoadNeon(src) {
  return {
    id: 'ht-road-neon',
    type: 'line',
    source: src, 'source-layer': 'transportation', minzoom: 15,
    filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'motorway', 'trunk', 'residential', 'pedestrian', 'cycleway', 'path']]],
    paint: {
      'line-color': [
        'match', ['get', 'class'],
        'motorway', '#ffffff',
        'primary', '#00f3ff',
        'secondary', '#ff00d9',
        'cycleway', '#ffff00',
        '#00ffa2'
      ],
      'line-opacity': [
        'interpolate', ['linear'], ['zoom'],
        15, 0.1,
        18, 0.8
      ],
      'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.6, 18, 1.8],
      'line-dasharray': [1.5, 3],
    },
  }
}

const SPEED_LEVEL_NAMES = ['crawl', 'walk', 'jog', 'run', 'sprint', 'turbo', 'hyper']

// ─── helpers ─────────────────────────────────────────────────────────────────
function throttle(fn, ms) {
  let last = 0
  return (...a) => { const n = Date.now(); if (n - last >= ms) { last = n; fn(...a) } }
}

// Project a point `dist` metres ahead of (lat, lng) in direction `bearingDeg`
function projectAhead(lat, lng, bearingDeg, distM) {
  const R = 6378137
  const dLat = (distM / R) * Math.cos((bearingDeg * Math.PI) / 180)
  const dLng = (distM / (R * Math.cos((lat * Math.PI) / 180))) * Math.sin((bearingDeg * Math.PI) / 180)
  return {
    lat: lat + dLat * (180 / Math.PI),
    lng: lng + dLng * (180 / Math.PI),
  }
}

export default function StreetWorld({ startLat, startLng, onExit }) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const keysRef = useRef(new Set())
  const stateRef = useRef({
    lat: startLat, lng: startLng,
    bearing: 0,
    pitch: 68,        // high pitch = looking forward, ground visible
    targetPitch: 68,
    zoom: 18.8,
    targetZoom: 18.8,
    cameraMode: 'third-person',
    speedMode: 'jog',
    speedLevel: 2,     // index into SPEED_LEVELS (0=crawl … 6=hyper)
    camOffsetM: 12,   // how many metres the camera lags behind character
    action: 'idle',
    pointerLocked: false,
  })
  const lastRef = useRef(null)
  const rafRef = useRef(null)
  const geocodeRef = useRef(null)

  const [locked, setLocked] = useState(false)
  const [bearing, setBearing] = useState(0)
  const [speed, setSpeed] = useState('idle')
  const [address, setAddress] = useState('')
  const [zoom, setZoom] = useState(18.8)
  const [cameraMode, setCameraMode] = useState('third-person')
  const [speedMode, setSpeedMode] = useState('jog')
  const [speedLevel, setSpeedLevel] = useState(2)
  const [isGpsSynced, setGpsSynced] = useState(false)
  const [isMobile, setIsMobile] = useState('ontouchstart' in window)
  const [joy, setJoy] = useState({ x: 0, y: 0, active: false })
  const [coords, setCoords] = useState({ lat: startLat, lng: startLng })

  const self = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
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
      } catch { }
    }, 2000)
  }, [])

  // ── Map init ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const s = stateRef.current
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE_URL,
      center: [startLng, startLat],
      zoom: s.zoom,
      pitch: s.pitch,
      bearing: s.bearing,
      antialias: true,
      maxZoom: 28,
      maxPitch: 85,
      maxTileCacheSize: 200,
      localIdeographFontFamily: "'Segoe UI', sans-serif"
    })
    mapRef.current = map

    map.on('load', () => {
      // ── Fallback for missing imagery (MapTiler sprites sometimes miss icons) ──
      map.on('styleimagemissing', (e) => {
        const id = e.id
        // Provide a "Technical Data Node" as fallback (minimalist glowing cross)
        const size = 64
        const data = new Uint8Array(size * size * 4)
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const idx = (y * size + x) * 4
            // Create a small crosshair pattern
            const isCross = (Math.abs(x - size / 2) < 4 && Math.abs(y - size / 2) < 14) ||
              (Math.abs(y - size / 2) < 4 && Math.abs(x - size / 2) < 14)
            const val = isCross ? 255 : 0
            data[idx] = data[idx + 1] = data[idx + 2] = val
            data[idx + 3] = val
          }
        }
        // Use sdf: true to prevent "Cannot mix SDF and non-SDF" errors
        map.addImage(id, { width: size, height: size, data }, { sdf: true })
      })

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
          try { map.removeLayer(l.id) } catch { }
        }
      }

      // ── Inject futuristic lighting layers (order matters — back to front) ─────
      const tryAdd = (layer) => { try { map.addLayer(layer) } catch (e) { console.warn(layer.id, e.message) } }

      if (roadSource) {
        tryAdd(makeRoadGlow(roadSource))
        tryAdd(makeRoadNeon(roadSource))
      }
      // ── Sky Layer ──
      tryAdd({
        id: 'ht-sky',
        type: 'sky',
        paint: {
          'sky-type': 'atmosphere',
          'sky-atmosphere-sun': [0.0, 90.0],
          'sky-atmosphere-sun-intensity': 15
        }
      })
      if (buildingSource) {
        tryAdd(makeBuildingBody(buildingSource))
        tryAdd(makeBuildingBaseGlow(buildingSource))   // New energy pad
        tryAdd(makeBuildingRibs(buildingSource))
        tryAdd(makeBuildingWindows(buildingSource))
        tryAdd(makeBuildingRoofGlow(buildingSource))
        console.log('✓ Futuristic buildings from source:', buildingSource)
      }

      // ── Three.js character layer (renders on top) ─────────────────────────────
      const layer = new StreetCharacterLayer('chars', startLat, startLng)
      layerRef.current = layer
      map.addLayer(layer)

      layer.spawnNPCsAround(startLat, startLng)

      // Spawn tower at player start
      layer.addWorldObject('ht-spawn-tower', startLat + 0.001, startLng + 0.0005, 'tower', {
        headline: 'HYPERTWIN NODE', subline: 'SPAWN POINT · SYNC ACTIVE',
        color: '#7c3aed', accent: '#00e5ff', brand: 'HYPERTWIN', tech: true,
      })

      // Proximity billboard system — full pool registered, initial load triggered
      layer.setBillboardPool(getAllBillboards())
      layer.updateBillboardProximity(startLat, startLng)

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
      s.pitch = Math.max(40, Math.min(78, s.pitch - e.movementY * SENS * 0.5))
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
      const d = e.deltaY * (e.deltaMode === 1 ? 40 : 1)
      s.targetZoom = Math.max(10, Math.min(28, s.targetZoom - d * 0.002))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })

    // ── Keyboard ──────────────────────────────────────────────────────────────
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase()
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' ', 'q', 'e', 'z', 'g', 'h'].includes(k)) {
        keysRef.current.add(k); e.preventDefault()
      }
      if (k === 'c') {
        const modes = ['third-person', 'first-person', 'orbital', 'cinematic-back', 'back-cam']
        s.cameraMode = modes[(modes.indexOf(s.cameraMode) + 1) % modes.length]
        setCameraMode(s.cameraMode)
      }
      if (k === 'b') {
        s.cameraMode = s.cameraMode === 'back-cam' ? 'third-person' : 'back-cam'
        setCameraMode(s.cameraMode)
      }
      if (k === 'v') {
        const speeds = ['walk', 'jog', 'sprint']
        s.speedMode = speeds[(speeds.indexOf(s.speedMode) + 1) % speeds.length]
        setSpeedMode(s.speedMode)
      }
      if (k === 'g') {
        s.speedLevel = Math.max(0, (s.speedLevel ?? 2) - 1)
        setSpeedLevel(s.speedLevel)
      }
      if (k === 'h') {
        s.speedLevel = Math.min(6, (s.speedLevel ?? 2) + 1)
        setSpeedLevel(s.speedLevel)
      }
      if (k === 'z') {
        s.targetZoom = 18.8
      }
      if (k === 'escape') {
        if (document.pointerLockElement) { document.exitPointerLock(); return }
        onExit()
      }
    }
    const onKeyUp = (e) => keysRef.current.delete(e.key.toLowerCase())
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)

    // ── Mobile Touch Events ───────────────────────────────────────────────────
    const touchState = { startX: 0, startY: 0, lastX: 0, lastY: 0 }
    const onTouchStart = (e) => {
      const t = e.touches[0]
      touchState.startX = t.clientX; touchState.startY = t.clientY
      touchState.lastX = t.clientX; touchState.lastY = t.clientY
      // If bottom half, activate joystick
      if (t.clientY > window.innerHeight * 0.6) {
        setJoy({ x: 0, y: 0, active: true })
      }
    }
    const onTouchMove = (e) => {
      const t = e.touches[0]
      const dx = t.clientX - touchState.lastX
      const dy = t.clientY - touchState.lastY
      touchState.lastX = t.clientX; touchState.lastY = t.clientY

      if (joy.active) {
        const jx = Math.max(-1, Math.min(1, (t.clientX - touchState.startX) / 60))
        const jy = Math.max(-1, Math.min(1, (t.clientY - touchState.startY) / 60))
        setJoy({ x: jx, y: jy, active: true })
      } else {
        // Camera rotation
        s.bearing = ((s.bearing + dx * 0.4) + 360) % 360
        s.pitch = Math.max(40, Math.min(78, s.pitch - dy * 0.2))
        setBearing(s.bearing)
        map.setBearing(s.bearing); map.setPitch(s.pitch)
      }
    }
    const onTouchEnd = () => setJoy({ x: 0, y: 0, active: false })

    canvas.addEventListener('touchstart', onTouchStart)
    canvas.addEventListener('touchmove', onTouchMove)
    canvas.addEventListener('touchend', onTouchEnd)

    // ── Walk loop ─────────────────────────────────────────────────────────────
    const SPEED_LEVELS = [0.0000012, 0.0000025, 0.0000065, 0.0000120, 0.0000165, 0.0000320, 0.0000600]

    const emitMove = throttle((lat, lng, brng, action) => {
      sendMove(lat, lng, action, brng)
      reverseGeocode(lat, lng)
      setCoords({ lat, lng })
    }, 100)

    const tick = () => {
      rafRef.current = requestAnimationFrame(tick)
      const now = performance.now()
      const dt = Math.min(now - (lastRef.current || now), 60)
      lastRef.current = now

      const keys = keysRef.current
      const isSprinting = keys.has('shift')
      const curSpd = isSprinting
        ? Math.max(SPEED_LEVELS[s.speedLevel ?? 2], SPEED_LEVELS[4])
        : SPEED_LEVELS[s.speedLevel ?? 2]

      let dx = 0, dz = 0
      if (keys.has('w') || keys.has('arrowup')) dz -= 1
      if (keys.has('s') || keys.has('arrowdown')) dz += 1
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1
      if (keys.has('d') || keys.has('arrowright')) dx += 1

      // Vertical Look Control (Look up towards sky / down towards roads)
      if (keys.has('q')) s.pitch = Math.min(85, s.pitch + 1.2)
      if (keys.has('e')) s.pitch = Math.max(0, s.pitch - 1.2)

      // Smooth Zoom Lerp
      const currentZoom = map.getZoom()
      if (Math.abs(currentZoom - s.targetZoom) > 0.001) {
        const newZoom = currentZoom + (s.targetZoom - currentZoom) * 0.1
        map.setZoom(newZoom)
        setZoom(newZoom)
      }

      let action = 'idle'
      if (dx !== 0 || dz !== 0 || joy.active) {
        if (joy.active) { dx = joy.x; dz = joy.y }
        const len = Math.sqrt(dx * dx + dz * dz) || 1
        dx /= len; dz /= len
        const bRad = (s.bearing * Math.PI) / 180
        const moveDist = isGpsSynced ? 0 : curSpd * dt

        if (!isGpsSynced) {
          s.lng = ((s.lng + (Math.sin(bRad) * (-dz) + Math.cos(bRad) * dx) * moveDist + 180) % 360) - 180
          s.lat = Math.max(-85, Math.min(85, s.lat + (Math.cos(bRad) * (-dz) - Math.sin(bRad) * dx) * moveDist))
        }
        action = isSprinting ? 'running' : 'walking'

        // Mode-aware Camera Update
        let lookAheadDist = s.camOffsetM * 0.8
        let targetPitch = s.pitch
        let camBearingOffset = 0   // 0 = forward, 180 = look from behind

        if (s.cameraMode === 'orbital') {
          lookAheadDist = 0; targetPitch = 85
        } else if (s.cameraMode === 'first-person') {
          lookAheadDist = 0; targetPitch = s.pitch
        } else if (s.cameraMode === 'cinematic-back') {
          lookAheadDist = 45; targetPitch = Math.max(30, s.pitch)
        } else if (s.cameraMode === 'back-cam') {
          // Camera sits behind the character — shift center backward so character appears ahead
          lookAheadDist = 28; camBearingOffset = 180; targetPitch = Math.max(50, s.pitch)
        }

        const camPos = projectAhead(s.lat, s.lng, s.bearing + camBearingOffset, lookAheadDist)

        map.jumpTo({
          center: [camPos.lng, camPos.lat],
          bearing: s.bearing,
          pitch: targetPitch,
          essential: true
        })

        emitMove(s.lat, s.lng, s.bearing, action)
      }
      s.action = action
      setSpeed(action)

      // Update Three.js character layer
      layerRef.current?.updateSelf(s.lat, s.lng, s.bearing, action, self?.color)
      layerRef.current?.updateBillboardProximity(s.lat, s.lng)
    }
    tick()

    return () => {
      cancelAnimationFrame(rafRef.current)
      document.removeEventListener('pointerlockchange', onPLChange)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('touchstart', onTouchStart)
      canvas.removeEventListener('touchmove', onTouchMove)
      canvas.removeEventListener('touchend', onTouchEnd)
      clearTimeout(geocodeRef.current)
      map.remove()
    }
  }, [startLat, startLng, isGpsSynced, joy.active])

  // ── GPS Sync Loop ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isGpsSynced) return
    const watchId = navigator.geolocation.watchPosition((pos) => {
      const { latitude, longitude } = pos.coords
      stateRef.current.lat = latitude
      stateRef.current.lng = longitude
      mapRef.current?.setCenter([longitude, latitude])
    }, console.error, { enableHighAccuracy: true })
    return () => navigator.geolocation.clearWatch(watchId)
  }, [isGpsSynced])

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

    const set = (id, prop, val) => { try { map.setPaintProperty(id, prop, val) } catch { } }

    if (isFuture) {
      // Crystal building body → deep cyan-to-purple shift
      set('ht-building-body', 'fill-extrusion-color', [
        'interpolate', ['linear'], H,
        0, '#d41695ff',
        5, '#d41695ff',
        10, '#d41695ff',
        20, '#d41695ff',
        25, '#3cd5d092',
        30, '#392fc992',
        40, '#3cd5d092',
        50, '#1cab5392',
        60, '#1cab5392',
        75, '#af26e0ff',
        150, '#af26e0ff',
      ])
      set('ht-building-body', 'fill-extrusion-opacity', [
        'interpolate', ['linear'], ['zoom'],
        15, 0.45,
        18, 0.75
      ])
      // Windows → crystal highlight
      const winColor = t < 0.5 ? '#00f2ff' : '#cc00ff'
      set('ht-building-windows', 'fill-extrusion-color', winColor)
      set('ht-building-windows', 'fill-extrusion-opacity', 0.45)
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
        'trunk', t < 0.5 ? '#00ffaa' : '#ff00cc',
        'primary', '#00ccff',
        'secondary', '#aa44ff',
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
      <div className="street-bloom-overlay" />

      <GameHUD
        bearing={bearing}
        speed={speed}
        address={address}
        zoom={zoom}
        onZoomChange={handleZoomChange}
        coords={coords}
        isGpsSynced={isGpsSynced}
        onGpsToggle={() => setGpsSynced(!isGpsSynced)}
      />

      {isMobile && joy.active && (
        <div className="mobile-joystick">
          <div className="joy-base">
            <div className="joy-stick" style={{ transform: `translate(${joy.x * 40}px, ${joy.y * 40}px)` }} />
          </div>
        </div>
      )}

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
              <div><kbd>W A S D</kbd> Move</div>
              <div><kbd>G</kbd> Slower &nbsp; <kbd>H</kbd> Faster</div>
              <div><kbd>Shift</kbd> Boost sprint</div>
              <div><kbd>B</kbd> Back-cam view</div>
              <div><kbd>C</kbd> Cycle camera mode</div>
              <div><kbd>Mouse</kbd> Look around</div>
              <div><kbd>Scroll</kbd> Zoom in / out</div>
              <div><kbd>Esc</kbd> Unlock / Exit</div>
            </div>
          </div>
        </div>
      )}

      {/* Back-cam badge */}
      {cameraMode === 'back-cam' && (
        <div className="street-backcam-badge">◀ BACK CAM</div>
      )}

      {/* Speed level badge */}
      {locked && (
        <div className="street-speed-badge">
          {SPEED_LEVEL_NAMES[speedLevel].toUpperCase()}
          <span className="street-speed-keys"> G ▼ H ▲</span>
        </div>
      )}

      {/* Exit */}
      <button className="street-exit-btn" onClick={onExit}>🌍 Globe View</button>
    </div>
  )
}
