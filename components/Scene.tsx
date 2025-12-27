
import React, { useRef, useState, useEffect } from 'react';
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import { PerspectiveCamera, OrbitControls, Environment, Lightformer } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Foliage } from './Foliage';
import { PhotoOrnaments } from './PhotoOrnaments';
import { GoldDust } from './GoldDust';
import { TreeMorphState } from '../types';

interface SceneProps {
  treeState: TreeMorphState;
  userImages: string[];
  photoScale?: number;
  onPhotoClick: (url: string) => void;
  handXRef: React.MutableRefObject<number>;
  isHandActiveRef: React.MutableRefObject<boolean>;
  isDraggingPhoto: boolean;
  setIsDraggingPhoto: (dragging: boolean) => void;
}

export const Scene: React.FC<SceneProps> = ({ 
  treeState, 
  userImages, 
  photoScale = 1.5, 
  onPhotoClick,
  handXRef,
  isHandActiveRef,
  isDraggingPhoto,
  setIsDraggingPhoto
}) => {
  const progressRef = useRef(0);
  const targetProgress = treeState === TreeMorphState.TREE_SHAPE ? 1 : 0;
  
  const groupRef = useRef<THREE.Group>(null);
  const angularVelocity = useRef(0.15); 
  const lastMouseX = useRef(0);
  const isDraggingScene = useRef(false);
  const lastHandX = useRef(0.5);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (isDraggingPhoto) return;
    isDraggingScene.current = true;
    lastMouseX.current = e.clientX;
    angularVelocity.current = 0; 
    e.stopPropagation(); 
  };

  const handlePointerUp = () => {
    isDraggingScene.current = false;
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (isDraggingScene.current && groupRef.current && !isDraggingPhoto) {
        const deltaX = e.clientX - lastMouseX.current;
        lastMouseX.current = e.clientX;
        groupRef.current.rotation.y += deltaX * 0.005;
        angularVelocity.current = deltaX * 0.05; 
    }
  };

  useFrame((state, delta) => {
    // 丝滑动画更新进度
    progressRef.current = THREE.MathUtils.lerp(progressRef.current, targetProgress, delta * 4.0);
    
    if (groupRef.current) {
        if (isDraggingPhoto) {
            angularVelocity.current = 0;
            return;
        }

        const friction = 0.96;
        
        if (!isDraggingScene.current && isHandActiveRef.current) {
            // 手部控制视角逻辑：将 X 坐标的差值转化为速度
            const currentHandX = handXRef.current;
            const handDelta = currentHandX - lastHandX.current;
            angularVelocity.current += handDelta * 18.0; // 增加动力系数
            lastHandX.current = currentHandX;
        }

        angularVelocity.current *= friction;
        
        // 当没有任何交互时，保持缓慢自动旋转
        const idleSpeed = 0.06;
        if (!isDraggingScene.current && !isHandActiveRef.current) {
             if (Math.abs(angularVelocity.current) < idleSpeed) {
                  angularVelocity.current = THREE.MathUtils.lerp(angularVelocity.current, idleSpeed, 0.05);
             }
        }
        
        groupRef.current.rotation.y += angularVelocity.current * delta;
    }
  });

  const hasPhotos = userImages.length > 0;

  return (
    <>
      <color attach="background" args={['#ffffff']} />
      
      <PerspectiveCamera makeDefault position={[0, 500, 3500]} fov={45} far={15000} />
      
      <OrbitControls 
        enabled={!isDraggingPhoto && !isHandActiveRef.current} 
        enablePan={false} 
        enableRotate={true}
        enableZoom={true}
        target={[0, 0, 0]} 
        minPolarAngle={Math.PI / 4} 
        maxPolarAngle={Math.PI / 1.6}
        minDistance={1500} 
        maxDistance={6000}
        makeDefault
      />

      <mesh 
        position={[0, 0, 0]} 
        visible={false} 
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onPointerMove={handlePointerMove}
      >
        <planeGeometry args={[15000, 15000]} />
      </mesh>

      <ambientLight intensity={1.5} color="#ffffff" />
      <directionalLight position={[200, 1000, 200]} intensity={0.8} color="#ffffff" />

      <Environment resolution={256}>
        <group rotation={[Math.PI / 2, 0, 0]}>
          <Lightformer form="rect" intensity={3} position={[0, 0, 10]} scale={[10, 10, 1]} />
          <Lightformer form="ring" intensity={2} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} />
        </group>
      </Environment>

      <group ref={groupRef} position={[0, 0, 0]}>
        <Foliage 
          count={15000} 
          progress={progressRef.current} 
        />
        <GoldDust />
        {hasPhotos && (
           <PhotoOrnaments 
             images={userImages} 
             progress={progressRef.current}
             globalScale={photoScale}
             onPhotoClick={onPhotoClick}
             onDragStateChange={setIsDraggingPhoto}
           />
        )}
      </group>

      <EffectComposer disableNormalPass>
        <Bloom luminanceThreshold={0.9} mipmapBlur intensity={0.4} radius={0.3} />
        <Vignette eskil={false} offset={0.05} darkness={0.15} />
      </EffectComposer>
    </>
  );
};
