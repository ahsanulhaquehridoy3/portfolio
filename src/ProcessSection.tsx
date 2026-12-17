import React, { useEffect, useRef, useState } from 'react';

interface ProcessStep {
  id: number;
  title: string;
  desc: string;
}

const STEPS: ProcessStep[] = [
  {
    id: 1,
    title: 'Onboard',
    desc: "We audit your current setup, connect your accounts, and get campaigns live without disrupting what's already working.",
  },
  {
    id: 2,
    title: 'Optimize',
    desc: 'Your dedicated manager continually tunes targeting, budget, and creative to improve lead volume and quality.',
  },
  {
    id: 3,
    title: 'Report',
    desc: "Regular, plain-English reporting on what's running and what it's producing, so you always know where things stand.",
  },
];

const PARTICLE_COUNT = 1500;

function ringPoint(r: number, width: number): [number, number] {
  const a = Math.random() * Math.PI * 2;
  const d = r + (Math.random() - 0.5) * width;
  return [Math.cos(a) * d, Math.sin(a) * d];
}

function linePoint(x1: number, y1: number, x2: number, y2: number, width: number): [number, number] {
  const t = Math.random();
  return [
    x1 + (x2 - x1) * t + (Math.random() - 0.5) * width,
    y1 + (y2 - y1) * t + (Math.random() - 0.5) * width,
  ];
}

function generateShapePoints(shape: 'search' | 'target' | 'bars', count: number): Float32Array {
  const pts = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;

    if (shape === 'search') {
      // Magnifying glass: 70% in circle head, 30% in angled handle
      if (Math.random() < 0.70) {
        const q = ringPoint(0.58, 0.14);
        x = q[0] - 0.18;
        y = q[1] + 0.18;
      } else {
        const l = linePoint(0.22, -0.22, 0.95, -0.95, 0.12);
        x = l[0];
        y = l[1];
      }
    } else if (shape === 'target') {
      // Target / Bullseye: outer ring, middle ring, solid center
      const p = Math.random();
      if (p < 0.44) {
        const q = ringPoint(0.92, 0.10);
        x = q[0];
        y = q[1];
      } else if (p < 0.78) {
        const q = ringPoint(0.56, 0.10);
        x = q[0];
        y = q[1];
      } else {
        const q = ringPoint(0.18, 0.18);
        x = q[0];
        y = q[1];
      }
    } else {
      // Bar Chart: 4 vertical bars
      const heights = [0.55, 0.95, 1.4, 1.9];
      const barIdx = Math.floor(Math.random() * 4);
      const bx = -0.84 + barIdx * 0.56;
      const by = Math.random() < 0.28 ? heights[barIdx] : Math.random() * heights[barIdx];
      x = bx + (Math.random() - 0.5) * 0.36;
      y = by - 0.95;
    }

    pts[i * 2] = x;
    pts[i * 2 + 1] = y;
  }

  return pts;
}

export function ProcessSection() {
  const [activeStep, setActiveStep] = useState(1);

  const sectionRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mobileCardsRef = useRef<HTMLDivElement>(null);
  const mobileCanvasRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef(1);
  const cooldownUntilRef = useRef(0);
  const boundaryGraceUntilRef = useRef(0);
  const bypassLockUntilRef = useRef(0);

  // Bypass section snap when user clicks any anchor link (#work, #about, #contact, etc.)
  useEffect(() => {
    const onAnchorClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('a[href^="#"]')) {
        bypassLockUntilRef.current = Date.now() + 1400;
      }
    };
    document.addEventListener('click', onAnchorClick, true);
    return () => document.removeEventListener('click', onAnchorClick, true);
  }, []);

  // Mobile (< 1024px): 1-swipe / 1-wheel = 1-step + momentum-hold entry/return catch (PC untouched)
  useEffect(() => {
    const TOTAL = STEPS.length;
    let touchStartY = 0;
    let touchHandled = false;
    let touchMode: 'undecided' | 'step' | 'native' = 'undecided';
    let lastStepTime = 0;
    let mobileBypassUntil = 0;
    let mobileHoldUntil = 0;
    let mobileHoldY = 0;
    let mobileBoundaryGraceUntil = 0;
    let mobileGlideRaf: number | null = null;
    let mobileIsGliding = false;
    let prevTop: number | null = null;
    let prevBottom: number | null = null;

    const setMobileStep = (next: number) => {
      const clamped = Math.max(1, Math.min(TOTAL, next));
      stepRef.current = clamped;
      setActiveStep(clamped);
    };

    const lockCardsOnScreen = (cardsTop: number) => {
      const startY = window.scrollY;
      const targetY = Math.max(0, startY + cardsTop - 68);
      const dist = Math.abs(targetY - startY);
      if (mobileGlideRaf !== null) {
        cancelAnimationFrame(mobileGlideRaf);
        mobileGlideRaf = null;
      }

      if (dist < 4) {
        mobileIsGliding = false;
        mobileHoldY = targetY;
        mobileHoldUntil = Date.now() + 260;
        window.scrollTo({ top: targetY, behavior: 'auto' });
        return targetY;
      }

      const duration = Math.min(420, Math.max(210, dist * 0.75));
      const startTime = performance.now();
      mobileIsGliding = true;
      mobileBypassUntil = Date.now() + duration + 25;
      mobileHoldY = targetY;
      mobileHoldUntil = Date.now() + duration + 35;
      mobileBoundaryGraceUntil = Math.max(mobileBoundaryGraceUntil, Date.now() + duration + 25);

      const stepGlide = (nowTs: number) => {
        const t = Math.min(1, (nowTs - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 4);
        window.scrollTo({ top: startY + (targetY - startY) * ease, behavior: 'auto' });
        if (t < 1) {
          mobileGlideRaf = requestAnimationFrame(stepGlide);
        } else {
          mobileGlideRaf = null;
          mobileIsGliding = false;
          const cardsEl = mobileCardsRef.current;
          const canvasEl = mobileCanvasRef.current;
          if (cardsEl && canvasEl) {
            prevTop = cardsEl.getBoundingClientRect().top;
            prevBottom = canvasEl.getBoundingClientRect().bottom;
          }
        }
      };

      mobileGlideRaf = requestAnimationFrame(stepGlide);
      return targetY;
    };

    const onMobileScrollCatch = () => {
      if (window.innerWidth >= 1024) return;
      const cardsEl = mobileCardsRef.current;
      const canvasEl = mobileCanvasRef.current;
      if (!cardsEl || !canvasEl) return;

      const now = Date.now();
      const cr = cardsEl.getBoundingClientRect();
      const cvr = canvasEl.getBoundingClientRect();

      if (mobileIsGliding || now < mobileBypassUntil) {
        prevTop = cr.top;
        prevBottom = cvr.bottom;
        return;
      }

      if (now < mobileHoldUntil) {
        if (Math.abs(window.scrollY - mobileHoldY) > 4) {
          window.scrollTo({ top: mobileHoldY, behavior: 'auto' });
        }
        return;
      }

      const vh = window.innerHeight;
      const pTop = prevTop;
      const pBottom = prevBottom;
      prevTop = cr.top;
      prevBottom = cvr.bottom;

      if (cvr.bottom < -30) {
        if (stepRef.current !== TOTAL) setMobileStep(TOTAL);
        return;
      }
      if (cr.top > vh + 30) {
        if (stepRef.current !== 1) setMobileStep(1);
        return;
      }

      if (now < bypassLockUntilRef.current || pTop === null || pBottom === null) {
        return;
      }

      if (pTop > 110 && cr.top <= 110) {
        lastStepTime = now;
        mobileBoundaryGraceUntil = now + 340;
        lockCardsOnScreen(cr.top);
        prevTop = 68;
        prevBottom = 68 + (cvr.bottom - cr.top);
        setMobileStep(1);
        return;
      }

      if (pBottom < vh * 0.55 && cvr.bottom >= vh * 0.55) {
        lastStepTime = now;
        mobileBoundaryGraceUntil = now + 340;
        lockCardsOnScreen(cr.top);
        prevTop = 68;
        prevBottom = 68 + (cvr.bottom - cr.top);
        setMobileStep(TOTAL);
      }
    };

    const isInsideMobileZone = (target: HTMLElement | null) => {
      if (!target) return false;
      return Boolean(
        mobileCardsRef.current?.contains(target) || mobileCanvasRef.current?.contains(target)
      );
    };

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= 1024 || e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
      touchHandled = false;
      touchMode = 'undecided';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (window.innerWidth >= 1024 || e.touches.length !== 1) return;
      if (touchMode === 'native') return;
      const cardsEl = mobileCardsRef.current;
      const canvasEl = mobileCanvasRef.current;
      if (!cardsEl || !canvasEl) return;

      const cr = cardsEl.getBoundingClientRect();
      const cvr = canvasEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const dy = touchStartY - e.touches[0].clientY;
      if (Math.abs(dy) < 2) return;

      const goingDown = dy > 0;
      const now = Date.now();
      const target = e.target as HTMLElement | null;
      const isReturningPartial = !goingDown && cr.top < 40 && cvr.bottom >= 50 && cvr.bottom < vh * 0.75;
      const isFramed = (cr.top <= 95 && cvr.bottom >= vh * 0.42) || isInsideMobileZone(target);

      if (touchMode === 'undecided') {
        const shouldCapture =
          isReturningPartial ||
          (isFramed && (
            now < mobileBoundaryGraceUntil ||
            (goingDown && stepRef.current < TOTAL) ||
            (!goingDown && stepRef.current > 1)
          ));
        touchMode = shouldCapture ? 'step' : 'native';
      }

      if (touchMode === 'native') return;

      if (e.cancelable) e.preventDefault();

      if (isReturningPartial) {
        if (!touchHandled && Math.abs(dy) >= 18 && now - lastStepTime >= 280) {
          touchHandled = true;
          lastStepTime = now;
          mobileBoundaryGraceUntil = now + 340;
          lockCardsOnScreen(cr.top);
          setMobileStep(TOTAL);
        }
        return;
      }

      if (now < mobileBoundaryGraceUntil) return;

      if ((goingDown && stepRef.current < TOTAL) || (!goingDown && stepRef.current > 1)) {
        if (touchHandled || Math.abs(dy) < 18) return;
        if (now - lastStepTime < 280) {
          touchHandled = true;
          return;
        }

        touchHandled = true;
        lastStepTime = now;
        const next = goingDown ? stepRef.current + 1 : stepRef.current - 1;
        if (next === 1 || next === TOTAL) mobileBoundaryGraceUntil = now + 260;
        setMobileStep(next);
      }
    };

    const onMobileWheel = (e: WheelEvent) => {
      if (window.innerWidth >= 1024 || Date.now() < bypassLockUntilRef.current) return;
      const cardsEl = mobileCardsRef.current;
      const canvasEl = mobileCanvasRef.current;
      if (!cardsEl || !canvasEl) return;

      const cr = cardsEl.getBoundingClientRect();
      const cvr = canvasEl.getBoundingClientRect();
      const vh = window.innerHeight;
      const delta = e.deltaY;
      if (Math.abs(delta) < 4) return;

      const now = Date.now();
      const goingDown = delta > 0;

      if (goingDown && cr.top > 85 && cr.top <= vh * 0.85) {
        e.preventDefault();
        if (now - lastStepTime >= 300) {
          lastStepTime = now;
          mobileBoundaryGraceUntil = now + 340;
          lockCardsOnScreen(cr.top);
          setMobileStep(1);
        }
        return;
      }

      if (!goingDown && cvr.bottom > 16 && cr.top < vh * 0.5 && (
        (cr.top < 50 && cvr.bottom < vh - 24) ||
        (stepRef.current === TOTAL && cr.top > 90)
      )) {
        e.preventDefault();
        if (now - lastStepTime >= 300) {
          lastStepTime = now;
          mobileBoundaryGraceUntil = now + 340;
          lockCardsOnScreen(cr.top);
          setMobileStep(TOTAL);
        }
        return;
      }

      if (now < mobileBoundaryGraceUntil && cvr.bottom > 0 && cr.top < vh) {
        e.preventDefault();
        return;
      }

      const target = e.target as HTMLElement | null;
      const isFramed = (cr.top <= 85 && cvr.bottom >= vh * 0.45) || isInsideMobileZone(target);
      if (!isFramed) return;

      if ((goingDown && stepRef.current < TOTAL) || (!goingDown && stepRef.current > 1)) {
        e.preventDefault();
        if (now - lastStepTime >= 300) {
          lastStepTime = now;
          const next = goingDown ? stepRef.current + 1 : stepRef.current - 1;
          if (next === 1 || next === TOTAL) mobileBoundaryGraceUntil = now + 260;
          setMobileStep(next);
        }
      }
    };

    window.addEventListener('scroll', onMobileScrollCatch, { passive: true });
    window.addEventListener('wheel', onMobileWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      if (mobileGlideRaf !== null) cancelAnimationFrame(mobileGlideRaf);
      window.removeEventListener('scroll', onMobileScrollCatch);
      window.removeEventListener('wheel', onMobileWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  // Desktop (>= 1024px): Instant 1 Scroll = 1 Step (no extra scrolls needed)
  useEffect(() => {
    const TOTAL = STEPS.length;
    const STEP_COOLDOWN_MS = 220;
    let prevTop: number | null = null;
    let prevBottom: number | null = null;
    let desktopGlideRaf: number | null = null;
    let desktopIsGliding = false;
    let programmaticSnapUntil = 0;

    const goToStep = (next: number) => {
      const clamped = Math.max(1, Math.min(TOTAL, next));
      stepRef.current = clamped;
      setActiveStep(clamped);
    };

    const getMetrics = () => {
      const section = sectionRef.current;
      if (!section) return null;
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const trackTop = r.top + window.scrollY;
      const travel = section.offsetHeight - vh;
      return { r, vh, trackTop, travel };
    };

    const smoothSnapDesktop = (top: number, smooth = true) => {
      if (desktopGlideRaf !== null) {
        cancelAnimationFrame(desktopGlideRaf);
        desktopGlideRaf = null;
      }
      const startY = window.scrollY;
      const dist = Math.abs(top - startY);
      if (!smooth || dist < 6) {
        desktopIsGliding = false;
        programmaticSnapUntil = Date.now() + 100;
        window.scrollTo({ top, behavior: 'auto' });
        return;
      }

      const duration = Math.min(440, Math.max(220, dist * 0.72));
      const startTime = performance.now();
      desktopIsGliding = true;
      programmaticSnapUntil = Date.now() + duration + 40;

      const stepGlide = (nowTs: number) => {
        const t = Math.min(1, (nowTs - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 4);
        window.scrollTo({ top: startY + (top - startY) * ease, behavior: 'auto' });
        if (t < 1) {
          desktopGlideRaf = requestAnimationFrame(stepGlide);
        } else {
          desktopGlideRaf = null;
          desktopIsGliding = false;
          const mAfter = getMetrics();
          if (mAfter) {
            prevTop = mAfter.r.top;
            prevBottom = mAfter.r.bottom;
          }
        }
      };

      desktopGlideRaf = requestAnimationFrame(stepGlide);
    };

    const onDesktopScroll = () => {
      if (window.innerWidth < 1024) return;
      const m = getMetrics();
      if (!m || m.travel <= 0) return;

      const { r, vh, trackTop, travel } = m;
      const now = Date.now();
      if (desktopIsGliding) {
        prevTop = r.top;
        prevBottom = r.bottom;
        return;
      }

      const pTop = prevTop;
      const pBottom = prevBottom;
      prevTop = r.top;
      prevBottom = r.bottom;

      if (r.bottom < -20) {
        if (stepRef.current !== TOTAL) goToStep(TOTAL);
        return;
      }
      if (r.top > vh + 20) {
        if (stepRef.current !== 1) goToStep(1);
        return;
      }

      if (now < programmaticSnapUntil || now < bypassLockUntilRef.current || pTop === null || pBottom === null) return;

      // Entered from ABOVE -> lock cleanly at Step 1
      if (pTop > 2 && r.top <= 2) {
        cooldownUntilRef.current = now + 280;
        boundaryGraceUntilRef.current = now + 320;
        smoothSnapDesktop(trackTop + 8);
        prevTop = -8;
        prevBottom = vh + travel - 8;
        goToStep(1);
        return;
      }

      // Entered from BELOW -> lock cleanly at Step 3
      if (pBottom < vh - 2 && r.bottom >= vh - 2) {
        cooldownUntilRef.current = now + 280;
        boundaryGraceUntilRef.current = now + 320;
        smoothSnapDesktop(trackTop + travel - 8);
        prevTop = -(travel - 8);
        prevBottom = vh + 8;
        goToStep(TOTAL);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (window.innerWidth < 1024 || Date.now() < bypassLockUntilRef.current) return;
      const m = getMetrics();
      if (!m || m.travel <= 0) return;

      const { r, vh, trackTop, travel } = m;
      const delta = e.deltaY;
      if (Math.abs(delta) < 3) return;

      const now = Date.now();
      const goingDown = delta > 0;

      const canCatchGoingDown = goingDown && r.top <= vh * 0.22 && r.bottom >= vh - 4;
      const canCatchGoingUp = !goingDown && r.top <= 4 && r.bottom >= vh * 0.72;
      if (!canCatchGoingDown && !canCatchGoingUp) return;

      if (now < boundaryGraceUntilRef.current) {
        e.preventDefault();
        return;
      }

      if (goingDown && r.top > 4) {
        e.preventDefault();
        if (now >= cooldownUntilRef.current) {
          cooldownUntilRef.current = now + 280;
          boundaryGraceUntilRef.current = now + 320;
          smoothSnapDesktop(trackTop + 8);
          goToStep(1);
        }
        return;
      }

      if (!goingDown && r.bottom < vh - 4) {
        e.preventDefault();
        if (now >= cooldownUntilRef.current) {
          cooldownUntilRef.current = now + 280;
          boundaryGraceUntilRef.current = now + 320;
          smoothSnapDesktop(trackTop + travel - 8);
          goToStep(TOTAL);
        }
        return;
      }

      if (goingDown && stepRef.current < TOTAL) {
        e.preventDefault();
        if (now >= cooldownUntilRef.current) {
          cooldownUntilRef.current = now + STEP_COOLDOWN_MS;
          const next = stepRef.current + 1;
          if (next === TOTAL) {
            boundaryGraceUntilRef.current = now + 220;
            smoothSnapDesktop(trackTop + travel - 8, false);
          } else {
            smoothSnapDesktop(trackTop + travel * 0.5, false);
          }
          goToStep(next);
        }
      } else if (!goingDown && stepRef.current > 1) {
        e.preventDefault();
        if (now >= cooldownUntilRef.current) {
          cooldownUntilRef.current = now + STEP_COOLDOWN_MS;
          const next = stepRef.current - 1;
          if (next === 1) {
            boundaryGraceUntilRef.current = now + 220;
            smoothSnapDesktop(trackTop + 8, false);
          } else {
            smoothSnapDesktop(trackTop + travel * 0.5, false);
          }
          goToStep(next);
        }
      }
    };

    window.addEventListener('scroll', onDesktopScroll, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      if (desktopGlideRaf !== null) cancelAnimationFrame(desktopGlideRaf);
      window.removeEventListener('scroll', onDesktopScroll);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);

  const handleStepClick = (id: number) => {
    stepRef.current = id;
    setActiveStep(id);
  };

  // Canvas particle animation (only runs while ProcessSection is near/in viewport)
  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number | null = null;
    let isVisible = false;

    const shapesData = {
      search: generateShapePoints('search', PARTICLE_COUNT),
      target: generateShapePoints('target', PARTICLE_COUNT),
      bars: generateShapePoints('bars', PARTICLE_COUNT),
    };

    // Current interpolated positions
    const currentPos = new Float32Array(shapesData.search);

    // Particle color buckets (65% Gold #FFD84D, 23% Pure White, 12% Bright Amber)
    const palette = [
      'rgba(255, 216, 77, 0.95)',
      'rgba(255, 255, 255, 0.9)',
      'rgba(251, 191, 36, 0.85)',
    ];
    const buckets: number[][] = [[], [], []];
    const sizes = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const rand = Math.random();
      if (rand < 0.65) buckets[0].push(i);
      else if (rand < 0.88) buckets[1].push(i);
      else buckets[2].push(i);
      sizes[i] = 1.3 + Math.random() * 1.8;
    }

    let targetShapeName: 'search' | 'target' | 'bars' = 'search';
    let cachedDpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      cachedDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      const width = rect.width || 480;
      const height = rect.height || 480;
      canvas.width = width * cachedDpr;
      canvas.height = height * cachedDpr;
    };
    resize();
    window.addEventListener('resize', resize);

    let time = 0;
    const TWO_PI = Math.PI * 2;

    const render = () => {
      time += 0.025;

      const curStep = stepRef.current;
      if (curStep === 1) targetShapeName = 'search';
      else if (curStep === 2) targetShapeName = 'target';
      else targetShapeName = 'bars';

      const targetPts = shapesData[targetShapeName];

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const scale = Math.min(w, h) * 0.38;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rScale = cachedDpr * 0.85;

      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 2;
        currentPos[idx] += (targetPts[idx] - currentPos[idx]) * 0.09;
        currentPos[idx + 1] += (targetPts[idx + 1] - currentPos[idx + 1]) * 0.09;
      }

      // Draw all 2,800 particles in just 3 batched fill() calls (50x faster, 0 scroll lag)
      for (let b = 0; b < 3; b++) {
        const list = buckets[b];
        ctx.fillStyle = palette[b];
        ctx.beginPath();
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          const idx = i * 2;
          const jitterX = Math.sin(time + i * 0.7) * 0.007;
          const jitterY = Math.cos(time + i * 0.9) * 0.007;
          const px = cx + (currentPos[idx] + jitterX) * scale;
          const py = cy - (currentPos[idx + 1] + jitterY) * scale;
          const r = sizes[i] * rScale;
          ctx.moveTo(px + r, py);
          ctx.arc(px, py, r, 0, TWO_PI);
        }
        ctx.fill();
      }

      animId = isVisible ? requestAnimationFrame(render) : null;
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && animId === null) {
          animId = requestAnimationFrame(render);
        } else if (!isVisible && animId !== null) {
          cancelAnimationFrame(animId);
          animId = null;
        }
      },
      { rootMargin: '200px 0px' }
    );
    observer.observe(section);

    return () => {
      observer.disconnect();
      if (animId !== null) cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="process"
      className="process-section-bg relative min-h-0 lg:min-h-[220vh] overflow-x-clip"
      style={{
        background: 'linear-gradient(180deg, #070e1a 0%, #0d1829 50%, #070e1a 100%)',
      }}
    >
      <div className="relative lg:sticky lg:top-0 lg:h-screen flex items-center py-16 lg:py-0 overflow-x-clip lg:overflow-hidden">
        {/* Background ambient gold lighting (GPU-free radial gradient) */}
        <div
          className="pointer-events-none absolute right-1/4 top-1/2 -translate-y-1/2 w-[320px] sm:w-[620px] h-[320px] sm:h-[620px] rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(251,191,36,0.08), transparent)' }}
        />
        <div
          className="pointer-events-none absolute left-1/4 top-1/3 w-[280px] sm:w-[520px] h-[280px] sm:h-[520px] rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(37,99,235,0.06), transparent)' }}
        />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-5 py-6 sm:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 lg:gap-14 items-center">
            {/* LEFT: Text & Step Cards */}
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
                Getting Started
              </div>
              <h2 className="mt-2.5 font-display text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-white leading-[1.15]">
                Getting started is easy
              </h2>
              <p className="mt-3.5 text-base sm:text-lg text-slate-400 leading-relaxed max-w-lg mb-7">
                We handle the setup and the ongoing work, so all it takes from you is a few details.
              </p>

              {/* Step Cards */}
              <div ref={mobileCardsRef} className="flex flex-col gap-2.5 lg:gap-3.5 max-w-xl touch-pan-y lg:touch-auto">
                {STEPS.map((step) => {
                  const isActive = activeStep === step.id;

                  return (
                    <div
                      key={step.id}
                      onClick={() => handleStepClick(step.id)}
                      className={`group cursor-pointer rounded-2xl p-3.5 sm:p-5 lg:p-6 transition-all duration-300 border flex gap-3 sm:gap-4 lg:gap-5 items-start ${
                        isActive
                          ? 'border-amber-400/80 bg-white/[0.05] shadow-[0_0_30px_rgba(251,191,36,0.16)] opacity-100 scale-[1.01]'
                          : 'border-white/10 bg-white/[0.02] opacity-45 hover:opacity-75 hover:border-white/20'
                      }`}
                    >
                      {/* Step Number Badge */}
                      <div
                        className={`w-8 h-8 sm:w-10 sm:h-10 lg:w-11 lg:h-11 rounded-full grid place-items-center font-display font-black text-sm sm:text-base lg:text-lg shrink-0 transition-all duration-300 ${
                          isActive
                            ? 'bg-amber-400 text-slate-950 shadow-[0_0_15px_rgba(251,191,36,0.45)]'
                            : 'bg-white/10 text-slate-300 group-hover:bg-white/15'
                        }`}
                      >
                        {step.id}
                      </div>

                      {/* Step Content */}
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display text-base sm:text-lg lg:text-xl font-bold text-white tracking-tight">
                          {step.title}
                        </h3>
                        <p className="mt-0.5 lg:mt-1 text-xs sm:text-sm lg:text-[15px] text-slate-300 leading-relaxed">
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT: Particle Formation Canvas */}
            <div ref={mobileCanvasRef} className="flex justify-center items-center py-1 lg:py-4 touch-pan-y lg:touch-auto">
              <div className="relative w-full max-w-[205px] sm:max-w-[300px] lg:max-w-[460px] aspect-square flex items-center justify-center">
                {/* Glow ring behind canvas */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(251,191,36,0.15) 0%, rgba(251,191,36,0.03) 50%, transparent 70%)',
                  }}
                />
                <canvas
                  ref={canvasRef}
                  className="relative z-10 w-full h-full block"
                  style={{ width: '100%', height: '100%' }}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
