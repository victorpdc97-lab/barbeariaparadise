import { useEffect, useRef } from "react";

/**
 * Hero background for Barbearia Paradise.
 * Warm charcoal, lamp glow, slow gold dust, and an occasional razor-edge glint.
 * Static when the visitor prefers reduced motion or data saver.
 */

const BASE = "#1f1c18";
const LAMP = { x: 0.62, y: 0.24 };
const SCONCE = { x: 0.18, y: 0.18 };
const MIRROR = 0.6;

const SPECK_COLORS = ["#f4e4c4", "#e8c98a", "#f7edd6", "#d4b06a"];

type MoteKind = "speck" | "soft" | "bokeh";

interface Mote {
  x: number;
  y: number;
  vx: number;
  rise: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  radius: number;
  alpha: number;
  kind: MoteKind;
  color: string;
}

interface Glint {
  start: number;
  duration: number;
  x: number;
  travel: number;
  y: number;
  angle: number;
  length: number;
}

interface Budget {
  specks: number;
  soft: number;
  bokeh: number;
  fps: number;
  dprCap: number;
}

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function prefersStaticBackground() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
  const nav = navigator as NavigatorHints;
  return Boolean(nav.connection?.saveData);
}

function isLowPowerDevice() {
  const nav = navigator as NavigatorHints;
  return typeof nav.deviceMemory === "number" && nav.deviceMemory > 0 && nav.deviceMemory <= 2;
}

function budgetFor(mobile: boolean): Budget {
  if (mobile || isLowPowerDevice()) {
    return { specks: 40, soft: 8, bokeh: 4, fps: 30, dprCap: 1.25 };
  }
  return { specks: 120, soft: 22, bokeh: 9, fps: 60, dprCap: 1.75 };
}

function beamX(rand: () => number) {
  const roll = rand();
  if (roll < 0.62) return clamp(LAMP.x + (rand() + rand() + rand() - 1.5) * 0.26, 0.02, 0.98);
  if (roll < 0.84) return clamp(SCONCE.x + (rand() + rand() - 1) * 0.18, 0.02, 0.98);
  return rand();
}

function beamY(rand: () => number) {
  if (rand() < 0.72) return clamp(0.32 + (rand() + rand() + rand() - 1.5) * 0.34, 0.02, 0.98);
  return rand();
}

function createMotes(budget: Budget, rand: () => number): Mote[] {
  const motes: Mote[] = [];

  const push = (count: number, kind: MoteKind) => {
    for (let i = 0; i < count; i++) {
      const clustered = rand() < 0.78;
      const speck = kind === "speck";
      const bokeh = kind === "bokeh";
      motes.push({
        x: clustered ? beamX(rand) : rand(),
        y: clustered ? beamY(rand) : rand(),
        vx: (rand() - 0.5) * (speck ? 0.012 : 0.006),
        rise: bokeh ? 0.006 + rand() * 0.008 : speck ? 0.014 + rand() * 0.02 : 0.009 + rand() * 0.012,
        swayAmp: speck ? 0.004 + rand() * 0.01 : 0.003 + rand() * 0.006,
        swaySpeed: 0.25 + rand() * 0.55,
        phase: rand() * Math.PI * 2,
        radius: bokeh ? 16 + rand() * 18 : speck ? 0.6 + rand() * 1.15 : 3.2 + rand() * 3.4,
        alpha: bokeh ? 0.05 + rand() * 0.07 : speck ? 0.22 + rand() * 0.32 : 0.14 + rand() * 0.16,
        kind,
        color: SPECK_COLORS[Math.floor(rand() * SPECK_COLORS.length)],
      });
    }
  };

  push(budget.specks, "speck");
  push(budget.soft, "soft");
  push(budget.bokeh, "bokeh");
  return motes;
}

function makeSprite(size: number, inner: string, mid: string) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const radius = size / 2;
  const glow = ctx.createRadialGradient(radius, radius, 0, radius, radius, radius);
  glow.addColorStop(0, inner);
  glow.addColorStop(0.42, mid);
  glow.addColorStop(1, "rgba(196, 148, 82, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

function makeGrain() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(128, 128);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const shade = 90 + Math.random() * 70;
    data[i] = shade + 18;
    data[i + 1] = shade;
    data[i + 2] = shade - 28;
    data[i + 3] = 28;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function paintAtmosphere(ctx: CanvasRenderingContext2D, width: number, height: number, grain: HTMLCanvasElement) {
  ctx.fillStyle = BASE;
  ctx.fillRect(0, 0, width, height);

  const wood = ctx.createLinearGradient(0, 0, 0, height);
  wood.addColorStop(0, "rgba(54, 42, 30, 0.45)");
  wood.addColorStop(0.42, "rgba(38, 31, 24, 0.08)");
  wood.addColorStop(1, "rgba(16, 13, 10, 0.55)");
  ctx.fillStyle = wood;
  ctx.fillRect(0, 0, width, height);

  const reach = Math.max(width, height);
  const lamp = ctx.createRadialGradient(width * LAMP.x, height * LAMP.y, 0, width * LAMP.x, height * LAMP.y, reach * 0.48);
  lamp.addColorStop(0, "rgba(236, 204, 150, 0.34)");
  lamp.addColorStop(0.22, "rgba(196, 146, 82, 0.14)");
  lamp.addColorStop(0.5, "rgba(120, 82, 46, 0.05)");
  lamp.addColorStop(1, "rgba(31, 28, 24, 0)");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, width, height);

  const sconce = ctx.createRadialGradient(
    width * SCONCE.x,
    height * SCONCE.y,
    0,
    width * SCONCE.x,
    height * SCONCE.y,
    reach * 0.28,
  );
  sconce.addColorStop(0, "rgba(214, 168, 108, 0.2)");
  sconce.addColorStop(0.45, "rgba(150, 104, 58, 0.06)");
  sconce.addColorStop(1, "rgba(31, 28, 24, 0)");
  ctx.fillStyle = sconce;
  ctx.fillRect(0, 0, width, height);

  const mirrorY = height * MIRROR;
  const sheen = ctx.createLinearGradient(0, mirrorY - height * 0.05, 0, height);
  sheen.addColorStop(0, "rgba(232, 200, 150, 0)");
  sheen.addColorStop(0.08, "rgba(212, 170, 112, 0.05)");
  sheen.addColorStop(0.35, "rgba(160, 116, 70, 0.035)");
  sheen.addColorStop(1, "rgba(20, 16, 12, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, mirrorY - height * 0.05, width, height);

  const reflected = ctx.createRadialGradient(
    width * LAMP.x,
    mirrorY + (mirrorY - height * LAMP.y) * 0.42,
    0,
    width * LAMP.x,
    mirrorY + height * 0.16,
    reach * 0.26,
  );
  reflected.addColorStop(0, "rgba(212, 168, 108, 0.09)");
  reflected.addColorStop(1, "rgba(31, 28, 24, 0)");
  ctx.fillStyle = reflected;
  ctx.fillRect(0, mirrorY, width, height - mirrorY);

  const vignette = ctx.createRadialGradient(
    width * 0.5,
    height * 0.38,
    Math.min(width, height) * 0.18,
    width * 0.5,
    height * 0.46,
    reach * 0.72,
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(12, 9, 7, 0.5)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  const pattern = ctx.createPattern(grain, "repeat");
  if (pattern) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function stepMotes(motes: Mote[], dt: number, time: number) {
  for (const mote of motes) {
    mote.y -= mote.rise * dt;
    mote.x += mote.vx * dt + Math.sin(time * mote.swaySpeed + mote.phase) * mote.swayAmp * dt;
    if (mote.y < -0.08) {
      mote.y = 1.05;
      if (Math.random() < 0.6) mote.x = beamX(Math.random);
    }
    if (mote.x < -0.06) mote.x = 1.03;
    if (mote.x > 1.06) mote.x = -0.03;
  }
}

function drawMote(
  ctx: CanvasRenderingContext2D,
  mote: Mote,
  width: number,
  height: number,
  time: number,
  sprites: { soft: HTMLCanvasElement; bokeh: HTMLCanvasElement },
  alphaScale: number,
) {
  const twinkleSpeed = mote.kind === "speck" ? 0.8 : 0.32;
  const twinkle = 0.7 + 0.3 * Math.sin(time * twinkleSpeed + mote.phase);
  const alpha = mote.alpha * twinkle * alphaScale;
  if (alpha < 0.012) return;

  const x = mote.x * width;
  const y = mote.y * height;
  ctx.globalAlpha = alpha;

  if (mote.kind === "speck") {
    ctx.fillStyle = mote.color;
    ctx.beginPath();
    ctx.arc(x, y, mote.radius, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  const sprite = mote.kind === "bokeh" ? sprites.bokeh : sprites.soft;
  const size = mote.radius * 2;
  ctx.drawImage(sprite, x - mote.radius, y - mote.radius, size, size);
}

function drawDust(
  ctx: CanvasRenderingContext2D,
  motes: Mote[],
  width: number,
  height: number,
  time: number,
  sprites: { soft: HTMLCanvasElement; bokeh: HTMLCanvasElement },
) {
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  for (const mote of motes) {
    if (mote.kind === "speck") continue;
    drawMote(ctx, mote, width, height, time, sprites, 1);
    if (mote.y < MIRROR) {
      const depth = MIRROR - mote.y;
      if (depth < 0.26) {
        const reflected = { ...mote, y: MIRROR + depth * 0.62 };
        drawMote(ctx, reflected, width, height, time, sprites, 0.22 * (1 - depth / 0.26));
      }
    }
  }

  ctx.globalCompositeOperation = "lighter";
  for (const mote of motes) {
    if (mote.kind !== "speck") continue;
    drawMote(ctx, mote, width, height, time, sprites, 1);
  }
  ctx.restore();
}

function heroBand(canvas: HTMLCanvasElement, height: number) {
  const section = canvas.closest("section");
  const header = document.querySelector("header");
  const headline = section?.querySelector("h1");
  const paragraph = section?.querySelector("p");
  const headerBottom = header?.getBoundingClientRect().bottom ?? 88;
  const textTop = headline?.getBoundingClientRect().top ?? height * 0.34;
  const textBottom = paragraph?.getBoundingClientRect().bottom ?? headline?.getBoundingClientRect().bottom ?? height * 0.62;
  return {
    top: headerBottom + 16,
    bottom: textTop - 22,
    textBottom,
  };
}

function spawnGlint(time: number, canvas: HTMLCanvasElement, width: number, height: number): Glint {
  const band = heroBand(canvas, height);
  const room = Math.max(24, band.bottom - band.top);
  const mobile = width < 768;
  let angle = 0.34 + Math.random() * 0.16;
  let length = (mobile ? 118 : 200) + Math.random() * (mobile ? 24 : 48);
  const span = () => length * Math.sin(angle);
  if (span() > room * 0.88) {
    length = Math.max(mobile ? 84 : 108, (room * 0.88) / Math.sin(angle));
  }
  if (span() > room * 0.88) {
    angle = Math.asin(Math.min(0.9, (room * 0.88) / length));
  }

  return {
    start: time,
    duration: 1.15 + Math.random() * 0.25,
    x: 0.38 + Math.random() * 0.26,
    travel: 0.06 + Math.random() * 0.04,
    y: (band.top + band.bottom) / 2 / height,
    angle: -angle,
    length,
  };
}

function strokeBlade(
  ctx: CanvasRenderingContext2D,
  length: number,
  envelope: number,
  travel: number,
) {
  ctx.lineCap = "round";
  ctx.shadowColor = `rgba(255, 214, 150, ${0.55 * envelope})`;
  ctx.shadowBlur = 14;

  ctx.strokeStyle = `rgba(212, 164, 96, ${0.28 * envelope})`;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-length / 2, 0);
  ctx.lineTo(length / 2, 0);
  ctx.stroke();

  const body = ctx.createLinearGradient(-length / 2, 0, length / 2, 0);
  body.addColorStop(0, "rgba(196, 146, 78, 0)");
  body.addColorStop(0.12, `rgba(214, 168, 102, ${0.45 * envelope})`);
  body.addColorStop(0.5, `rgba(244, 214, 160, ${0.9 * envelope})`);
  body.addColorStop(0.88, `rgba(214, 168, 102, ${0.45 * envelope})`);
  body.addColorStop(1, "rgba(196, 146, 78, 0)");
  ctx.shadowBlur = 0;
  ctx.strokeStyle = body;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  const sparkX = -length / 2 + length * travel;
  const spark = ctx.createRadialGradient(sparkX, 0, 0, sparkX, 0, 14);
  spark.addColorStop(0, `rgba(255, 250, 242, ${0.95 * envelope})`);
  spark.addColorStop(0.35, `rgba(255, 224, 170, ${0.45 * envelope})`);
  spark.addColorStop(1, "rgba(255, 214, 150, 0)");
  ctx.fillStyle = spark;
  ctx.beginPath();
  ctx.arc(sparkX, 0, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 252, 246, ${0.95 * envelope})`;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(sparkX - length * 0.16, 0);
  ctx.lineTo(sparkX + length * 0.1, 0);
  ctx.stroke();
}

function drawGlint(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  glint: Glint,
  time: number,
) {
  const t = (time - glint.start) / glint.duration;
  if (t <= 0 || t >= 1) return;

  const ease = t * t * (3 - 2 * t);
  const envelope = Math.sin(Math.PI * t);
  const x = (glint.x + (ease - 0.5) * glint.travel) * width;
  const y = glint.y * height;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(glint.angle + Math.sin(t * Math.PI) * 0.04);
  strokeBlade(ctx, glint.length, envelope, ease);
  ctx.restore();

  const reflectedY = (MIRROR + (MIRROR - glint.y) * 0.45) * height;
  const { textBottom } = heroBand(canvas, height);
  if (reflectedY > textBottom + 28 && reflectedY < height - 8) {
    ctx.save();
    ctx.translate(x, reflectedY);
    ctx.rotate(-glint.angle);
    ctx.globalAlpha = 0.22;
    strokeBlade(ctx, glint.length * 0.85, envelope * 0.35, ease);
    ctx.restore();
  }
}

const BarbershopAtmosphere = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const rand = mulberry32(0x1f1c18);
    const grain = makeGrain();
    const sprites = {
      soft: makeSprite(48, "rgba(244, 220, 176, 0.95)", "rgba(214, 168, 96, 0.28)"),
      bokeh: makeSprite(96, "rgba(236, 206, 154, 0.55)", "rgba(196, 146, 82, 0.16)"),
    };

    const mobileQuery = window.matchMedia("(max-width: 767px)");
    const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let budget = budgetFor(mobileQuery.matches);
    let motes = createMotes(budget, rand);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let atmosphere: HTMLCanvasElement | null = null;
    let time = 0;
    let glint: Glint | null = null;
    let nextGlint = 4.2;
    let raf = 0;
    let lastDraw = 0;
    let onScreen = true;
    let resizeTimer = 0;

    const rebuildAtmosphere = () => {
      const offscreen = document.createElement("canvas");
      offscreen.width = Math.max(1, Math.round(width * dpr));
      offscreen.height = Math.max(1, Math.round(height * dpr));
      const offscreenCtx = offscreen.getContext("2d");
      if (!offscreenCtx) return;
      offscreenCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintAtmosphere(offscreenCtx, width, height, grain);
      atmosphere = offscreen;
    };

    const layout = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, budget.dprCap);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      rebuildAtmosphere();
    };

    const render = (still: boolean) => {
      if (!width || !height) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (atmosphere) ctx.drawImage(atmosphere, 0, 0, width, height);
      else {
        ctx.fillStyle = BASE;
        ctx.fillRect(0, 0, width, height);
      }

      if (!still) {
        const pulse = 0.55 + 0.45 * Math.sin(time * 0.42);
        const glow = ctx.createRadialGradient(
          width * LAMP.x,
          height * LAMP.y,
          0,
          width * LAMP.x,
          height * LAMP.y,
          Math.max(width, height) * 0.32,
        );
        glow.addColorStop(0, `rgba(236, 204, 152, ${0.035 + pulse * 0.04})`);
        glow.addColorStop(1, "rgba(236, 204, 152, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }

      drawDust(ctx, motes, width, height, still ? 0.8 : time, sprites);

      if (!still && glint) drawGlint(ctx, canvas, width, height, glint, time);
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const minDelta = 1000 / budget.fps;
      if (now - lastDraw < minDelta - 0.5) return;
      const dt = Math.min(0.05, (now - lastDraw) / 1000 || 0.016);
      lastDraw = now;
      time += dt;
      stepMotes(motes, dt, time);

      if (!glint && time >= nextGlint) glint = spawnGlint(time, canvas, width, height);
      if (glint && time > glint.start + glint.duration) {
        glint = null;
        nextGlint = time + 11 + Math.random() * 5;
      }

      render(false);
    };

    const start = () => {
      if (raf || prefersStaticBackground() || !onScreen || document.hidden) return;
      lastDraw = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      if (prefersStaticBackground() || !onScreen || document.hidden) {
        stop();
        render(true);
        return;
      }
      start();
    };

    const onBreakpoint = () => {
      budget = budgetFor(mobileQuery.matches);
      motes = createMotes(budget, rand);
      layout();
      sync();
    };

    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layout();
        sync();
      }, 120);
    };

    layout();
    sync();

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);

    mobileQuery.addEventListener("change", onBreakpoint);
    reducedQuery.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("resize", onResize);

    return () => {
      stop();
      window.clearTimeout(resizeTimer);
      observer.disconnect();
      mobileQuery.removeEventListener("change", onBreakpoint);
      reducedQuery.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
};

export default BarbershopAtmosphere;
