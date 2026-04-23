import { useRef, useEffect, useCallback } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'
import EarthGlobe from './EarthGlobe'
import PlayerCharacter from './PlayerCharacter'
import DataLayers from './DataLayers'
import { useWorldStore } from '../../store/worldStore'
import { sendMove } from '../../hooks/useMultiplayer'

// ─── Camera auto-follow self ───────────────────────────────────────────────────
function CameraController({ controlsRef }) {
  const { camera } = useThree()
  const cameraTarget = useWorldStore(s => s.cameraTarget)
  const targetRef = useRef(null)

  useEffect(() => {
    if (cameraTarget) targetRef.current = cameraTarget.clone()
  }, [cameraTarget])

  useFrame((_, delta) => {
    if (!targetRef.current || !controlsRef.current) return
    controlsRef.current.target.lerp(targetRef.current, delta * 2)
    controlsRef.current.update()
  })

  return null
}

// ─── Click-to-move handler (globe surface click → move self there) ────────────
function GlobeClickHandler({ onGlobeClick }) {
  return null
}

// ─── Inner scene ───────────────────────────────────────────────────────────────
function Scene({ layers, onCityClick }) {
  const controlsRef = useRef()
  const {
    players, self, speaking, quakes, flights, posts, iss, wildfires, timeYear,
    setSelectedPlayer,
  } = useWorldStore()

  const handleGlobeClick = useCallback((lat, lng) => {
    if (!self) return
    sendMove(lat, lng, 'walking')
    // Double-click enters street mode — single click just teleports
  }, [self])

  const handlePlayerClick = useCallback((player) => {
    setSelectedPlayer(player)
  }, [setSelectedPlayer])

  // Ambient + directional lights
  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 3, 5]} intensity={1.2} castShadow />
      <pointLight position={[-5, -3, -5]} intensity={0.3} color="#4488ff" />

      <PerspectiveCamera makeDefault position={[0, 0, 6]} fov={45} />
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        minDistance={2.5}
        maxDistance={12}
        enablePan={false}
        rotateSpeed={0.5}
        zoomSpeed={0.8}
      />
      <CameraController controlsRef={controlsRef} />

      {/* Earth — single click teleports, double-click enters street */}
      <EarthGlobe
        onClick={handleGlobeClick}
        onDoubleClick={onCityClick}
      />

      {/* Data overlays */}
      <DataLayers
        layers={layers}
        quakes={quakes}
        flights={flights}
        posts={posts}
        iss={iss}
        wildfires={wildfires}
        timeYear={timeYear}
        onPostClick={() => setSelectedPlayer(null)}
      />

      {/* All players */}
      {Object.values(players).map(player => (
        <PlayerCharacter
          key={player.id}
          player={player}
          isSelf={self && player.id === self.id}
          speakText={speaking[player.id]?.until > Date.now() ? speaking[player.id].text : null}
          onClick={handlePlayerClick}
        />
      ))}
    </>
  )
}

export default function WorldScene({ layers, onCityClick }) {
  return (
    <Canvas
      style={{ height: '100%', width: '100%', background: '#020408' }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      dpr={[1, 2]}
    >
      <Scene layers={layers} onCityClick={onCityClick} />
    </Canvas>
  )
}
