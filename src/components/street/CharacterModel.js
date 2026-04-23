/**
 * Detailed procedural humanoid character for Three.js.
 * Builds a rigged-like hierarchy so walk/run animations can drive limb rotations.
 */
import * as THREE from 'three'

// Shared geometries (created once)
const GEO = {
  head:     () => new THREE.SphereGeometry(0.13, 16, 16),
  hair:     () => new THREE.SphereGeometry(0.135, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
  neck:     () => new THREE.CylinderGeometry(0.055, 0.06, 0.1, 10),
  torso:    () => new THREE.BoxGeometry(0.34, 0.48, 0.18),
  shoulder: () => new THREE.SphereGeometry(0.07, 10, 10),
  upperArm: () => new THREE.CylinderGeometry(0.055, 0.05, 0.28, 10),
  lowerArm: () => new THREE.CylinderGeometry(0.045, 0.04, 0.26, 10),
  hand:     () => new THREE.SphereGeometry(0.055, 8, 8),
  pelvis:   () => new THREE.BoxGeometry(0.30, 0.14, 0.16),
  thigh:    () => new THREE.CylinderGeometry(0.075, 0.065, 0.36, 10),
  shin:     () => new THREE.CylinderGeometry(0.06, 0.05, 0.34, 10),
  foot:     () => new THREE.BoxGeometry(0.1, 0.06, 0.22),
  eye:      () => new THREE.SphereGeometry(0.028, 8, 8),
  pupil:    () => new THREE.SphereGeometry(0.016, 6, 6),
  belt:     () => new THREE.BoxGeometry(0.36, 0.05, 0.20),
  carBody:  () => new THREE.BoxGeometry(1.2, 0.38, 2.2),
  carWing:  () => new THREE.BoxGeometry(0.8, 0.04, 0.6),
  thruster: () => new THREE.CylinderGeometry(0.18, 0.16, 0.12, 12),
  canopy:   () => new THREE.SphereGeometry(0.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
}

function makeMat(color, emissive = 0, rough = 0.8, metal = 0.05) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: rough,
    metalness: metal,
    ...(emissive ? { emissive: new THREE.Color(color), emissiveIntensity: emissive } : {}),
  })
}

export function buildHumanoid(primaryColor = '#2244aa', skinTone = '#c68642') {
  const root  = new THREE.Group()
  const bones = {}

  const skinMat    = makeMat(skinTone, 0, 0.9)
  const clothMat   = makeMat(primaryColor, 0.08, 0.85)
  const darkMat    = makeMat('#1a1a2a', 0, 0.95)
  const beltMat    = makeMat('#8B4513', 0, 0.7, 0.1)
  const eyeWhiteMat= makeMat('#ffffff', 0, 1)
  const pupilMat   = makeMat('#111122', 0, 1)
  const hairMat    = makeMat('#1a0a00', 0, 1)
  const shoeMat    = makeMat('#2a1a0a', 0, 0.6, 0.1)

  // ── Helper ──────────────────────────────────────────────────────────────
  const mesh = (geo, mat) => new THREE.Mesh(geo, mat)

  // ── ROOT offset: feet at y=0 ────────────────────────────────────────────
  //   Heights: foot=0.06, shin=0.34, thigh=0.36, pelvis=0.14, torso=0.48, neck=0.10, head=0.26
  //   Total ≈ 1.74m

  // ── Feet & Shoes ─────────────────────────────────────────────────────────
  const footL = mesh(GEO.foot(), shoeMat); footL.position.set(0, 0.03, 0.04)
  const footR = footL.clone()

  // ── Shins ────────────────────────────────────────────────────────────────
  bones.shinL = new THREE.Group()
  bones.shinL.add(mesh(GEO.shin(), clothMat))
  bones.shinL.add(footL)
  bones.shinL.position.set(0, -0.34, 0)

  bones.shinR = bones.shinL.clone()
  bones.shinR.position.set(0, -0.34, 0)

  // ── Thighs ───────────────────────────────────────────────────────────────
  bones.thighL = new THREE.Group()
  bones.thighL.add(mesh(GEO.thigh(), clothMat))
  bones.thighL.add(bones.shinL)
  bones.thighL.position.set(-0.1, -0.18, 0)

  bones.thighR = new THREE.Group()
  bones.thighR.add(mesh(GEO.thigh(), clothMat))
  bones.thighR.add(bones.shinR)
  bones.thighR.position.set(0.1, -0.18, 0)

  // ── Pelvis ────────────────────────────────────────────────────────────────
  bones.pelvis = new THREE.Group()
  bones.pelvis.add(mesh(GEO.pelvis(), clothMat))
  bones.pelvis.add(bones.thighL)
  bones.pelvis.add(bones.thighR)
  bones.pelvis.position.set(0, 0.43, 0)

  // ── Torso ─────────────────────────────────────────────────────────────────
  bones.torso = new THREE.Group()
  const torsoMesh = mesh(GEO.torso(), clothMat)
  bones.torso.add(torsoMesh)
  // Sash / belt
  const beltMesh = mesh(GEO.belt(), beltMat)
  beltMesh.position.set(0, -0.17, 0.01)
  bones.torso.add(beltMesh)
  bones.torso.position.set(0, 0.57, 0)

  // ── Shoulders & Arms ─────────────────────────────────────────────────────
  const makeArm = (side) => {
    const g   = new THREE.Group()
    const shldr = mesh(GEO.shoulder(), clothMat)
    const upper = mesh(GEO.upperArm(), skinMat); upper.position.set(0, -0.14, 0)
    const lower = new THREE.Group(); lower.position.set(0, -0.28, 0)
    lower.add(mesh(GEO.lowerArm(), skinMat))
    const handMesh = mesh(GEO.hand(), skinMat)
    handMesh.position.set(0, -0.16, 0)
    lower.add(handMesh)
    g.add(shldr, upper, lower)
    g.position.set(side * 0.22, 0.17, 0)
    return { group: g, lower }
  }

  const armL = makeArm(-1); bones.armL = armL.group; bones.forearmL = armL.lower
  const armR = makeArm( 1); bones.armR = armR.group; bones.forearmR = armR.lower
  bones.torso.add(bones.armL, bones.armR)

  // ── Neck & Head ───────────────────────────────────────────────────────────
  bones.neck = new THREE.Group()
  bones.neck.add(mesh(GEO.neck(), skinMat))
  bones.neck.position.set(0, 0.29, 0)

  bones.head = new THREE.Group()
  bones.head.add(mesh(GEO.head(), skinMat))

  // Hair
  const hairMesh = mesh(GEO.hair(), hairMat)
  hairMesh.position.set(0, 0.04, -0.01)
  bones.head.add(hairMesh)

  // Eyes
  const eyeL = new THREE.Group(); eyeL.position.set(-0.045, 0.015, 0.115)
  eyeL.add(mesh(GEO.eye(), eyeWhiteMat))
  const pupilMesh = mesh(GEO.pupil(), pupilMat)
  pupilMesh.position.set(0, 0, 0.018)
  eyeL.add(pupilMesh)
  const eyeR = eyeL.clone(); eyeR.position.set(0.045, 0.015, 0.115)
  bones.head.add(eyeL, eyeR)
  bones.head.position.set(0, 0.21, 0)

  bones.neck.add(bones.head)
  bones.torso.add(bones.neck)

  // ── Assemble ──────────────────────────────────────────────────────────────
  root.add(bones.pelvis, bones.torso)
  root.position.set(0, 0.43, 0)  // lift so feet at y≈0

  // Shadow
  root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = false } })

  return { root, bones }
}

export function buildFlyingCar(primaryColor = '#2244aa') {
  const root = new THREE.Group()
  const mesh = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = true; m.receiveShadow = true
    return m
  }

  const clothMat = makeMat(primaryColor, 0.1, 0.3, 0.8)
  const canopyMat = new THREE.MeshPhysicalMaterial({ 
    color: 0x88ccff, transparent: true, opacity: 0.3, roughness: 0.1, metalness: 0.2, transmission: 0.5 
  })
  const thrusterMat = makeMat('#00ccff', 1.5)
  const chassisMat = makeMat('#1a1a2a', 0.1, 0.4, 0.6)

  // Chassis
  const body = mesh(GEO.carBody(), chassisMat)
  body.position.set(0, 0.2, 0)
  root.add(body)

  // Wings / Fins
  const wingL = mesh(GEO.carWing(), chassisMat); wingL.position.set(-0.7, 0.1, -0.4); wingL.rotation.z = -0.1
  const wingR = mesh(GEO.carWing(), chassisMat); wingR.position.set(0.7, 0.1, -0.4); wingR.rotation.z = 0.1
  root.add(wingL, wingR)

  // Thrusters (Hover engines)
  const tPos = [[-0.6, 0.1, 0.8], [0.6, 0.1, 0.8], [-0.8, 0.1, -0.8], [0.8, 0.1, -0.8]]
  tPos.forEach(p => {
    const t = mesh(GEO.thruster(), thrusterMat)
    t.position.set(p[0], p[1], p[2])
    root.add(t)
    // Blue glow light per thruster
    const light = new THREE.PointLight(0x00ccff, 0.8, 2)
    light.position.set(p[0], p[1] - 0.2, p[2])
    root.add(light)
  })

  // Canopy
  const canopy = mesh(GEO.canopy(), canopyMat)
  canopy.position.set(0, 0.45, -0.2); canopy.scale.set(1.4, 1.0, 1.8); canopy.rotation.x = 0.1
  root.add(canopy)

  // Seat / Cockpit
  const seat = new THREE.Group(); seat.position.set(0, 0.32, -0.1)
  root.add(seat)

  return { root, seat }
}

/**
 * Animate humanoid based on time `t` and action.
 * Call this every frame.
 */
export function animateHumanoid(bones, t, action = 'idle') {
  const speed  = action === 'running' ? 3.5 : action === 'walking' ? 2.0 : 0.8
  const swing  = action === 'running' ? 0.55 : action === 'walking' ? 0.38 : 0.04
  const bob    = action === 'running' ? 0.06 : action === 'walking' ? 0.04 : 0.008

  const s = Math.sin(t * speed)
  const c = Math.cos(t * speed)

  // Leg swing
  if (bones.thighL) bones.thighL.rotation.x =  s * swing
  if (bones.thighR) bones.thighR.rotation.x = -s * swing

  // Knee bend (shin)
  const kneeL = Math.max(0, -s) * swing * 0.9
  const kneeR = Math.max(0, s) * swing * 0.9
  if (bones.shinL) bones.shinL.rotation.x = -kneeL
  if (bones.shinR) bones.shinR.rotation.x = -kneeR

  // Arm swing opposite to legs
  if (bones.armL) bones.armL.rotation.x = -s * swing * 0.7
  if (bones.armR) bones.armR.rotation.x =  s * swing * 0.7

  // Body bob
  if (bones.torso) bones.torso.position.y = 0.57 + Math.abs(s) * bob

  // Idle head sway
  if (action === 'idle' && bones.head) {
    bones.head.rotation.y = Math.sin(t * 0.4) * 0.08
    bones.head.rotation.x = Math.sin(t * 0.3) * 0.03
  }

  // Dance emote
  if (action === 'dance') {
    if (bones.torso) bones.torso.rotation.z = Math.sin(t * 4) * 0.18
    if (bones.armL)  { bones.armL.rotation.x = Math.sin(t * 4) * 0.8; bones.armL.rotation.z =  0.4 + Math.cos(t * 4) * 0.3 }
    if (bones.armR)  { bones.armR.rotation.x = -Math.sin(t * 4) * 0.8; bones.armR.rotation.z = -0.4 - Math.cos(t * 4) * 0.3 }
  }

  // Wave emote
  if (action === 'wave') {
    if (bones.armR) { bones.armR.rotation.x = -0.5; bones.armR.rotation.z = -0.6 + Math.sin(t * 5) * 0.25 }
  }
}

export function animateFlyingCar(carGroup, t, action = 'idle') {
  const speed  = action === 'running' ? 3.5 : action === 'walking' ? 1.5 : 0.8
  const bob    = action === 'running' ? 0.08 : action === 'walking' ? 0.05 : 0.02
  const tilt   = action === 'running' ? 0.15 : action === 'walking' ? 0.05 : 0.02

  // Smooth hover bobbing
  carGroup.position.y = 0.8 + Math.sin(t * speed) * bob

  // Dynamic tilting based on movement
  carGroup.rotation.x = Math.sin(t * speed * 0.5) * (tilt * 0.3)
  carGroup.rotation.z = Math.cos(t * speed * 0.3) * (tilt * 0.2)
}
