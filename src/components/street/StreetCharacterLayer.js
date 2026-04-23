/**
 * MapLibre 5.x custom Three.js layer.
 * Renders player + NPC characters inside MapLibre's WebGL context.
 */
import * as THREE from 'three'
import maplibregl from 'maplibre-gl'
import { buildHumanoid, animateHumanoid, buildFlyingCar, animateFlyingCar } from './CharacterModel'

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

    this.playerMeshes = new Map()
    this.worldObjects = new Map()
    this.textureCache = new Map()
    this.npcs         = []
    this.npcGroup     = null
    this.npcCount     = 40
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

  addWorldObject(id, lat, lng, type, text) {
    if (this.worldObjects.has(id)) return
    let mesh
    if (type === 'tower') {
      const geo = new THREE.BoxGeometry(4, 80, 4)
      const mat = new THREE.MeshStandardMaterial({ color: 0x112244, emissive: 0x00ccff, emissiveIntensity: 0.5 })
      mesh = new THREE.Mesh(geo, mat)
      // Add glowing rings
      for(let i=0; i<3; i++){
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.1, 8, 32), mat)
        ring.position.y = 10 + i * 15
        ring.rotation.x = Math.PI/2
        mesh.add(ring)
      }
    } else if (type === 'image') {
      // Use texture from cache or load new
      const tex = this.textureCache.get(text) || new THREE.TextureLoader().load(text)
      this.textureCache.set(text, tex)
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending })
      mesh = new THREE.Sprite(mat)
      mesh.scale.set(12, 18, 1)
    } else {
      mesh = makeSpeechSprite(text || 'NULL DATA', '#ff44aa')
      mesh.scale.set(10, 2.5, 1)
    }
    this.scene.add(mesh)
    this.worldObjects.set(id, { mesh, lat, lng, type, t: Math.random()*10 })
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
        const pos = lngLatToThree(obj.lng, obj.lat, obj.type === 'tower' ? 40 : 25, origin)
        obj.mesh.position.copy(pos)
        if (obj.type === 'holo') {
          obj.mesh.rotation.y = this.camBearing * Math.PI / 180
          obj.mesh.position.y += Math.sin(this._t + obj.t) * 1.5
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
