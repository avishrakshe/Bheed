'use client';

import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import {
  Color,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshStandardMaterial,
  Object3D,
} from 'three';
import { storyState } from '@/components/story/storyState';
import { C, congestionColor, seeded } from './palette';

/**
 * The Western Express Highway diorama: a plinth with a road, a local train crossing a bridge,
 * a BEST bus, kaali-peeli taxis, a row of buildings with water tanks, and Juhu Beach.
 * Everything reacts to storyState.rush (5:30 PM → 6:30 PM).
 */

export const STREET_WIDTH = 44;
const HALF = STREET_WIDTH / 2;
const ROAD_SEGMENTS = 11;
const scratch = new Object3D();
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function Matte({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={0.92} metalness={0} />;
}

function Plinth() {
  return (
    <group>
      <RoundedBox
        args={[STREET_WIDTH + 2, 1.2, 30]}
        radius={0.35}
        smoothness={3}
        position={[0, -0.6, 2]}
        receiveShadow
      >
        <Matte color={C.plinth} />
      </RoundedBox>
      {/* Sidewalks */}
      <mesh position={[0, 0.06, 2.9]} receiveShadow>
        <boxGeometry args={[STREET_WIDTH, 0.12, 1.6]} />
        <Matte color={C.sidewalk} />
      </mesh>
      <mesh position={[0, 0.06, -2.9]} receiveShadow>
        <boxGeometry args={[STREET_WIDTH, 0.12, 1.6]} />
        <Matte color={C.sidewalk} />
      </mesh>
    </group>
  );
}

function Road() {
  const materials = useRef<(MeshStandardMaterial | null)[]>([]);
  const color = useMemo(() => new Color(), []);
  useFrame(() => {
    const p = storyState.rush;
    materials.current.forEach((material, i) => {
      if (!material) return;
      const wobble = Math.sin(i * 1.7) * 0.08;
      congestionColor(Math.min(1, Math.max(0, 0.12 + p * 0.95 + wobble)), color);
      material.color.copy(color);
    });
  });
  const segment = STREET_WIDTH / ROAD_SEGMENTS;
  return (
    <group>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[STREET_WIDTH, 0.06, 4.2]} />
        <Matte color={C.asphalt} />
      </mesh>
      {/* Lane dashes */}
      {Array.from({ length: 18 }, (_, i) => (
        <mesh key={i} position={[-HALF + 1.2 + i * 2.45, 0.07, 0]}>
          <boxGeometry args={[1.1, 0.02, 0.12]} />
          <Matte color={C.lane} />
        </mesh>
      ))}
      {/* Traffic overlay along both kerbs, like a maps app */}
      {Array.from({ length: ROAD_SEGMENTS }, (_, i) => (
        <group key={i}>
          {[-1.95, 1.95].map((z) => (
            <mesh key={z} position={[-HALF + segment * (i + 0.5), 0.075, z]}>
              <boxGeometry args={[segment - 0.25, 0.03, 0.22]} />
              <meshStandardMaterial
                ref={(m) => {
                  materials.current[i * 2 + (z < 0 ? 0 : 1)] = m;
                }}
                color={C.green}
                roughness={0.8}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Buildings({ count }: { count: number }) {
  const blocks = useMemo(() => {
    const rand = seeded(7);
    return Array.from({ length: count }, (_, i) => {
      const w = 2 + rand() * 2.2;
      const h = 2.2 + rand() * 6.5;
      const d = 2 + rand() * 2;
      const x = -HALF + 1.5 + (i / count) * (STREET_WIDTH - 3) + rand() * 0.6;
      const z = -8.2 - rand() * 3.5;
      return {
        w,
        h,
        d,
        x,
        z,
        color: C.buildings[i % C.buildings.length] as string,
        tank: rand() > 0.45,
      };
    });
  }, [count]);
  return (
    <group>
      {blocks.map((b, i) => (
        <group key={i} position={[b.x, 0, b.z]}>
          <RoundedBox
            args={[b.w, b.h, b.d]}
            radius={0.12}
            smoothness={2}
            position={[0, b.h / 2, 0]}
            castShadow
            receiveShadow
          >
            <Matte color={b.color} />
          </RoundedBox>
          {b.tank ? (
            <mesh position={[b.w * 0.2, b.h + 0.35, 0]} castShadow>
              <cylinderGeometry args={[0.32, 0.32, 0.7, 10]} />
              <Matte color={C.tank} />
            </mesh>
          ) : null}
        </group>
      ))}
    </group>
  );
}

/** Heads that appear at the windows as a vehicle fills up. */
function useHeads(mesh: RefObject<InstancedMesh | null>, slots: [number, number, number][]) {
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const color = new Color();
    slots.forEach(([x, y, z], i) => {
      scratch.position.set(x, y, z);
      scratch.updateMatrix();
      m.setMatrixAt(i, scratch.matrix);
      m.setColorAt(i, color.set(C.people[i % C.people.length] as string));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [mesh, slots]);
}

function Bus() {
  const group = useRef<Group>(null);
  const heads = useRef<InstancedMesh>(null);
  const slots = useMemo<[number, number, number][]>(
    () => Array.from({ length: 16 }, (_, i) => [-1.6 + (i % 8) * 0.45, 1.25, i < 8 ? 0.42 : -0.42]),
    [],
  );
  useHeads(heads, slots);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const p = storyState.rush;
    g.position.x += lerp(5.5, 0.7, p) * Math.min(dt, 0.05);
    if (g.position.x > HALF + 3) g.position.x = -HALF - 3;
    if (heads.current) heads.current.count = Math.round(3 + 13 * p);
  });
  return (
    <group ref={group} position={[-8, 0.1, 0.95]}>
      <RoundedBox
        args={[4.4, 1.7, 1.55]}
        radius={0.22}
        smoothness={3}
        position={[0, 1.05, 0]}
        castShadow
      >
        <Matte color={C.bestRed} />
      </RoundedBox>
      <mesh position={[0, 1.32, 0]}>
        <boxGeometry args={[4.1, 0.5, 1.58]} />
        <meshStandardMaterial color={C.glass} roughness={0.4} transparent opacity={0.5} />
      </mesh>
      <mesh position={[0, 0.55, 0]}>
        <boxGeometry args={[4.42, 0.12, 1.57]} />
        <Matte color={C.paper} />
      </mesh>
      <instancedMesh ref={heads} args={[undefined, undefined, slots.length]}>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      {[-1.4, 1.4].flatMap((x) =>
        [-0.72, 0.72].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.25, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.2, 14]} />
            <Matte color={C.taxiBlack} />
          </mesh>
        )),
      )}
    </group>
  );
}

function Taxi({ offset, lane, speed }: { offset: number; lane: number; speed: number }) {
  const group = useRef<Group>(null);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.position.x -= speed * lerp(1, 0.18, storyState.rush) * Math.min(dt, 0.05);
    if (g.position.x < -HALF - 2) g.position.x = HALF + 2;
  });
  return (
    <group ref={group} position={[offset, 0.1, lane]}>
      <RoundedBox args={[1.9, 0.5, 0.95]} radius={0.12} position={[0, 0.42, 0]} castShadow>
        <Matte color={C.taxiBlack} />
      </RoundedBox>
      <RoundedBox args={[1.1, 0.42, 0.9]} radius={0.12} position={[0.05, 0.86, 0]} castShadow>
        <Matte color={C.taxiYellow} />
      </RoundedBox>
      {[-0.6, 0.6].map((x) => (
        <mesh key={x} position={[x, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.18, 0.18, 1, 12]} />
          <Matte color="#111" />
        </mesh>
      ))}
    </group>
  );
}

function TrainOnBridge() {
  const train = useRef<Group>(null);
  const heads = useRef<InstancedMesh>(null);
  const slots = useMemo<[number, number, number][]>(() => {
    const out: [number, number, number][] = [];
    for (let car = 0; car < 4; car++) {
      for (let i = 0; i < 12; i++)
        out.push([car * 3.5 - 6.5 + (i % 6) * 0.5, 0.2, i < 6 ? 0.45 : -0.45]);
    }
    return out;
  }, []);
  useHeads(heads, slots);
  useFrame((_, dt) => {
    const t = train.current;
    if (!t) return;
    t.position.x += lerp(7, 3.2, storyState.rush) * Math.min(dt, 0.05);
    if (t.position.x > HALF + 8) t.position.x = -HALF - 8;
    if (heads.current) heads.current.count = Math.round(8 + 40 * storyState.rush);
  });
  return (
    <group position={[0, 3.4, -5]}>
      <mesh position={[0, -0.2, 0]} receiveShadow castShadow>
        <boxGeometry args={[STREET_WIDTH, 0.35, 1.9]} />
        <Matte color={C.pillar} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[-HALF + 2.5 + i * 5.6, -1.9, 0]} castShadow>
          <boxGeometry args={[0.6, 3.3, 0.9]} />
          <Matte color={C.pillar} />
        </mesh>
      ))}
      <group ref={train} position={[4, 0.62, 0]}>
        {Array.from({ length: 4 }, (_, car) => (
          <group key={car} position={[car * 3.5 - 5.25, 0, 0]}>
            <RoundedBox args={[3.3, 1.1, 1.35]} radius={0.16} smoothness={2} castShadow>
              <Matte color={C.trainBody} />
            </RoundedBox>
            <mesh position={[0, -0.25, 0]}>
              <boxGeometry args={[3.32, 0.16, 1.37]} />
              <Matte color={C.trainStripe} />
            </mesh>
            <mesh position={[0, 0.18, 0]}>
              <boxGeometry args={[3.0, 0.38, 1.38]} />
              <meshStandardMaterial color={C.glass} roughness={0.4} transparent opacity={0.5} />
            </mesh>
          </group>
        ))}
        <instancedMesh ref={heads} args={[undefined, undefined, slots.length]}>
          <sphereGeometry args={[0.15, 8, 6]} />
          <meshStandardMaterial roughness={0.9} />
        </instancedMesh>
      </group>
    </group>
  );
}

function Palm({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.2, 0]} rotation={[0, 0, 0.12]} castShadow>
        <cylinderGeometry args={[0.09, 0.15, 2.4, 6]} />
        <Matte color={C.palmTrunk} />
      </mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh
          key={i}
          position={[0.15, 2.45, 0]}
          rotation={[0.9, (i / 5) * Math.PI * 2, 0]}
          castShadow
        >
          <coneGeometry args={[0.28, 1.5, 4]} />
          <Matte color={C.palmLeaf} />
        </mesh>
      ))}
    </group>
  );
}

function Beach({ maxPeople }: { maxPeople: number }) {
  const people = useRef<InstancedMesh>(null);
  const sea = useRef<Mesh>(null);
  useLayoutEffect(() => {
    const m = people.current;
    if (!m) return;
    const rand = seeded(42);
    const color = new Color();
    for (let i = 0; i < maxPeople; i++) {
      scratch.position.set(-HALF + 1 + rand() * (STREET_WIDTH - 2), 0.42, 4.6 + rand() * 4.4);
      scratch.updateMatrix();
      m.setMatrixAt(i, scratch.matrix);
      m.setColorAt(i, color.set(C.people[i % C.people.length] as string));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [maxPeople]);
  useFrame(({ clock }) => {
    if (people.current)
      people.current.count = Math.round(maxPeople * (0.12 + 0.88 * storyState.rush));
    if (sea.current) sea.current.position.y = 0.02 + Math.sin(clock.elapsedTime * 1.2) * 0.03;
  });
  return (
    <group>
      <mesh position={[0, 0.04, 6.6]} receiveShadow>
        <boxGeometry args={[STREET_WIDTH, 0.1, 6.2]} />
        <Matte color={C.sand} />
      </mesh>
      <mesh ref={sea} position={[0, 0.02, 13.2]} receiveShadow>
        <boxGeometry args={[STREET_WIDTH, 0.1, 7]} />
        <meshStandardMaterial color={C.sea} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.08, 9.85]}>
        <boxGeometry args={[STREET_WIDTH, 0.04, 0.35]} />
        <Matte color={C.paper} />
      </mesh>
      <instancedMesh ref={people} args={[undefined, undefined, maxPeople]} castShadow>
        <capsuleGeometry args={[0.13, 0.4, 3, 6]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      {[-17, -9, 2, 11, 19].map((x) => (
        <Palm key={x} position={[x, 0.08, 4.1]} />
      ))}
    </group>
  );
}

export function Street({ lite }: { lite: boolean }) {
  return (
    <group>
      <Plinth />
      <Road />
      <Buildings count={lite ? 12 : 20} />
      <TrainOnBridge />
      <Bus />
      <Taxi offset={6} lane={-0.95} speed={6.5} />
      <Taxi offset={-6} lane={-0.95} speed={5.8} />
      {lite ? null : <Taxi offset={16} lane={-0.95} speed={6.1} />}
      <Beach maxPeople={lite ? 80 : 140} />
    </group>
  );
}
