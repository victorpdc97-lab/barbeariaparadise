import { cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { drawBarberShears, loadShearImage, SHEAR_BLADE, SHEAR_HANDLE } from "@/components/home/barberShears";

/** Left end of the cut sits lower; the right end sits higher, so the handles rise off the type. */
const CUT_LEFT = 0.7;
const CUT_RIGHT = 0.32;
const DURATION = 4.4;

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
  const peak = mobile ? 18 : 28;
  const alpha = smoothstep(0.05, 0.35, time) * (1 - smoothstep(2.85, 3.45, time));
  const slide = (1 - smoothstep(0.05, 0.7, time)) * 0.16 + smoothstep(2.85, 3.45, time) * 0.2;
  const close = smoothstep(0.7, 1.7, time);
  const open = 0.2 * (1 - close) + 0.015 * close;
  const bite = smoothstep(0.35, 1, close);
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
    loadShearImage();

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
    const shear = loadShearImage();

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

        const total = mobile ? Math.min(156, width * 0.5) : Math.min(236, width * 0.46);
        const scale = total / (SHEAR_BLADE + SHEAR_HANDLE);
        const blade = SHEAR_BLADE * scale;
        const bleed = total * 1.05;
        const cssW = width + bleed * 2;
        const cssH = height + bleed * 2;
        const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
        const nextW = Math.round(cssW * dpr);
        const nextH = Math.round(cssH * dpr);
        if (canvas.width !== nextW || canvas.height !== nextH) {
          canvas.width = nextW;
          canvas.height = nextH;
        }
        canvas.style.left = `${-bleed}px`;
        canvas.style.top = `${-bleed}px`;
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, cssW, cssH);

        const along = width * (mobile ? 0.62 : 0.9) + frame.slide * blade * 0.22;
        let pivotX = along;
        let pivotY = CUT_LEFT * height + ((CUT_RIGHT - CUT_LEFT) * height * pivotX) / width;
        const handle = SHEAR_HANDLE * scale;
        const handleX = Math.cos(angle);
        const handleY = Math.sin(angle);
        const ringReach = handle * 0.95;
        const ringRadius = handle * 0.36;
        const screenX = rect.left + pivotX;
        const screenY = rect.top + pivotY;
        const ringRight = screenX + handleX * ringReach + ringRadius;
        const ringLeft = screenX + handleX * ringReach - ringRadius;
        const ringTop = screenY + handleY * ringReach - ringRadius;
        const tipX = screenX - handleX * blade;
        const margin = 14;
        if (ringRight > window.innerWidth - margin) pivotX -= ringRight - (window.innerWidth - margin);
        if (ringLeft < margin) pivotX += margin - ringLeft;
        if (tipX < margin) pivotX += margin - tipX;
        if (ringTop < margin) pivotY += margin - ringTop;
        pivotY = Math.min(height * 0.9, Math.max(height * 0.12, pivotY));

        drawBarberShears(context, {
          x: bleed + pivotX,
          y: bleed + pivotY,
          angle,
          open: frame.open,
          scale,
          alpha: shear.complete ? frame.alpha : 0,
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
