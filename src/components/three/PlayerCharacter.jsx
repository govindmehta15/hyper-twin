import { useRef, useMemo, useState, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, Billboard } from '@react-three/drei'
import * as THREE from 'three'
import { latLngToVec3, EARTH_RADIUS } from './EarthGlobe'

const AVATAR_SHAPES = {
  explorer:  { bodyColor: null, hat: 'cone',    ring: true  },
  hacker:    { bodyColor: null, hat: 'cube',    ring: false },
  navigator: { bodyColor: null, hat: 'pyramid', ring: true  },
  sentinel:  { bodyColor: null, hat: 'none',    ring: false },
  architect: { bodyColor: null, hat: 'torus',   ring: true  },
}

function SpeechBubble({ text }) {
  return (
    <div style={{
      background: 'rgba(10,14,26,0.95)',
      border: '1px solid rgba(99,179,237,0.5)',
      borderRadius: 8,
      padding: '6px 10px',
      maxWidth: 180,
      fontSize: 11,
      color: '#e2e8f0',
      lineHeight: 1.4,
      backdropFilter: 'blur(8px)',
      boxShadow: '0 0 12px rgba(99,179,237,0.3)',
      whiteSpace: 'pre-wrap',
      wordBreak: 'break-word',
      pointerEvents: 'none',
    }}>
      {text}
      <div style={{
        position: 'absolute',
        bottom: -6,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 0,
        height: 0,
        borderLeft: '6px solid transparent',
        borderRight: '6px solid transparent',
        borderTop: '6px solid rgba(99,179,237,0.5)',
      }} />
    </div>
  )
}

function NameTag({ name, level, color, isself }) {
  return (
    <div style={{
      background: isself ? 'rgba(99,179,237,0.15)' : 'rgba(10,14,26,0.85)',
      border: `1px solid ${color}55`,
      borderRadius: 4,
      padding: '2px 8px',
      fontSize: 11,
      fontWeight: 600,
      color,
      letterSpacing: 0.5,
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
      display: 'flex',
      alignItems: 'center',
      gap: 4,
    }}>
      {isself && <span style={{ color: '#f6ad55', fontSize: 9 }}>YOU</span>}
      {name}
      <span style={{ fontSize: 9, color: '#63b3ed', background: 'rgba(99,179,237,0.15)', borderRadius: 3, padding: '0 4px' }}>
        Lv{level || 1}
      </span>
    </div>
  )
}

// Animated character geometry
function CharacterBody({ color, style, action, isSelf }) {
  const bodyRef = useRef()
  const headRef = useRef()
  const glowRef = useRef()
  const ringRef = useRef()
  const t = useRef(Math.random() * Math.PI * 2)

  useFrame((_, delta) => {
    t.current += delta
    const isWalking = action === 'walking'
    const isDancing = action === 'dance'

    if (bodyRef.current) {
      // Bob up and down
      bodyRef.current.position.y = Math.sin(t.current * (isWalking ? 6 : isDancing ? 8 : 2)) * 0.02
    }
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t.current * 0.8) * 0.3
      if (isDancing) headRef.current.rotation.z = Math.sin(t.current * 4) * 0.3
    }
    if (glowRef.current) {
      glowRef.current.material.opacity = 0.15 + Math.sin(t.current * 2) * 0.05
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * (isDancing ? 4 : 1)
      ringRef.current.rotation.x += delta * 0.5
    }
  })

  const bodyColor = new THREE.Color(color)
  const glowColor = new THREE.Color(color)

  return (
    <group ref={bodyRef} scale={isSelf ? 1.2 : 1}>
      {/* Outer glow */}
      <mesh ref={glowRef}>
        <sphereGeometry args={[0.065, 16, 16]} />
        <meshBasicMaterial color={glowColor} transparent opacity={0.15} side={THREE.BackSide} />
      </mesh>

      {/* Body – capsule-like (cylinder + 2 spheres) */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.028, 0.032, 0.08, 12]} />
        <meshStandardMaterial color={bodyColor} metalness={0.3} roughness={0.4} emissive={bodyColor} emissiveIntensity={0.2} />
      </mesh>

      {/* Head */}
      <group ref={headRef} position={[0, 0.065, 0]}>
        <mesh>
          <sphereGeometry args={[0.03, 16, 16]} />
          <meshStandardMaterial color={bodyColor} metalness={0.4} roughness={0.3} emissive={bodyColor} emissiveIntensity={0.4} />
        </mesh>

        {/* Eyes – two tiny glowing dots */}
        <mesh position={[0.012, 0.005, 0.025]}>
          <sphereGeometry args={[0.006, 8, 8]} />
          <meshBasicMaterial color="white" />
        </mesh>
        <mesh position={[-0.012, 0.005, 0.025]}>
          <sphereGeometry args={[0.006, 8, 8]} />
          <meshBasicMaterial color="white" />
        </mesh>
      </group>

      {/* Orbit ring for special styles */}
      {(style === 'explorer' || style === 'navigator' || style === 'architect') && (
        <mesh ref={ringRef} position={[0, 0.02, 0]} rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[0.055, 0.004, 8, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.7} />
        </mesh>
      )}

      {/* Bottom glow disc */}
      <mesh position={[0, -0.055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.04, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.3} side={THREE.DoubleSide} />
      </mesh>

      {/* isSelf crown */}
      {isSelf && (
        <mesh position={[0, 0.1, 0]}>
          <coneGeometry args={[0.012, 0.02, 6]} />
          <meshBasicMaterial color="#f6ad55" />
        </mesh>
      )}
    </group>
  )
}

export default function PlayerCharacter({ player, isSelf, speakText, onClick }) {
  const groupRef = useRef()
  const targetPos = useMemo(() => latLngToVec3(player.lat, player.lng), [player.lat, player.lng])
  const currentPos = useRef(targetPos.clone())

  useFrame((_, delta) => {
    if (!groupRef.current) return
    // Smooth lerp toward target position
    currentPos.current.lerp(targetPos, delta * 4)
    groupRef.current.position.copy(currentPos.current)

    // Orient character to face outward from globe
    const up = currentPos.current.clone().normalize()
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up)
    groupRef.current.quaternion.copy(q)
  })

  return (
    <group ref={groupRef} onClick={(e) => { e.stopPropagation(); onClick && onClick(player) }}>
      <CharacterBody
        color={player.color}
        style={player.style}
        action={player.action}
        isSelf={isSelf}
      />

      {/* Name tag billboard */}
      <Billboard position={[0, 0.18, 0]} follow lockX lockY={false} lockZ>
        <Html center distanceFactor={6} style={{ pointerEvents: 'none' }}>
          <NameTag name={player.name} level={player.level} color={player.color} isself={isSelf} />
        </Html>
      </Billboard>

      {/* Speech bubble */}
      {speakText && (
        <Billboard position={[0, 0.28, 0]} follow lockX lockY={false} lockZ>
          <Html center distanceFactor={6} style={{ pointerEvents: 'none' }}>
            <SpeechBubble text={speakText} />
          </Html>
        </Billboard>
      )}
    </group>
  )
}
