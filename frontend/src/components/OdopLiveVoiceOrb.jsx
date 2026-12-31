import React, { useCallback, useEffect, useRef, useState } from "react";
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
 * Exact match to reference video frames 2.75s and 5.00s.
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
      <polygon
        points="16,4 384,4 396,16 396,184 384,196 16,196 4,184 4,16"
        fill="none"
        stroke={cyan}
        strokeWidth="1.2"
        strokeOpacity="0.68"
        vectorEffect="non-scaling-stroke"
      />
      <polyline points="2,42 2,15 15,2 48,2" fill="none" stroke={cyan} strokeWidth="3.2" vectorEffect="non-scaling-stroke" />
      <polyline points="352,2 385,2 398,15 398,42" fill="none" stroke={cyan} strokeWidth="3.2" vectorEffect="non-scaling-stroke" />
      <polyline points="2,158 2,185 15,198 48,198" fill="none" stroke={cyan} strokeWidth="3.2" vectorEffect="non-scaling-stroke" />
      <polyline points="352,198 385,198 398,185 398,158" fill="none" stroke={cyan} strokeWidth="3.2" vectorEffect="non-scaling-stroke" />

      <line x1="22" y1="2" x2="38" y2="2" stroke="#fbbf24" strokeWidth="3.6" vectorEffect="non-scaling-stroke" />
      <line x1="43" y1="2" x2="54" y2="2" stroke="#fbbf24" strokeWidth="2.4" strokeOpacity="0.85" vectorEffect="non-scaling-stroke" />
      <line x1="362" y1="2" x2="378" y2="2" stroke="#fbbf24" strokeWidth="3.6" vectorEffect="non-scaling-stroke" />
      <line x1="346" y1="2" x2="357" y2="2" stroke="#fbbf24" strokeWidth="2.4" strokeOpacity="0.85" vectorEffect="non-scaling-stroke" />

      <line x1="22" y1="198" x2="38" y2="198" stroke="#fbbf24" strokeWidth="3.6" vectorEffect="non-scaling-stroke" />
      <line x1="43" y1="198" x2="54" y2="198" stroke="#fbbf24" strokeWidth="2.4" strokeOpacity="0.85" vectorEffect="non-scaling-stroke" />
      <line x1="362" y1="198" x2="378" y2="198" stroke="#fbbf24" strokeWidth="3.6" vectorEffect="non-scaling-stroke" />
      <line x1="346" y1="198" x2="357" y2="198" stroke="#fbbf24" strokeWidth="2.4" strokeOpacity="0.85" vectorEffect="non-scaling-stroke" />

      <line x1="155" y1="4" x2="245" y2="4" stroke="#e0f2fe" strokeWidth="2" strokeOpacity="0.72" vectorEffect="non-scaling-stroke" />
      <line x1="155" y1="196" x2="245" y2="196" stroke="#e0f2fe" strokeWidth="2" strokeOpacity="0.62" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Typewriter Text Component for AI messages (matches reference video 4.75s - 5.25s)
 */
function TypewriterText({ text }) {
  const [shown, setShown] = useState("");

  useEffect(() => {
    setShown("");
    let idx = 0;
    const step = Math.max(1, Math.ceil((text || "").length / 36));
    const timer = setInterval(() => {
      idx += step;
      if (idx >= (text || "").length) {
        setShown(text || "");
        clearInterval(timer);
      } else {
        setShown((text || "").slice(0, idx));
      }
    }, 22);
    return () => clearInterval(timer);
  }, [text]);

  return <>{shown}</>;
}

/**
 * 60fps Volumetric Upward Hologram Light Beams (God Rays) + Rising Sparkles
 * Exact match to reference video 00:00 (idle aura) and 00:03 (voice bar projection cone).
 */
function HoloBeamRaysCanvas({ mode = "idle", isMobile = false }) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const W = isMobile ? 180 : 220;
    const H = isMobile ? 105 : 128;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    const cx = W / 2;
    const shafts = Array.from({ length: 9 }, (_, i) => {
      const spread = (i - 4) / 4; // -1 .. +1
      return {
        xBottom: cx + spread * (W * 0.14),
        xTop: cx + spread * (W * 0.44),
        widthBottom: 5 + (i % 3) * 3,
        widthTop: 14 + (i % 4) * 5,
        phase: i * 0.85,
        speed: 1.1 + (i % 3) * 0.35,
        alphaBase: 0.16 + (1 - Math.abs(spread)) * 0.22,
      };
    });

    const motes = Array.from({ length: 30 }, (_, i) => ({
      seed: i * 19.37,
      spread: (((i * 73) % 100) / 100) * 2 - 1,
      progress: ((i * 37) % 100) / 100,
      speed: 0.16 + (i % 5) * 0.055,
      r: 0.7 + (i % 3) * 0.45,
      gold: i % 9 === 0,
    }));

    let rafId = 0;
    let lastTs = performance.now();
    let t = 0;

    const render = (now) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      t += dt;

      const m = modeRef.current;
      const intensity = m === "voice" ? 1.0 : m === "idle" ? 0.56 : 0;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      if (intensity > 0.01) {
        ctx.globalCompositeOperation = "lighter";

        // Soft volumetric core trapezoid glow
        const baseGrad = ctx.createLinearGradient(cx, H, cx, 4);
        baseGrad.addColorStop(0, `rgba(56, 232, 255, ${0.28 * intensity})`);
        baseGrad.addColorStop(0.5, `rgba(56, 232, 255, ${0.1 * intensity})`);
        baseGrad.addColorStop(1, "rgba(56, 232, 255, 0)");
        ctx.fillStyle = baseGrad;
        ctx.beginPath();
        ctx.moveTo(cx - W * 0.18, H);
        ctx.lineTo(cx + W * 0.18, H);
        ctx.lineTo(cx + W * 0.46, 0);
        ctx.lineTo(cx - W * 0.46, 0);
        ctx.closePath();
        ctx.fill();

        // Crisp angled volumetric god-ray light shafts
        for (const s of shafts) {
          const pulse = 0.65 + 0.35 * Math.sin(t * s.speed + s.phase);
          const a = s.alphaBase * pulse * intensity;
          const grad = ctx.createLinearGradient(s.xBottom, H, s.xTop, 4);
          grad.addColorStop(0, `rgba(125, 249, 255, ${a})`);
          grad.addColorStop(0.55, `rgba(56, 232, 255, ${a * 0.45})`);
          grad.addColorStop(1, "rgba(56, 232, 255, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(s.xBottom - s.widthBottom / 2, H);
          ctx.lineTo(s.xBottom + s.widthBottom / 2, H);
          ctx.lineTo(s.xTop + s.widthTop / 2, 0);
          ctx.lineTo(s.xTop - s.widthTop / 2, 0);
          ctx.closePath();
          ctx.fill();
        }

        // Slowly rising holographic dust sparkles inside beam cone
        for (const p of motes) {
          p.progress = (p.progress + dt * p.speed) % 1;
          const y = H - p.progress * (H - 8);
          const coneHalfW = W * (0.14 + p.progress * 0.3);
          const x = cx + p.spread * coneHalfW + Math.sin(t * 2.2 + p.seed) * 3.5;
          const fade = Math.sin(p.progress * Math.PI) * intensity;
          ctx.fillStyle = p.gold
            ? `rgba(253, 224, 71, ${fade * 0.85})`
            : `rgba(186, 242, 255, ${fade * 0.9})`;
          ctx.beginPath();
          ctx.arc(x, y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isMobile]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none select-none block"
      aria-hidden="true"
    />
  );
}

/**
 * 100% PIXEL-EXACT CINEMA 3D ORB + UNCLIPPED SMOKY PLASMA MUSHROOM BOMB + REAL REFORM BEAM CLIP
 * - Idle/Active: /videos/odop-orb-idle.mp4 (seamless loop, mix-blend-mode: screen)
 * - Open Smoky Bomb Burst: /videos/odop-orb-bomb.mp4 (unclipped expanded smoky plasma mushroom cloud)
 * - Close Beam Reform: /videos/odop-orb-reform.mp4 (exact 8.42s-9.85s beam implosion + swirling threads)
 */
function CinemaOrbStage({
  voiceState,
  isActive,
  isBombing,
  isReforming,
  isMobile,
  bombKey,
  reformKey,
  orbAnchorRef,
}) {
  const idleVideoRef = useRef(null);
  const bombVideoRef = useRef(null);
  const reformVideoRef = useRef(null);
  const wrapRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    const v = idleVideoRef.current;
    if (!v) return;
    try {
      v.playbackRate =
        voiceState === "speaking" ? 1.85 : voiceState === "listening" ? 1.55 : isActive ? 1.3 : 1.0;
    } catch {
      // ignore
    }
  }, [voiceState, isActive]);

  useEffect(() => {
    const bv = bombVideoRef.current;
    if (!bv || !isBombing) return;
    try {
      bv.currentTime = 0;
      const playPromise = bv.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
      }
    } catch {
      // ignore
    }
  }, [isBombing, bombKey]);

  useEffect(() => {
    const rv = reformVideoRef.current;
    if (!rv || !isReforming) return;
    try {
      rv.currentTime = 0;
      const playPromise = rv.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
      }
    } catch {
      // ignore
    }
  }, [isReforming, reformKey]);

  useEffect(() => {
    const onMove = (e) => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 260));
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 260));
      setTilt({ rx: -dy * 8, ry: dx * 10 });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const w = isMobile ? 142 : 176;
  const h = Math.round(w * (300 / 320));
  const showIdle = !isBombing && !isReforming;

  return (
    <div
      ref={(node) => {
        wrapRef.current = node;
        if (orbAnchorRef) orbAnchorRef.current = node;
      }}
      style={{
        width: `${w}px`,
        height: `${h}px`,
        transform:
          isBombing || isReforming
            ? "scale(1)"
            : `perspective(520px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
      }}
      className={`odop-cinema-orb-wrap relative flex items-center justify-center transition-transform duration-200 ${
        voiceState === "speaking" ? "odop-cinema-orb-speaking" : ""
      } ${voiceState === "listening" ? "odop-cinema-orb-listening" : ""}`}
    >
      {/* Seamless Looping 3D Cinema Orb */}
      <video
        ref={idleVideoRef}
        src="/videos/odop-orb-idle.mp4"
        poster="/images/odop-orb-poster.png"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        className={`odop-cinema-orb-video absolute inset-0 w-full h-full object-contain pointer-events-none select-none transition-opacity duration-150 ${
          showIdle ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Exact Smoky Mushroom Plasma Explosion Clip — Unclipped Wider Stage (1.68x) so full smoke ring expands freely */}
      <video
        ref={bombVideoRef}
        src="/videos/odop-orb-bomb.mp4"
        muted
        playsInline
        preload="auto"
        className={`odop-cinema-bomb-video pointer-events-none select-none transition-opacity duration-100 ${
          isBombing ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Exact 8.42s-9.85s Beam Implosion + Swirling Hologram Threads Reform Clip */}
      <video
        ref={reformVideoRef}
        src="/videos/odop-orb-reform.mp4"
        muted
        playsInline
        preload="auto"
        className={`odop-cinema-reform-video pointer-events-none select-none transition-opacity duration-120 ${
          isReforming ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

/**
 * 60fps Additive-Bloom Close Laser-Streak Implosion FX (Reference 8.00s - 8.55s)
 * Dynamically anchors to the live orb DOM coordinates so curved beams & 220 glowing dust grains
 * suck straight into the orb center on any screen size, then seamlessly hand off to odop-orb-reform.mp4.
 */
function HoloCloseImplosionFX({ closeKey, orbAnchorRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!closeKey) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const W = 520;
    const H = 480;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    // Dynamically lock onto the real orb center on screen
    let ox = W - 104;
    let oy = H - 120;
    if (orbAnchorRef?.current && typeof window !== "undefined") {
      const rect = orbAnchorRef.current.getBoundingClientRect();
      if (rect.width > 0) {
        ox = Math.max(80, Math.min(W - 40, W - (window.innerWidth - (rect.left + rect.width / 2))));
        oy = Math.max(80, Math.min(H - 40, H - (window.innerHeight - (rect.top + rect.height / 2))));
      }
    }

    const beams = Array.from({ length: 38 }, (_, i) => {
      const angle = Math.PI * 0.76 + (i / 37) * Math.PI * 1.02;
      const startDist = 130 + ((i * 61) % 225);
      const curve = (i % 2 === 0 ? 1 : -1) * (18 + (i % 5) * 14);
      return {
        angle,
        startDist,
        curve,
        len: 58 + (i % 5) * 26,
        delay: (i % 6) * 0.022,
        gold: i % 10 === 0,
      };
    });

    const sandGrains = Array.from({ length: 220 }, (_, i) => {
      const tSeed = (i * 137.508) % 360;
      const radSeed = ((i * 47) % 100) / 100;
      const sx = ox - 285 + ((i * 37) % 300);
      const sy = oy - 270 + ((i * 53) % 240);
      return {
        sx,
        sy,
        ctrlDx: (i % 2 === 0 ? 1 : -1) * (25 + (i % 7) * 12),
        ctrlDy: -20 - (i % 5) * 14,
        r: 0.75 + (i % 4) * 0.36,
        delay: radSeed * 0.22,
        twinkle: tSeed,
        white: i % 4 === 0,
        gold: i % 13 === 0,
      };
    });

    const totalDuration = 720;
    const startTs = performance.now();
    let rafId = 0;

    const render = (now) => {
      const elapsed = now - startTs;
      const tAll = Math.min(1, elapsed / totalDuration);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      const p = Math.min(1, elapsed / 640);

      // Sweeping curved energy ribbons around folding HUD
      if (p < 0.8) {
        const ap = p / 0.8;
        const arcAlpha = Math.sin(ap * Math.PI) * 0.82;
        for (let k = 0; k < 5; k += 1) {
          const rad = (186 - k * 24) * (1 - ap * 0.68);
          const a0 = -Math.PI * 0.98 + k * 0.32 + ap * 1.65;
          ctx.beginPath();
          ctx.arc(ox - 58 * (1 - ap), oy - 68 * (1 - ap), Math.max(10, rad), a0, a0 + 0.95);
          ctx.lineWidth = 2.0;
          ctx.strokeStyle = `rgba(103, 232, 249, ${arcAlpha})`;
          ctx.stroke();
        }
      }

      // 38 glowing tapered light beams whipping into core
      for (const b of beams) {
        const lp = Math.max(0, Math.min(1, (p - b.delay) / (1 - b.delay)));
        const easeIn = lp * lp;
        const headDist = b.startDist * (1 - easeIn);
        const tailDist = Math.min(b.startDist, headDist + b.len * (1 - lp * 0.42));
        const alpha = Math.sin(lp * Math.PI);

        const x1 = ox + Math.cos(b.angle) * tailDist;
        const y1 = oy + Math.sin(b.angle) * tailDist;
        const x2 = ox + Math.cos(b.angle) * headDist;
        const y2 = oy + Math.sin(b.angle) * headDist;
        const mx = (x1 + x2) / 2 + Math.cos(b.angle + Math.PI / 2) * b.curve * (1 - lp);
        const my = (y1 + y2) / 2 + Math.sin(b.angle + Math.PI / 2) * b.curve * (1 - lp);

        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, "rgba(56, 224, 255, 0)");
        grad.addColorStop(
          0.62,
          b.gold ? `rgba(253, 224, 71, ${alpha * 0.88})` : `rgba(56, 232, 255, ${alpha * 0.96})`
        );
        grad.addColorStop(1, `rgba(255, 255, 255, ${alpha})`);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(mx, my, x2, y2);
        ctx.lineWidth = b.gold ? 2.0 : 2.6;
        ctx.strokeStyle = grad;
        ctx.stroke();
      }

      // 220 glowing sand-grain dust particles streaming into core
      for (const g of sandGrains) {
        const lp = Math.max(0, Math.min(1, (p - g.delay) / (1 - g.delay)));
        const t = lp * lp;
        const inv = 1 - t;
        const cpx = (g.sx + ox) * 0.5 + g.ctrlDx;
        const cpy = (g.sy + oy) * 0.5 + g.ctrlDy;
        const px = inv * inv * g.sx + 2 * inv * t * cpx + t * t * ox;
        const py = inv * inv * g.sy + 2 * inv * t * cpy + t * t * oy;

        const tPrev = Math.max(0, t - 0.06);
        const invP = 1 - tPrev;
        const ppx = invP * invP * g.sx + 2 * invP * tPrev * cpx + tPrev * tPrev * ox;
        const ppy = invP * invP * g.sy + 2 * invP * tPrev * cpy + tPrev * tPrev * oy;

        const twinkle = 0.65 + 0.35 * Math.sin(lp * 18 + g.twinkle);
        const alpha = Math.sin(lp * Math.PI) * twinkle * 0.95;

        const col = g.gold
          ? `rgba(253, 224, 71, ${alpha})`
          : g.white
            ? `rgba(224, 242, 254, ${alpha})`
            : `rgba(56, 232, 255, ${alpha})`;

        ctx.strokeStyle = col;
        ctx.lineWidth = g.r * 1.1;
        ctx.beginPath();
        ctx.moveTo(ppx, ppy);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(px, py, g.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bright core cyan-white absorption flash right as odop-orb-reform.mp4 takes over
      const flash = Math.sin(p * Math.PI);
      const fg = ctx.createRadialGradient(ox, oy, 2, ox, oy, 82 * flash + 14);
      fg.addColorStop(0, `rgba(255, 255, 255, ${flash * 0.98})`);
      fg.addColorStop(0.38, `rgba(56, 232, 255, ${flash * 0.82})`);
      fg.addColorStop(1, "rgba(14, 165, 233, 0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(ox, oy, 92, 0, Math.PI * 2);
      ctx.fill();

      if (tAll < 1) {
        rafId = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, W, H);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [closeKey, orbAnchorRef]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed bottom-0 right-0 z-[55]"
      aria-hidden="true"
    />
  );
}

/**
 * 60fps Mic-Reactive Dual-Bloom Segmented Dotted Audio Waveform
 * Connects to live Web Audio API AnalyserNode when listening, with rich organic fallback.
 * Exact tapered Cyan -> Warm Gold -> Mint-Cyan segmented bars + glowing bloom halo (00:03 - 00:06).
 */
function HoloWaveformCanvas({ voiceState, analyserRef, width = 156, height = 38 }) {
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

    const barCount = Math.max(27, Math.floor(width / 5.0));
    const freqData = new Uint8Array(64);
    let rafId = 0;
    let phase = 0;
    let lastTs = performance.now();

    const render = (now) => {
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      const vs = vsRef.current;
      const active = vs === "listening" || vs === "speaking";
      const speed = vs === "speaking" ? 7.6 : vs === "listening" ? 5.0 : 1.9;
      phase += dt * speed;

      let hasLiveAudio = false;
      const analyser = analyserRef?.current;
      if (vs === "listening" && analyser) {
        try {
          analyser.getByteFrequencyData(freqData);
          let sum = 0;
          for (let k = 0; k < 32; k += 1) sum += freqData[k];
          if (sum > 40) hasLiveAudio = true;
        } catch {
          hasLiveAudio = false;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";

      const midY = height / 2;
      const gap = width / barCount;
      const barW = Math.max(1.8, gap * 0.44);

      // Soft horizontal ambient halo under the center waveform
      const haloGrad = ctx.createLinearGradient(0, midY, width, midY);
      haloGrad.addColorStop(0, "rgba(56, 232, 255, 0)");
      haloGrad.addColorStop(0.32, `rgba(56, 232, 255, ${active ? 0.22 : 0.09})`);
      haloGrad.addColorStop(0.5, `rgba(253, 224, 71, ${active ? 0.28 : 0.1})`);
      haloGrad.addColorStop(0.68, `rgba(56, 232, 255, ${active ? 0.22 : 0.09})`);
      haloGrad.addColorStop(1, "rgba(56, 232, 255, 0)");
      ctx.fillStyle = haloGrad;
      ctx.fillRect(0, midY - 6, width, 12);

      // Dotted glowing center baseline
      for (let d = 0; d < barCount; d += 1) {
        const dn = d / (barCount - 1);
        const dx = d * gap + gap / 2;
        const da = Math.sin(dn * Math.PI) * 0.9;
        ctx.fillStyle =
          dn > 0.34 && dn < 0.66
            ? `rgba(253, 224, 71, ${da})`
            : `rgba(56, 232, 255, ${da})`;
        ctx.beginPath();
        ctx.arc(dx, midY, 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < barCount; i += 1) {
        const norm = i / (barCount - 1);
        const edgeFade = Math.sin(norm * Math.PI);
        const packetShape = 0.42 + 0.58 * Math.pow(Math.abs(Math.sin(norm * Math.PI * 3.5)), 0.82);
        const envelope = Math.pow(edgeFade, 1.2) * packetShape;

        let energy;
        if (hasLiveAudio) {
          const bin = Math.min(31, Math.floor(Math.abs(norm - 0.5) * 48));
          const liveLevel = freqData[bin] / 255;
          const shimmer = 0.12 * Math.abs(Math.sin(phase + i * 0.6));
          energy = Math.min(1, 0.2 + liveLevel * 0.92 + shimmer);
        } else {
          const wave1 = Math.abs(Math.sin(phase + i * 0.52));
          const wave2 = Math.abs(Math.sin(phase * 1.55 - i * 0.31));
          const wave3 = Math.abs(Math.cos(phase * 0.78 + i * 0.82));
          energy = active
            ? 0.24 + (wave1 * 0.46 + wave2 * 0.34 + wave3 * 0.2) * 0.76
            : 0.16 + wave1 * 0.22;
        }

        const barH = Math.max(2.2, envelope * energy * (height * 0.92));
        const x = i * gap + (gap - barW) / 2;
        const y = midY - barH / 2;

        let strokeColor;
        let glowColor;
        if ((norm > 0.34 && norm < 0.54) || (norm > 0.62 && norm < 0.75)) {
          strokeColor = "#fde047";
          glowColor = "rgba(251, 191, 36, 0.92)";
        } else if (norm >= 0.54 && norm <= 0.62) {
          strokeColor = "#6ee7b7";
          glowColor = "rgba(52, 211, 153, 0.86)";
        } else {
          strokeColor = "#38e8ff";
          glowColor = "rgba(34, 211, 238, 0.95)";
        }

        // Layer 1: Soft wide outer neon bloom bar
        ctx.shadowBlur = active ? 13 : 5;
        ctx.shadowColor = glowColor;
        ctx.fillStyle = glowColor;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.roundRect(x - 0.4, y, barW + 0.8, barH, barW);
        ctx.fill();

        // Layer 2: Crisp segmented/dotted bright core matching video's equalizer texture
        ctx.globalAlpha = 1;
        ctx.shadowBlur = active ? 6 : 2;
        ctx.fillStyle = strokeColor;
        const segStep = 3.1;
        const segH = 2.1;
        const halfH = barH / 2;
        for (let dy = 0; dy < halfH; dy += segStep) {
          const hChunk = Math.min(segH, halfH - dy);
          ctx.fillRect(x, midY - dy - hChunk, barW, hChunk);
          if (dy > 0) {
            ctx.fillRect(x, midY + dy, barW, hChunk);
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [width, height, analyserRef]);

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
  onAskAssistant,
}) {
  // stage: "idle" | "bomb_waves" | "voice" | "chat" | "closing" | "reassembling"
  const [stage, setStage] = useState("idle");
  const [isBombing, setIsBombing] = useState(false);
  const [bombKey, setBombKey] = useState(0);
  const [reformKey, setReformKey] = useState(0);
  const [showFloatingWaves, setShowFloatingWaves] = useState(false);
  const [closeGoldFlare, setCloseGoldFlare] = useState(false);
  const [closeFxKey, setCloseFxKey] = useState(0);
  const [closingFromMode, setClosingFromMode] = useState("voice");

  const [voiceState, setVoiceState] = useState("idle");
  const [lang, setLang] = useState("hi-IN");
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [liveCaption, setLiveCaption] = useState("");
  const [draftInput, setDraftInput] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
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
  const stageRef = useRef(stage);
  const langRef = useRef(lang);
  const ttsEnabledRef = useRef(ttsEnabled);
  const chatScrollRef = useRef(null);
  const spotlightTimerRef = useRef(null);
  const timersRef = useRef([]);
  const orbAnchorRef = useRef(null);

  // Live Web Audio API mic analyser refs
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const micStreamRef = useRef(null);

  // Preloaded exact sci-fi SFX from reference video
  const openSfxRef = useRef(null);
  const closeSfxRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const openAudio = new Audio("/audio/odop-open-sfx.mp3");
      openAudio.preload = "auto";
      openAudio.volume = 0.55;
      openSfxRef.current = openAudio;

      const closeAudio = new Audio("/audio/odop-close-sfx.mp3");
      closeAudio.preload = "auto";
      closeAudio.volume = 0.55;
      closeSfxRef.current = closeAudio;
    } catch {
      // ignore if audio unavailable
    }
  }, []);

  const playSfx = useCallback((refObj) => {
    if (!ttsEnabledRef.current || !refObj?.current) return;
    try {
      refObj.current.currentTime = 0;
      const p = refObj.current.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  const startMicAnalyser = useCallback(async () => {
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
    if (analyserRef.current && micStreamRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      micStreamRef.current = stream;
    } catch {
      // Graceful fallback to animated waveform if mic stream blocked
    }
  }, []);

  const stopMicAnalyser = useCallback(() => {
    try {
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    } catch {
      // ignore
    }
    micStreamRef.current = null;
    analyserRef.current = null;
    try {
      audioCtxRef.current?.close();
    } catch {
      // ignore
    }
    audioCtxRef.current = null;
  }, []);

  const addTimer = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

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
  }, [messages, stage]);

  useEffect(() => {
    const SpeechRec =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) setSpeechSupported(false);

    return () => {
      liveSessionActiveRef.current = false;
      clearAllTimers();
      stopMicAnalyser();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (spotlightTimerRef.current) clearTimeout(spotlightTimerRef.current);
    };
  }, [clearAllTimers, stopMicAnalyser]);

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
    stopMicAnalyser();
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
  }, [stopMicAnalyser]);

  const startListeningLoop = useCallback(() => {
    if (typeof window === "undefined") return;
    startMicAnalyser();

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
        if (event.results[i].isFinal) finalTranscript += piece;
        else interim += piece;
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
        stopMicAnalyser();
        setVoiceState("idle");
        setLiveCaption("Mic permission allow karein ya ⋮ se type karein");
      }
    };

    recognition.onend = () => {
      const spoken = finalTranscript.trim();
      if (spoken && liveSessionActiveRef.current) {
        handleUserQueryRef.current?.(spoken, { fromVoice: true });
      } else if (
        liveSessionActiveRef.current &&
        stageRef.current !== "idle" &&
        stageRef.current !== "closing" &&
        stageRef.current !== "reassembling"
      ) {
        setTimeout(() => {
          if (
            liveSessionActiveRef.current &&
            stageRef.current !== "idle" &&
            stageRef.current !== "closing" &&
            stageRef.current !== "reassembling"
          ) {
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
  }, [startMicAnalyser, stopMicAnalyser]);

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
          if (
            shouldResumeMic &&
            liveSessionActiveRef.current &&
            stageRef.current !== "idle" &&
            stageRef.current !== "closing" &&
            stageRef.current !== "reassembling"
          ) {
            startListeningLoop();
          } else {
            setVoiceState("idle");
          }
        };

        utterance.onerror = () => {
          if (
            shouldResumeMic &&
            liveSessionActiveRef.current &&
            stageRef.current !== "idle" &&
            stageRef.current !== "closing" &&
            stageRef.current !== "reassembling"
          ) {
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

      if (result.highlightTarget) triggerSpotlight(result.highlightTarget);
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

  // Exact 7.85s - 9.85s Close Sequence:
  // Gold X flare -> 3D HUD fold + curved beams -> exact cinema odop-orb-reform.mp4 -> seamless idle orb
  const handleCloseWithImplosion = useCallback(() => {
    if (stageRef.current === "idle" || stageRef.current === "closing" || stageRef.current === "reassembling") return;
    clearAllTimers();
    stopSpeechAndMic();
    triggerSpotlight(null);
    playSfx(closeSfxRef);

    const prevMode = stageRef.current === "chat" ? "chat" : "voice";
    setClosingFromMode(prevMode);
    setCloseGoldFlare(true);

    addTimer(() => {
      setCloseGoldFlare(false);
      setStage("closing");
      setCloseFxKey(Date.now());
    }, 150);

    addTimer(() => {
      setIsBombing(false);
      setShowFloatingWaves(false);
      setStage("reassembling");
      setReformKey((k) => k + 1);
      setLiveCaption("");
    }, 640);

    addTimer(() => {
      setStage("idle");
    }, 2020);
  }, [addTimer, clearAllTimers, playSfx, stopSpeechAndMic, triggerSpotlight]);

  // Exact 1.35s - 2.75s Open Sequence:
  // Unclipped smoky mushroom plasma bomb burst -> floating waves -> chamfered voice bar
  const handleOrbClick = () => {
    if (stage === "closing" || stage === "reassembling") return;

    if (stage === "idle") {
      clearAllTimers();
      playSfx(openSfxRef);
      setStage("bomb_waves");
      setIsBombing(true);
      setBombKey((k) => k + 1);
      setShowFloatingWaves(false);

      liveSessionActiveRef.current = true;
      setLiveCaption(
        lang === "hi-IN" ? "Sun raha hoon... boliye" : "Listening... speak now"
      );
      startListeningLoop();

      addTimer(() => {
        setShowFloatingWaves(true);
      }, 420);

      addTimer(() => {
        setShowFloatingWaves(false);
        setStage("voice");
      }, 780);

      addTimer(() => {
        setIsBombing(false);
      }, 1100);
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
    setStage("chat");
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!draftInput.trim()) return;
    const text = draftInput.trim();
    setDraftInput("");
    handleUserQuery(text, { fromVoice: false });
  };

  const isActive = stage !== "idle";
  const isReforming = stage === "reassembling";
  const showVoiceBar = stage === "voice" || (stage === "closing" && closingFromMode === "voice");
  const showChatHud = stage === "chat" || (stage === "closing" && closingFromMode === "chat");
  const beamMode = !showChatHud && !isBombing && !isReforming && stage !== "closing"
    ? stage === "voice"
      ? "voice"
      : "idle"
    : "off";

  return (
    <>
      {/* Exact 8.00s - 8.55s Close Holographic Curved Beams + Sand-Grain Dust Implosion */}
      <HoloCloseImplosionFX closeKey={closeFxKey} orbAnchorRef={orbAnchorRef} />

      {/* DEDICATED SCREEN-BLEND LAYER FOR 3D CINEMA ORB, SMOKY BOMB MUSHROOM & REFORM BEAM CLIP */}
      {!showChatHud && (
        <div className="odop-cinema-orb-blend fixed bottom-[48px] right-2 sm:bottom-[58px] sm:right-4 z-[51] pointer-events-auto select-none">
          {/* Continuous Volumetric Upward God-Ray Light Beams above Orb (00:00 Idle & 00:03 Voice Bar) */}
          {beamMode !== "off" && (
            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-[82px] sm:-top-[96px] z-0">
              <HoloBeamRaysCanvas mode={beamMode} isMobile={isMobile} />
            </div>
          )}

          <button
            type="button"
            onClick={handleOrbClick}
            aria-label={isActive ? "Stop ODOP AI Voice Assistant" : "Start ODOP AI Voice Assistant"}
            className="relative z-10 cursor-pointer focus:outline-none transition-transform duration-300 hover:scale-105"
          >
            <CinemaOrbStage
              voiceState={voiceState}
              isActive={isActive}
              isBombing={isBombing}
              isReforming={isReforming}
              isMobile={isMobile}
              bombKey={bombKey}
              reformKey={reformKey}
              orbAnchorRef={orbAnchorRef}
            />
          </button>
        </div>
      )}

      {/* NORMAL-BLEND LAYER FOR FLOATING WAVES, VOICE BAR, CHAT HUD & CURVED GLASS BADGE */}
      <div
        className={`fixed bottom-[28px] right-2 sm:bottom-[36px] sm:right-4 z-[52] flex flex-col items-end gap-1.5 pointer-events-none select-none ${
          !showChatHud ? "min-h-[168px] sm:min-h-[198px] justify-end" : ""
        }`}
        aria-live="polite"
      >
        {/* STAGE 2B: Free-Floating Audio Waves in Mid-Air during Smoky Bomb Explosion (Reference 2.00s - 2.50s) */}
        {stage === "bomb_waves" && showFloatingWaves && (
          <div className="odop-floating-waves-pop mr-6 sm:mr-8 mb-1 pointer-events-none">
            <HoloWaveformCanvas
              voiceState="listening"
              analyserRef={analyserRef}
              width={isMobile ? 168 : 204}
              height={38}
            />
          </div>
        )}

        {/* STAGE 4: FULL CHAMFERED CHAT HUD with TOP-DOCKED 3D ORB (Reference 4.75s - 7.80s) */}
        {showChatHud && (
          <div
            className={`pointer-events-auto ${
              stage === "closing" ? "odop-hud-3d-fold" : "odop-hud-morph-up"
            }`}
          >
            <div className="odop-hud-3d-tilt odop-hud-glow-shell relative pt-7">
              <div
                className="odop-top-docked-orb pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-30 w-14 h-14 rounded-full overflow-hidden flex items-center justify-center"
                aria-hidden="true"
              >
                <video
                  src="/videos/odop-orb-idle.mp4"
                  poster="/images/odop-orb-poster.png"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="odop-cinema-orb-video w-[88px] h-[88px] max-w-none object-cover"
                />
              </div>

              <div className="odop-hud-chamfer w-[316px] sm:w-[380px] max-w-[calc(100vw-1.25rem)] flex flex-col overflow-hidden">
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
                      title={ttsEnabled ? "Mute voice & SFX" : "Unmute voice & SFX"}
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
                      onClick={() => setStage("voice")}
                      title="Back to compact voice bar"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-cyan-200/85 hover:text-white hover:bg-cyan-400/15 transition"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCloseWithImplosion}
                      title="Close assistant"
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-cyan-200/90 hover:text-amber-200 transition ${
                        closeGoldFlare ? "odop-x-gold-flare" : "hover:bg-amber-400/20"
                      }`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Messages with Typewriter Effect on AI Replies */}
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
                            : "max-w-[94%] px-3.5 py-2.5 rounded-2xl bg-slate-900/65 border border-cyan-300/30 text-sky-50 shadow-[inset_0_1px_0_rgba(165,243,252,0.18)]"
                        }
                      >
                        {m.role === "assistant" ? <TypewriterText text={m.text} /> : m.text}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Full-Width Mic-Reactive Glowing Dotted Waveform */}
                <div className="relative z-10 px-4 py-1 flex items-center justify-center">
                  <HoloWaveformCanvas
                    voiceState={voiceState}
                    analyserRef={analyserRef}
                    width={isMobile ? 268 : 326}
                    height={38}
                  />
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
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold text-sky-50 bg-slate-900/65 hover:bg-cyan-400/20 border border-cyan-300/35 hover:border-amber-300/60 transition"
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
                    className="odop-hud-mic-btn odop-mic-gold-rim w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition"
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
                    className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-slate-950/75 border border-cyan-300/35 focus:border-cyan-300/80 focus:outline-none text-[12px] text-white placeholder:text-sky-200/55"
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
            </div>
          </div>
        )}

        {/* STAGE 3: COMPACT CHAMFERED VOICE-ONLY BAR (Exact match to 3.20s) */}
        {showVoiceBar && (
          <div className="pointer-events-auto flex flex-col items-end gap-1 mr-4 sm:mr-6 mb-5">
            <div className={`odop-hud-glow-shell ${stage === "closing" ? "odop-hud-3d-fold" : "odop-bar-expand-x"}`}>
              <div
                className={`relative odop-hud-chamfer w-[290px] sm:w-[344px] max-w-[calc(100vw-1.25rem)] px-4 py-3 flex items-center justify-between gap-2.5 ${
                  voiceState === "speaking" ? "odop-hud-speaking" : ""
                }`}
              >
                <SciFiChamferBorder speaking={voiceState === "speaking"} />

                <button
                  type="button"
                  onClick={handleCloseWithImplosion}
                  title="Stop voice assistant"
                  aria-label="Stop voice assistant"
                  className={`absolute top-1.5 right-2.5 z-30 w-5 h-5 rounded-full flex items-center justify-center transition ${
                    closeGoldFlare
                      ? "odop-x-gold-flare text-amber-200"
                      : "text-cyan-100/85 hover:text-amber-200 hover:bg-amber-400/20"
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleMic}
                  title={liveSessionActiveRef.current ? "Pause mic" : "Start listening"}
                  className={`odop-hud-mic-btn relative z-10 w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition ${
                    voiceState === "listening" ? "odop-mic-live" : ""
                  }`}
                >
                  {liveSessionActiveRef.current ? (
                    <Mic className="w-4 h-4 text-white" />
                  ) : (
                    <MicOff className="w-4 h-4 text-sky-300/70" />
                  )}
                </button>

                <div className="relative z-10 flex-1 flex items-center justify-center min-w-0">
                  <HoloWaveformCanvas
                    voiceState={voiceState}
                    analyserRef={analyserRef}
                    width={isMobile ? 168 : 210}
                    height={38}
                  />
                </div>

                <button
                  type="button"
                  onClick={handleOpenChatFromDots}
                  title="Open chat box"
                  aria-label="Open chat box"
                  className="relative z-10 mt-2 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition border bg-slate-900/65 text-cyan-200/90 border-cyan-300/45 hover:bg-cyan-400/25 hover:text-white shadow-[inset_0_0_8px_rgba(56,232,255,0.22)]"
                >
                  <MoreVertical className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {liveCaption && (
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-cyan-300/25 backdrop-blur-md max-w-[290px] sm:max-w-[330px]">
                <p className="text-[10.5px] text-sky-100/90 truncate">{liveCaption}</p>
                <button
                  type="button"
                  onClick={() => setLang((prev) => (prev === "hi-IN" ? "en-IN" : "hi-IN"))}
                  className="px-1.5 py-0 rounded text-[9px] font-bold tracking-wider uppercase bg-cyan-400/15 text-amber-200 border border-cyan-300/30 hover:bg-cyan-400/25 transition shrink-0"
                  title="Switch Hindi / English voice"
                >
                  {lang === "hi-IN" ? "HI" : "EN"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Spacer aligned with dedicated screen-blended 3D Orb + Curved Glass Badge below */}
        {!showChatHud && (
          <div className="flex flex-col items-center pointer-events-none">
            <div className="w-[142px] h-[134px] sm:w-[176px] sm:h-[164px] pointer-events-none" aria-hidden="true" />
            <button
              type="button"
              onClick={handleOrbClick}
              className={`pointer-events-auto odop-orb-label -mt-2 px-3 py-0.5 rounded-full text-[10.5px] sm:text-[11px] font-semibold tracking-wide transition-opacity duration-200 hover:brightness-115 ${
                isBombing || stage === "closing" || isReforming
                  ? "opacity-0 pointer-events-none"
                  : "opacity-100"
              }`}
            >
              {voiceState === "listening"
                ? "ODOP AI • Listening..."
                : voiceState === "speaking"
                  ? "ODOP AI • Speaking..."
                  : "ODOP AI - Ask Anything"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
