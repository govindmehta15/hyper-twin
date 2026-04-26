/**
 * MapLibre 5.x custom Three.js layer.
 * Renders player + NPC characters inside MapLibre's WebGL context.
 */
import * as THREE from 'three'
import maplibregl from 'maplibre-gl'
import { buildHumanoid, animateHumanoid, buildFlyingCar, animateFlyingCar } from './CharacterModel'
import { PROC_POOL } from '../../data/billboards'

function getOrigin(map) {
  const c = map.getCenter()
  return maplibregl.MercatorCoordinate.fromLngLat([c.lng, c.lat], 0)
}

function lngLatToThree(lng, lat, altM, origin) {
  const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], altM)
  const s  = origin.meterInMercatorCoordinateUnits()
  return new THREE.Vector3(
    (mc.x - origin.x) / s,
     (mc.z - origin.z) / s,
    -(mc.y - origin.y) / s,
  )
}

const SKIN_TONES  = ['#c68642','#f1c27d','#8d5524','#e0ac69','#d4956a','#a0522d']

function makeSpeechSprite(text, color = '#63b3ed') {
  const canvas  = document.createElement('canvas')
  canvas.width  = 384; canvas.height = 96
  const ctx     = canvas.getContext('2d')
  ctx.fillStyle = 'rgba(6,13,21,0.92)'
  ctx.strokeStyle= color; ctx.lineWidth = 3
  const r = 14, w = canvas.width, h = canvas.height
  ctx.beginPath()
  ctx.moveTo(r,0); ctx.lineTo(w-r,0); ctx.quadraticCurveTo(w,0,w,r)
  ctx.lineTo(w,h-r); ctx.quadraticCurveTo(w,h,w-r,h)
  ctx.lineTo(r,h); ctx.quadraticCurveTo(0,h,0,h-r)
  ctx.lineTo(0,r); ctx.quadraticCurveTo(0,0,r,0)
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.fillStyle='#e2e8f0'; ctx.font='bold 22px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle'
  ctx.fillText(text.slice(0,40), w/2, h/2)
  const tex = new THREE.CanvasTexture(canvas)
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  const sp  = new THREE.Sprite(mat); sp.scale.set(2.4, 0.6, 1)
  return sp
}

function makeNameSprite(name, level, color) {
  const canvas  = document.createElement('canvas')
  canvas.width  = 256; canvas.height = 56
  const ctx     = canvas.getContext('2d')
  ctx.fillStyle='rgba(6,13,21,0.88)'; ctx.strokeStyle=color+'88'; ctx.lineWidth=2
  const r=10
  ctx.beginPath()
  ctx.moveTo(r,0); ctx.lineTo(256-r,0); ctx.quadraticCurveTo(256,0,256,r)
  ctx.lineTo(256,56-r); ctx.quadraticCurveTo(256,56,256-r,56)
  ctx.lineTo(r,56); ctx.quadraticCurveTo(0,56,0,56-r)
  ctx.lineTo(0,r); ctx.quadraticCurveTo(0,0,r,0)
  ctx.closePath(); ctx.fill(); ctx.stroke()
  ctx.fillStyle=color; ctx.font='bold 22px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle'
  ctx.fillText(`${name}  Lv${level||1}`, 128, 28)
  const tex = new THREE.CanvasTexture(canvas)
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  const sp  = new THREE.Sprite(mat); sp.scale.set(2.2, 0.48, 1)
  return sp
}

function buildNPC() {
  const idx   = Math.floor(Math.random() * SKIN_TONES.length)
  const color = `hsl(${Math.floor(Math.random()*360)},55%,40%)`
  const { root, bones } = buildHumanoid(color, SKIN_TONES[idx])
  return {
    root, bones,
    t: Math.random() * 100,
    lat: 0, lng: 0,
    targetLat: 0, targetLng: 0,
    speed: 0.000018 + Math.random() * 0.000012,
  }
}

export class StreetCharacterLayer {
  constructor(id = 'street-characters', startLat, startLng) {
    this.id            = id
    this.type          = 'custom'
    this.renderingMode = '3d'
    this._ready        = false
    this._t            = 0
    this._startLat     = startLat
    this._startLng     = startLng

    this.selfModel  = null
    this.selfBones  = null
    this.selfSpeech = null
    this.selfLat    = null
    this.selfLng    = null
    this.camBearing = 0
    this.selfAction = 'idle'

    this.playerMeshes  = new Map()
    this.worldObjects  = new Map()   // id → { mesh, lat, lng, type, t }
    this.billboardPool = []          // full master list set by setBillboardPool()
    this.textureCache  = new Map()
    this.npcs          = []
    this.npcGroup      = null
    this.npcCount      = 40

    // Proximity culling config
    this.BB_LOAD_RADIUS    = 2000  // metres — load curated billboards within this distance
    this._bbUpdateThrottle = 0
    this._lastSpawnPos     = null  // last position where procedural billboards were spawned
    this.BB_SPAWN_INTERVAL = 35   // metres moved before spawning new random billboards
  }

  // ── Billboard proximity system ──────────────────────────────────────────────

  // Pass the full AllBillboards array once at startup — immediately seed billboards at spawn point
  setBillboardPool(billboards) {
    this.billboardPool = billboards
    // Seed the first zone right away using the start position
    if (this._startLat != null) {
      this._bbUpdateThrottle = 0   // bypass throttle for initial load
      this.updateBillboardProximity(this._startLat, this._startLng)
    }
  }

  // Haversine distance in metres
  _distM(lat1, lng1, lat2, lng2) {
    const R = 6371000
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLng = (lng2 - lng1) * Math.PI / 180
    const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLng/2)**2
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
  }

  // Call this from the walk tick (throttled internally to 400ms)
  updateBillboardProximity(playerLat, playerLng) {
    const now = Date.now()
    if (now - this._bbUpdateThrottle < 400) return
    this._bbUpdateThrottle = now
    if (!this._ready) return

    // Load nearby curated billboards — never unload once shown
    for (const bb of this.billboardPool) {
      if (this.worldObjects.has(bb.id)) continue
      const d = this._distM(playerLat, playerLng, bb.lat, bb.lng)
      if (d <= this.BB_LOAD_RADIUS) {
        this.addWorldObject(bb.id, bb.lat, bb.lng, bb.type, bb, true)
      }
    }

    // Spawn random billboards (including building-wall) when user moves far enough
    const last = this._lastSpawnPos
    if (!last || this._distM(playerLat, playerLng, last.lat, last.lng) > this.BB_SPAWN_INTERVAL) {
      this._lastSpawnPos = { lat: playerLat, lng: playerLng }
      this._spawnProceduralBillboards(playerLat, playerLng)
    }
  }

  _spawnProceduralBillboards(lat, lng) {
    if (!PROC_POOL || !PROC_POOL.length) return
    const count = 6 + Math.floor(Math.random() * 4)   // 6–9 per zone
    for (let i = 0; i < count; i++) {
      const angle  = Math.random() * Math.PI * 2
      const dist   = 12 + Math.random() * 70   // 12–82 m away (close & visible)
      const dlat   = (dist / 111320) * Math.cos(angle)
      const dlng   = (dist / (111320 * Math.cos(lat * Math.PI / 180))) * Math.sin(angle)
      const bLat   = lat + dlat
      const bLng   = lng + dlng
      const id     = `prox-${Math.round(bLat * 1e6)}-${Math.round(bLng * 1e6)}-${i}`
      if (this.worldObjects.has(id)) continue
      const tmpl   = PROC_POOL[Math.floor(Math.random() * PROC_POOL.length)]

      // ~35% of spawns are building-wall billboards with image panels
      const isWall = Math.random() < 0.35
      if (isWall) {
        const wallData = {
          ...tmpl,
          _wallH:   8 + Math.random() * 22,  // 8–30 m up the building face
          _facing:  [0, 90, 180, 270][Math.floor(Math.random() * 4)],
        }
        this.addWorldObject(id, bLat, bLng, 'building-wall', wallData, false)
      } else {
        this.addWorldObject(id, bLat, bLng, tmpl.type, tmpl, false)
      }
    }
  }

  onAdd(map, gl) {
    try {
      this.map = map
      this.origin = getOrigin(map)

      this.renderer = new THREE.WebGLRenderer({
        canvas:    map.getCanvas(),
        context:   gl,
        antialias: true,
      })
      this.renderer.autoClear          = false
      this.renderer.shadowMap.enabled  = true
      this.renderer.shadowMap.type     = THREE.PCFShadowMap   // PCFSoft is deprecated in Three.js r170+

      // Recover gracefully from WebGL context loss (can happen when tab is hidden)
      map.getCanvas().addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        this._ready = false
      })
      map.getCanvas().addEventListener('webglcontextrestored', () => {
        this._ready = true
      })

      this.scene  = new THREE.Scene()
      this.camera = new THREE.Camera()

      // Lights
      this.scene.add(new THREE.AmbientLight(0xffd8a0, 1.2))
      const sun = new THREE.DirectionalLight(0xfff5e0, 2.0)
      sun.position.set(200, 400, 200)
      sun.castShadow = true
      sun.shadow.mapSize.set(1024, 1024)
      this.scene.add(sun)
      const fill = new THREE.DirectionalLight(0x8888ff, 0.5)
      fill.position.set(-100, 100, -100)
      this.scene.add(fill)

      this.scene.fog = new THREE.Fog(0x000204, 50, 600)

      // Futuristic Props: Holograms & Light Beams
      this.holograms = []
      this.beams     = []
      
      const beamGeo = new THREE.CylinderGeometry(0.5, 3.5, 300, 8, 1, true)
      const beamMat = new THREE.MeshBasicMaterial({ 
        color: 0x00ffcc, transparent: true, opacity: 0.1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending 
      })
      
      for(let i=0; i<15; i++) {
        const beam = new THREE.Mesh(beamGeo, beamMat)
        const lat = this._startLat + (Math.random()-0.5)*0.008
        const lng = this._startLng + (Math.random()-0.5)*0.008
        beam._lat = lat; beam._lng = lng
        this.scene.add(beam)
        this.beams.push(beam)
      }

      // Hologram billboard
      const holoGeo = new THREE.PlaneGeometry(12, 18)
      const holoMat = new THREE.MeshBasicMaterial({ 
        color: 0x00f3ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending 
      })
      for(let i=0; i<6; i++) {
        const holo = new THREE.Mesh(holoGeo, holoMat)
        holo._lat = this._startLat + (Math.random()-0.5)*0.006
        holo._lng = this._startLng + (Math.random()-0.5)*0.006
        holo._alt = 40 + Math.random()*40
        this.scene.add(holo)
        this.holograms.push(holo)
      }

      // Self character - Flying Car with Humanoid inside
      const { root: car, seat } = buildFlyingCar('#63b3ed')
      const { root: hum, bones } = buildHumanoid('#2244aa', '#c68642')
      
      // Scale humanoid down to fit in car
      hum.scale.set(0.65, 0.65, 0.65)
      hum.rotation.x = -0.5 // Slanted sitting pose
      seat.add(hum)
      
      this.selfModel = car
      this.selfBones = bones
      this.selfHum   = hum
      this.scene.add(car)

      // NPC group
      this.npcGroup = new THREE.Group()
      this.scene.add(this.npcGroup)

      this._ready = true
    } catch(e) {
      console.error('[StreetCharacterLayer] onAdd failed:', e)
    }
  }

  onRemove() {
    try {
      this.playerMeshes.forEach(({ root }) => this.scene?.remove(root))
      this.playerMeshes.clear()
      this.renderer?.dispose()
    } catch(e) {}
    this._ready = false
  }

  updateSelf(lat, lng, bearing, action, primaryColor) {
    this.selfLat    = lat
    this.selfLng    = lng
    this.camBearing = bearing
    this.selfAction = action
  }

  addWorldObject(id, lat, lng, type, data = {}, isBillboard = false) {
    if (this.worldObjects.has(id)) return

    const group = new THREE.Group()
    const hexColor = (str) => parseInt(str.replace('#',''), 16)

    // ── Image-section canvas (for building-wall billboards) ──────────────────
    const makeImageBillboard = (bb, w = 512, h = 400) => {
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      const ctx = c.getContext('2d')
      const col = bb.color || '#00e5ff'
      const acc = bb.accent || '#ffffff'
      const imgH = Math.round(h * 0.44)

      // Dark background
      ctx.fillStyle = '#010610'
      ctx.beginPath(); ctx.roundRect(2, 2, w-4, h-4, 14); ctx.fill()

      // Glowing border
      ctx.strokeStyle = col; ctx.lineWidth = 3
      ctx.shadowColor = col; ctx.shadowBlur = 22
      ctx.beginPath(); ctx.roundRect(2, 2, w-4, h-4, 14); ctx.stroke()
      ctx.shadowBlur = 0

      // ── IMAGE AREA ───────────────────────────────────────────────────────
      const grad = ctx.createLinearGradient(8, 8, w-8, imgH)
      grad.addColorStop(0, col + '55')
      grad.addColorStop(0.5, acc + '22')
      grad.addColorStop(1, col + '33')
      ctx.fillStyle = grad
      ctx.fillRect(8, 8, w-16, imgH - 8)

      // Central brand icon drawn with canvas shapes
      const cx = w / 2, cy = 8 + (imgH - 8) / 2
      const r  = Math.min(w, imgH) * 0.22

      // Outer ring
      ctx.beginPath(); ctx.arc(cx, cy, r * 1.3, 0, Math.PI * 2)
      ctx.strokeStyle = col + '66'; ctx.lineWidth = 2; ctx.stroke()

      // Inner filled circle
      const radG = ctx.createRadialGradient(cx - r*0.3, cy - r*0.3, 0, cx, cy, r)
      radG.addColorStop(0, acc)
      radG.addColorStop(0.6, col)
      radG.addColorStop(1, col + '33')
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fillStyle = radG; ctx.fill()

      // Icon glyph
      const glyphs = { ad:'★', hologram:'◈', technical:'⬡', ticker:'▲', wanted:'♦', tower:'◉', 'building-wall':'⬛' }
      ctx.fillStyle = '#fff'
      ctx.font = `bold ${Math.round(r * 1.1)}px system-ui`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
      ctx.shadowColor = acc; ctx.shadowBlur = 14
      ctx.fillText(glyphs[bb.type] || '★', cx, cy)
      ctx.shadowBlur = 0

      // Scan lines over image area
      ctx.strokeStyle = col + '18'; ctx.lineWidth = 1
      for (let y = 10; y < imgH; y += 5) {
        ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(w-8, y); ctx.stroke()
      }

      // Divider
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8
      ctx.fillRect(8, imgH, w-16, 2)
      ctx.shadowBlur = 0

      // ── TEXT AREA ────────────────────────────────────────────────────────
      // Brand row
      ctx.fillStyle = col + '28'
      ctx.fillRect(8, imgH + 4, w-16, 30)
      ctx.fillStyle = col; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'left'
      ctx.fillText((bb.brand || '').toUpperCase(), 18, imgH + 24)
      ctx.textAlign = 'right'; ctx.fillStyle = acc + 'bb'
      ctx.fillText(type.toUpperCase(), w-18, imgH + 24)

      // Headline
      ctx.fillStyle = '#ffffff'; ctx.font = `bold 30px system-ui`; ctx.textAlign = 'center'
      ctx.shadowColor = col; ctx.shadowBlur = 12
      ctx.fillText(bb.headline || '', w/2, imgH + 70)
      ctx.shadowBlur = 0

      // Subline
      ctx.fillStyle = col; ctx.font = '15px monospace'; ctx.textAlign = 'center'
      ctx.fillText(bb.subline || '', w/2, imgH + 102)

      // Tech dots
      if (bb.tech) {
        for (let i = 0; i < 8; i++) {
          ctx.beginPath(); ctx.arc(18 + i*14, h - 10, 3.5, 0, Math.PI*2)
          ctx.fillStyle = i < 5 ? col : col + '33'; ctx.fill()
        }
      }

      // Bottom accent bar
      ctx.fillStyle = col; ctx.fillRect(8, h - 14, w-16, 3)

      return new THREE.CanvasTexture(c)
    }

    // ── Shared canvas billboard maker ────────────────────────────────────────
    const makeBillboardSprite = (bb, w = 512, h = 256) => {
      const c = document.createElement('canvas')
      c.width = w; c.height = h
      const ctx = c.getContext('2d')
      const col = bb.color || '#00e5ff'
      const acc = bb.accent || '#ffffff'

      // Background
      ctx.fillStyle = 'rgba(2,6,18,0.94)'
      ctx.beginPath()
      ctx.roundRect(4, 4, w-8, h-8, 18)
      ctx.fill()

      // Border glow
      ctx.strokeStyle = col
      ctx.lineWidth = 3
      ctx.shadowColor = col
      ctx.shadowBlur = 18
      ctx.beginPath()
      ctx.roundRect(4, 4, w-8, h-8, 18)
      ctx.stroke()
      ctx.shadowBlur = 0

      // Brand strip at top
      ctx.fillStyle = col + '33'
      ctx.fillRect(8, 8, w-16, 36)
      ctx.fillStyle = col
      ctx.font = 'bold 18px monospace'
      ctx.textAlign = 'left'
      ctx.fillText((bb.brand || '').toUpperCase(), 20, 32)

      // Type badge
      ctx.fillStyle = acc
      ctx.font = 'bold 14px monospace'
      ctx.textAlign = 'right'
      ctx.fillText(type.toUpperCase(), w-20, 32)

      // Headline
      ctx.fillStyle = '#ffffff'
      ctx.font = `bold ${h > 200 ? 32 : 24}px system-ui`
      ctx.textAlign = 'center'
      ctx.shadowColor = col
      ctx.shadowBlur = 12
      ctx.fillText(bb.headline || '', w/2, h * 0.54)
      ctx.shadowBlur = 0

      // Subline
      ctx.fillStyle = col
      ctx.font = `${h > 200 ? 16 : 13}px monospace`
      ctx.shadowColor = col
      ctx.shadowBlur = 6
      ctx.fillText(bb.subline || '', w/2, h * 0.76)
      ctx.shadowBlur = 0

      // Bottom accent line
      ctx.fillStyle = col
      ctx.fillRect(8, h-14, w-16, 2)

      // Tech dots decoration
      if (bb.tech) {
        for (let i = 0; i < 6; i++) {
          ctx.beginPath()
          ctx.arc(20 + i*14, h-8, 3, 0, Math.PI*2)
          ctx.fillStyle = i < 4 ? col : acc + '44'
          ctx.fill()
        }
      }

      return new THREE.CanvasTexture(c)
    }

    // ── HOLOGRAM type — floating glowing panel with pole ─────────────────────
    if (type === 'hologram') {
      const col = hexColor(data.color || '#00e5ff')
      const acc = hexColor(data.accent || '#ffffff')

      // Pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.25, 12, 8),
        new THREE.MeshStandardMaterial({ color: 0x1a1a2e, emissive: col, emissiveIntensity: 0.3, metalness: 0.9 })
      )
      pole.position.y = 6
      group.add(pole)

      // Arm
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(6, 0.3, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x0d0d1a, emissive: col, emissiveIntensity: 0.4 })
      )
      arm.position.set(3, 12.2, 0)
      group.add(arm)

      // Billboard panel sprite
      const tex = makeBillboardSprite(data, 512, 256)
      const panel = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      )
      panel.position.set(3, 15, 0)
      panel.scale.set(14, 7, 1)
      group.add(panel)

      // Glow underlight
      const light = new THREE.PointLight(col, 1.5, 25)
      light.position.set(3, 12, 0)
      group.add(light)

      // Base platform
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.5, 0.4, 12),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 })
      )
      base.position.y = 0.2
      group.add(base)
    }

    // ── AD type — double-pole billboard ──────────────────────────────────────
    else if (type === 'ad') {
      const col = hexColor(data.color || '#0033ff')
      for (const xOff of [-4, 4]) {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.3, 14, 8),
          new THREE.MeshStandardMaterial({ color: 0x222244, metalness: 0.95, roughness: 0.1 })
        )
        pole.position.set(xOff, 7, 0)
        group.add(pole)
      }
      // Cross beam
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(10, 0.5, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x111133, emissive: col, emissiveIntensity: 0.4 })
      )
      beam.position.set(0, 14.2, 0)
      group.add(beam)

      // Panel
      const tex = makeBillboardSprite(data, 512, 256)
      const panel = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      )
      panel.position.set(0, 17, 0)
      panel.scale.set(16, 8, 1)
      group.add(panel)

      // Spotlight
      const light = new THREE.PointLight(col, 1.2, 30)
      light.position.set(0, 19, 2)
      group.add(light)
    }

    // ── TECHNICAL type — data terminal with status readout ───────────────────
    else if (type === 'technical') {
      const col = hexColor(data.color || '#39ff14')
      // Terminal box
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(5, 7, 0.8),
        new THREE.MeshStandardMaterial({ color: 0x050a10, emissive: col, emissiveIntensity: 0.15, metalness: 0.8 })
      )
      box.position.y = 5
      group.add(box)

      // Screen
      const tex = makeBillboardSprite(data, 512, 320)
      const screen = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      )
      screen.position.set(0, 5.1, 0.5)
      screen.scale.set(4.8, 6.8, 1)
      group.add(screen)

      // Pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 2, 6),
        new THREE.MeshStandardMaterial({ color: 0x1a2a1a, emissive: col, emissiveIntensity: 0.4 })
      )
      pole.position.y = 1
      group.add(pole)

      // Glow light
      const light = new THREE.PointLight(col, 1.0, 12)
      light.position.set(0, 5, 1)
      group.add(light)

      // Spinning ring on top
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.2, 0.08, 8, 32),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.0 })
      )
      ring.position.y = 8.8
      group.add(ring)
    }

    // ── TOWER type — tall cyber spire ────────────────────────────────────────
    else if (type === 'tower') {
      const col = hexColor(data.color || '#7c3aed')
      const acc = hexColor(data.accent || '#00e5ff')

      // Main shaft
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 1.2, 40, 8),
        new THREE.MeshStandardMaterial({ color: 0x0a0014, emissive: col, emissiveIntensity: 0.25, metalness: 0.9 })
      )
      shaft.position.y = 20
      group.add(shaft)

      // Glowing rings up the shaft
      for (let i = 0; i < 5; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.4 - i*0.12, 0.08, 8, 32),
          new THREE.MeshStandardMaterial({ color: i % 2 ? col : acc, emissive: i % 2 ? col : acc, emissiveIntensity: 1.2 })
        )
        ring.position.y = 8 + i * 7
        ring.rotation.x = Math.PI / 2
        group.add(ring)
      }

      // Apex sphere
      const apex = new THREE.Mesh(
        new THREE.SphereGeometry(1.2, 16, 16),
        new THREE.MeshStandardMaterial({ color: acc, emissive: acc, emissiveIntensity: 2.0 })
      )
      apex.position.y = 41
      group.add(apex)

      // Beacon light
      const beacon = new THREE.PointLight(acc, 3, 60)
      beacon.position.y = 41
      group.add(beacon)

      // Base platform with label
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(3, 3.5, 1, 12),
        new THREE.MeshStandardMaterial({ color: 0x0d0d1a, emissive: col, emissiveIntensity: 0.5 })
      )
      base.position.y = 0.5
      group.add(base)

      // Label panel
      const tex = makeBillboardSprite(data, 512, 160)
      const label = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      )
      label.position.set(0, 48, 0)
      label.scale.set(18, 5.6, 1)
      group.add(label)
    }

    // ── TICKER type — scrolling data marquee ─────────────────────────────────
    else if (type === 'ticker') {
      const col = hexColor(data.color || '#ffff00')

      // Pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.22, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x1a1a00, metalness: 0.9 })
      )
      pole.position.y = 4
      group.add(pole)

      // Wide ticker board
      const tex = makeBillboardSprite(data, 768, 192)
      const panel = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      )
      panel.position.set(0, 10, 0)
      panel.scale.set(20, 5, 1)
      group.add(panel)

      const light = new THREE.PointLight(col, 1.0, 20)
      light.position.set(0, 10, 1)
      group.add(light)
    }

    // ── WANTED type — neon shop sign style ───────────────────────────────────
    else if (type === 'wanted') {
      const col = hexColor(data.color || '#f44336')

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.2, 6, 8),
        new THREE.MeshStandardMaterial({ color: 0x1a0000, emissive: col, emissiveIntensity: 0.3 })
      )
      pole.position.y = 3
      group.add(pole)

      const tex = makeBillboardSprite(data, 512, 288)
      const sign = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
      )
      sign.position.set(0, 8.5, 0)
      sign.scale.set(13, 7.3, 1)
      group.add(sign)

      const light = new THREE.PointLight(col, 1.4, 18)
      light.position.set(0, 8, 0.5)
      group.add(light)
    }

    // ── BUILDING-WALL type — large image panel on building face ──────────────
    else if (type === 'building-wall') {
      const col    = hexColor(data.color || '#00e5ff')
      const wallH  = data._wallH  || 14
      const facing = data._facing || 0   // degrees: 0=north, 90=east, 180=south, 270=west

      // Main panel with image
      const tex   = makeImageBillboard(data, 512, 400)
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 11),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthTest: false })
      )
      panel.position.y = wallH
      panel.rotation.y = -(facing * Math.PI) / 180
      group.add(panel)

      // Mount brackets on sides
      for (const xOff of [-6, 6]) {
        const bracket = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.35, 2.5),
          new THREE.MeshStandardMaterial({ color: 0x181818, metalness: 0.95 })
        )
        bracket.position.set(xOff * Math.cos(facing * Math.PI / 180), wallH, xOff * Math.sin(facing * Math.PI / 180))
        group.add(bracket)
      }

      // Edge glow light
      const glow = new THREE.PointLight(col, 2.0, 30)
      glow.position.y = wallH
      group.add(glow)

      // Top & bottom LED strip (thin box)
      for (const yOff of [-5.7, 5.7]) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(14.4, 0.25, 0.25),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.5 })
        )
        strip.position.set(0, wallH + yOff, 0)
        strip.rotation.y = -(facing * Math.PI) / 180
        group.add(strip)
      }
    }

    this.scene.add(group)
    this.worldObjects.set(id, { mesh: group, lat, lng, type, t: Math.random()*10, _isBillboard: isBillboard })
  }

  spawnNPCsAround(lat, lng) {
    if (!this._ready || this.npcs.length >= this.npcCount) return
    const count = Math.min(8, this.npcCount - this.npcs.length)
    for (let i = 0; i < count; i++) {
      const npc = buildNPC()
      npc.lat       = lat + (Math.random() - 0.5) * 0.003
      npc.lng       = lng + (Math.random() - 0.5) * 0.003
      npc.targetLat = npc.lat + (Math.random() - 0.5) * 0.002
      npc.targetLng = npc.lng + (Math.random() - 0.5) * 0.002
      this.npcGroup.add(npc.root)
      this.npcs.push(npc)
    }
  }

  updatePlayers(players, selfId) {
    if (!this._ready) return
    const seen = new Set()
    for (const p of players) {
      if (p.id === selfId) continue
      seen.add(p.id)
      if (!this.playerMeshes.has(p.id)) {
        const { root, bones } = buildHumanoid(p.color || '#63b3ed')
        const nameSprite = makeNameSprite(p.name, p.level, p.color || '#63b3ed')
        nameSprite.position.set(0, 2.2, 0)
        root.add(nameSprite)
        this.scene.add(root)
        this.playerMeshes.set(p.id, { root, bones, nameSprite, speechSprite: null, player: p, t: Math.random()*100 })
      } else {
        this.playerMeshes.get(p.id).player = p
      }
    }
    for (const [id, { root }] of this.playerMeshes) {
      if (!seen.has(id)) { this.scene.remove(root); this.playerMeshes.delete(id) }
    }
  }

  setSpeaking(playerId, text, color) {
    if (!this._ready) return
    const entry = this.playerMeshes.get(playerId)
    if (entry) {
      if (entry.speechSprite) entry.root.remove(entry.speechSprite)
      const sp = makeSpeechSprite(text, color)
      sp.position.set(0, 2.7, 0)
      entry.root.add(sp)
      entry.speechSprite = sp
      entry.speechUntil  = Date.now() + 4000
    }
    if (playerId === 'self') {
      if (this.selfSpeech) this.selfModel?.remove(this.selfSpeech)
      const ssp = makeSpeechSprite(text, '#63b3ed')
      ssp.position.set(0, 2.7, 0)
      this.selfModel?.add(ssp)
      this.selfSpeech = ssp
      setTimeout(() => { this.selfModel?.remove(ssp); this.selfSpeech = null }, 4000)
    }
  }

  render(gl, options) {
    if (!this._ready) return
    try {
      // MapLibre 5.x: options.modelViewProjectionMatrix is the MVP Float64Array
      const matrix = options?.modelViewProjectionMatrix ?? options?.defaultProjectionData?.mainMatrix ?? options
      this._t += 0.016
      this.origin = getOrigin(this.map)
      const origin = this.origin
      const scale  = origin.meterInMercatorCoordinateUnits()

      // Self character
      if (this.selfModel && this.selfLat != null) {
        const pos = lngLatToThree(this.selfLng, this.selfLat, 0, origin)
        this.selfModel.position.copy(pos)
        this.selfModel.rotation.y = -(this.camBearing * Math.PI) / 180
        
        // Animate the car hover
        animateFlyingCar(this.selfModel, this._t, this.selfAction)
        // Animate the humanoid (slight idle movement while sitting)
        animateHumanoid(this.selfBones, this._t, 'idle')
      }

      // Other players
      for (const [, entry] of this.playerMeshes) {
        const p = entry.player
        if (!p) continue
        entry.t += 0.016
        const pos = lngLatToThree(p.lng, p.lat, 0, origin)
        entry.root.position.lerp(pos, 0.1)
        if (p.heading != null) entry.root.rotation.y = -(p.heading * Math.PI) / 180
        animateHumanoid(entry.bones, entry.t, p.action || 'idle')
        if (entry.speechSprite && entry.speechUntil < Date.now()) {
          entry.root.remove(entry.speechSprite); entry.speechSprite = null
        }
      }

      // NPCs
      for (const npc of this.npcs) {
        npc.t += 0.016
        const dlat = npc.targetLat - npc.lat
        const dlng = npc.targetLng - npc.lng
        const dist = Math.hypot(dlat, dlng)
        if (dist < 0.00002) {
          npc.targetLat = npc.lat + (Math.random() - 0.5) * 0.002
          npc.targetLng = npc.lng + (Math.random() - 0.5) * 0.002
        } else {
          npc.lat += (dlat / dist) * npc.speed
          npc.lng += (dlng / dist) * npc.speed
          npc.root.rotation.y = -Math.atan2(dlng, dlat) + Math.PI
        }
        npc.root.position.copy(lngLatToThree(npc.lng, npc.lat, 0, origin))
        animateHumanoid(npc.bones, npc.t, 'walking')
      }

      // Animate Beams & Holograms
      for(const b of this.beams) {
        b.position.copy(lngLatToThree(b._lng, b._lat, 150, origin))
        b.rotation.y += 0.005
      }
      for(const h of this.holograms) {
        h.position.copy(lngLatToThree(h._lng, h._lat, h._alt, origin))
        h.rotation.y = Math.sin(this._t * 0.5) * 0.2 + this.camBearing * Math.PI / 180 + Math.PI/2
        h.position.y += Math.sin(this._t + h._alt) * 2
      }

      // World Objects
      for(const obj of this.worldObjects.values()) {
        const pos = lngLatToThree(obj.lng, obj.lat, 0, origin)
        obj.mesh.position.copy(pos)
        // Hologram panels gently bob
        if (obj.type === 'hologram') {
          obj.mesh.children.forEach(c => {
            if (c.isSprite) c.position.y += Math.sin(this._t * 0.8 + obj.t) * 0.02
          })
        }
        // Tower apex pulses
        if (obj.type === 'tower') {
          obj.mesh.children.forEach(c => {
            if (c.isPointLight) c.intensity = 2.0 + Math.sin(this._t * 2 + obj.t) * 1.2
          })
        }
        // Technical ring spins
        if (obj.type === 'technical') {
          obj.mesh.children.forEach(c => {
            if (c.geometry && c.geometry.type === 'TorusGeometry') {
              c.rotation.z += 0.015
            }
          })
        }
      }

      // MapLibre 5 passes Float64Array; Three.js Matrix4 needs Float32
      const m32 = new Float32Array(matrix)
      const m = new THREE.Matrix4().fromArray(m32)
      const mScale = new THREE.Matrix4().makeScale(scale, -scale, scale)
      this.camera.projectionMatrix = m.multiply(mScale)

      this.renderer.resetState()
      this.renderer.render(this.scene, this.camera)
      this.map.triggerRepaint()
    } catch(e) {
      console.error('[StreetCharacterLayer] render error:', e)
    }
  }
}
