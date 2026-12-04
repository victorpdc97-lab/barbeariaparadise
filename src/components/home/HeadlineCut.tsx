import { cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { drawBarberShears, FINGER, loadShearImages } from "@/components/home/barberShears";

const DURATION = 4.6;
/** Tips point down, rings point up. */
const BLADE_DOWN = -Math.PI / 2;

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function withoutEntrance(node: ReactNode) {
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<{ className?: string }>;
  const className = (element.props.className ?? "")
    .replace(/\banimate-fade-up\b/g, "")
    .replace(/\bdelay-\d+\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cloneElement(element, { className });
}

interface Ink {
  top: number;
  bottom: number;
  cutX: number;
}

function measureInk(h1: HTMLElement, box: DOMRect): Ink {
  const glyphs: DOMRect[] = [];
  const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      if (text[i] === " " || text[i] === "\n") continue;
      const range = document.createRange();
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0.5 && rect.height > 0.5) glyphs.push(rect);
    }
  }

  if (glyphs.length === 0) {
    return { top: 0, bottom: box.height, cutX: box.width * 0.28 };
  }

  const top = Math.min(...glyphs.map((glyph) => glyph.top)) - box.top;
  const bottom = Math.max(...glyphs.map((glyph) => glyph.bottom)) - box.top;
  const lines: DOMRect[][] = [];
  for (const glyph of glyphs) {
    const line = lines.find((entry) => Math.abs(entry[0].top - glyph.top) < 8);
    if (line) line.push(glyph);
    else lines.push([glyph]);
  }
  lines.sort((a, b) => a[0].top - b[0].top);

  let cutX = box.width * 0.28;
  if (lines.length >= 2) {
    const upper = lines[0];
    const lower = lines[1];
    let best: { score: number; x: number } | null = null;
    for (const glyph of lower) {
      const mid = (glyph.left + glyph.right) / 2;
      const hitsUpper = upper.some((other) => mid > other.left + 1 && mid < other.right - 1);
      if (!hitsUpper) continue;
      const lowerMid = (lower[0].left + lower[lower.length - 1].right) / 2;
      const score = Math.abs(mid - lowerMid);
      if (!best || score < best.score) best = { score, x: mid - box.left };
    }
    if (best) cutX = best.x;
  }

  return { top, bottom, cutX };
}

function frameAt(time: number, peak: number) {
  const descend = smoothstep(0.45, 1.35, time);
  const rise = smoothstep(2.45, 3.2, time);
  const depth = descend * (1 - rise);
  const fadeIn = smoothstep(0.05, 0.32, time);
  const fadeOut = 1 - smoothstep(4.05, DURATION, time);
  const open = 0.46 * (1 - depth) + 0.07 * depth;
  const gapIn = smoothstep(0.32, 1.15, time);
  const gapOut = 1 - smoothstep(3.25, 4.05, time);
  return {
    alpha: fadeIn * fadeOut,
    depth,
    open,
    gap: peak * gapIn * gapOut,
  };
}

const HeadlineCut = ({ children }: { children: ReactNode }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gapRef = useRef(0);
  const cutRef = useRef(0.3);
  const playingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [split, setSplit] = useState(false);
  const [cutPct, setCutPct] = useState(30);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || prefersReducedMotion()) return;
    loadShearImages();

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let seenAway = false;

    const arm = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (playingRef.current || prefersReducedMotion() || document.hidden) return;
        playingRef.current = true;
        setPlaying(true);
      }, delay);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          seenAway = true;
          window.clearTimeout(timer);
          return;
        }
        if (!playingRef.current) arm(seenAway ? 400 : 900);
      },
      { threshold: 0.55 },
    );
    observer.observe(box);

    const onMotion = () => {
      if (!prefersReducedMotion()) return;
      window.clearTimeout(timer);
      playingRef.current = false;
      setPlaying(false);
      setSplit(false);
    };
    motion.addEventListener("change", onMotion);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const h1 = box?.querySelector("h1");
    if (!box || !canvas || !h1) return;

    const context = canvas.getContext("2d");
    if (!context) return;
    loadShearImages();

    const rect = box.getBoundingClientRect();
    const ink = measureInk(h1, rect);
    cutRef.current = ink.cutX / rect.width;
    setCutPct((ink.cutX / rect.width) * 100);

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;

    const loop = (now: number) => {
      if (document.hidden) {
        last = now;
        raf = requestAnimationFrame(loop);
        return;
      }

      elapsed += Math.min(0.05, (now - last) / 1000);
      last = now;

      const mobile = window.matchMedia("(max-width: 767px)").matches;
      const current = box.getBoundingClientRect();
      const width = current.width;
      const height = current.height;
      const peak = mobile ? 20 : 34;
      const frame = frameAt(elapsed, peak);
      gapRef.current = frame.gap;

      if (leftRef.current) leftRef.current.style.transform = `translateX(${-frame.gap}px)`;
      if (rightRef.current) rightRef.current.style.transform = `translateX(${frame.gap}px)`;

      if (width > 2 && height > 2) {
        const cutX = cutRef.current * width;
        const header = document.querySelector("header")?.getBoundingClientRect();
        const headerBottom = header?.bottom ?? 96;
        const glyphTop = ink.top;
        const glyphBottom = ink.bottom;
        const inkHeight = Math.max(40, glyphBottom - glyphTop);
        const roomAbove = current.top + glyphTop - headerBottom - 14;
        const handleRatio = FINGER.handle / FINGER.blade;
        const openDrop = Math.cos(0.46);
        // The whole open pair has to fit above the letters, and the rings must stay below the header.
        const bladeLength = Math.max(56, Math.min(inkHeight * 0.95, (roomAbove - 18) / (handleRatio + openDrop)));
        const handleLength = bladeLength * handleRatio;
        const hoverLift = bladeLength * openDrop + 16;
        const pivotY = glyphTop - hoverLift * (1 - frame.depth) - 4;
        const pivotX = cutX;

        const bleedX = Math.max(120, handleLength);
        const bleedY = Math.max(handleLength + hoverLift + 36, 160);
        const cssW = width + bleedX * 2;
        const cssH = height + bleedY + 24;
        const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
        const nextW = Math.round(cssW * dpr);
        const nextH = Math.round(cssH * dpr);
        if (canvas.width !== nextW || canvas.height !== nextH) {
          canvas.width = nextW;
          canvas.height = nextH;
        }
        canvas.style.left = `${-bleedX}px`;
        canvas.style.top = `${-bleedY}px`;
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, cssW, cssH);
        context.save();
        context.beginPath();
        context.rect(0, 0, cssW, Math.max(0, bleedY + glyphTop - 2));
        context.rect(bleedX + cutX - frame.gap, bleedY + glyphTop - 2, Math.max(frame.gap * 2, 0), height + 30);
        context.clip();

        drawBarberShears(context, {
          x: bleedX + pivotX,
          y: bleedY + pivotY,
          angle: BLADE_DOWN,
          open: frame.open,
          bladeLength,
          alpha: frame.alpha,
        });
        context.restore();
      }

      if (elapsed >= DURATION) {
        playingRef.current = false;
        gapRef.current = 0;
        setSplit(false);
        setPlaying(false);
        return;
      }

      const wantSplit = frame.gap > 0.8;
      setSplit((value) => (value === wantSplit ? value : wantSplit));
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const gap = gapRef.current;
  const copy = withoutEntrance(children);
  const leftClip = `inset(0 ${100 - cutPct}% 0 0)`;
  const rightClip = `inset(0 0 0 ${cutPct}%)`;

  return (
    <div ref={boxRef} className="relative">
      <div style={split ? { opacity: 0 } : undefined}>{children}</div>
      {split && (
        <>
          <div
            ref={leftRef}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: leftClip, transform: `translateX(${-gap}px)` }}
          >
            {copy}
          </div>
          <div
            ref={rightRef}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: rightClip, transform: `translateX(${gap}px)` }}
          >
            {copy}
          </div>
        </>
      )}
      {playing && (
        <canvas ref={canvasRef} className="pointer-events-none absolute z-20" aria-hidden />
      )}
    </div>
  );
};

export default HeadlineCut;
