import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Billboard } from '@react-three/drei'
import * as THREE from 'three'
import { latLngToVec3, EARTH_RADIUS } from './EarthGlobe'
import { WORLD_CITIES, POPULATION_HEATMAP } from '../../data/cities'

// ─── Earthquake markers ────────────────────────────────────────────────────────
function QuakeMarker({ quake }) {
  const ringRef = useRef()
  const t = useRef(Math.random() * Math.PI * 2)
  const pos = useMemo(() => latLngToVec3(quake.lat, quake.lng), [quake.lat, quake.lng])
  const mag = quake.mag || 1
  const r   = Math.max(0.01, mag * 0.012)
  const col = mag >= 6 ? '#ff4444' : mag >= 5 ? '#fc8181' : mag >= 4 ? '#f6ad55' : '#faf089'
  const up  = pos.clone().normalize()
  const q   = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), up)

  useFrame((_,d) => {
    t.current += d
    if (ringRef.current) {
      const s = 1 + Math.sin(t.current * 2) * 0.4
      ringRef.current.scale.setScalar(s)
      ringRef.current.material.opacity = 0.55 - Math.sin(t.current*2)*0.25
    }
  })
  return (
    <group position={pos} quaternion={q}>
      <mesh><sphereGeometry args={[r,8,8]}/><meshBasicMaterial color={col}/></mesh>
      <mesh ref={ringRef} position={[0,r,0]} rotation={[-Math.PI/2,0,0]}>
        <ringGeometry args={[r*1.5,r*2.8,16]}/><meshBasicMaterial color={col} transparent opacity={0.5} side={THREE.DoubleSide}/>
      </mesh>
      {mag >= 4 && (
        <Billboard follow lockX lockY={false} lockZ>
          <Html center distanceFactor={8} style={{ pointerEvents:'none' }}>
            <div style={{ background:'rgba(10,14,26,0.88)', border:`1px solid ${col}88`, borderRadius:4,
              padding:'2px 6px', fontSize:10, color:col, whiteSpace:'nowrap' }}>
              M{mag.toFixed(1)} · {quake.place?.split(',')[0] || '?'}
            </div>
          </Html>
        </Billboard>
      )}
    </group>
  )
}

// ─── Flight markers ────────────────────────────────────────────────────────────
function FlightMarker({ flight }) {
  const meshRef = useRef()
  const t = useRef(Math.random() * Math.PI * 2)
  const pos = useMemo(() => latLngToVec3(flight.lat, flight.lng, EARTH_RADIUS + 0.08), [flight.lat, flight.lng])
  const up  = pos.clone().normalize()
  const q   = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), up)

  useFrame((_,d) => { t.current += d; if (meshRef.current) meshRef.current.material.opacity = 0.6 + Math.sin(t.current*3)*0.3 })

  return (
    <group position={pos} quaternion={q}>
      <mesh ref={meshRef}><boxGeometry args={[0.015,0.005,0.025]}/><meshBasicMaterial color="#63b3ed" transparent opacity={0.8}/></mesh>
      <Billboard follow lockX lockY={false} lockZ>
        <Html center distanceFactor={12} style={{ pointerEvents:'none' }}>
          <div style={{ fontSize:9, color:'#63b3ed', background:'rgba(10,14,26,0.7)', padding:'1px 4px', borderRadius:3,
            whiteSpace:'nowrap', border:'1px solid #63b3ed33' }}>✈ {flight.callsign}</div>
        </Html>
      </Billboard>
    </group>
  )
}

// ─── ISS marker ────────────────────────────────────────────────────────────────
function ISSMarker({ iss }) {
  const meshRef = useRef()
  const glowRef = useRef()
  const t = useRef(0)
  const pos = useMemo(() => latLngToVec3(iss.lat, iss.lng, EARTH_RADIUS + 0.12), [iss.lat, iss.lng])
  const up  = pos.clone().normalize()
  const q   = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), up)

  useFrame((_,d) => {
    t.current += d
    if (glowRef.current) glowRef.current.material.opacity = 0.3 + Math.sin(t.current*2)*0.2
  })

  return (
    <group position={pos} quaternion={q}>
      {/* Solar panel left */}
      <mesh position={[-0.04,0,0]}><boxGeometry args={[0.04,0.002,0.015]}/><meshBasicMaterial color="#f6ad55"/></mesh>
      {/* Solar panel right */}
      <mesh position={[0.04,0,0]}><boxGeometry args={[0.04,0.002,0.015]}/><meshBasicMaterial color="#f6ad55"/></mesh>
      {/* Body */}
      <mesh ref={meshRef}><boxGeometry args={[0.02,0.01,0.03]}/><meshBasicMaterial color="#e2e8f0"/></mesh>
      {/* Glow */}
      <mesh ref={glowRef}><sphereGeometry args={[0.025,8,8]}/><meshBasicMaterial color="#f6ad55" transparent opacity={0.25}/></mesh>
      <Billboard follow lockX lockY={false} lockZ>
        <Html center distanceFactor={5} style={{ pointerEvents:'none' }}>
          <div style={{ background:'rgba(0,0,0,0.85)', border:'1px solid #f6ad55', borderRadius:4,
            padding:'3px 8px', fontSize:10, color:'#f6ad55', whiteSpace:'nowrap', fontWeight:700 }}>
            🛸 ISS · {iss.alt}km · {(iss.speed/1000).toFixed(1)}km/s
          </div>
        </Html>
      </Billboard>
    </group>
  )
}

// ─── Wildfire markers ──────────────────────────────────────────────────────────
function WildfireMarker({ fire }) {
  const t = useRef(Math.random() * Math.PI * 2)
  const flameRef = useRef()
  const pos = useMemo(() => latLngToVec3(fire.lat, fire.lng, EARTH_RADIUS + 0.005), [fire.lat, fire.lng])
  const up  = pos.clone().normalize()
  const q   = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), up)

  useFrame((_,d) => {
    t.current += d * 3
    if (flameRef.current) {
      flameRef.current.scale.y = 0.8 + Math.sin(t.current) * 0.4
      flameRef.current.material.opacity = 0.7 + Math.sin(t.current*1.3)*0.3
    }
  })

  return (
    <group position={pos} quaternion={q}>
      <mesh ref={flameRef} position={[0,0.012,0]}>
        <coneGeometry args={[0.008,0.025,6]}/><meshBasicMaterial color="#ff6600" transparent opacity={0.85}/>
      </mesh>
      <mesh><sphereGeometry args={[0.007,6,6]}/><meshBasicMaterial color="#ff2200"/></mesh>
    </group>
  )
}

// ─── City markers ──────────────────────────────────────────────────────────────
function CityMarker({ city }) {
  const ringRef = useRef()
  const t = useRef(Math.random() * Math.PI * 2)
  const pos = useMemo(() => latLngToVec3(city.lat, city.lng), [city.lat, city.lng])
  const up  = pos.clone().normalize()
  const q   = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), up)
  const scale = city.pop > 20e6 ? 1.5 : city.pop > 10e6 ? 1.2 : city.pop > 5e6 ? 1.0 : 0.7

  useFrame((_,d) => {
    t.current += d
    if (ringRef.current) {
      const s = scale * (1 + Math.sin(t.current * 1.5) * 0.15)
      ringRef.current.scale.setScalar(s)
    }
  })

  return (
    <group position={pos} quaternion={q}>
      <mesh><sphereGeometry args={[0.008*scale,8,8]}/><meshBasicMaterial color="#68d391"/></mesh>
      <mesh ref={ringRef} rotation={[-Math.PI/2,0,0]}>
        <ringGeometry args={[0.012*scale,0.018*scale,12]}/><meshBasicMaterial color="#68d391" transparent opacity={0.4} side={THREE.DoubleSide}/>
      </mesh>
      <mesh position={[0,0.02*scale,0]}>
        <cylinderGeometry args={[0.002,0.002,0.04*scale,6]}/><meshBasicMaterial color="#68d391" transparent opacity={0.3}/>
      </mesh>
      {city.pop > 8e6 && (
        <Billboard follow lockX lockY={false} lockZ>
          <Html center distanceFactor={6} style={{ pointerEvents:'none' }}>
            <div style={{ fontSize:10, color:'#68d391', fontWeight:600, whiteSpace:'nowrap', textShadow:'0 0 6px #68d391' }}>{city.name}</div>
          </Html>
        </Billboard>
      )}
    </group>
  )
}

// ─── Heatmap ───────────────────────────────────────────────────────────────────
function HeatPoint({ lat, lng, intensity }) {
  const pos = useMemo(() => latLngToVec3(lat, lng, EARTH_RADIUS + 0.002), [lat, lng])
  const col = intensity > 0.8 ? '#ff4444' : intensity > 0.6 ? '#ff8800' : '#ffcc00'
  return <mesh position={pos}><sphereGeometry args={[0.04*intensity,6,6]}/><meshBasicMaterial color={col} transparent opacity={intensity*0.25}/></mesh>
}

// ─── Post pin ──────────────────────────────────────────────────────────────────
export function PostPin({ post, onClick }) {
  const pos = useMemo(() => latLngToVec3(post.lat, post.lng, EARTH_RADIUS + 0.03), [post.lat, post.lng])
  const up  = pos.clone().normalize()
  const q   = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), up)
  return (
    <group position={pos} quaternion={q} onClick={e => { e.stopPropagation(); onClick?.(post) }}>
      <mesh><sphereGeometry args={[0.018,8,8]}/><meshBasicMaterial color={post.authorColor}/></mesh>
      <Billboard follow lockX lockY={false} lockZ>
        <Html center distanceFactor={7} style={{ pointerEvents:'none' }}>
          <div style={{ background:'rgba(10,14,26,0.9)', border:`1px solid ${post.authorColor}66`, borderRadius:6,
            padding:'4px 8px', maxWidth:160, fontSize:10, color:'#e2e8f0', overflow:'hidden',
            textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
            <span style={{ color:post.authorColor, fontWeight:600 }}>{post.authorName}</span>: {post.text.slice(0,40)}
          </div>
        </Html>
      </Billboard>
    </group>
  )
}

// ─── Future overlay (year > now shows sea-level rise + growth rings) ───────────
function FutureOverlay({ timeYear }) {
  const currentYear = new Date().getFullYear()
  const delta = timeYear - currentYear
  if (delta <= 0) return null

  // Sea level rise: ~3mm/year currently, accelerating
  const sealevelM   = delta * 0.006
  const tempIncrease = delta * 0.028
  const popGrowthB   = (8.1 + delta * 0.07).toFixed(1)

  return (
    <Billboard follow={false} position={[0, 3.2, 0]}>
      <Html center style={{ pointerEvents:'none' }}>
        <div style={{ background:'rgba(0,0,0,0.75)', border:'1px solid #f6ad55', borderRadius:10,
          padding:'12px 20px', fontSize:12, color:'#f6e05e', textAlign:'center', minWidth:220,
          backdropFilter:'blur(6px)', fontFamily:'monospace' }}>
          <div style={{ fontSize:18, fontWeight:800, color:'#f6ad55', letterSpacing:4 }}>YEAR {timeYear}</div>
          <div style={{ color:'#94a3b8', fontSize:10, marginBottom:8 }}>PROJECTED SIMULATION</div>
          <div>🌊 Sea rise: +{(sealevelM*100).toFixed(0)}cm</div>
          <div>🌡️ Temp: +{tempIncrease.toFixed(1)}°C above 2024</div>
          <div>👥 Population: ~{popGrowthB}B</div>
          <div>🛸 Satellites: ~{(8800 + delta*150).toLocaleString()}</div>
        </div>
      </Html>
    </Billboard>
  )
}

// ─── Main export ───────────────────────────────────────────────────────────────
export default function DataLayers({ layers, quakes, flights, posts, iss, wildfires, timeYear, onPostClick }) {
  return (
    <group>
      {layers.heatmap && POPULATION_HEATMAP.map(([lat,lng,i],idx) => (
        <HeatPoint key={idx} lat={lat} lng={lng} intensity={i} />
      ))}

      {layers.cities && WORLD_CITIES.map((c,i) => (
        <CityMarker key={i} city={c} />
      ))}

      {layers.earthquakes && quakes.map(q => (
        <QuakeMarker key={q.id} quake={q} />
      ))}

      {layers.flights && flights.map(f => (
        <FlightMarker key={f.icao} flight={f} />
      ))}

      {layers.iss && iss && (
        <ISSMarker iss={iss} />
      )}

      {layers.wildfires && wildfires?.map(f => (
        <WildfireMarker key={f.id} fire={f} />
      ))}

      {layers.posts && posts.map(p => (
        <PostPin key={p.id} post={p} onClick={onPostClick} />
      ))}

      <FutureOverlay timeYear={timeYear || new Date().getFullYear()} />
    </group>
  )
}
