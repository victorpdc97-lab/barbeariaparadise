import fingerUrl from "@/assets/barber-shear-finger.png";
import thumbUrl from "@/assets/barber-shear-thumb.png";

/** Photographed barber-shear halves. Distances are sprite pixels from the pivot. */
export const FINGER = { pivotX: 935, pivotY: 635, blade: 615, handle: 590 };
export const THUMB = { pivotX: 934, pivotY: 637, blade: 610, handle: 503 };

const images: { finger: HTMLImageElement | null; thumb: HTMLImageElement | null } = {
  finger: null,
  thumb: null,
};

export function loadShearImages() {
  if (!images.finger) {
    images.finger = new Image();
    images.finger.src = fingerUrl;
  }
  if (!images.thumb) {
    images.thumb = new Image();
    images.thumb.src = thumbUrl;
  }
  return images;
}

export function shearsReady() {
  return Boolean(
    images.finger?.complete &&
      images.finger.naturalWidth > 0 &&
      images.thumb?.complete &&
      images.thumb.naturalWidth > 0,
  );
}

export interface ShearsPose {
  x: number;
  y: number;
  /** Closed-blade angle. Negative pi/2 points the tips down and the rings up. */
  angle: number;
  open: number;
  /** On-screen blade length. Each photo is scaled so its blade matches. */
  bladeLength: number;
  alpha: number;
}

function drawHalf(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  pivotX: number,
  pivotY: number,
  pose: ShearsPose,
  rotation: number,
  blade: number,
  shadow: boolean,
) {
  const scale = pose.bladeLength / blade;
  ctx.save();
  ctx.translate(pose.x + (shadow ? 5 : 0), pose.y + (shadow ? 9 : 0));
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.globalAlpha = shadow ? pose.alpha * 0.42 : pose.alpha;
  if (shadow) ctx.filter = "brightness(0)";
  else ctx.filter = "brightness(1.28) contrast(1.12)";
  ctx.drawImage(image, -pivotX, -pivotY);
  ctx.restore();
}

function drawScrew(ctx: CanvasRenderingContext2D, pose: ShearsPose) {
  const radius = Math.max(3.2, pose.bladeLength * 0.045);
  ctx.save();
  ctx.globalAlpha = pose.alpha;
  ctx.translate(pose.x, pose.y);
  const cap = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, radius * 0.15, 0, 0, radius);
  cap.addColorStop(0, "#f4f4f4");
  cap.addColorStop(0.55, "#bdbdbd");
  cap.addColorStop(1, "#4a4a4a");
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = cap;
  ctx.fill();
  ctx.strokeStyle = "#2c2c2c";
  ctx.lineWidth = Math.max(0.6, radius * 0.16);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-radius * 0.55, radius * 0.08);
  ctx.lineTo(radius * 0.55, -radius * 0.08);
  ctx.stroke();
  ctx.restore();
}

export function drawBarberShears(ctx: CanvasRenderingContext2D, pose: ShearsPose) {
  if (!shearsReady() || pose.alpha <= 0.01) return;
  const finger = images.finger;
  const thumb = images.thumb;
  if (!finger || !thumb) return;

  const lower = pose.angle + pose.open;
  const upper = pose.angle - pose.open;
  drawHalf(ctx, thumb, THUMB.pivotX, THUMB.pivotY, pose, lower, THUMB.blade, true);
  drawHalf(ctx, finger, FINGER.pivotX, FINGER.pivotY, pose, upper, FINGER.blade, true);
  drawHalf(ctx, thumb, THUMB.pivotX, THUMB.pivotY, pose, lower, THUMB.blade, false);
  drawHalf(ctx, finger, FINGER.pivotX, FINGER.pivotY, pose, upper, FINGER.blade, false);
  drawScrew(ctx, pose);
}
