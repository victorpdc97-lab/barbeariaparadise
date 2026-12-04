import { cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { drawBarberShears } from "@/components/home/barberShears";

const CUT_LEFT = 0.3;
const CUT_RIGHT = 0.72;
const DURATION = 4.25;

const UPPER_CLIP = `polygon(0 0, 100% 0, 100% ${CUT_RIGHT * 100}%, 0 ${CUT_LEFT * 100}%)`;
const LOWER_CLIP = `polygon(0 ${CUT_LEFT * 100}%, 100% ${CUT_RIGHT * 100}%, 100% 100%, 0 100%)`;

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

function frameAt(time: number, mobile: boolean) {
  const peak = mobile ? 8 : 15;
  const alpha = smoothstep(0.08, 0.45, time) * (1 - smoothstep(2.7, 3.45, time));
  const slide = (1 - smoothstep(0.05, 0.95, time)) * 0.42 + smoothstep(2.7, 3.5, time) * 0.7;
  const close = smoothstep(0.95, 2.35, time);
  const open = 0.46 * (1 - close) + 0.012 * close;
  const bite = smoothstep(0.58, 1, close);
  const shut = 1 - smoothstep(3.45, DURATION, time);
  const gap = peak * bite * (time < 3.45 ? 1 : shut);
  return { alpha, slide, open, gap };
}

const HeadlineCut = ({ children }: { children: ReactNode }) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gapRef = useRef(0);
  const normalRef = useRef({ x: 0.35, y: -0.94 });
  const playingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [split, setSplit] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || prefersReducedMotion()) return;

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
    if (!box || !canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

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
      const frame = frameAt(elapsed, mobile);
      gapRef.current = frame.gap;

      const rect = box.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      if (width > 2 && height > 2) {
        const dx = width;
        const dy = (CUT_RIGHT - CUT_LEFT) * height;
        const span = Math.hypot(dx, dy) || 1;
        const normal = { x: dy / span, y: -dx / span };
        normalRef.current = normal;
        const angle = Math.atan2(dy, dx);

        if (topRef.current && bottomRef.current) {
          topRef.current.style.transform = `translate(${normal.x * frame.gap}px, ${normal.y * frame.gap}px)`;
          bottomRef.current.style.transform = `translate(${-normal.x * frame.gap}px, ${-normal.y * frame.gap}px)`;
        }

        const blade = Math.max(width * 1.14, mobile ? 250 : 440);
        const bleedLeft = blade * 0.22;
        const bleedRight = blade * 0.9;
        const bleedY = Math.max(height, blade * 0.42);
        const cssW = bleedLeft + width + bleedRight;
        const cssH = bleedY * 2 + height;
        const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
        const nextW = Math.round(cssW * dpr);
        const nextH = Math.round(cssH * dpr);
        if (canvas.width !== nextW || canvas.height !== nextH) {
          canvas.width = nextW;
          canvas.height = nextH;
        }
        canvas.style.left = `${-bleedLeft}px`;
        canvas.style.top = `${-bleedY}px`;
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, cssW, cssH);

        if (frame.gap > 0.6) {
          const y0 = CUT_LEFT * height;
          const y1 = CUT_RIGHT * height;
          context.save();
          context.translate(bleedLeft, bleedY);
          context.lineWidth = mobile ? 1 : 1.35;
          context.strokeStyle = "rgba(255, 255, 255, 0.82)";
          context.beginPath();
          context.moveTo(normal.x * frame.gap, y0 + normal.y * frame.gap);
          context.lineTo(width + normal.x * frame.gap, y1 + normal.y * frame.gap);
          context.stroke();
          context.strokeStyle = "rgba(190, 190, 190, 0.6)";
          context.beginPath();
          context.moveTo(-normal.x * frame.gap, y0 - normal.y * frame.gap);
          context.lineTo(width - normal.x * frame.gap, y1 - normal.y * frame.gap);
          context.stroke();
          context.restore();
        }

        const pivotX = width + blade * 0.04 + frame.slide * blade * 0.5;
        const pivotY = CUT_LEFT * height + ((CUT_RIGHT - CUT_LEFT) * height * pivotX) / width;
        drawBarberShears(context, {
          x: bleedLeft + pivotX,
          y: bleedY + pivotY,
          angle,
          open: frame.open,
          length: blade,
          alpha: frame.alpha,
          lite: mobile,
        });
      }

      if (elapsed >= DURATION) {
        playingRef.current = false;
        gapRef.current = 0;
        setSplit(false);
        setPlaying(false);
        return;
      }

      const wantSplit = frame.gap > 0.8;
      setSplit((current) => (current === wantSplit ? current : wantSplit));
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const shift = `translate(${normalRef.current.x * gapRef.current}px, ${normalRef.current.y * gapRef.current}px)`;
  const opposite = `translate(${-normalRef.current.x * gapRef.current}px, ${-normalRef.current.y * gapRef.current}px)`;
  const copy = withoutEntrance(children);

  return (
    <div ref={boxRef} className="relative">
      <div style={split ? { opacity: 0 } : undefined}>{children}</div>
      {split && (
        <>
          <div
            ref={bottomRef}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: LOWER_CLIP, transform: opposite }}
          >
            {copy}
          </div>
          <div
            ref={topRef}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ clipPath: UPPER_CLIP, transform: shift }}
          >
            {copy}
          </div>
        </>
      )}
      {playing && (
        <canvas ref={canvasRef} className="pointer-events-none absolute z-20 overflow-visible" aria-hidden />
      )}
    </div>
  );
};

export default HeadlineCut;
