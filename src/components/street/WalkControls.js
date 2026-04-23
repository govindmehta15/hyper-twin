/**
 * First-person / third-person WASD + mouse-look walking controller for MapLibre.
 * Converts keyboard+mouse input into lat/lng movement and map bearing/pitch.
 */

const WALK_SPEED_MS  = 0.000045   // degrees/ms normal walk (~5 km/h)
const RUN_SPEED_MS   = 0.000150   // degrees/ms sprint (~15 km/h)
const MOUSE_SENS     = 0.25       // degrees per pixel
const PITCH_MAX      = 75
const PITCH_MIN      = 0

export class WalkControls {
  constructor(map, onMove) {
    this.map      = map
    this.onMove   = onMove   // (lat, lng, bearing, action) => void

    this.keys     = new Set()
    this.bearing  = map.getBearing()
    this.pitch    = 60
    this.lat      = map.getCenter().lat
    this.lng      = map.getCenter().lng
    this.lastTime = null
    this.pointerLocked = false
    this.rafId    = null
    this.active   = false

    this._onKey      = this._onKey.bind(this)
    this._onMouseMove= this._onMouseMove.bind(this)
    this._onPLChange = this._onPLChange.bind(this)
    this._tick       = this._tick.bind(this)
  }

  enable() {
    if (this.active) return
    this.active   = true
    this.lat      = this.map.getCenter().lat
    this.lng      = this.map.getCenter().lng
    this.bearing  = this.map.getBearing()

    document.addEventListener('keydown',  this._onKey)
    document.addEventListener('keyup',    this._onKey)
    document.addEventListener('mousemove',this._onMouseMove)
    document.addEventListener('pointerlockchange', this._onPLChange)

    this.map.getCanvas().addEventListener('click', this._requestLock.bind(this))
    this.map.dragRotate.disable()
    this.map.scrollZoom.disable()
    this.map.touchZoomRotate.disable()

    // Set perspective camera
    this.map.easeTo({ pitch: this.pitch, bearing: this.bearing, zoom: 18, duration: 800 })

    this.lastTime = performance.now()
    this._tick()
  }

  disable() {
    if (!this.active) return
    this.active = false
    document.removeEventListener('keydown',  this._onKey)
    document.removeEventListener('keyup',    this._onKey)
    document.removeEventListener('mousemove',this._onMouseMove)
    document.removeEventListener('pointerlockchange', this._onPLChange)

    if (document.pointerLockElement) document.exitPointerLock()

    this.map.dragRotate.enable()
    this.map.scrollZoom.enable()
    this.map.touchZoomRotate.enable()

    if (this.rafId) cancelAnimationFrame(this.rafId)
  }

  setPosition(lat, lng) {
    this.lat = lat
    this.lng = lng
  }

  _requestLock() {
    if (!this.pointerLocked) {
      this.map.getCanvas().requestPointerLock()
    }
  }

  _onPLChange() {
    this.pointerLocked = document.pointerLockElement === this.map.getCanvas()
  }

  _onKey(e) {
    const k = e.key.toLowerCase()
    if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift',' '].includes(k)) {
      if (e.type === 'keydown') this.keys.add(k)
      else this.keys.delete(k)
      e.preventDefault()
    }
    // ESC to exit street mode — handled by parent
  }

  _onMouseMove(e) {
    if (!this.pointerLocked || !this.active) return
    const dx = e.movementX || 0
    const dy = e.movementY || 0
    this.bearing = (this.bearing + dx * MOUSE_SENS) % 360
    this.pitch   = Math.max(PITCH_MIN, Math.min(PITCH_MAX, this.pitch - dy * MOUSE_SENS))
    this.map.setBearing(this.bearing)
    this.map.setPitch(this.pitch)
  }

  _tick() {
    if (!this.active) return
    this.rafId = requestAnimationFrame(this._tick)

    const now = performance.now()
    const dt  = Math.min(now - (this.lastTime || now), 100)
    this.lastTime = now

    const sprint = this.keys.has('shift')
    const speed  = sprint ? RUN_SPEED_MS : WALK_SPEED_MS

    let moved = false
    let dx = 0, dz = 0

    if (this.keys.has('w') || this.keys.has('arrowup'))    dz -= 1
    if (this.keys.has('s') || this.keys.has('arrowdown'))  dz += 1
    if (this.keys.has('a') || this.keys.has('arrowleft'))  dx -= 1
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1

    if (dx !== 0 || dz !== 0) {
      moved = true
      // Normalize diagonal
      const len = Math.sqrt(dx * dx + dz * dz)
      dx /= len; dz /= len

      const bearRad = (this.bearing * Math.PI) / 180

      // Forward/back along bearing
      const fwdLng = Math.sin(bearRad)
      const fwdLat = Math.cos(bearRad)

      // Strafe perpendicular
      const strLng = Math.cos(bearRad)
      const strLat = -Math.sin(bearRad)

      const moveLng = (fwdLng * (-dz) + strLng * dx) * speed * dt
      const moveLat = (fwdLat * (-dz) + strLat * dx) * speed * dt

      this.lng = ((this.lng + moveLng + 180) % 360) - 180
      this.lat = Math.max(-85, Math.min(85, this.lat + moveLat))

      this.map.setCenter([this.lng, this.lat])
    }

    // Emit to server every ~80ms
    if (moved) {
      const action = sprint ? 'running' : 'walking'
      this.onMove(this.lat, this.lng, this.bearing, action)
    }
  }

  getPosition() {
    return { lat: this.lat, lng: this.lng, bearing: this.bearing }
  }
}
