import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import * as THREE from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined' || typeof WebGLRenderingContext === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function WebGLResourceGuard({ onContextLost }: { onContextLost: () => void }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const domElement = gl.domElement;
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      onContextLost();
    };
    domElement.addEventListener('webglcontextlost', handleContextLost, false);

    return () => {
      domElement.removeEventListener('webglcontextlost', handleContextLost, false);
      scene.traverse((obj) => {
        const meshLike = obj as THREE.Mesh;
        if (meshLike.geometry) {
          meshLike.geometry.dispose();
        }
        const mat = meshLike.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });
      gl.dispose();
    };
  }, [gl, scene, onContextLost]);

  return null;
}

export type ArchitecturalDetailKey = 'windows' | 'structure' | 'boundaries' | 'location';

export interface ArchitecturalSceneProps {
  mode?: 'hero' | 'story';
  storyProgressRef?: MutableRefObject<number>;
  activeDetail?: ArchitecturalDetailKey | null;
}

function ArchitecturalHouse({
  mode = 'hero',
  isCompactViewport = false,
  storyProgressRef,
  activeDetail,
}: ArchitecturalSceneProps & { isCompactViewport?: boolean }) {
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);
  const windowsGlowRef = useRef<THREE.Group>(null);
  const structureGlowRef = useRef<THREE.Group>(null);
  const boundaryGroupRef = useRef<THREE.Group>(null);
  const frame = useRef({ x: 0, y: 0 });
  const scaleTarget = useRef(new THREE.Vector3(1, 1, 1));
  const lookAtTarget = useMemo(() => new THREE.Vector3(0, 0.32, 0), []);

  useEffect(() => {
    const updatePointer = (event: PointerEvent) => {
      frame.current.x = (event.clientX / window.innerWidth - 0.5) * 0.24;
      frame.current.y = (event.clientY / window.innerHeight - 0.5) * 0.12;
    };
    window.addEventListener('pointermove', updatePointer, { passive: true });
    return () => window.removeEventListener('pointermove', updatePointer);
  }, []);

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    const p = mode === 'story' ? THREE.MathUtils.clamp(storyProgressRef?.current ?? 0, 0, 1) : 0;
    const scrollOffset = mode === 'hero' ? Math.min(window.scrollY / window.innerHeight, 1) : 0;

    // 4-stage Apple-style scroll choreography:
    // 0.00-0.25: Approach | 0.25-0.55: Orbit sides | 0.55-0.80: Detail inspection | 0.80-1.00: Property Management overview
    const approachT = THREE.MathUtils.smoothstep(p, 0, 0.26);
    const orbitT = THREE.MathUtils.smoothstep(p, 0.22, 0.62);
    const detailT = THREE.MathUtils.smoothstep(p, 0.52, 0.82);
    const exitT = THREE.MathUtils.smoothstep(p, 0.8, 1);

    const baseAngle = mode === 'hero' ? -0.44 : -0.38;
    const gentleFloat = Math.sin(t * 0.45) * 0.04;
    const idleSway = Math.sin(t * 0.22) * 0.07;

    const targetRotY =
      mode === 'story'
        ? baseAngle + frame.current.x * 0.65 + orbitT * Math.PI * 1.45 + exitT * 0.35
        : baseAngle + idleSway + frame.current.x - scrollOffset * 0.18;

    const targetRotX =
      mode === 'story'
        ? 0.05 + frame.current.y * 0.5 - approachT * 0.03 + exitT * 0.14
        : 0.04 + frame.current.y * 0.65;

    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, targetRotY, 0.055);
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, targetRotX, 0.055);
    group.current.position.y =
      (mode === 'hero' ? -0.34 : -0.38) + gentleFloat - scrollOffset * 0.18 - exitT * 0.12;

    const targetScale =
      mode === 'story' ? 1 + approachT * 0.14 + detailT * 0.06 - exitT * 0.16 : 1;
    scaleTarget.current.set(targetScale, targetScale, targetScale);
    group.current.scale.lerp(scaleTarget.current, 0.06);

    const targetCamZ =
      mode === 'story'
        ? 6.2 - approachT * 1.85 + exitT * 1.15
        : isCompactViewport
          ? 7.0
          : 5.85 + scrollOffset * 0.55;
    const targetCamY =
      mode === 'story' ? 1.22 - approachT * 0.34 + exitT * 0.58 : 1.04 + scrollOffset * 0.15;
    // SECTION 1: Center the 3D house horizontally in Hero mode
    const targetCamX = 0;
    lookAtTarget.set(0, mode === 'story' ? 0.28 + exitT * 0.1 : 0.26, 0);

    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetCamX, 0.05);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetCamY, 0.05);
    state.camera.position.z = THREE.MathUtils.lerp(state.camera.position.z, targetCamZ, 0.05);
    state.camera.lookAt(lookAtTarget);

    // Highlight intensity curves for Section 4 (or explicit interactive detail hover)
    const detailStageActive = p >= 0.48 && p <= 0.88;
    const isWindowHighlight =
      activeDetail === 'windows' || (detailStageActive && !activeDetail);
    const isStructureHighlight =
      activeDetail === 'structure' || (detailStageActive && !activeDetail);
    const isBoundaryHighlight =
      activeDetail === 'boundaries' || (detailStageActive && !activeDetail) || exitT > 0.1;
    const isLocationHighlight =
      activeDetail === 'location' || (detailStageActive && !activeDetail) || exitT > 0.1;

    if (halo.current) {
      halo.current.rotation.z = t * (isLocationHighlight ? 0.16 : 0.075);
      halo.current.rotation.x = 1.48 + Math.sin(t * 0.28) * 0.03;
      halo.current.children.forEach((child, idx) => {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const targetOpacity = isLocationHighlight
          ? idx === 0
            ? 0.65
            : 0.45
          : idx === 0
            ? 0.2
            : 0.11;
        mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, 0.08);
      });
    }

    if (beaconRef.current) {
      const mat = beaconRef.current.material as THREE.MeshStandardMaterial;
      const targetIntensity = isStructureHighlight ? 2.6 : 1.35 + Math.sin(t * 1.8) * 0.35;
      mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetIntensity, 0.08);
    }

    if (windowsGlowRef.current) {
      windowsGlowRef.current.children.forEach((child) => {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const targetEmissive = isWindowHighlight ? 2.2 : 0.25;
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetEmissive, 0.08);
      });
    }

    if (structureGlowRef.current) {
      structureGlowRef.current.children.forEach((child) => {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const targetEmissive = isStructureHighlight ? 1.85 : 0.3;
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetEmissive, 0.08);
      });
    }

    if (boundaryGroupRef.current) {
      boundaryGroupRef.current.children.forEach((child) => {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const targetEmissive = isBoundaryHighlight ? 2.4 : 0.45;
        mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, targetEmissive, 0.08);
      });
    }
  });

  const louverPositions = [-1.1, -0.78, -0.46, -0.14, 0.18];
  const groundMullions = [-0.9, -0.3, 0.3, 0.9];
  const stepOffsets = [0, 0.28, 0.56];
  const cornerBeacons: Array<[number, number]> = [
    [-2.14, -1.52],
    [2.14, -1.52],
    [-2.14, 1.52],
    [2.14, 1.52],
  ];

  return (
    <group ref={group} position={[0, -0.34, 0]} rotation={[0.04, -0.44, 0]}>
      {/* Orbital Survey Telemetry Rings (Location Details) */}
      <group ref={halo} position={[0, 0.55, 0]}>
        {[2.85, 3.35].map((radius, index) => (
          <mesh key={radius} rotation={[Math.PI / 2, 0, index * 0.35]}>
            <torusGeometry args={[radius, 0.007, 8, 96]} />
            <meshBasicMaterial
              color={index === 0 ? '#00E58A' : '#C9FF4A'}
              transparent
              opacity={index === 0 ? 0.2 : 0.11}
            />
          </mesh>
        ))}
      </group>

      {/* Architectural Site Base & Stepped Plinth */}
      <mesh position={[0, -0.82, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.2, 3.15]} />
        <meshStandardMaterial color="#090E0C" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0.05, -0.68, 0.05]} receiveShadow>
        <boxGeometry args={[3.9, 0.1, 2.7]} />
        <meshStandardMaterial color="#121A16" metalness={0.62} roughness={0.28} />
      </mesh>

      {/* Property Boundaries Subsystem: Glowing Perimeter Bars & Survey Corner Beacons */}
      <group ref={boundaryGroupRef}>
        <mesh position={[0, -0.71, 1.52]}>
          <boxGeometry args={[4.3, 0.018, 0.02]} />
          <meshStandardMaterial color="#C9FF4A" emissive="#C9FF4A" emissiveIntensity={0.45} />
        </mesh>
        <mesh position={[0, -0.71, -1.52]}>
          <boxGeometry args={[4.3, 0.018, 0.02]} />
          <meshStandardMaterial color="#C9FF4A" emissive="#C9FF4A" emissiveIntensity={0.45} />
        </mesh>
        <mesh position={[-2.14, -0.71, 0]}>
          <boxGeometry args={[0.02, 0.018, 3.04]} />
          <meshStandardMaterial color="#C9FF4A" emissive="#C9FF4A" emissiveIntensity={0.45} />
        </mesh>
        <mesh position={[2.14, -0.71, 0]}>
          <boxGeometry args={[0.02, 0.018, 3.04]} />
          <meshStandardMaterial color="#C9FF4A" emissive="#C9FF4A" emissiveIntensity={0.45} />
        </mesh>
        {cornerBeacons.map(([cx, cz], idx) => (
          <mesh key={`corner-${idx}`} position={[cx, -0.58, cz]}>
            <boxGeometry args={[0.045, 0.28, 0.045]} />
            <meshStandardMaterial color="#00E58A" emissive="#C9FF4A" emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>

      {/* Reflective Courtyard Water Feature (Right Front Wing) */}
      <mesh position={[1.15, -0.625, 0.85]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.38, 0.88]} />
        <meshPhysicalMaterial
          color="#062218"
          metalness={0.85}
          roughness={0.07}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>
      <mesh position={[1.15, -0.622, 0.415]}>
        <boxGeometry args={[1.38, 0.014, 0.014]} />
        <meshStandardMaterial color="#00E58A" emissive="#00E58A" emissiveIntensity={1.6} />
      </mesh>

      {/* Floating Entryway Stepping Slabs */}
      {stepOffsets.map((zOffset, idx) => (
        <mesh key={zOffset} position={[-0.45, -0.69 + idx * 0.015, 1.15 + zOffset]}>
          <boxGeometry args={[0.78, 0.04, 0.2]} />
          <meshStandardMaterial color="#1C2621" metalness={0.5} roughness={0.3} />
        </mesh>
      ))}

      {/* Ground Floor Main Living Volume (Dark Architectural Stone Core) */}
      <mesh position={[-0.15, -0.04, -0.18]} castShadow receiveShadow>
        <boxGeometry args={[2.95, 1.18, 1.75]} />
        <meshPhysicalMaterial
          color="#0E1613"
          metalness={0.42}
          roughness={0.28}
          clearcoat={0.45}
          clearcoatRoughness={0.25}
        />
      </mesh>

      {/* Ground Floor Warm Illuminated Interior Core */}
      <mesh position={[-0.22, -0.06, 0.42]}>
        <boxGeometry args={[2.45, 0.96, 0.42]} />
        <meshStandardMaterial
          color="#173026"
          emissive="#D9A86C"
          emissiveIntensity={0.46}
          roughness={0.5}
        />
      </mesh>

      {/* Ground Floor Curtain Glass Wall */}
      <mesh position={[-0.22, -0.05, 0.72]}>
        <planeGeometry args={[2.58, 1.08]} />
        <meshPhysicalMaterial
          color="#143D2E"
          transparent
          opacity={0.42}
          metalness={0.18}
          roughness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
        />
      </mesh>

      {/* Windows Highlight Subsystem (Ground & Upper Window Perimeter Frames) */}
      <group ref={windowsGlowRef}>
        <mesh position={[-0.22, 0.49, 0.725]}>
          <boxGeometry args={[2.58, 0.018, 0.024]} />
          <meshStandardMaterial color="#00E58A" emissive="#00E58A" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[-0.22, -0.59, 0.725]}>
          <boxGeometry args={[2.58, 0.018, 0.024]} />
          <meshStandardMaterial color="#00E58A" emissive="#00E58A" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[-0.53, 1.31, 1.01]}>
          <boxGeometry args={[2.36, 0.018, 0.024]} />
          <meshStandardMaterial color="#00E58A" emissive="#00E58A" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[-0.53, 0.57, 1.01]}>
          <boxGeometry args={[2.36, 0.018, 0.024]} />
          <meshStandardMaterial color="#00E58A" emissive="#00E58A" emissiveIntensity={0.25} />
        </mesh>
      </group>

      {/* Slim Ground Floor Mullions */}
      {groundMullions.map((x) => (
        <mesh key={`mullion-${x}`} position={[x - 0.22, -0.05, 0.735]}>
          <boxGeometry args={[0.025, 1.1, 0.03]} />
          <meshStandardMaterial color="#8F9C96" metalness={0.88} roughness={0.2} />
        </mesh>
      ))}

      {/* Illuminated Architectural Entry Portal */}
      <group position={[-0.45, -0.12, 0.76]}>
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[0.68, 0.96, 0.08]} />
          <meshStandardMaterial color="#1D2823" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.02, 0.03]}>
          <boxGeometry args={[0.56, 0.88, 0.04]} />
          <meshStandardMaterial
            color="#0B1B15"
            emissive="#00E58A"
            emissiveIntensity={0.62}
            metalness={0.4}
            roughness={0.18}
          />
        </mesh>
      </group>

      {/* Right Garage / Pavilion Side Wing */}
      <mesh position={[1.32, -0.18, -0.32]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.9, 1.48]} />
        <meshPhysicalMaterial color="#131C18" metalness={0.62} roughness={0.22} clearcoat={0.6} />
      </mesh>
      <mesh position={[1.32, -0.22, 0.43]}>
        <boxGeometry args={[0.88, 0.72, 0.03]} />
        <meshStandardMaterial color="#212B26" metalness={0.78} roughness={0.26} />
      </mesh>

      {/* Upper Cantilevered Second-Story Suite */}
      <group position={[-0.28, 0.92, 0.06]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[3.22, 0.94, 1.88]} />
          <meshPhysicalMaterial
            color="#151E1A"
            metalness={0.65}
            roughness={0.18}
            clearcoat={0.85}
            clearcoatRoughness={0.14}
          />
        </mesh>

        {/* Building Structure Highlight Subsystem */}
        <group ref={structureGlowRef}>
          <mesh position={[0, -0.45, 0.02]}>
            <boxGeometry args={[3.28, 0.065, 1.94]} />
            <meshStandardMaterial
              color="#A8B5AE"
              emissive="#C9FF4A"
              emissiveIntensity={0.22}
              metalness={0.92}
              roughness={0.18}
            />
          </mesh>
          <mesh position={[-1.6, 0, 0.94]}>
            <boxGeometry args={[0.04, 0.96, 0.04]} />
            <meshStandardMaterial color="#8F9C96" emissive="#00E58A" emissiveIntensity={0.3} />
          </mesh>
          <mesh position={[1.6, 0, 0.94]}>
            <boxGeometry args={[0.04, 0.96, 0.04]} />
            <meshStandardMaterial color="#8F9C96" emissive="#00E58A" emissiveIntensity={0.3} />
          </mesh>
        </group>

        {/* Warm Interior Backplane for Upper Suite */}
        <mesh position={[-0.25, 0.02, 0.72]}>
          <boxGeometry args={[2.3, 0.72, 0.35]} />
          <meshStandardMaterial
            color="#1B2E26"
            emissive="#E5BA7D"
            emissiveIntensity={0.42}
            roughness={0.45}
          />
        </mesh>

        {/* Upper Floor Glass Ribbon */}
        <mesh position={[-0.25, 0.02, 0.95]}>
          <planeGeometry args={[2.36, 0.74]} />
          <meshPhysicalMaterial
            color="#184C39"
            transparent
            opacity={0.4}
            metalness={0.16}
            roughness={0.07}
            clearcoat={1}
          />
        </mesh>

        {/* Vertical Brushed Metal Architectural Louvers */}
        {louverPositions.map((x) => (
          <mesh key={`louver-${x}`} position={[x, 0.02, 0.985]}>
            <boxGeometry args={[0.032, 0.78, 0.075]} />
            <meshStandardMaterial color="#9BA8A1" metalness={0.9} roughness={0.2} />
          </mesh>
        ))}

        {/* Cantilevered Terrace Balcony + Glass Balustrade */}
        <group position={[0.45, -0.38, 1.15]}>
          <mesh position={[0, -0.04, 0]}>
            <boxGeometry args={[2.08, 0.08, 0.56]} />
            <meshStandardMaterial color="#222D28" metalness={0.8} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.14, 0.26]}>
            <boxGeometry args={[2.06, 0.3, 0.02]} />
            <meshPhysicalMaterial
              color="#7FDAC0"
              transparent
              opacity={0.24}
              metalness={0.2}
              roughness={0.06}
            />
          </mesh>
          <mesh position={[0, 0.295, 0.26]}>
            <boxGeometry args={[2.08, 0.02, 0.035]} />
            <meshStandardMaterial color="#D8E0DC" metalness={0.95} roughness={0.12} />
          </mesh>
        </group>

        {/* Sculpted Pitched / Architectural Roof Canopy */}
        <group position={[0, 0.56, 0]}>
          <mesh position={[-0.82, 0.14, 0]} rotation={[0, 0, 0.22]} castShadow>
            <boxGeometry args={[1.92, 0.08, 2.18]} />
            <meshPhysicalMaterial
              color="#101814"
              metalness={0.82}
              roughness={0.16}
              clearcoat={0.7}
            />
          </mesh>
          <mesh position={[0.82, 0.14, 0]} rotation={[0, 0, -0.22]} castShadow>
            <boxGeometry args={[1.92, 0.08, 2.18]} />
            <meshPhysicalMaterial
              color="#101814"
              metalness={0.82}
              roughness={0.16}
              clearcoat={0.7}
            />
          </mesh>
          <mesh ref={beaconRef} position={[0, 0.34, 0]}>
            <boxGeometry args={[0.26, 0.055, 2.02]} />
            <meshStandardMaterial
              color="#C9FF4A"
              emissive="#00E58A"
              emissiveIntensity={1.4}
              metalness={0.5}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, -0.055, 0.98]}>
            <boxGeometry args={[3.3, 0.018, 0.022]} />
            <meshStandardMaterial color="#C9FF4A" emissive="#C9FF4A" emissiveIntensity={1.55} />
          </mesh>
        </group>
      </group>

      {/* Monolithic Architectural Garden Screen Wall */}
      <mesh position={[-1.78, -0.18, 0.22]} castShadow>
        <boxGeometry args={[0.1, 0.96, 1.85]} />
        <meshStandardMaterial color="#18221D" metalness={0.5} roughness={0.35} />
      </mesh>

      {/* Architectural Ground Plane & Parcel Survey Grid */}
      <mesh position={[0, -0.925, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial
          color="#050706"
          metalness={0.35}
          roughness={0.45}
          transparent
          opacity={0.94}
        />
      </mesh>
      <gridHelper args={[10, 20, '#00A86B', '#0E2019']} position={[0, -0.915, 0]} />
    </group>
  );
}

function ParticleField({ count }: { count: number }) {
  const points = useRef<THREE.Points>(null);
  const positions = useMemo(
    () => new Float32Array(Array.from({ length: count * 3 }, () => (Math.random() - 0.5) * 9.5)),
    [count],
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
        color="#C9FF4A"
        size={0.022}
        transparent
        opacity={0.42}
        sizeAttenuation
      />
    </points>
  );
}

const revealVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const revealFragmentShader = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uAspect;
  uniform float uEnergy;
  uniform vec2 uPointer;
  uniform vec2 uTrailPointer;
  uniform vec2 uVelocity;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      value += amp * noise(p);
      p = rot * p * 2.05;
      amp *= 0.5;
    }
    return value;
  }

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  void main() {
    vec2 aspectScale = vec2(uAspect, 1.0);
    vec2 p = vUv * aspectScale;
    vec2 cursor = uPointer * aspectScale;
    vec2 trail = uTrailPointer * aspectScale;

    vec2 warpOffset = vec2(
      fbm(p * 3.1 + vec2(uTime * 0.14, -uTime * 0.1)),
      fbm(p * 3.1 + vec2(-uTime * 0.11, uTime * 0.16) + 5.2)
    );
    vec2 warpedP = p + (warpOffset - 0.5) * 0.24;

    float dMain = length(warpedP - cursor);
    float dTrail = length(warpedP - trail) + 0.045;
    float liquidField = smin(dMain, dTrail, 0.16);

    float speed = clamp(length(uVelocity), 0.0, 1.2);
    float ripple = sin(liquidField * 22.0 - uTime * 3.2) * speed * 0.032;
    float flowDetail = (fbm(p * 5.8 - uTime * 0.22) - 0.5) * 0.095;

    float radius = (0.21 + speed * 0.068) * uEnergy;
    float field = liquidField + flowDetail + ripple;

    float reveal = 1.0 - smoothstep(radius * 0.56, radius * 1.18, field);
    float meniscus = exp(-pow((field - radius * 0.92) / 0.055, 2.0));
    float contour = smoothstep(0.92, 0.985, abs(sin(fbm(p * 4.5 + uTime * 0.03) * 18.0))) * 0.07;

    float veilAlpha = clamp(uOpacity * (1.0 - reveal) + meniscus * 0.24, 0.0, 0.96);
    vec3 baseVeil = vec3(0.019, 0.027, 0.024) + vec3(0.0, 0.06, 0.04) * contour;
    vec3 rimGlow = mix(vec3(0.0, 0.90, 0.54), vec3(0.79, 1.0, 0.29), 0.45);
    vec3 finalColor = mix(baseVeil, rimGlow, meniscus * 0.42);

    gl_FragColor = vec4(finalColor, veilAlpha);
  }
`;

function LiquidRevealVeil() {
  const { gl, viewport, size } = useThree();
  const material = useRef<THREE.ShaderMaterial>(null);
  const pointer = useRef(new THREE.Vector2(0.5, 0.5));
  const targetPointer = useRef(new THREE.Vector2(0.5, 0.5));
  const trailPointer = useRef(new THREE.Vector2(0.5, 0.5));
  const velocity = useRef(new THREE.Vector2());
  const targetVelocity = useRef(new THREE.Vector2());
  const opacity = useRef(0.84);
  const targetOpacity = useRef(0.84);
  const energy = useRef(1.0);
  const targetEnergy = useRef(1.0);
  const hasInteracted = useRef(false);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0.84 },
      uAspect: { value: 1.6 },
      uEnergy: { value: 1.0 },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uTrailPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uVelocity: { value: new THREE.Vector2() },
    }),
    [],
  );

  useEffect(() => {
    const updateFromClient = (clientX: number, clientY: number) => {
      const bounds = gl.domElement.getBoundingClientRect();
      if (bounds.width <= 0 || bounds.height <= 0) return;
      const inside =
        clientX >= bounds.left &&
        clientX <= bounds.right &&
        clientY >= bounds.top &&
        clientY <= bounds.bottom;
      if (!inside) {
        targetEnergy.current = 0.96;
        return;
      }

      hasInteracted.current = true;
      const nx = THREE.MathUtils.clamp((clientX - bounds.left) / bounds.width, 0, 1);
      const ny = THREE.MathUtils.clamp(1 - (clientY - bounds.top) / bounds.height, 0, 1);
      targetVelocity.current
        .set(nx - targetPointer.current.x, ny - targetPointer.current.y)
        .multiplyScalar(14);
      targetPointer.current.set(nx, ny);
      targetOpacity.current = 0.88;
      targetEnergy.current = 1.16;
    };

    const handlePointerMove = (event: PointerEvent) => updateFromClient(event.clientX, event.clientY);
    const handlePointerDown = (event: PointerEvent) => updateFromClient(event.clientX, event.clientY);
    const handleLeave = () => {
      targetOpacity.current = 0.7;
      targetEnergy.current = 1.0;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [gl.domElement]);

  useFrame((state) => {
    if (!material.current) return;
    const t = state.clock.elapsedTime;

    if (!hasInteracted.current) {
      targetPointer.current.set(0.5 + Math.sin(t * 0.42) * 0.08, 0.5 + Math.cos(t * 0.34) * 0.07);
    }

    pointer.current.lerp(targetPointer.current, 0.14);
    trailPointer.current.lerp(pointer.current, 0.048);
    velocity.current.lerp(targetVelocity.current, 0.14);
    targetVelocity.current.multiplyScalar(0.86);
    opacity.current = THREE.MathUtils.lerp(opacity.current, targetOpacity.current, 0.04);
    energy.current = THREE.MathUtils.lerp(energy.current, targetEnergy.current, 0.06);

    material.current.uniforms.uTime!.value = t;
    material.current.uniforms.uOpacity!.value = opacity.current;
    material.current.uniforms.uAspect!.value = Math.max(size.width / Math.max(size.height, 1), 0.5);
    material.current.uniforms.uEnergy!.value = energy.current;
    material.current.uniforms.uPointer!.value.copy(pointer.current);
    material.current.uniforms.uTrailPointer!.value.copy(trailPointer.current);
    material.current.uniforms.uVelocity!.value.copy(velocity.current);
  });

  const veilTarget = useMemo(() => new THREE.Vector3(0, 0.3, 2.6), []);
  const planeViewport = viewport.getCurrentViewport(undefined, veilTarget);

  return (
    <mesh position={[0, 0.3, 2.6]} scale={[planeViewport.width * 1.15, planeViewport.height * 1.15, 1]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={material}
        vertexShader={revealVertexShader}
        fragmentShader={revealFragmentShader}
        transparent
        depthWrite={false}
        uniforms={uniforms}
      />
    </mesh>
  );
}

export function ArchitecturalScene({
  mode = 'hero',
  storyProgressRef,
  activeDetail,
}: ArchitecturalSceneProps) {
  const reducedMotion = useReducedMotion();
  const [hasMounted, setHasMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => detectWebGLSupport());
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkViewport = () => setIsCompactViewport(window.innerWidth < 768);
    checkViewport();
    window.addEventListener('resize', checkViewport, { passive: true });
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    const node = hostRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const isVisible = entry?.isIntersecting ?? false;
        setVisible(isVisible);
        if (isVisible) setHasMounted(true);
      },
      { threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const fallbackNode = (
    <div ref={hostRef} className="cinematic-3d-fallback" aria-hidden="true">
      <div className="cinematic-3d-fallback-core" />
    </div>
  );

  if (reducedMotion || !webglAvailable) {
    return fallbackNode;
  }

  return (
    <div ref={hostRef} className="cinematic-3d" aria-label="Interactive 3D NIVARA architectural house">
      {hasMounted && (
        <WebGLErrorBoundary fallback={fallbackNode}>
          <Canvas
            frameloop={visible ? 'always' : 'never'}
            dpr={isCompactViewport ? [1, 1.25] : [1, 1.75]}
            gl={{ antialias: !isCompactViewport, alpha: true, powerPreference: 'high-performance' }}
            camera={{
              position: [0, mode === 'story' ? 1.22 : 1.04, isCompactViewport ? 7.0 : 5.85],
              fov: 35,
            }}
            onCreated={({ gl }) => gl.setClearColor('#050706', 0)}
          >
            <WebGLResourceGuard onContextLost={() => setWebglAvailable(false)} />
            <ambientLight intensity={0.46} />
            <directionalLight position={[4.5, 6.5, 4.5]} intensity={2.4} color="#F5F7F5" />
            <pointLight position={[-3.2, 1.6, 2.8]} intensity={16} distance={9} color="#00E58A" />
            <pointLight position={[2.8, 2.4, -2.5]} intensity={11} distance={8} color="#C9FF4A" />
            <pointLight position={[-0.2, 0.3, 0.6]} intensity={4.5} distance={4.5} color="#FFD79E" />
            <ArchitecturalHouse
              mode={mode}
              isCompactViewport={isCompactViewport}
              storyProgressRef={storyProgressRef}
              activeDetail={activeDetail}
            />
            <ParticleField count={isCompactViewport ? 90 : 180} />
            {mode === 'hero' && <LiquidRevealVeil />}
          </Canvas>
        </WebGLErrorBoundary>
      )}
    </div>
  );
}
