export interface ShearsPose {
  x: number;
  y: number;
  /** Angle of the closed blades, radians, canvas clockwise. */
  angle: number;
  /** How far each blade sits off the cut, radians. */
  open: number;
  length: number;
  alpha: number;
  lite: boolean;
}

function bladePath(ctx: CanvasRenderingContext2D, length: number, width: number) {
  const tip = -length;
  ctx.beginPath();
  ctx.moveTo(tip, 0.6);
  ctx.bezierCurveTo(tip + length * 0.08, -0.4, -length * 0.18, -0.2, -length * 0.07, 0.2);
  ctx.quadraticCurveTo(-length * 0.015, width * 0.22, length * 0.012, width * 0.48);
  ctx.lineTo(length * 0.02, width * 0.92);
  ctx.bezierCurveTo(
    -length * 0.04,
    width * 1.05,
    -length * 0.42,
    width * 0.7,
    -length * 0.84,
    width * 0.22,
  );
  ctx.quadraticCurveTo(tip - length * 0.012, width * 0.06, tip, 0.6);
  ctx.closePath();
}

function fillBlade(ctx: CanvasRenderingContext2D, length: number, width: number) {
  bladePath(ctx, length, width);
  const face = ctx.createLinearGradient(0, -1, 0, width);
  face.addColorStop(0, "#f7f7f7");
  face.addColorStop(0.07, "#d6d6d6");
  face.addColorStop(0.16, "#f7f7f7");
  face.addColorStop(0.34, "#9a9a9a");
  face.addColorStop(0.5, "#e0e0e0");
  face.addColorStop(0.68, "#6e6e6e");
  face.addColorStop(0.84, "#c6c6c6");
  face.addColorStop(1, "#8c8c8c");
  ctx.fillStyle = face;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const grind = ctx.createLinearGradient(0, 0, 0, width * 0.42);
  grind.addColorStop(0, "rgba(255, 255, 255, 0.6)");
  grind.addColorStop(0.35, "rgba(128, 128, 128, 0.05)");
  grind.addColorStop(1, "rgba(40, 40, 40, 0)");
  ctx.fillStyle = grind;
  ctx.fillRect(-length, -4, length + 20, width);

  const streak = ctx.createLinearGradient(-length, 0, -length * 0.2, 0);
  streak.addColorStop(0, "rgba(255,255,255,0)");
  streak.addColorStop(0.42, "rgba(255, 255, 255, 0.5)");
  streak.addColorStop(0.58, "rgba(255,255,255,0)");
  ctx.fillStyle = streak;
  ctx.fillRect(-length, width * 0.18, length * 0.75, width * 0.22);

  const cool = ctx.createLinearGradient(-length * 0.2, 0, length * 0.05, width);
  cool.addColorStop(0, "rgba(255, 255, 255, 0.34)");
  cool.addColorStop(0.55, "rgba(170, 170, 170, 0)");
  cool.addColorStop(1, "rgba(20, 20, 20, 0.2)");
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = cool;
  ctx.fillRect(-length - 8, -8, length + 40, width + 16);
  ctx.restore();
}

function strokeBladeEdges(ctx: CanvasRenderingContext2D, length: number, width: number) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-length, 0.6);
  ctx.bezierCurveTo(-length + length * 0.08, -0.4, -length * 0.18, -0.2, -length * 0.07, 0.2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.lineWidth = Math.max(0.8, width * 0.035);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-length * 0.84, width * 0.22);
  ctx.bezierCurveTo(-length * 0.42, width * 0.7, -length * 0.04, width * 1.05, length * 0.02, width * 0.92);
  ctx.strokeStyle = "rgba(28, 28, 28, 0.55)";
  ctx.lineWidth = Math.max(1, width * 0.045);
  ctx.stroke();
}

function drawBow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  thickness: number,
  tilt: number,
) {
  const gradient = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
  gradient.addColorStop(0, "#f4f4f4");
  gradient.addColorStop(0.35, "#b8b8b8");
  gradient.addColorStop(0.55, "#6a6a6a");
  gradient.addColorStop(0.78, "#e8e8e8");
  gradient.addColorStop(1, "#8f8f8f");

  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
  ctx.lineWidth = thickness;
  ctx.strokeStyle = gradient;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(x - rx * 0.08, y - ry * 0.12, rx * 0.72, ry * 0.72, tilt, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = Math.max(0.7, thickness * 0.14);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(1, rx - thickness * 0.55), Math.max(1, ry - thickness * 0.55), tilt, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(24, 24, 24, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHandle(ctx: CanvasRenderingContext2D, length: number, side: 1 | -1) {
  const bowX = length * 0.5;
  const bowY = side * length * 0.085;
  const rx = length * (side > 0 ? 0.078 : 0.064);
  const ry = length * (side > 0 ? 0.112 : 0.092);
  const thickness = length * 0.034;
  const tilt = side * 0.35;

  ctx.beginPath();
  ctx.moveTo(length * 0.02, side * length * 0.012);
  ctx.quadraticCurveTo(length * 0.16, side * length * 0.09, bowX - rx * 0.2, bowY);
  ctx.lineWidth = thickness * 1.15;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#b0b0b0";
  ctx.stroke();

  const shank = ctx.createLinearGradient(0, side * 4, bowX, bowY);
  shank.addColorStop(0, "#d6d6d6");
  shank.addColorStop(0.5, "#f2f2f2");
  shank.addColorStop(1, "#8c8c8c");
  ctx.strokeStyle = shank;
  ctx.lineWidth = thickness * 0.72;
  ctx.stroke();

  drawBow(ctx, bowX, bowY, rx, ry, thickness, tilt);

  if (side < 0) {
    ctx.beginPath();
    ctx.moveTo(bowX + rx * 0.8, bowY + ry * 0.15);
    ctx.quadraticCurveTo(bowX + rx * 1.7, bowY + ry * 0.1, bowX + rx * 2.05, bowY - ry * 0.55);
    ctx.lineWidth = thickness * 0.55;
    ctx.strokeStyle = "#c6c6c6";
    ctx.stroke();
  }
}

function drawScrew(ctx: CanvasRenderingContext2D, radius: number) {
  const cap = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, radius * 0.1, 0, 0, radius);
  cap.addColorStop(0, "#ffffff");
  cap.addColorStop(0.45, "#d6d6d6");
  cap.addColorStop(1, "#6c6c6c");
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = cap;
  ctx.fill();
  ctx.lineWidth = Math.max(0.6, radius * 0.08);
  ctx.strokeStyle = "rgba(32, 32, 32, 0.45)";
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-radius * 0.62, radius * 0.08);
  ctx.lineTo(radius * 0.62, -radius * 0.08);
  ctx.strokeStyle = "#3a3a3a";
  ctx.lineWidth = Math.max(0.8, radius * 0.16);
  ctx.lineCap = "round";
  ctx.stroke();
}

function drawHalf(ctx: CanvasRenderingContext2D, pose: ShearsPose, side: 1 | -1, shadow: boolean) {
  const width = pose.length * 0.058;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle + side * pose.open);
  if (shadow) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    bladePath(ctx, pose.length, width);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(1.4, 2.2);
  ctx.fillStyle = "#2c2c2c";
  bladePath(ctx, pose.length, width);
  ctx.fill();
  ctx.restore();

  fillBlade(ctx, pose.length, width);
  strokeBladeEdges(ctx, pose.length, width);
  drawHandle(ctx, pose.length, side);
  ctx.restore();
}

export function drawBarberShears(ctx: CanvasRenderingContext2D, pose: ShearsPose) {
  if (pose.alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = pose.alpha;

  ctx.save();
  ctx.translate(pose.lite ? 5 : 8, pose.lite ? 9 : 14);
  drawHalf(ctx, pose, 1, true);
  drawHalf(ctx, pose, -1, true);
  ctx.restore();

  drawHalf(ctx, pose, 1, false);
  drawHalf(ctx, pose, -1, false);

  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  drawScrew(ctx, Math.max(3.5, pose.length * 0.018));
  ctx.restore();

  ctx.restore();
}
