"use client";

import { useEffect, useRef, useState } from "react";

interface LiveRecordingWaveformProps {
  stream: MediaStream | null;
  onVolumeChange?: (volume: number) => void;
}

export default function LiveRecordingWaveform({ stream, onVolumeChange }: LiveRecordingWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasAudioContextError, setHasAudioContextError] = useState(false);
  const lastVolumeRef = useRef<number>(0);

  useEffect(() => {
    let audioContext: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let microphone: MediaStreamAudioSourceNode | null = null;
    let animationFrameId: number;
    let isActive = true;

    const startRecording = async () => {
      try {
        if (!stream) return;
        
        const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioContext = new AudioContextClass();

        if (audioContext.state === "suspended") {
          await audioContext.resume();
        }
        
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256; 
        analyser.smoothingTimeConstant = 0.7; 
        
        microphone = audioContext.createMediaStreamSource(stream);
        microphone.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const canvas = canvasRef.current;
        if (!canvas) return;
        
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        let timeOffset = 0;

        const draw = () => {
          if (!isActive) return;
          if (!canvas || !ctx) return;

          const rect = canvas.getBoundingClientRect();
          const dpr = window.devicePixelRatio || 1;
          const displayWidth = rect.width || canvas.offsetWidth || 100;
          const displayHeight = rect.height || canvas.offsetHeight || 24;
          
          if (canvas.width !== displayWidth * dpr || canvas.height !== displayHeight * dpr) {
            canvas.width = displayWidth * dpr;
            canvas.height = displayHeight * dpr;
            ctx.scale(dpr, dpr);
          }

          const width = displayWidth;
          const height = displayHeight;

          ctx.clearRect(0, 0, width, height);

          const gradient = ctx.createLinearGradient(0, 0, width, 0);
          gradient.addColorStop(0, "#8B5CF6"); // violet-500
          gradient.addColorStop(1, "#F43F5E"); // rose-500
          ctx.fillStyle = gradient;

          const barWidth = 3;
          const gap = 3;
          const barCount = Math.floor(width / (barWidth + gap));
          
          if (analyser && !hasAudioContextError) {
            analyser.getByteFrequencyData(dataArray);
            
            let isAllZero = true;
            let sum = 0;
            const usableDataLength = Math.floor(dataArray.length * 0.4); // Focus on core voice frequencies

            for (let i = 0; i < usableDataLength; i++) {
              if (dataArray[i] > 0) isAllZero = false;
              sum += dataArray[i];
            }
            
            // Calculate and report volume for dynamic UI reactions
            const avgVolume = sum / usableDataLength;
            const normalizedVolume = Math.min(1, avgVolume / 255);
            
            // Throttle volume callbacks to avoid excessive DOM updates if not needed, 
            // but we want smooth animation so we'll just call it if it changed significantly
            if (onVolumeChange && Math.abs(lastVolumeRef.current - normalizedVolume) > 0.02) {
              onVolumeChange(normalizedVolume);
              lastVolumeRef.current = normalizedVolume;
            }

            if (isAllZero) {
              timeOffset += 0.05;
              for (let i = 0; i < barCount; i++) {
                const noise = Math.sin(timeOffset + i * 0.2) * 2;
                const barHeight = Math.max(3, 4 + noise);
                const x = i * (barWidth + gap);
                const y = (height - barHeight) / 2;
                
                ctx.beginPath();
                if (typeof ctx.roundRect === "function") {
                  ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2);
                } else {
                  ctx.rect(x, y, barWidth, barHeight);
                }
                ctx.fill();
              }
            } else {
              // Symmetrical visualization from center out
              const halfBarCount = Math.floor(barCount / 2);
              const step = Math.max(1, Math.floor(usableDataLength / halfBarCount));

              for (let i = 0; i < barCount; i++) {
                // Calculate distance from center (0 at center, halfBarCount at edges)
                const distFromCenter = Math.abs(i - halfBarCount);
                // Map distance to data index (lower frequencies in center, higher at edges)
                const dataIndex = Math.min(usableDataLength - 1, distFromCenter * step);
                
                const value = dataArray[dataIndex] || 0;
                const percent = value / 255;
                
                // Add a small sine wave modulation across the length for extra dynamism
                const waveBoost = Math.sin(timeOffset * 2 + i * 0.5) * 0.1 + 1;
                const barHeight = Math.max(3, percent * height * 0.9 * waveBoost);
                
                const x = i * (barWidth + gap);
                const y = (height - barHeight) / 2;
                
                ctx.beginPath();
                if (typeof ctx.roundRect === "function") {
                  ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2);
                } else {
                  ctx.rect(x, y, barWidth, barHeight);
                }
                ctx.fill();
              }
              timeOffset += 0.1;
            }
          } else {
            timeOffset += 0.1;
            for (let i = 0; i < barCount; i++) {
              const pulse = Math.sin(timeOffset + i * 0.5);
              const barHeight = Math.max(3, height * 0.3 * (1 + pulse));
              const x = i * (barWidth + gap);
              const y = (height - barHeight) / 2;
              
              ctx.beginPath();
              if (typeof ctx.roundRect === "function") {
                ctx.roundRect(x, y, barWidth, barHeight, barWidth / 2);
              } else {
                ctx.rect(x, y, barWidth, barHeight);
              }
              ctx.fill();
            }
          }

          animationFrameId = requestAnimationFrame(draw);
        };

        draw();
      } catch (err) {
        console.error("LiveRecordingWaveform: Failed to access microphone", err);
        setHasAudioContextError(true);
      }
    };

    startRecording();

    return () => {
      isActive = false;
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (microphone) {
        microphone.disconnect();
      }
      if (analyser) {
        analyser.disconnect();
      }
      if (audioContext && audioContext.state !== "closed") {
        audioContext.close().catch(console.error);
      }
    };
  }, [stream, hasAudioContextError, onVolumeChange]);

  return (
    <canvas 
      ref={canvasRef} 
      className="block w-full h-[24px] min-w-[100px] opacity-80"
    />
  );
}
