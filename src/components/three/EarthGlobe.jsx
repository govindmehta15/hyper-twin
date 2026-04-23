import { useRef, useMemo, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Sphere, useTexture, Stars, Html } from '@react-three/drei'
import * as THREE from 'three'
import { useWorldStore } from '../../store/worldStore'

export const EARTH_RADIUS = 2

// Convert lat/lng to 3D position on sphere surface
export function latLngToVec3(lat, lng, r = EARTH_RADIUS + 0.01) {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lng + 180) * (Math.PI / 180)
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  )
}

// Atmospheric glow shell
function Atmosphere() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      c: { value: 0.3 },
      p: { value: 4.5 },
      glowColor: { value: new THREE.Color(0x4488ff) },
      viewVector: { value: new THREE.Vector3() },
    },
    vertexShader: `
      uniform vec3 viewVector;
      uniform float c;
      uniform float p;
      varying float intensity;
      void main(){
        vec3 vNormal = normalize(normalMatrix * normal);
        vec3 vNormel = normalize(normalMatrix * viewVector);
        intensity = pow(c - dot(vNormal, vNormel), p);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      varying float intensity;
      void main(){
        vec3 glow = glowColor * intensity;
        gl_FragColor = vec4(glow, intensity * 0.6);
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
  }), [])

  const ref = useRef()
  const { camera } = useThree()

  useFrame(() => {
    if (ref.current) {
      mat.uniforms.viewVector.value.copy(camera.position)
        .sub(ref.current.position).normalize()
    }
  })

  return <mesh ref={ref} scale={1.15}><sphereGeometry args={[EARTH_RADIUS, 64, 64]} /><primitive object={mat} /></mesh>
}

// Grid lines on globe surface
function GlobeGrid() {
  const geo = useMemo(() => {
    const pts = []
    // Latitude lines every 30°
    for (let lat = -60; lat <= 60; lat += 30) {
      for (let lng = -180; lng < 180; lng += 2) {
        pts.push(latLngToVec3(lat, lng, EARTH_RADIUS + 0.005))
        pts.push(latLngToVec3(lat, lng + 2, EARTH_RADIUS + 0.005))
      }
    }
    // Longitude lines every 30°
    for (let lng = -180; lng < 180; lng += 30) {
      for (let lat = -80; lat < 80; lat += 2) {
        pts.push(latLngToVec3(lat, lng, EARTH_RADIUS + 0.005))
        pts.push(latLngToVec3(lat + 2, lng, EARTH_RADIUS + 0.005))
      }
    }
    const g = new THREE.BufferGeometry()
    g.setFromPoints(pts)
    return g
  }, [])

  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#1a3a5c" transparent opacity={0.3} />
    </lineSegments>
  )
}

export default function EarthGlobe({ onClick, onDoubleClick }) {
  const globeRef = useRef()
  const cloudRef = useRef()

  // Earth textures from local public directory
  const [earthMap, earthBump, earthSpec, cloudMap] = useTexture([
    '/textures/planets/earth_atmos_2048.jpg',
    '/textures/planets/earth_normal_2048.jpg',
    '/textures/planets/earth_specular_2048.jpg',
    '/textures/planets/earth_clouds_1024.png',
  ])

  useEffect(() => {
    // Once this renders, textures are loaded
    if (earthMap && earthBump && earthSpec && cloudMap) {
      useWorldStore.getState().setLoadingStatus('textures', true)
      // Visuals are officially ready when the major scene components are on GPU
      useWorldStore.getState().setLoadingStatus('visuals', true)
    }
  }, [earthMap, earthBump, earthSpec, cloudMap])

  useFrame((_, delta) => {
    if (cloudRef.current) cloudRef.current.rotation.y += delta * 0.015
  })

  const _lngLatFromEvent = (e) => {
    const point = e.point.clone().normalize()
    const lat = 90 - Math.acos(point.y) * (180 / Math.PI)
    const lng = Math.atan2(point.z, -point.x) * (180 / Math.PI) - 180
    return [lat, Math.max(-180, Math.min(180, lng))]
  }

  const handleClick = (e) => {
    e.stopPropagation()
    if (onClick) onClick(..._lngLatFromEvent(e))
  }

  const handleDoubleClick = (e) => {
    e.stopPropagation()
    if (onDoubleClick) onDoubleClick(..._lngLatFromEvent(e))
  }

  return (
    <group>
      {/* Earth surface — click to teleport, double-click to enter street */}
      <mesh ref={globeRef} onClick={handleClick} onDoubleClick={handleDoubleClick}>
        <sphereGeometry args={[EARTH_RADIUS, 64, 64]} />
        <meshPhongMaterial
          map={earthMap}
          bumpMap={earthBump}
          bumpScale={0.05}
          specularMap={earthSpec}
          specular={new THREE.Color(0x333333)}
          shininess={15}
        />
      </mesh>

      {/* Cloud layer */}
      <mesh ref={cloudRef}>
        <sphereGeometry args={[EARTH_RADIUS + 0.02, 64, 64]} />
        <meshPhongMaterial map={cloudMap} transparent opacity={0.4} depthWrite={false} />
      </mesh>

      {/* Grid overlay */}
      <GlobeGrid />

      {/* Atmospheric glow */}
      <Atmosphere />

      {/* Stars background */}
      <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={0.3} />
    </group>
  )
}
