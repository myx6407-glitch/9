
import React, { useEffect, useRef, useState } from 'react';
import { TreeMorphState } from '../types';

interface GestureManagerProps {
  onStateChange: (state: TreeMorphState) => void;
  active: boolean;
  handXRef: React.MutableRefObject<number>;
  isHandActiveRef: React.MutableRefObject<boolean>;
}

declare const Hands: any;
declare const Camera: any;

export const GestureManager: React.FC<GestureManagerProps> = ({ onStateChange, active, handXRef, isHandActiveRef }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const handsRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const [gestureStatus, setGestureStatus] = useState<'IDLE' | 'OPEN' | 'CLOSED'>('IDLE');

  // 计算两点间距离
  const getDistance = (p1: any, p2: any) => {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  };

  useEffect(() => {
    if (!active) {
      if (cameraRef.current) cameraRef.current.stop();
      isHandActiveRef.current = false;
      return;
    }

    const onResults = (results: any) => {
      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        isHandActiveRef.current = true;
        
        // 跟踪手部位置进行视角旋转 (同步方向)
        handXRef.current = landmarks[0].x;

        // 指尖索引: 8 (食指), 12 (中指), 16 (无名指), 20 (小指)
        const tips = [8, 12, 16, 20];
        const wrist = landmarks[0];
        const palmCenter = landmarks[9]; 
        
        const referenceDist = getDistance(wrist, palmCenter);

        let extendedFingers = 0;
        tips.forEach(tipIdx => {
          const dist = getDistance(landmarks[tipIdx], wrist);
          if (dist > referenceDist * 1.7) {
            extendedFingers++;
          }
        });

        const thumbTip = landmarks[4];
        if (getDistance(thumbTip, wrist) > referenceDist * 1.3) {
          extendedFingers++;
        }

        // 1. 张开手掌 (✋) -> 坐标轴形态 (TREE_SHAPE)
        if (extendedFingers >= 3) {
          onStateChange(TreeMorphState.TREE_SHAPE);
          setGestureStatus('OPEN');
        } 
        // 2. 握拳/并拢 (👊) -> 散开形态 (SCATTERED)
        else if (extendedFingers <= 1) {
          onStateChange(TreeMorphState.SCATTERED);
          setGestureStatus('CLOSED');
        } else {
          setGestureStatus('IDLE');
        }
      } else {
        isHandActiveRef.current = false;
        setGestureStatus('IDLE');
      }
    };

    handsRef.current = new Hands({
      locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    handsRef.current.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.6
    });

    handsRef.current.onResults(onResults);

    if (videoRef.current) {
      cameraRef.current = new Camera(videoRef.current, {
        onFrame: async () => {
          if (handsRef.current) {
            await handsRef.current.send({ image: videoRef.current });
          }
        },
        width: 320,
        height: 240
      });
      cameraRef.current.start();
    }

    return () => {
      if (cameraRef.current) cameraRef.current.stop();
      isHandActiveRef.current = false;
    };
  }, [active, onStateChange, handXRef, isHandActiveRef]);

  if (!active) return null;

  return (
    <div className="pointer-events-auto flex flex-col items-end gap-3 animate-in fade-in slide-in-from-top-4 duration-700">
      <div className="relative w-48 h-36 rounded-2xl overflow-hidden border border-black/10 shadow-2xl bg-white/60 backdrop-blur-xl">
        <video ref={videoRef} className="w-full h-full object-cover mirror grayscale contrast-125" autoPlay playsInline muted />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className={`px-4 py-1.5 rounded-full text-[9px] font-black tracking-[0.2em] uppercase transition-all duration-500 shadow-xl border border-white/20
              ${gestureStatus === 'OPEN' ? 'bg-cyan-500 text-white scale-110' : 
                gestureStatus === 'CLOSED' ? 'bg-pink-500 text-white scale-110' : 'bg-white/90 text-black/30'}`}>
              {gestureStatus === 'OPEN' ? '坐标轴形态 / AXIS' : gestureStatus === 'CLOSED' ? '散开形态 / SCATTER' : '感应中...'}
            </div>
        </div>
      </div>
      <div className="flex flex-col items-end gap-1 px-1">
          <p className="text-[9px] text-black/40 tracking-[0.15em] uppercase font-bold text-right leading-relaxed">
            👊 握拳：散开形态 / SCATTER<br/>
            ✋ 张开：坐标轴形态 / AXIS
          </p>
      </div>
      <style>{`
        .mirror { transform: scaleX(-1); }
      `}</style>
    </div>
  );
};
