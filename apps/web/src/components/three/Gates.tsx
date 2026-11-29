'use client';

import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, type InstancedMesh, Object3D } from 'three';
import { storyState } from '@/components/story/storyState';
import simulation from '@/data/simulation.json';
import { timeLabel } from '@/lib/format';
import { C, seeded } from './palette';

/** Where the gates scene sits in the shared world, to the right of the street. */
export const GATES_X = 70;
const GATE_SPACING = 5.2;
const GATE_Z = -4.5;
const COLS = 8;
const scratch = new Object3D();
const ease = (t: number) => t * t * (3 - 2 * t);

const gateIndex = (label: string) => simulation.slots.findIndex((s) => s.label === label);

/** A queue spot in front of a gate for the k-th person sent there. */
function queueSpot(gate: number, k: number): [number, number] {
  const gateX = (gate - 2) * GATE_SPACING;
  return [gateX + ((k % COLS) - (COLS - 1) / 2) * 0.5, GATE_Z + 1.4 + Math.floor(k / COLS) * 0.55];
}

/**
 * 150 people who all want Juhu at 6 PM. With a "normal app" they all pile into the one slot it
 * calls quietest; with Bheed they spread across five gates. Positions come from the real output
 * of scripts/simulate.ts.
 */
export function Gates() {
  const mesh = useRef<InstancedMesh>(null);
  const people = useMemo(() => {
    const rand = seeded(3);
    const normalGate = gateIndex(simulation.normal.pick);
    const seen = [0, 0, 0, 0, 0];
    return simulation.bheed.assignments.map((gate, i) => {
      const bheedK = seen[gate] ?? 0;
      seen[gate] = bheedK + 1;
      return {
        start: [(rand() - 0.5) * 28, 8 + rand() * 2.5] as [number, number],
        normal: queueSpot(normalGate, i),
        bheed: queueSpot(gate, bheedK),
        delay: rand() * 0.35,
        phase: rand() * Math.PI * 2,
      };
    });
  }, []);

  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const color = new Color();
    people.forEach((_, i) => m.setColorAt(i, color.set(C.people[i % C.people.length] as string)));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [people]);

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.elapsedTime;
    const mode = ease(storyState.mode);
    people.forEach((p, i) => {
      const walk = ease(Math.min(1, Math.max(0, (storyState.walk - p.delay) / (1 - p.delay))));
      const nx = p.start[0] + (p.normal[0] - p.start[0]) * walk;
      const nz = p.start[1] + (p.normal[1] - p.start[1]) * walk;
      const x = nx + (p.bheed[0] - nx) * mode * walk;
      const z = nz + (p.bheed[1] - nz) * mode * walk;
      const moving = walk < 1 || (mode > 0 && mode < 1) ? 1 : 0.15;
      scratch.position.set(x, 0.42 + Math.abs(Math.sin(t * 7 + p.phase)) * 0.09 * moving, z);
      scratch.updateMatrix();
      m.setMatrixAt(i, scratch.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={[GATES_X, 0, 0]}>
      <RoundedBox
        args={[34, 1.2, 24]}
        radius={0.35}
        smoothness={3}
        position={[0, -0.6, 1]}
        receiveShadow
      >
        <meshStandardMaterial color={C.plinth} roughness={0.92} />
      </RoundedBox>
      <mesh position={[0, 0.04, 2]} receiveShadow>
        <boxGeometry args={[32, 0.08, 18]} />
        <meshStandardMaterial color={C.sand} roughness={0.95} />
      </mesh>
      {simulation.slots.map((slot, g) => {
        const x = (g - 2) * GATE_SPACING;
        const highlight = slot.label === '18:00';
        const color = highlight ? C.bestRed : C.sea;
        return (
          <group key={slot.slot} position={[x, 0, GATE_Z]}>
            {[-1.55, 1.55].map((px) => (
              <mesh key={px} position={[px, 1.5, 0]} castShadow>
                <boxGeometry args={[0.45, 3, 0.45]} />
                <meshStandardMaterial color={color} roughness={0.85} />
              </mesh>
            ))}
            <RoundedBox args={[3.8, 0.7, 0.6]} radius={0.12} position={[0, 3.25, 0]} castShadow>
              <meshStandardMaterial color={color} roughness={0.85} />
            </RoundedBox>
            <Html position={[0, 4.1, 0]} center zIndexRange={[5, 0]}>
              <span className="gate-label">{timeLabel(slot.slot)}</span>
            </Html>
          </group>
        );
      })}
      <instancedMesh ref={mesh} args={[undefined, undefined, people.length]} castShadow>
        <capsuleGeometry args={[0.13, 0.4, 3, 6]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
    </group>
  );
}
