import shearUrl from "@/assets/barber-shear-half.png";

/** Pivot of the photographed blade, in sprite pixels. */
export const SHEAR_PIVOT = { x: 616, y: 366 };
/** Blade length and handle length in the same sprite, used to scale the photo. */
export const SHEAR_BLADE = 536;
export const SHEAR_HANDLE = 461;

let shearImage: HTMLImageElement | null = null;

export function loadShearImage() {
  if (!shearImage) {
    shearImage = new Image();
    shearImage.src = shearUrl;
  }
  return shearImage;
}

export interface ShearsPose {
  x: number;
  y: number;
  /** Canvas rotation of the closed blades. The tip points along this angle. */
  angle: number;
  /** How far each blade sits off the cut, in radians. */
  open: number;
  scale: number;
  alpha: number;
}

function drawHalf(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  pose: ShearsPose,
  rotation: number,
  side: 1 | -1,
  shadow: boolean,
) {
  const shift = 8 * side;
  ctx.save();
  ctx.translate(
    pose.x - Math.sin(pose.angle) * shift + (shadow ? 4 : 0),
    pose.y + Math.cos(pose.angle) * shift + (shadow ? 7 : 0),
  );
  ctx.rotate(rotation);
  ctx.scale(pose.scale, pose.scale);
  ctx.globalAlpha = shadow ? pose.alpha * 0.38 : pose.alpha;
  if (shadow) ctx.filter = "brightness(0)";
  ctx.drawImage(image, -SHEAR_PIVOT.x, -SHEAR_PIVOT.y);
  ctx.restore();
}

function drawScrew(ctx: CanvasRenderingContext2D, pose: ShearsPose) {
  const radius = Math.max(3.4, 22 * pose.scale);
  ctx.save();
  ctx.globalAlpha = pose.alpha;
  ctx.translate(pose.x, pose.y);
  const cap = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.1, 0, 0, radius);
  cap.addColorStop(0, "#ffffff");
  cap.addColorStop(0.5, "#cfcfcf");
  cap.addColorStop(1, "#5e5e5e");
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = cap;
  ctx.fill();
  ctx.strokeStyle = "#2a2a2a";
  ctx.lineWidth = Math.max(0.7, radius * 0.14);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-radius * 0.58, radius * 0.06);
  ctx.lineTo(radius * 0.58, -radius * 0.06);
  ctx.stroke();
  ctx.restore();
}

export function drawBarberShears(ctx: CanvasRenderingContext2D, pose: ShearsPose) {
  const image = shearImage;
  if (!image || !image.complete || image.naturalWidth === 0 || pose.alpha <= 0.01) return;

  const lower = pose.angle + pose.open;
  const upper = pose.angle - pose.open;
  drawHalf(ctx, image, pose, lower, 1, true);
  drawHalf(ctx, image, pose, upper, -1, true);
  drawHalf(ctx, image, pose, lower, 1, false);
  drawHalf(ctx, image, pose, upper, -1, false);
  drawScrew(ctx, pose);
}
