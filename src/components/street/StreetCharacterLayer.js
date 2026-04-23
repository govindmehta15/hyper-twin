/**
 * MapLibre 5.x custom Three.js layer.
 * Renders player + NPC characters inside MapLibre's WebGL context.
 */
import * as THREE from 'three'
import maplibregl from 'maplibre-gl'
import { buildHumanoid, animateHumanoid } from './CharacterModel'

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
  constructor(id = 'street-characters') {
    this.id            = id
    this.type          = 'custom'
    this.renderingMode = '3d'
    this._ready        = false
    this._t            = 0

    this.selfModel  = null
    this.selfBones  = null
    this.selfSpeech = null
    this.selfLat    = null
    this.selfLng    = null
    this.camBearing = 0
    this.selfAction = 'idle'

    this.playerMeshes = new Map()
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

      this.scene.fog = new THREE.Fog(0x000000, 100, 400)

      // Self character
      const { root, bones } = buildHumanoid('#2244aa', '#c68642')
      this.selfModel = root
      this.selfBones = bones
      this.scene.add(root)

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
        animateHumanoid(this.selfBones, this._t, this.selfAction)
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
