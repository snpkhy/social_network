"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export default function LiquidGlassBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 520;
    const height = container.clientHeight || 450;

    // Create scene, camera, renderer
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Force canvas to stretch with CSS instead of triggering constant WebGL viewport rescales
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.top = "0";
    renderer.domElement.style.left = "0";
    container.appendChild(renderer.domElement);

    // Create render target for the background pass
    const renderTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });

    // Create background scene
    const backgroundScene = new THREE.Scene();

    const bgVertexShader = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `;

    const bgFragmentShader = `
      uniform float uTime;
      uniform vec2 uResolution;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        
        // Base light purple-pink frosted background tint
        vec3 color = vec3(0.87, 0.84, 0.90);
        
        // Animated Blob 1 (violet/purple)
        vec2 pos1 = vec2(
          0.3 + 0.15 * sin(uTime * 0.3),
          0.7 + 0.12 * cos(uTime * 0.4)
        );
        float d1 = length(uv - pos1);
        float blob1 = smoothstep(0.45, 0.0, d1);
        color = mix(color, vec3(0.76, 0.58, 0.96), blob1 * 0.45);

        // Animated Blob 2 (rose/pink)
        vec2 pos2 = vec2(
          0.75 + 0.14 * cos(uTime * 0.5),
          0.25 + 0.15 * sin(uTime * 0.3)
        );
        float d2 = length(uv - pos2);
        float blob2 = smoothstep(0.42, 0.0, d2);
        color = mix(color, vec3(0.94, 0.62, 0.78), blob2 * 0.45);

        gl_FragColor = vec4(color, 1.0);
      }
    `;

    const bgMaterial = new THREE.ShaderMaterial({
      vertexShader: bgVertexShader,
      fragmentShader: bgFragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(width, height) },
      },
      depthWrite: false,
      depthTest: false,
    });

    const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMaterial);
    backgroundScene.add(bgQuad);

    // Main glass shader material
    const glassVertexShader = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 1.0);
      }
    `;

    const glassFragmentShader = `
      uniform sampler2D uBackground;
      uniform float uTime;
      uniform vec2 uResolution;
      varying vec2 vUv;

      // SDF of a rounded rectangle
      float sdRoundedBox(vec2 p, vec2 b, vec4 r) {
        vec2 q = abs(p) - b + vec2(r.x);
        return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r.x;
      }

      void main() {
        // Center coordinates in pixel space
        vec2 p = (vUv - 0.5) * uResolution;
        
        // Define rounded box dimensions (slightly smaller than canvas for clean edges)
        vec2 b = uResolution * 0.5 - vec2(1.5);
        vec4 r = vec4(20.0, 20.0, 20.0, 20.0); // 20px corners
        
        float d = sdRoundedBox(p, b, r);
        
        // If outside the rounded box, discard to create transparent corners
        if (d > 0.0) {
          discard;
        }

        // Animated wavy liquid displacement
        vec2 waveOffset = vec2(
          sin(p.y * 0.025 + uTime * 1.3) * 6.5,
          cos(p.x * 0.025 + uTime * 1.1) * 6.5
        );

        // Compute normal vector (gradient of SDF)
        vec2 eps = vec2(1.0, 0.0);
        float d_x1 = sdRoundedBox(p + eps.xy, b, r);
        float d_x2 = sdRoundedBox(p - eps.xy, b, r);
        float d_y1 = sdRoundedBox(p + eps.yx, b, r);
        float d_y2 = sdRoundedBox(p - eps.yx, b, r);
        vec2 normal = normalize(vec2(d_x1 - d_x2, d_y1 - d_y2));

        // Refraction offset: lens distortion at border, waves in center
        float borderDist = smoothstep(-25.0, 0.0, d); // within 25px of border
        vec2 refractOffset = normal * borderDist * 0.045 + waveOffset * 0.0045;

        // Distort UV and sample the background
        vec2 distortedUv = clamp(vUv + refractOffset, 0.001, 0.999);
        vec3 bgSample = texture2D(uBackground, distortedUv).rgb;

        // Blend with frosted glass overlay (slightly darker light tint, 35% blend)
        vec3 finalColor = mix(bgSample, vec3(0.92, 0.90, 0.95), 0.35);

        // Specular highlight: white border glow at the edge
        float borderGlow = smoothstep(-2.5, 0.0, d); // 2.5px border outline
        finalColor = mix(finalColor, vec3(1.0, 1.0, 1.0), borderGlow * 0.55);

        // Inner shadow effect (subtle darkening just inside the border glow)
        float innerShadow = smoothstep(-15.0, -3.0, d) * (1.0 - borderGlow);
        finalColor = mix(finalColor, finalColor * 0.94, innerShadow * 0.25);

        gl_FragColor = vec4(finalColor, 0.94);
      }
    `;

    const glassMaterial = new THREE.ShaderMaterial({
      vertexShader: glassVertexShader,
      fragmentShader: glassFragmentShader,
      uniforms: {
        uBackground: { value: renderTarget.texture },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(width, height) },
      },
      depthWrite: false,
      depthTest: false,
    });

    const glassQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glassMaterial);
    scene.add(glassQuad);

    // Animation Loop
    const clock = new THREE.Clock();
    let animationFrameId: number;

    const animate = () => {
      const elapsedTime = clock.getElapsedTime();

      // Update background uniforms
      bgMaterial.uniforms.uTime.value = elapsedTime;

      // Render background scene to target
      renderer.setRenderTarget(renderTarget);
      renderer.render(backgroundScene, camera);

      // Update main uniforms
      glassMaterial.uniforms.uTime.value = elapsedTime;

      // Render main glass scene to screen
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    // Resize Handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 450;

      renderer.setSize(w, h, false);
      renderTarget.setSize(w, h);

      bgMaterial.uniforms.uResolution.value.set(w, h);
      glassMaterial.uniforms.uResolution.value.set(w, h);
    };

    let resizeTimeoutId: number | null = null;
    const handleResizeDebounced = () => {
      if (resizeTimeoutId) {
        window.clearTimeout(resizeTimeoutId);
      }
      resizeTimeoutId = window.setTimeout(() => {
        handleResize();
      }, 100);
    };

    const resizeObserver = new ResizeObserver(() => {
      handleResizeDebounced();
    });
    resizeObserver.observe(container);

    // Cleanup
    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      if (resizeTimeoutId) {
        window.clearTimeout(resizeTimeoutId);
      }
      if (container && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      bgMaterial.dispose();
      glassMaterial.dispose();
      renderTarget.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-[-1] pointer-events-none rounded-2xl overflow-hidden"
    />
  );
}
