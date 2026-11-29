'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { Vector3, type OrthographicCamera } from 'three';
import { storyState } from '@/components/story/storyState';
import { Gates, GATES_X } from './Gates';
import { Street } from './Street';

const ISO_OFFSET = new Vector3(22, 20, 22);

/** Eases the orthographic camera between the street and the gates, and fits it to the screen. */
function CameraRig({ still }: { still: boolean }) {
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  const target = useMemo(() => new Vector3(), []);
  const goal = useMemo(() => new Vector3(), []);
  useFrame((_, dt) => {
    const gates = storyState.scene === 'gates';
    goal.set(gates ? GATES_X + 5 : 0, 0, gates ? 0 : 3);
    if (still) target.copy(goal);
    else target.lerp(goal, 1 - Math.exp(-dt * 3.5));
    const portrait = size.height > size.width;
    const width = gates ? 40 : portrait ? 30 : 50;
    const zoom = Math.min(size.width / width, size.height / (portrait ? 30 : 27));
    camera.zoom = still ? zoom : camera.zoom + (zoom - camera.zoom) * (1 - Math.exp(-dt * 4));
    camera.position.copy(target).add(ISO_OFFSET);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  });
  return null;
}

/**
 * One persistent diorama the story moves through. `active` stops the render loop entirely
 * while paper chapters cover the canvas, so it costs nothing off-screen.
 */
export default function Diorama({
  active,
  lite,
  still,
}: {
  active: boolean;
  lite: boolean;
  still: boolean;
}) {
  return (
    <Canvas
      orthographic
      shadows
      dpr={lite ? [1, 1.5] : [1, 2]}
      frameloop={still ? 'demand' : active ? 'always' : 'never'}
      camera={{ position: [22, 20, 25], zoom: 20, near: -100, far: 200 }}
      gl={{ antialias: !lite, powerPreference: 'high-performance' }}
      aria-hidden="true"
    >
      <color attach="background" args={['#f3ebdd']} />
      <hemisphereLight args={['#fff3df', '#b38b62', 1.15]} />
      <directionalLight
        position={[-14, 22, 12]}
        intensity={2.4}
        color="#ffd2a1"
        castShadow
        shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-40}
        shadow-camera-right={100}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-bias={-0.0004}
      />
      <CameraRig still={still} />
      <Street lite={lite} />
      <Gates />
    </Canvas>
  );
}
