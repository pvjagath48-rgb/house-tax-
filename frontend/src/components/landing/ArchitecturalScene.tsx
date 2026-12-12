import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';

function Building() {
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Group>(null);
  const frame = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const updatePointer = (event: PointerEvent) => {
      frame.current.x = (event.clientX / window.innerWidth - 0.5) * 0.18;
      frame.current.y = (event.clientY / window.innerHeight - 0.5) * 0.12;
    };
    window.addEventListener('pointermove', updatePointer, { passive: true });
    return () => window.removeEventListener('pointermove', updatePointer);
  }, []);

  useFrame((state) => {
    if (!group.current) return;
    const scrollOffset = Math.min(window.scrollY / window.innerHeight, 1);
    const automaticOrbit = state.clock.elapsedTime * 0.11;
    group.current.rotation.y = THREE.MathUtils.lerp(
      group.current.rotation.y,
      automaticOrbit + frame.current.x - 0.16 - scrollOffset * 0.12,
      0.035,
    );
    group.current.rotation.x = THREE.MathUtils.lerp(
      group.current.rotation.x,
      frame.current.y,
      0.035,
    );
    group.current.position.y = Math.sin(state.clock.elapsedTime * 0.35) * 0.07 - scrollOffset * 0.12;
    if (halo.current) {
      halo.current.rotation.z = state.clock.elapsedTime * 0.09;
      halo.current.rotation.x = 1.2 + Math.sin(state.clock.elapsedTime * 0.22) * 0.04;
    }
  });

  const floors = Array.from({ length: 9 });
  const verticalPanels = [-1.42, -0.96, -0.48, 0, 0.48, 0.96, 1.42];

  return (
    <group ref={group} position={[0.15, -0.35, 0]} rotation={[0, -0.16, 0]}>
      <group ref={halo}>
        {[2.65, 3.05, 3.42].map((radius, index) => (
          <mesh key={radius} rotation={[Math.PI / 2, 0, index * 0.22]}>
            <torusGeometry args={[radius, 0.008, 8, 96]} />
            <meshBasicMaterial
              color="#00E58A"
              transparent
              opacity={index === 1 ? 0.28 : 0.14}
            />
          </mesh>
        ))}
      </group>

      <mesh position={[0, 1.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.55, 3.42, 1.72]} />
        <meshPhysicalMaterial
          color="#0D1713"
          metalness={0.48}
          roughness={0.18}
          clearcoat={0.8}
          clearcoatRoughness={0.16}
          emissive="#06140F"
          emissiveIntensity={0.22}
        />
      </mesh>
      {floors.map((_, index) => (
        <mesh key={`floor-${index}`} position={[0, 0.02 + index * 0.38, 0.875]}>
          <boxGeometry args={[3.2, 0.018, 0.018]} />
          <meshStandardMaterial
            color="#00E58A"
            emissive="#00A86B"
            emissiveIntensity={index % 3 === 0 ? 2.4 : 1.05}
          />
        </mesh>
      ))}
      {floors.slice(1, -1).map((_, index) => {
        const y = 0.4 + index * 0.38;
        return (
          <group key={`balcony-${index}`} position={[0, y, 1.03]}>
            <mesh position={[0, -0.08, 0]}>
              <boxGeometry args={[1.35, 0.08, 0.42]} />
              <meshStandardMaterial color="#26332D" metalness={0.82} roughness={0.2} />
            </mesh>
            {[-0.58, 0, 0.58].map((x) => (
              <mesh key={x} position={[x, 0.16, 0.15]}>
                <boxGeometry args={[0.018, 0.4, 0.018]} />
                <meshStandardMaterial color="#9AA9A1" metalness={0.9} roughness={0.18} />
              </mesh>
            ))}
            <mesh position={[0, 0.35, 0.15]}>
              <boxGeometry args={[1.2, 0.018, 0.018]} />
              <meshStandardMaterial color="#9AA9A1" metalness={0.9} roughness={0.18} />
            </mesh>
          </group>
        );
      })}
      {verticalPanels.map((x) => (
        <mesh key={x} position={[x, 1.15, 0.805]}>
          <boxGeometry args={[0.022, 3.05, 0.022]} />
          <meshStandardMaterial
            color="#063D2B"
            metalness={0.7}
            roughness={0.18}
            emissive="#00E58A"
            emissiveIntensity={0.24}
          />
        </mesh>
      ))}
      {[-1.18, -0.59, 0, 0.59, 1.18].map((x) => (
        <mesh key={`glass-${x}`} position={[x, 1.18, 0.89]}>
          <planeGeometry args={[0.48, 2.72]} />
          <meshPhysicalMaterial
            color="#154D3B"
            transparent
            opacity={0.34}
            metalness={0.12}
            roughness={0.08}
            transmission={0.18}
          />
        </mesh>
      ))}
      <mesh position={[0, 3.32, -0.05]} castShadow>
        <boxGeometry args={[4.05, 0.16, 2.08]} />
        <meshStandardMaterial
          color="#151D19"
          metalness={0.88}
          roughness={0.14}
          emissive="#00A86B"
          emissiveIntensity={0.12}
        />
      </mesh>
      <mesh position={[0, -0.55, 0.82]}>
        <boxGeometry args={[0.96, 1.48, 0.09]} />
        <meshStandardMaterial
          color="#06110D"
          emissive="#00E58A"
          emissiveIntensity={0.72}
          metalness={0.58}
          roughness={0.12}
        />
      </mesh>
      {[0, 1, 2, 3, 4].map((index) => (
        <mesh key={`tower-${index}`} position={[(-2 + index) * 0.92, -0.25, -1.25]}>
          <boxGeometry args={[0.58, 2.18, 0.58]} />
          <meshPhysicalMaterial
            color="#0B100E"
            metalness={0.72}
            roughness={0.22}
            clearcoat={0.5}
          />
        </mesh>
      ))}
      <mesh position={[0, -1.42, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial
          color="#050706"
          metalness={0.35}
          roughness={0.4}
          transparent
          opacity={0.92}
        />
      </mesh>
      <gridHelper args={[9, 18, '#00A86B', '#10231C']} position={[0, -1.405, 0]} />
    </group>
  );
}

function ParticleField() {
  const points = useRef<THREE.Points>(null);
  const positions = new Float32Array(
    Array.from({ length: 180 * 3 }, () => (Math.random() - 0.5) * 9),
  );

  useFrame((state) => {
    if (!points.current) return;
    points.current.rotation.y = state.clock.elapsedTime * 0.022;
    points.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.12) * 0.025;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#00E58A"
        size={0.022}
        transparent
        opacity={0.48}
        sizeAttenuation
      />
    </points>
  );
}

export function ArchitecturalScene() {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = hostRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry?.isIntersecting ?? false),
      { threshold: 0.12 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  if (reducedMotion) {
    return (
      <div ref={hostRef} className="cinematic-3d-fallback" aria-hidden="true">
        <div className="cinematic-3d-fallback-core" />
      </div>
    );
  }

  return (
    <div ref={hostRef} className="cinematic-3d" aria-label="Interactive futuristic NIVARA architecture">
      {visible && (
        <Canvas
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          camera={{ position: [0, 0.72, 5.7], fov: 36 }}
          onCreated={({ gl }) => gl.setClearColor('#050706', 0)}
        >
          <ambientLight intensity={0.48} />
          <directionalLight position={[4, 6, 4]} intensity={2.2} color="#F5F7F5" />
          <pointLight position={[-3, 1, 3]} intensity={18} distance={7} color="#00E58A" />
          <Building />
          <ParticleField />
        </Canvas>
      )}
    </div>
  );
}
