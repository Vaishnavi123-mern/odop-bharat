import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import {
  Mic,
  MicOff,
  MoreVertical,
  Send,
  ShieldCheck,
  PackagePlus,
  ShoppingBag,
  Minus,
  X,
  Volume2,
  VolumeX,
} from "lucide-react";

const QUICK_PROMPTS = [
  {
    id: "kyc",
    label: "Complete Aadhaar KYC",
    query: "Mera Aadhaar KYC kaise complete hoga?",
    icon: ShieldCheck,
  },
  {
    id: "list",
    label: "List New Product",
    query: "Naya ODOP product kaise list karun?",
    icon: PackagePlus,
  },
  {
    id: "orders",
    label: "Check Orders",
    query: "Mere orders aur bulk deals kahan dikhenge?",
    icon: ShoppingBag,
  },
];

function buildLocalSellerGuide(query, ctx) {
  const q = (query || "").toLowerCase();
  const isEn = ctx.lang === "en-IN";

  if (q.includes("kyc") || q.includes("aadhaar") || q.includes("verify") || q.includes("verified")) {
    if (ctx.kycState === "verified") {
      return {
        reply: isEn
          ? "Your Aadhaar KYC is already ODOP Verified! You can view your verified certificate anytime inside Subsidies & KYC."
          : "Aapka Aadhaar KYC pehle se ODOP Verified hai! Aap Subsidies & KYC tab mein apna verified status kabhi bhi dekh sakte hain.",
        highlightTarget: "kyc",
      };
    }
    return {
      reply: isEn
        ? "Click the glowing 'KYC Pending' card on the right, or open 'Subsidies & KYC' in the left sidebar to finish Aadhaar verification."
        : "Right side mein jo 'KYC Pending' card chamak raha hai us par click karein, ya left sidebar mein 'Subsidies & KYC' kholein. Wahan Aadhaar verification complete karte hi aapko ODOP Verified badge mil jayega.",
      highlightTarget: "kyc",
    };
  }

  if (
    q.includes("product") ||
    q.includes("list") ||
    q.includes("add") ||
    q.includes("upload") ||
    q.includes("photo") ||
    q.includes("naya")
  ) {
    return {
      reply: isEn
        ? `You currently have ${ctx.productCount} products listed. Click the highlighted 'List Product' button in the left sidebar to add title, price, minimum quantity, and photo.`
        : `Abhi aapke ${ctx.productCount} products listed hain. Naya product daalne ke liye left sidebar mein chamak rahe 'List Product' button par click karein — wahan photo, price aur min quantity bhar kar publish kar sakte hain.`,
      highlightTarget: "list",
    };
  }

  if (q.includes("order") || q.includes("sale") || q.includes("bulk") || q.includes("earning")) {
    return {
      reply: isEn
        ? `You have ${ctx.orderCount} total orders${ctx.pendingBulkCount > 0 ? ` and ${ctx.pendingBulkCount} pending bulk deals` : ""}. Open 'Orders & Sales' on the left to manage dispatches.`
        : `Aapke total ${ctx.orderCount} orders${ctx.pendingBulkCount > 0 ? ` aur ${ctx.pendingBulkCount} pending bulk deals` : ""} hain. Left sidebar mein 'Orders & Sales' par click karein — wahan se aap har order ko track aur dispatch kar sakte hain.`,
      highlightTarget: "orders",
    };
  }

  if (q.includes("chat") || q.includes("buyer") || q.includes("customer") || q.includes("message")) {
    return {
      reply: isEn
        ? "Click the highlighted 'Customer Chat' tab in the left sidebar to reply directly to buyers."
        : "Buyers se seedha baat karne ke liye left sidebar mein chamak rahe 'Customer Chat' par click karein — wahan saare customer messages live dikhenge.",
      highlightTarget: "chat",
    };
  }

  if (q.includes("subsidy") || q.includes("subsidies") || q.includes("scheme") || q.includes("loan") || q.includes("gi")) {
    return {
      reply: isEn
        ? "Open 'Subsidies & KYC' from the left sidebar to view UP ODOP government subsidy schemes and GI tag details."
        : "UP sarkar ki ODOP subsidy schemes aur GI tag jankari ke liye left sidebar mein 'Subsidies & KYC' par click karein.",
      highlightTarget: "subsidies",
    };
  }

  return {
    reply: isEn
      ? `I'm watching your ${ctx.activeTab} screen! Ask me how to complete Aadhaar KYC, list a new product, check orders, or apply for ODOP subsidies — I'll highlight the exact button for you.`
      : `Main aapki screen dekh kar madad karne ke liye ready hoon! Aap mujhse Aadhaar KYC, naya product list karne, orders dekhne, ya ODOP subsidy ke baare mein pooch sakte hain — main sahi button highlight karke dikhaunga.`,
    highlightTarget: ctx.kycState === "pending" ? "kyc" : "list",
  };
}

/**
 * Chamfered Octagonal Sci-Fi SVG Border Overlay with Glowing Cyan Rim + 4 Golden Corner Brackets
 * Exact match to reference video frames 00:03 and 00:05.
 */
function SciFiChamferBorder({ speaking = false }) {
  const cyan = speaking ? "#fde047" : "#38e8ff";
  return (
    <svg
      className="pointer-events-none absolute inset-0 w-full h-full z-20"
      viewBox="0 0 400 200"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* Main chamfered octagonal cyan border */}
      <polygon
        points="16,1.5 384,1.5 398.5,16 398.5,184 384,198.5 16,198.5 1.5,184 1.5,16"
        fill="none"
        stroke={cyan}
        strokeWidth="2.2"
        strokeOpacity="0.88"
        vectorEffect="non-scaling-stroke"
      />
      {/* 4 Glowing Golden Corner Accent Brackets */}
      <polyline
        points="2,34 2,16 16,2 42,2"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="3.2"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="358,2 384,2 398,16 398,34"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="3.2"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="2,166 2,184 16,198 42,198"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="3.2"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points="358,198 384,198 398,184 398,166"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="3.2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * 60fps Additive-Bloom Transition FX Canvas
 * - effect === "open": Swirling cyan plasma shockwave burst outward around orb (reference 00:02)
 * - effect === "close": 34 razor-sharp cyan holographic light-streaks imploding straight into orb (reference 00:08)
 */
function HoloTransitionFX({ effectKey, effectType }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!effectType || !effectKey) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const W = 400;
    const H = 360;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    // Orb center sits near bottom-right of this overlay
    const ox = W - 88;
    const oy = H - 86;

    // Seed plasma wisps (for open burst) and light streaks (for close implosion)
    const wisps = Array.from({ length: 26 }, (_, i) => {
      const angle = (i / 26) * Math.PI * 2 + (i % 3) * 0.14;
      return {
        angle,
        dist: 42 + (i % 5) * 16,
        radius: 10 + (i % 4) * 6,
        gold: i % 5 === 0,
      };
    });

    const streaks = Array.from({ length: 34 }, (_, i) => {
      // Fan from upper-left panel zone straight down into orb core (ox, oy)
      const angle = Math.PI * 0.85 + (i / 33) * Math.PI * 0.88;
      const startDist = 110 + ((i * 47) % 165);
      return {
        angle,
        startDist,
        len: 36 + (i % 4) * 20,
        delay: (i % 5) * 0.035,
        gold: i % 7 === 0,
      };
    });

    const duration = effectType === "open" ? 560 : 460;
    const startTs = performance.now();
    let rafId = 0;

    const render = (now) => {
      const elapsed = now - startTs;
      const p = Math.min(1, elapsed / duration);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      if (effectType === "open") {
        // 00:02 — Swirling cyan plasma shockwave burst outward around orb
        const ease = 1 - Math.pow(1 - p, 3);
        const fade = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;

        // Expanding energy ring
        ctx.beginPath();
        ctx.arc(ox, oy, 24 + ease * 78, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(1, (1 - p) * 7);
        ctx.strokeStyle = `rgba(56, 232, 255, ${fade * 0.85})`;
        ctx.stroke();

        // Swirling plasma puffs around ring
        for (const w of wisps) {
          const a = w.angle + ease * 1.15;
          const r = 18 + ease * w.dist;
          const px = ox + Math.cos(a) * r;
          const py = oy + Math.sin(a) * r;
          const rad = w.radius * (0.6 + ease * 0.9);
          const g = ctx.createRadialGradient(px, py, 1, px, py, rad);
          if (w.gold) {
            g.addColorStop(0, `rgba(254, 240, 138, ${fade * 0.85})`);
            g.addColorStop(0.5, `rgba(251, 191, 36, ${fade * 0.4})`);
            g.addColorStop(1, "rgba(251, 191, 36, 0)");
          } else {
            g.addColorStop(0, `rgba(186, 250, 255, ${fade * 0.9})`);
            g.addColorStop(0.45, `rgba(34, 211, 238, ${fade * 0.48})`);
            g.addColorStop(1, "rgba(14, 165, 233, 0)");
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (effectType === "close") {
        // 00:08 — Razor-sharp holographic cyan laser streaks imploding into orb core
        for (const s of streaks) {
          const lp = Math.max(0, Math.min(1, (p - s.delay) / (1 - s.delay)));
          const easeIn = lp * lp;
          const headDist = s.startDist * (1 - easeIn);
          const tailDist = Math.min(s.startDist, headDist + s.len * (1 - lp * 0.55));
          const alpha = Math.sin(lp * Math.PI);

          const x1 = ox + Math.cos(s.angle) * tailDist;
          const y1 = oy + Math.sin(s.angle) * tailDist;
          const x2 = ox + Math.cos(s.angle) * headDist;
          const y2 = oy + Math.sin(s.angle) * headDist;

          const grad = ctx.createLinearGradient(x1, y1, x2, y2);
          grad.addColorStop(0, "rgba(56, 224, 255, 0)");
          grad.addColorStop(
            0.7,
            s.gold ? `rgba(253, 224, 71, ${alpha * 0.9})` : `rgba(56, 232, 255, ${alpha * 0.95})`
          );
          grad.addColorStop(1, `rgba(255, 255, 255, ${alpha})`);

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineWidth = s.gold ? 2.2 : 2.6;
          ctx.strokeStyle = grad;
          ctx.stroke();
        }

        // Core absorption flash at end of implosion
        const flash = Math.sin(p * Math.PI);
        const fg = ctx.createRadialGradient(ox, oy, 2, ox, oy, 56 * flash + 12);
        fg.addColorStop(0, `rgba(255, 255, 255, ${flash * 0.9})`);
        fg.addColorStop(0.4, `rgba(56, 232, 255, ${flash * 0.65})`);
        fg.addColorStop(1, "rgba(14, 165, 233, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(ox, oy, 68, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p < 1) {
        rafId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, W, H);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [effectKey, effectType]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed bottom-0 right-0 z-[55]"
      aria-hidden="true"
    />
  );
}

/**
 * TRUE 3D WEBGL THREE.JS HOLOGRAPHIC ORB
 * - Real 3D Fresnel Crystal Glass Outer Sphere (custom GLSL)
 * - Real 3D Volumetric Swirling Plasma Energy Core (custom GLSL)
 * - Real 3D Multi-Ring Gyroscope Assembly (golden radial tick-marks, cyan HUD radar shader band,
 *   counter-rotating tilted inner rings & glowing orbiting light nodes)
 * - Real 3D Rising Sparkle Particle Field + Vertical Holographic Light Projection Cone + 3D Pedestal
 * - Smooth Mouse-Follow 3D Tilt + Soft Elastic Breathing + Click Squish Physics
 */
function ThreeHoloOrb({ voiceState, isActive, isMobile, squishTrigger }) {
  const mountRef = useRef(null);
  const stateRef = useRef({ voiceState, isActive });
  const pointerRef = useRef({ x: 0, y: 0 });
  const squishTimeRef = useRef(0);

  useEffect(() => {
    stateRef.current = { voiceState, isActive };
  }, [voiceState, isActive]);

  useEffect(() => {
    if (squishTrigger > 0) {
      squishTimeRef.current = 1.0;
    }
  }, [squishTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const width = isMobile ? 140 : 172;
    const height = isMobile ? 136 : 166;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 6.2);
    camera.lookAt(0, -0.04, 0);

    const root = new THREE.Group();
    root.position.y = -0.18;
    scene.add(root);

    // 1. INNER 3D VOLUMETRIC SWIRLING PLASMA CORE (Custom GLSL Shader)
    const coreUniforms = {
      uTime: { value: 0 },
      uSpeakMix: { value: 0 },
      uListenMix: { value: 0 },
    };

    const coreMaterial = new THREE.ShaderMaterial({
      uniforms: coreUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vViewDir;
        uniform float uTime;
        void main() {
          float disp = sin(position.x * 5.0 + uTime * 2.4) * cos(position.y * 5.0 - uTime * 2.1) * 0.022;
          vec3 displaced = position + normal * disp;
          vPos = displaced;
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vViewDir;
        uniform float uTime;
        uniform float uSpeakMix;
        uniform float uListenMix;

        float plasma(vec3 p, float t) {
          float v = 0.0;
          v += sin(p.x * 4.2 + t * 1.9 + sin(p.y * 3.8 - t * 1.4));
          v += sin(p.y * 4.6 - t * 2.2 + cos(p.z * 4.1 + t * 1.6));
          v += sin(p.z * 5.0 + t * 1.7 + sin(p.x * 3.5 + p.y * 3.5));
          return v / 3.0;
        }

        void main() {
          float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
          float centerHot = pow(ndotv, 2.2);
          float edgeRim = pow(1.0 - ndotv, 2.1);

          float p1 = plasma(vPos * 2.2, uTime);
          float p2 = plasma(vPos * 3.6 + vec3(1.7, -1.2, 0.9), -uTime * 1.25);
          float filament = smoothstep(0.18, 0.85, abs(p1 * 0.6 + p2 * 0.4));

          vec3 idleCyan = vec3(0.08, 0.78, 1.0);
          vec3 brightAqua = vec3(0.62, 0.97, 1.0);
          vec3 listenEmerald = vec3(0.16, 0.95, 0.72);
          vec3 speakGold = vec3(1.0, 0.78, 0.22);

          vec3 baseCol = mix(idleCyan, listenEmerald, uListenMix * 0.45);
          baseCol = mix(baseCol, speakGold, uSpeakMix * 0.62);

          vec3 col = baseCol * (0.55 + filament * 1.15);
          col += brightAqua * centerHot * 1.45;
          col += mix(brightAqua, speakGold, uSpeakMix) * edgeRim * 1.1;
          col += vec3(1.0) * pow(ndotv, 7.0) * 0.95;

          float alpha = clamp(0.45 + centerHot * 0.55 + filament * 0.35 + edgeRim * 0.45, 0.0, 1.0);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.62, 64, 64), coreMaterial);
    root.add(coreMesh);

    const coreGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xd8faff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    root.add(coreGlow);

    // 2. OUTER 3D CRYSTAL FRESNEL GLASS SPHERE (Custom GLSL Shader)
    const glassUniforms = {
      uSpeakMix: { value: 0 },
      uListenMix: { value: 0 },
    };

    const glassMaterial = new THREE.ShaderMaterial({
      uniforms: glassUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        uniform float uSpeakMix;
        uniform float uListenMix;

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewDir);
          float ndotv = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.35);

          vec3 L1 = normalize(vec3(-0.65, 0.85, 0.75));
          vec3 H1 = normalize(L1 + V);
          float spec1 = pow(max(dot(N, H1), 0.0), 42.0);
          float softSpec = pow(max(dot(N, H1), 0.0), 8.0) * 0.24;

          vec3 L2 = normalize(vec3(0.55, -0.75, 0.4));
          vec3 H2 = normalize(L2 + V);
          float spec2 = pow(max(dot(N, H2), 0.0), 16.0) * 0.42;

          vec3 rimCyan = vec3(0.45, 0.93, 1.0);
          vec3 rimGold = vec3(1.0, 0.84, 0.36);
          vec3 rimCol = mix(rimCyan, rimGold, uSpeakMix * 0.55);

          vec3 col = rimCol * (fresnel * 1.35 + 0.08);
          col += vec3(0.95, 0.99, 1.0) * (spec1 * 1.15 + softSpec);
          col += rimGold * spec2;

          float alpha = clamp(0.10 + fresnel * 0.82 + spec1 * 0.85 + softSpec * 0.45, 0.0, 0.96);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const outerGlassMesh = new THREE.Mesh(new THREE.SphereGeometry(1.04, 64, 64), glassMaterial);
    root.add(outerGlassMesh);

    // 3. TRUE 3D GYROSCOPIC SATURN RING ASSEMBLY
    const saturnGroup = new THREE.Group();
    saturnGroup.rotation.x = 1.24;
    saturnGroup.rotation.y = -0.18;
    root.add(saturnGroup);

    const radarUniforms = {
      uTime: { value: 0 },
      uSpeakMix: { value: 0 },
    };
    const radarMat = new THREE.ShaderMaterial({
      uniforms: radarUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uSpeakMix;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float angle = atan(p.y, p.x);

          float seg1 = smoothstep(0.15, 0.65, sin(angle * 3.0 + uTime * 1.8));
          float seg2 = smoothstep(0.45, 0.9, sin(angle * 8.0 - uTime * 2.5));
          float radialEdge = smoothstep(0.68, 0.78, r) * (1.0 - smoothstep(0.94, 1.0, r));

          vec3 cCyan = vec3(0.18, 0.86, 1.0);
          vec3 cGold = vec3(1.0, 0.82, 0.32);
          vec3 col = mix(cCyan, cGold, uSpeakMix * 0.55 + seg2 * 0.2);
          float alpha = radialEdge * (0.20 + seg1 * 0.42 + seg2 * 0.25);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const radarDisk = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.62, 96), radarMat);
    saturnGroup.add(radarDisk);

    const outerGoldGroup = new THREE.Group();
    saturnGroup.add(outerGoldGroup);

    const goldRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde070,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    outerGoldGroup.add(
      new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.017, 16, 128), goldRingMat)
    );

    const tickGeoLong = new THREE.BoxGeometry(0.18, 0.022, 0.022);
    const tickGeoShort = new THREE.BoxGeometry(0.09, 0.016, 0.016);
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const isMajor = i % 4 === 0;
      const tick = new THREE.Mesh(isMajor ? tickGeoLong : tickGeoShort, goldRingMat);
      const rad = isMajor ? 1.72 : 1.68;
      tick.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
      tick.rotation.z = a;
      outerGoldGroup.add(tick);
    }

    const innerGoldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.014, 16, 96),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    saturnGroup.add(innerGoldRing);

    const cyanOrbitGroup = new THREE.Group();
    cyanOrbitGroup.rotation.x = 1.05;
    cyanOrbitGroup.rotation.y = 0.42;
    root.add(cyanOrbitGroup);

    cyanOrbitGroup.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(1.42, 0.013, 16, 112),
        new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );

    const nodeGeo = new THREE.SphereGeometry(0.048, 16, 16);
    const nodeMat = new THREE.MeshBasicMaterial({
      color: 0xe0fbff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let n = 0; n < 3; n += 1) {
      const a = (n * Math.PI * 2) / 3;
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.set(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0);
      cyanOrbitGroup.add(node);
    }

    // 4. HOLOGRAPHIC PEDESTAL HALO RINGS UNDER THE ORB
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.y = -1.24;
    pedestalGroup.rotation.x = Math.PI / 2;
    scene.add(pedestalGroup);

    const pedOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.88, 0.95, 64),
      new THREE.MeshBasicMaterial({
        color: 0x38e8ff,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const pedInner = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.68, 64),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    pedestalGroup.add(pedOuter, pedInner);

    // 5. TRUE 3D RISING SPARKLES & VERTICAL HOLOGRAPHIC LIGHT BEAMS
    const particleCount = 42;
    const pPositions = new Float32Array(particleCount * 3);
    const pSeeds = new Float32Array(particleCount);
    const pColors = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i += 1) {
      const angle = (i / particleCount) * Math.PI * 2 + (i % 5) * 0.7;
      const radius = 0.25 + (((i * 37) % 100) / 100) * 1.1;
      pPositions[i * 3] = Math.cos(angle) * radius;
      pPositions[i * 3 + 1] = -0.3 + (i / particleCount) * 2.2;
      pPositions[i * 3 + 2] = Math.sin(angle) * radius;
      pSeeds[i] = i / particleCount;

      const isGold = i % 4 === 0;
      pColors[i * 3] = isGold ? 1.0 : 0.45;
      pColors[i * 3 + 1] = isGold ? 0.88 : 0.95;
      pColors[i * 3 + 2] = isGold ? 0.35 : 1.0;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute("aSeed", new THREE.BufferAttribute(pSeeds, 1));
    particleGeo.setAttribute("color", new THREE.BufferAttribute(pColors, 3));

    const particleUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    };

    const particleMat = new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      vertexShader: `
        attribute float aSeed;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          float prog = fract(aSeed + uTime * 0.19);
          vec3 p = position;
          p.y = -0.15 + prog * 2.15;
          p.x += sin(uTime * 1.6 + aSeed * 18.0) * 0.12;
          p.z += cos(uTime * 1.4 + aSeed * 14.0) * 0.12;
          vAlpha = sin(prog * 3.14159);
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (18.0 * uPixelRatio) * (0.65 + 0.55 * vAlpha) / max(-mvPos.z, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 2.2);
          gl_FragColor = vec4(vColor * 1.4, glow * vAlpha);
        }
      `,
    });

    scene.add(new THREE.Points(particleGeo, particleMat));

    const beamsGroup = new THREE.Group();
    scene.add(beamsGroup);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        void main() {
          float xFade = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float yFade = sin(vUv.y * 3.14159) * (1.0 - vUv.y * 0.35);
          float alpha = pow(max(xFade, 0.0), 2.5) * yFade * 0.56;
          gl_FragColor = vec4(0.42, 0.94, 1.0, alpha);
        }
      `,
    });

    const beamSpecs = [
      { x: -0.78, h: 1.5, z: -0.25 },
      { x: -0.34, h: 1.9, z: -0.4 },
      { x: 0.12, h: 1.7, z: -0.3 },
      { x: 0.56, h: 1.95, z: -0.35 },
      { x: 0.88, h: 1.4, z: -0.2 },
    ];
    const beamMeshes = beamSpecs.map((spec) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.055, spec.h), beamMat);
      m.position.set(spec.x, 0.65, spec.z);
      beamsGroup.add(m);
      return m;
    });

    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      pointerRef.current.x = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
      pointerRef.current.y = Math.max(-1, Math.min(1, (e.clientY - cy) / 260));
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    let rafId = 0;
    let t = 0;
    let lastNow = performance.now();
    let speakLerp = 0;
    let listenLerp = 0;

    const animate = (now) => {
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const { voiceState: vs, isActive: active } = stateRef.current;
      const targetSpeak = vs === "speaking" ? 1 : 0;
      const targetListen = vs === "listening" ? 1 : 0;
      speakLerp += (targetSpeak - speakLerp) * Math.min(1, dt * 6);
      listenLerp += (targetListen - listenLerp) * Math.min(1, dt * 6);

      const speed = 1.0 + listenLerp * 1.15 + speakLerp * 1.55 + (active ? 0.35 : 0);
      t += dt * speed;

      coreUniforms.uTime.value = t;
      coreUniforms.uSpeakMix.value = speakLerp;
      coreUniforms.uListenMix.value = listenLerp;
      glassUniforms.uSpeakMix.value = speakLerp;
      glassUniforms.uListenMix.value = listenLerp;
      radarUniforms.uTime.value = t;
      radarUniforms.uSpeakMix.value = speakLerp;
      particleUniforms.uTime.value = t;

      const breathe = 1.0 + Math.sin(t * 2.1) * (active ? 0.055 : 0.032);
      let sx = breathe;
      let sy = breathe;
      let sz = breathe;
      if (squishTimeRef.current > 0.01) {
        squishTimeRef.current = Math.max(0, squishTimeRef.current - dt * 2.8);
        const sq = Math.sin(squishTimeRef.current * Math.PI * 2.5) * squishTimeRef.current * 0.16;
        sx += sq;
        sy -= sq;
        sz += sq;
      }
      root.scale.set(sx, sy, sz);
      root.position.y = -0.18 + Math.sin(t * 1.7) * (active ? 0.11 : 0.07);

      root.rotation.y += (pointerRef.current.x * 0.38 - root.rotation.y) * Math.min(1, dt * 5);
      root.rotation.x += (pointerRef.current.y * 0.28 - root.rotation.x) * Math.min(1, dt * 5);

      coreMesh.rotation.y = t * 0.55;
      coreMesh.rotation.x = t * 0.28;
      outerGoldGroup.rotation.z = t * 0.65;
      innerGoldRing.rotation.z = -t * 0.95;
      cyanOrbitGroup.rotation.z = -t * 0.85;
      cyanOrbitGroup.rotation.y = 0.42 + Math.sin(t * 0.7) * 0.22;

      const pedPulse = 0.95 + Math.sin(t * 2.2) * 0.08;
      pedestalGroup.scale.set(pedPulse, pedPulse, 1);

      beamMeshes.forEach((bm, idx) => {
        bm.position.y = 0.62 + Math.sin(t * 1.5 + idx * 1.3) * 0.14;
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [isMobile]);

  return (
    <div
      ref={mountRef}
      style={{
        width: isMobile ? 140 : 172,
        height: isMobile ? 136 : 166,
      }}
      className="pointer-events-none flex items-center justify-center"
    />
  );
}

/**
 * 60fps Additive-Bloom HTML5 Canvas Audio Waveform
 * Exact tapered Cyan -> Warm Gold -> Mint-Cyan glowing waveform.
 */
function HoloWaveformCanvas({ voiceState, width = 152, height = 34 }) {
  const canvasRef = useRef(null);
  const vsRef = useRef(voiceState);

  useEffect(() => {
    vsRef.current = voiceState;
  }, [voiceState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const barCount = Math.max(25, Math.floor(width / 5.2));
    let rafId = 0;
    let phase = 0;
    let lastTs = performance.now();

    const render = (now) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const vs = vsRef.current;
      const active = vs === "listening" || vs === "speaking";
      const speed = vs === "speaking" ? 7.2 : vs === "listening" ? 4.8 : 1.6;
      phase += dt * speed;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";

      const midY = height / 2;
      const gap = width / barCount;
      const barW = Math.max(2, gap * 0.48);

      for (let i = 0; i < barCount; i += 1) {
        const norm = i / (barCount - 1);
        const edgeFade = Math.sin(norm * Math.PI);
        const envelope = Math.pow(edgeFade, 1.35);

        const wave1 = Math.abs(Math.sin(phase + i * 0.45));
        const wave2 = Math.abs(Math.sin(phase * 1.45 - i * 0.28));
        const wave3 = Math.abs(Math.cos(phase * 0.7 + i * 0.75));
        const energy = active
          ? 0.22 + (wave1 * 0.48 + wave2 * 0.32 + wave3 * 0.2) * 0.78
          : 0.16 + wave1 * 0.16;

        const barH = Math.max(2.2, envelope * energy * (height * 0.92));
        const x = i * gap + (gap - barW) / 2;
        const y = midY - barH / 2;

        let strokeColor;
        let glowColor;
        if (norm > 0.36 && norm < 0.62) {
          strokeColor = "#fde047";
          glowColor = "rgba(251, 191, 36, 0.85)";
        } else if (norm >= 0.62 && norm < 0.76) {
          strokeColor = "#6ee7b7";
          glowColor = "rgba(52, 211, 153, 0.8)";
        } else {
          strokeColor = "#38e8ff";
          glowColor = "rgba(34, 211, 238, 0.85)";
        }

        ctx.shadowBlur = active ? 8 : 4;
        ctx.shadowColor = glowColor;
        ctx.fillStyle = strokeColor;

        const r = barW / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, r);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [width, height]);

  return <canvas ref={canvasRef} className="block pointer-events-none shrink-0" />;
}

export default function OdopLiveVoiceOrb({
  sellerName = "Artisan",
  activeTab = "dashboard",
  kycState = "pending",
  productCount = 0,
  orderCount = 0,
  pendingBulkCount = 0,
  onHighlightTarget,
  onNavigateTab,
  /**
   * Optional plug-and-play backend handler.
   * Receives ONLY safe non-PII UI context:
   *   { query, activeTab, kycState, productCount, orderCount, pendingBulkCount, lang }
   * Should return: { reply: string, highlightTarget?: string, navigateTo?: string }
   */
  onAskAssistant,
}) {
  // mode: "idle" | "voice" | "chat"
  const [mode, setMode] = useState("idle");
  const [isClosing, setIsClosing] = useState(false);
  const [fxState, setFxState] = useState({ key: 0, type: null });

  // voiceState: "idle" | "listening" | "thinking" | "speaking"
  const [voiceState, setVoiceState] = useState("idle");
  const [lang, setLang] = useState("hi-IN");
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [liveCaption, setLiveCaption] = useState("");
  const [draftInput, setDraftInput] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [squishCount, setSquishCount] = useState(0);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  const firstName = (sellerName || "Artisan").split(" ")[0];
  const [messages, setMessages] = useState(() => [
    {
      id: "welcome-1",
      role: "assistant",
      text: `Namaste ${firstName} ji! Main aapki screen dekh kar step-by-step madad kar sakta hoon.`,
    },
  ]);

  const recognitionRef = useRef(null);
  const liveSessionActiveRef = useRef(false);
  const modeRef = useRef(mode);
  const langRef = useRef(lang);
  const ttsEnabledRef = useRef(ttsEnabled);
  const chatScrollRef = useRef(null);
  const spotlightTimerRef = useRef(null);
  const closeTimerRef = useRef(null);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    ttsEnabledRef.current = ttsEnabled;
  }, [ttsEnabled]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, mode]);

  useEffect(() => {
    const SpeechRec =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      setSpeechSupported(false);
    }
    return () => {
      liveSessionActiveRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const triggerSpotlight = useCallback(
    (targetId) => {
      if (!onHighlightTarget) return;
      if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current);
      onHighlightTarget(targetId || null);
      if (targetId) {
        spotlightTimerRef.current = setTimeout(() => {
          onHighlightTarget(null);
        }, 7000);
      }
    },
    [onHighlightTarget]
  );

  const stopSpeechAndMic = useCallback(() => {
    liveSessionActiveRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setVoiceState("idle");
  }, []);

  const startListeningLoop = useCallback(() => {
    if (typeof window === "undefined") return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      setLiveCaption("Voice mic unavailable — tap ⋮ to type");
      setVoiceState("idle");
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    const recognition = new SpeechRec();
    recognition.lang = langRef.current;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalTranscript = "";

    recognition.onstart = () => {
      if (!liveSessionActiveRef.current) return;
      setVoiceState("listening");
      setLiveCaption(
        langRef.current === "hi-IN" ? "Sun raha hoon... boliye" : "Listening... speak now"
      );
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      const preview = (finalTranscript || interim).trim();
      if (preview) setLiveCaption(preview);
    };

    recognition.onerror = (event) => {
      if (!liveSessionActiveRef.current) return;
      if (event.error === "no-speech") {
        setLiveCaption(
          langRef.current === "hi-IN"
            ? "Kuch boliye, main sun raha hoon..."
            : "Go ahead, I'm listening..."
        );
      } else if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        liveSessionActiveRef.current = false;
        setVoiceState("idle");
        setLiveCaption("Mic permission allow karein ya ⋮ se type karein");
      }
    };

    recognition.onend = () => {
      const spoken = finalTranscript.trim();
      if (spoken && liveSessionActiveRef.current) {
        handleUserQueryRef.current?.(spoken, { fromVoice: true });
      } else if (liveSessionActiveRef.current && modeRef.current !== "idle") {
        setTimeout(() => {
          if (liveSessionActiveRef.current && modeRef.current !== "idle") {
            startListeningLoop();
          }
        }, 350);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setVoiceState("idle");
    }
  }, []);

  const speakReplyAndResume = useCallback(
    (replyText, shouldResumeMic) => {
      if (
        !ttsEnabledRef.current ||
        typeof window === "undefined" ||
        !window.speechSynthesis
      ) {
        setVoiceState("idle");
        if (shouldResumeMic && liveSessionActiveRef.current) {
          setTimeout(() => {
            if (liveSessionActiveRef.current) startListeningLoop();
          }, 500);
        }
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(replyText);
        utterance.lang = langRef.current;
        utterance.rate = 1.02;
        utterance.pitch = 1.0;

        utterance.onstart = () => setVoiceState("speaking");

        utterance.onend = () => {
          if (shouldResumeMic && liveSessionActiveRef.current && modeRef.current !== "idle") {
            startListeningLoop();
          } else {
            setVoiceState("idle");
          }
        };

        utterance.onerror = () => {
          if (shouldResumeMic && liveSessionActiveRef.current && modeRef.current !== "idle") {
            startListeningLoop();
          } else {
            setVoiceState("idle");
          }
        };

        setVoiceState("speaking");
        window.speechSynthesis.speak(utterance);
      } catch {
        setVoiceState("idle");
      }
    },
    [startListeningLoop]
  );

  const handleUserQuery = useCallback(
    async (rawQuery, { fromVoice = false } = {}) => {
      const cleaned = (rawQuery || "").trim();
      if (!cleaned) return;

      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }

      setVoiceState("thinking");
      setLiveCaption(cleaned);
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: "user", text: cleaned },
      ]);

      // Strictly safe non-PII UI context only
      const safeContext = {
        query: cleaned,
        activeTab,
        kycState,
        productCount,
        orderCount,
        pendingBulkCount,
        lang: langRef.current,
      };

      let result = null;
      if (typeof onAskAssistant === "function") {
        try {
          result = await onAskAssistant(safeContext);
        } catch {
          result = null;
        }
      }

      if (!result || !result.reply) {
        result = buildLocalSellerGuide(cleaned, safeContext);
      }

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now() + 1}`, role: "assistant", text: result.reply },
      ]);
      setLiveCaption(result.reply);

      if (result.highlightTarget) {
        triggerSpotlight(result.highlightTarget);
      }
      if (result.navigateTo && typeof onNavigateTab === "function") {
        onNavigateTab(result.navigateTo);
      }

      speakReplyAndResume(result.reply, fromVoice || liveSessionActiveRef.current);
    },
    [
      activeTab,
      kycState,
      productCount,
      orderCount,
      pendingBulkCount,
      onAskAssistant,
      onNavigateTab,
      triggerSpotlight,
      speakReplyAndResume,
    ]
  );

  const handleUserQueryRef = useRef(handleUserQuery);
  useEffect(() => {
    handleUserQueryRef.current = handleUserQuery;
  }, [handleUserQuery]);

  // Exact 00:08 holographic light-streak implosion close sequence
  const handleCloseWithImplosion = useCallback(() => {
    if (isClosing || modeRef.current === "idle") return;
    stopSpeechAndMic();
    triggerSpotlight(null);
    setSquishCount((c) => c + 1);
    setIsClosing(true);
    setFxState({ key: Date.now(), type: "close" });

    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setIsClosing(false);
      setMode("idle");
      setLiveCaption("");
    }, 420);
  }, [isClosing, stopSpeechAndMic, triggerSpotlight]);

  const handleOrbClick = () => {
    if (isClosing) return;
    setSquishCount((c) => c + 1);
    if (mode === "idle") {
      // Exact 00:02 plasma shockwave burst + voice bar holographic materialize
      setFxState({ key: Date.now(), type: "open" });
      setMode("voice");
      liveSessionActiveRef.current = true;
      setLiveCaption(
        lang === "hi-IN" ? "Sun raha hoon... boliye" : "Listening... speak now"
      );
      startListeningLoop();
    } else {
      handleCloseWithImplosion();
    }
  };

  const handleToggleMic = () => {
    if (liveSessionActiveRef.current) {
      stopSpeechAndMic();
      setLiveCaption(lang === "hi-IN" ? "Mic paused — tap mic to speak" : "Mic paused");
    } else {
      liveSessionActiveRef.current = true;
      startListeningLoop();
    }
  };

  const handleOpenChatFromDots = () => {
    setFxState({ key: Date.now(), type: "open" });
    setMode("chat");
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!draftInput.trim()) return;
    const text = draftInput.trim();
    setDraftInput("");
    handleUserQuery(text, { fromVoice: false });
  };

  const isActive = mode !== "idle";

  return (
    <>
      {/* Exact 00:02 Open Plasma Burst & 00:08 Close Holographic Light-Streak Implosion */}
      <HoloTransitionFX effectKey={fxState.key} effectType={fxState.type} />

      <div
        className="fixed bottom-[34px] right-2 sm:bottom-[42px] sm:right-4 z-50 flex flex-col items-end gap-1.5 pointer-events-none select-none"
        aria-live="polite"
      >
        {/* 1. FULL HOLOGRAPHIC CHAT HUD — Opens ONLY when user clicks 3-dot (⋮) */}
        {mode === "chat" && (
          <div
            className={`pointer-events-auto odop-hud-chamfer w-[312px] sm:w-[370px] max-w-[calc(100vw-1.25rem)] flex flex-col overflow-hidden ${
              isClosing ? "odop-holo-implode" : "odop-holo-pop"
            }`}
          >
            <SciFiChamferBorder speaking={voiceState === "speaking"} />

            {/* Header */}
            <div className="relative z-10 px-4 py-2.5 flex items-center justify-between gap-2 border-b border-cyan-300/20">
              <span className="text-[12px] font-extrabold tracking-[0.11em] text-amber-200 uppercase drop-shadow-[0_0_8px_rgba(251,191,36,0.45)]">
                ODOP AI SAHAYAK
              </span>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setLang((prev) => (prev === "hi-IN" ? "en-IN" : "hi-IN"))}
                  className="px-1.5 py-0.5 rounded text-[9.5px] font-bold tracking-wider uppercase bg-cyan-400/15 text-amber-200 border border-cyan-300/30 hover:bg-cyan-400/25 transition"
                  title="Switch Hindi / English voice"
                >
                  {lang === "hi-IN" ? "HI" : "EN"}
                </button>
                <button
                  type="button"
                  onClick={() => setTtsEnabled((v) => !v)}
                  title={ttsEnabled ? "Mute voice reply" : "Unmute voice reply"}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-cyan-200/85 hover:text-white hover:bg-cyan-400/15 transition"
                >
                  {ttsEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("voice")}
                  title="Back to compact voice bar"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-cyan-200/85 hover:text-white hover:bg-cyan-400/15 transition"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCloseWithImplosion}
                  title="Close assistant"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-cyan-200/85 hover:text-rose-300 hover:bg-rose-500/15 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div
              ref={chatScrollRef}
              className="relative z-10 px-4 pt-3 pb-2 max-h-[175px] overflow-y-auto space-y-2 text-[12.5px] leading-relaxed select-text"
            >
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={
                      m.role === "user"
                        ? "max-w-[85%] px-3 py-2 rounded-2xl rounded-br-sm bg-cyan-500/22 border border-cyan-300/45 text-sky-50"
                        : "max-w-[94%] px-3.5 py-2.5 rounded-2xl bg-slate-900/55 border border-cyan-300/30 text-sky-50 shadow-[inset_0_1px_0_rgba(165,243,252,0.18)]"
                    }
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            {/* Live Full-Width Glowing Waveform inside Chat HUD */}
            <div className="relative z-10 px-4 py-1 flex items-center justify-center">
              <HoloWaveformCanvas voiceState={voiceState} width={isMobile ? 268 : 326} height={36} />
            </div>

            {/* Quick Action Pills */}
            <div className="relative z-10 px-4 pb-2.5 pt-1 flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((chip) => {
                const ChipIcon = chip.icon;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleUserQuery(chip.query, { fromVoice: false })}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold text-sky-50 bg-slate-900/55 hover:bg-cyan-400/20 border border-cyan-300/35 hover:border-amber-300/60 transition"
                  >
                    <ChipIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{chip.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={handleFormSubmit}
              className="relative z-10 px-4 pb-3.5 pt-1 flex items-center gap-2"
            >
              <button
                type="button"
                onClick={handleToggleMic}
                title={liveSessionActiveRef.current ? "Pause mic" : "Start voice"}
                className="odop-hud-mic-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition"
              >
                {liveSessionActiveRef.current ? (
                  <Mic className="w-4 h-4 text-white" />
                ) : (
                  <MicOff className="w-4 h-4 text-sky-300/70" />
                )}
              </button>

              <input
                type="text"
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                placeholder="Ask anything... / Type message..."
                className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-slate-950/65 border border-cyan-300/35 focus:border-cyan-300/80 focus:outline-none text-[12px] text-white placeholder:text-sky-200/55"
              />

              <button
                type="submit"
                disabled={!draftInput.trim()}
                title="Send"
                className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-sky-500 text-slate-950 flex items-center justify-center shadow-[0_0_12px_rgba(34,211,238,0.5)] hover:brightness-110 disabled:opacity-40 transition shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}

        {/* 2. COMPACT CHAMFERED VOICE-ONLY HOLOGRAPHIC BAR (Reference 00:03) */}
        {mode === "voice" && (
          <div
            className={`pointer-events-auto odop-hud-chamfer w-[274px] sm:w-[300px] max-w-[calc(100vw-1.25rem)] px-3.5 py-2.5 flex flex-col gap-1.5 ${
              voiceState === "speaking" ? "odop-hud-speaking" : ""
            } ${isClosing ? "odop-holo-implode" : "odop-holo-pop"}`}
          >
            <SciFiChamferBorder speaking={voiceState === "speaking"} />

            <div className="relative z-10 flex items-center justify-between gap-2">
              {/* Glowing Dual-Rim Mic Circle */}
              <button
                type="button"
                onClick={handleToggleMic}
                title={liveSessionActiveRef.current ? "Pause mic" : "Start listening"}
                className={`odop-hud-mic-btn relative w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition ${
                  voiceState === "listening" ? "odop-mic-live" : ""
                }`}
              >
                {liveSessionActiveRef.current ? (
                  <Mic className="w-4 h-4 text-white" />
                ) : (
                  <MicOff className="w-4 h-4 text-sky-300/70" />
                )}
              </button>

              {/* Exact 60fps Cyan -> Gold -> Mint-Cyan Canvas Waveform */}
              <HoloWaveformCanvas voiceState={voiceState} width={isMobile ? 136 : 156} height={32} />

              {/* 3-Dot Button (⋮) right next to waves → Opens Full Chat Box */}
              <button
                type="button"
                onClick={handleOpenChatFromDots}
                title="Open chat box"
                aria-label="Open chat box"
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition border bg-cyan-400/12 text-cyan-100 border-cyan-300/45 hover:bg-cyan-400/25 hover:text-white"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {/* Close / Stop (✕) with Holographic Implosion */}
              <button
                type="button"
                onClick={handleCloseWithImplosion}
                title="Stop voice assistant"
                aria-label="Stop voice assistant"
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 bg-white/5 text-sky-200/85 border border-cyan-300/25 hover:bg-rose-500/20 hover:text-rose-200 hover:border-rose-400/45 transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Live Subtitle + HI/EN Switch */}
            <div className="relative z-10 flex items-center justify-between gap-2 pt-0.5 border-t border-cyan-300/15">
              <p className="text-[11px] text-sky-100/90 truncate min-w-0 flex-1">
                {liveCaption ||
                  (speechSupported
                    ? "Sun raha hoon... boliye"
                    : "Tap ⋮ to open chat")}
              </p>
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === "hi-IN" ? "en-IN" : "hi-IN"))}
                className="px-1.5 py-0.5 rounded text-[9.5px] font-bold tracking-wider uppercase bg-cyan-400/15 text-amber-200 border border-cyan-300/30 hover:bg-cyan-400/25 transition shrink-0"
                title="Switch Hindi / English voice"
              >
                {lang === "hi-IN" ? "HI" : "EN"}
              </button>
            </div>
          </div>
        )}

        {/* Holographic Upward Light-Projection Cone connecting Orb -> Floating HUD (Reference 00:03) */}
        {isActive && !isClosing && (
          <div className="odop-holo-projector-cone mr-8 sm:mr-11 -my-3 pointer-events-none" aria-hidden="true" />
        )}

        {/* 3. REAL 3D WEBGL THREE.JS HOLOGRAPHIC ORB + CURVED GLASS LABEL */}
        <div className="pointer-events-auto flex flex-col items-center">
          <button
            type="button"
            onClick={handleOrbClick}
            aria-label={isActive ? "Stop ODOP AI Voice Assistant" : "Start ODOP AI Voice Assistant"}
            className="relative cursor-pointer focus:outline-none transition-transform duration-300 hover:scale-105"
          >
            <ThreeHoloOrb
              voiceState={voiceState}
              isActive={isActive}
              isMobile={isMobile}
              squishTrigger={squishCount}
            />
          </button>

          {/* Exact Curved Glass Caption Badge beneath 3D Orb */}
          <button
            type="button"
            onClick={handleOrbClick}
            className="odop-orb-label -mt-3 px-3 py-0.5 rounded-full text-[10.5px] sm:text-[11px] font-semibold tracking-wide transition hover:brightness-115"
          >
            {voiceState === "listening"
              ? "ODOP AI • Listening..."
              : voiceState === "speaking"
                ? "ODOP AI • Speaking..."
                : "ODOP AI - Ask Anything"}
          </button>
        </div>
      </div>
    </>
  );
}
