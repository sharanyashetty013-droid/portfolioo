import React, { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { SectionId, ProjectItem, HackathonItem, SkillGroup } from '../../types/portfolio';
import { CameraController } from './CameraController';
import { SkyAndAtmosphere } from './SkyAndAtmosphere';
import { WaterSea } from './WaterSea';
import { HeroBoat } from './HeroBoat';
import { HomeIsland } from './islands/HomeIsland';
import { SeaLife } from './life/SeaLife';
import { PostFX } from './effects/PostFX';
import { IntroClouds } from './effects/IntroClouds';
import { SkillsIsland } from './islands/SkillsIsland';
import { ProjectsIsland } from './islands/ProjectsIsland';
import { HackathonsIsland } from './islands/HackathonsIsland';
import { OpenSourceHarbor } from './islands/OpenSourceHarbor';
import { ContactIsland } from './islands/ContactIsland';
import { FloatingLabelsTracker, ProjectedLabel } from './FloatingLabelsTracker';
import { FloatingLabelsOverlay } from '../ui/FloatingLabelsOverlay';
import { ISLAND_LAYOUT } from '../../constants/islandLayout';
import { IslandLife } from './life/IslandLife';
import { Fireflies } from './effects/Fireflies';
import { intro, skipIntro, tickIntro } from './introTimeline';
import { TimeOfDay } from './ambience';

interface WorldSceneProps {
  activeSection: SectionId;
  onNavigate: (section: SectionId) => void;
  onSelectProject: (p: ProjectItem) => void;
  onSelectHackathon: (h: HackathonItem) => void;
  onSelectSkillGroup: (g: SkillGroup) => void;
  onOpenContact: () => void;
  onOpenResume?: () => void;
  isAnyModalOpen?: boolean;
  reducedMotion?: boolean;
  onSailingStateChange?: (isSailing: boolean) => void;
  onReady?: () => void;
  timeOfDay?: TimeOfDay;
  onIntroDone?: () => void;
}

// Compiles every shader up front (async where the browser supports it) before the
// render loop starts, so the first frame doesn't freeze the page.
const SceneWarmup: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let cancelled = false;
    const finish = () => { if (!cancelled) onDone(); };
    const warm = gl.compileAsync ? gl.compileAsync(scene, camera) : Promise.resolve(gl.compile(scene, camera));
    warm.then(finish, finish);
    return () => { cancelled = true; };
  }, [gl, scene, camera]);
  return null;
};

// Fires once after the first real frame has been drawn
const FirstFrame: React.FC<{ onFrame: () => void }> = ({ onFrame }) => {
  const done = React.useRef(false);
  useFrame((state, delta) => {
    if (done.current) { tickIntro(delta); return; }
    done.current = true;
    intro.start = state.clock.elapsedTime;
    intro.elapsed = 0;
    // impatient visitor? any click, tap, scroll or key press skips straight to Home
    const evts = ['pointerdown', 'wheel', 'keydown', 'touchstart'] as const;
    const skip = () => { skipIntro(); evts.forEach((e) => window.removeEventListener(e, skip)); };
    evts.forEach((e) => window.addEventListener(e, skip, { passive: true }));
    requestAnimationFrame(onFrame);
  });
  return null;
};

export const WorldScene: React.FC<WorldSceneProps> = ({
  activeSection,
  onNavigate,
  onSelectProject,
  onSelectHackathon,
  onSelectSkillGroup,
  onOpenContact,
  onOpenResume,
  isAnyModalOpen = false,
  reducedMotion = false,
  onSailingStateChange,
  onReady,
  timeOfDay = 'day',
  onIntroDone,
}) => {
  const [compiled, setCompiled] = useState(false);
  const [visible, setVisible] = useState(false);
  // Boat pose lives in refs: it changes every frame, and pushing it through
  // React state used to re-render the entire scene 60x a second while sailing.
  const boatPosRef = useRef(new THREE.Vector3(...ISLAND_LAYOUT.home.dockPosition));
  const boatForwardRef = useRef(new THREE.Vector3(0, 0, 1));
  const [isSailing, setIsSailing] = useState(false);
  const sailingRef = useRef(false);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  // Draw sharp: phones have ~3x screens, so rendering at 1x looked blurry.
  // Phones skip the heaviest effect (ambient occlusion) up front so they can afford a sharper picture.
  const isPhone = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768);
  const screenDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const maxDpr = Math.min(2, screenDpr);
  const minDpr = Math.min(1.5, screenDpr);
  const [dpr, setDpr] = useState(maxDpr);
  // drop the heavier screen effects on devices that are struggling
  const [liteFX, setLiteFX] = useState(isPhone);

  const targetT = ISLAND_LAYOUT[activeSection].routeT;

  const handleBoatUpdate = useCallback((pos: THREE.Vector3, forward: THREE.Vector3, moving: boolean) => {
    boatPosRef.current.copy(pos);
    boatForwardRef.current.copy(forward);
    if (moving !== sailingRef.current) {
      sailingRef.current = moving;
      setIsSailing(moving);
      onSailingStateChange?.(moving);
    }
  }, [onSailingStateChange]);

  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas
        frameloop={compiled ? 'always' : 'never'}
        onCreated={({ gl }) => { gl.setClearColor('#CDEFEA'); }}
        style={{ opacity: visible ? 1 : 0, transition: 'opacity 0.8s ease' }}
        shadows
        dpr={dpr}
        camera={{
          position: ISLAND_LAYOUT.home.cameraPos,
          fov: 44,
          near: 0.5,
          far: 3200,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          alpha: false,
        }}
      >
        {/* drop resolution on struggling devices, raise it back when there's headroom */}
        <PerformanceMonitor onDecline={() => { setLiteFX(true); setDpr(minDpr); }} onIncline={() => setDpr(maxDpr)} flipflops={3} onFallback={() => { setLiteFX(true); setDpr(minDpr); }} />
        <Suspense fallback={null}>
          {/* Dynamic Sky & Sunlight with Shadows */}
          <SkyAndAtmosphere reducedMotion={reducedMotion} timeOfDay={timeOfDay} />

          {/* Rippling Sea with Custom Shader */}
          <WaterSea />


          {/* Six Islands of the Archipelago */}
          {/* Chapter 1: Home */}
          <HomeIsland 
            isActive={activeSection === 'home'}
            isAnyModalOpen={isAnyModalOpen}
            onNavigate={onNavigate}
            onOpenResume={onOpenResume}
            reducedMotion={reducedMotion} 
            timeOfDay={timeOfDay}
          />

          {/* Chapter 2: Skills */}
          <SkillsIsland
            isActive={activeSection === 'skills'}
            isAnyModalOpen={isAnyModalOpen}
            onSelectSkillGroup={onSelectSkillGroup}
            reducedMotion={reducedMotion}
          />

          {/* Chapter 3: Projects */}
          <ProjectsIsland
            isActive={activeSection === 'projects'}
            isAnyModalOpen={isAnyModalOpen}
            onSelectProject={onSelectProject}
            reducedMotion={reducedMotion}
          />

          {/* Chapter 4: Open Source Harbor */}
          <OpenSourceHarbor
            isActive={activeSection === 'opensource'}
            isAnyModalOpen={isAnyModalOpen}
            onSelectProject={onSelectProject}
            reducedMotion={reducedMotion}
            timeOfDay={timeOfDay}
          />

          {/* Chapter 5: Hackathons */}
          <HackathonsIsland
            isActive={activeSection === 'hackathons'}
            isAnyModalOpen={isAnyModalOpen}
            onSelectHackathon={onSelectHackathon}
            reducedMotion={reducedMotion}
          />

          {/* Chapter 6: Contact */}
          <ContactIsland
            isActive={activeSection === 'contact'}
            isAnyModalOpen={isAnyModalOpen}
            onOpenContact={onOpenContact}
            reducedMotion={reducedMotion}
          />

          {/* Islanders, gulls, crabs, jumping fish */}
          <IslandLife reducedMotion={reducedMotion} />
          <Fireflies reducedMotion={reducedMotion} />
          <SeaLife timeOfDay={timeOfDay} reducedMotion={reducedMotion} />
          <IntroClouds reducedMotion={reducedMotion} timeOfDay={timeOfDay} />

          {/* 3D Tracker inside Canvas */}
          <FloatingLabelsTracker
            activeSection={activeSection}
            isSailing={isSailing}
            isAnyModalOpen={isAnyModalOpen}
            onUpdate={setProjectedLabels}
            onSelectProject={onSelectProject}
            onSelectHackathon={onSelectHackathon}
            onSelectSkillGroup={onSelectSkillGroup}
            onOpenContact={onOpenContact}
          />

          {/* Hero Rowing Boat Sailing the Catmull-Rom Curve */}
          <HeroBoat
            targetT={targetT}
            onBoatUpdate={handleBoatUpdate}
            reducedMotion={reducedMotion}
            timeOfDay={timeOfDay}
          />

          {/* Dynamic Camera Chase & Island Framing */}
          <CameraController
            activeSection={activeSection}
            boatPosRef={boatPosRef}
            boatForwardRef={boatForwardRef}
            isSailing={isSailing}
            reducedMotion={reducedMotion}
            isAnyModalOpen={isAnyModalOpen}
            onIntroDone={onIntroDone}
          />

          <SceneWarmup onDone={() => setCompiled(true)} />
          {compiled && <FirstFrame onFrame={() => { setVisible(true); onReady?.(); }} />}
          {compiled && <PostFX lite={liteFX} timeOfDay={timeOfDay} />}
        </Suspense>
      </Canvas>

      {/* 2D HTML/SVG Overlay outside Canvas (Zero R3F reconciler errors) */}
      <FloatingLabelsOverlay labels={projectedLabels} />
    </div>
  );
};
