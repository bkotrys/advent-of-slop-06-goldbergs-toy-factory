const fullCircle = 2 * Math.PI;
const centerY = 51;
const clampPressure = (psi: number) => (Number.isFinite(psi) ? Math.max(0, Math.min(100, psi)) : 0);
const angle = (psi: number) => ((142 + psi * 2.56) * Math.PI) / 180;

function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string | CanvasGradient,
) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, fullCircle);
  ctx.fillStyle = fill;
  ctx.fill();
}

function paintFace(ctx: CanvasRenderingContext2D, low: number, high: number) {
  const brass = ctx.createLinearGradient(16, 3, 84, 97);
  brass.addColorStop(0, '#7c5428');
  brass.addColorStop(0.18, '#f2d593');
  brass.addColorStop(0.38, '#b58c4e');
  brass.addColorStop(0.55, '#836236');
  brass.addColorStop(0.78, '#e4bd76');
  brass.addColorStop(1, '#72502b');
  circle(ctx, 50, 50.8, 48.9, '#413c31');
  circle(ctx, 50, 49.9, 48.1, brass);
  circle(ctx, 50, 50, 44.6, '#766044');
  circle(ctx, 50, 50, 43.8, '#deb87a');
  circle(ctx, 50, 50.3, 42.6, '#4f4a38');

  const enamel = ctx.createRadialGradient(56, 66, 3, 47, 48, 44);
  enamel.addColorStop(0, '#fff4cf');
  enamel.addColorStop(0.76, '#f0e3bb');
  enamel.addColorStop(1, '#bdaa83');
  circle(ctx, 50, 50.5, 41.7, enamel);

  function band(from: number, to: number, r: number, width: number, color: string) {
    if (to <= from) return;
    ctx.beginPath();
    ctx.arc(50, centerY, r, angle(from), angle(to));
    ctx.lineCap = 'butt';
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  band(0, 100, 37.8, 3.6, '#d1c49f');
  band(low, high, 37.8, 4.3, '#51835a');
  band(95, 100, 39.2, 2.3, '#a23b2b');

  ctx.strokeStyle = '#393a30';
  ctx.fillStyle = '#30332a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 8.2px Arial, sans-serif';
  for (let psi = 0; psi <= 100; psi += 2) {
    const a = angle(psi),
      cos = Math.cos(a),
      sin = Math.sin(a);
    const major = psi % 20 === 0;
    const half = psi % 10 === 0;
    const inner = major ? 30.9 : half ? 33 : 35;
    ctx.beginPath();
    ctx.moveTo(50 + inner * cos, centerY + inner * sin);
    ctx.lineTo(50 + 37.8 * cos, centerY + 37.8 * sin);
    ctx.lineWidth = major ? 1.4 : half ? 1.1 : 0.7;
    ctx.stroke();
    if (major) ctx.fillText(String(psi), 50 + 24.7 * cos, centerY + 24.7 * sin + 0.4);
  }

  ctx.fillStyle = '#575743';
  ctx.font = 'bold 6.5px Arial, sans-serif';
  ctx.fillText('PSI', 50, 70.8);
  ctx.strokeStyle = '#a99a75';
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(35, 77);
  ctx.lineTo(65, 77);
  ctx.stroke();

  // Two slotted brass screws sit in the bezel, outside the graduated face.
  for (const x of [4.2, 95.8]) {
    circle(ctx, x, 50, 1.65, '#634b31');
    circle(ctx, x, 49.8, 1.25, '#d0b27b');
    ctx.strokeStyle = '#715635';
    ctx.beginPath();
    ctx.moveTo(x - 0.7, 50.5);
    ctx.lineTo(x + 0.7, 49.1);
    ctx.stroke();
  }
}

export function createGauge(canvas: HTMLCanvasElement): {
  draw(psi: number, min: number, max: number): void;
} {
  const ctx = canvas.getContext('2d');
  const face = document.createElement('canvas');
  const faceContext = face.getContext('2d');
  let cachedMin = NaN,
    cachedMax = NaN,
    lastPressure = NaN;

  return {
    draw(psi, min, max) {
      if (!ctx || !faceContext) return;
      const pressure = clampPressure(psi);
      const low = clampPressure(min),
        high = clampPressure(max);
      // The CSS dial ranges from 75 to 105 px. A fixed design surface also survives hidden panels.
      const size = Math.round(112 * Math.min(3, window.devicePixelRatio || 1));
      const repaintFace = face.width !== size || cachedMin !== low || cachedMax !== high;
      if (!repaintFace && pressure === lastPressure) return;
      if (repaintFace) {
        face.width = face.height = size;
        faceContext.setTransform(size / 100, 0, 0, size / 100, 0, 0);
        paintFace(faceContext, low, high);
        cachedMin = low;
        cachedMax = high;
      }
      if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
      ctx.setTransform(size / 100, 0, 0, size / 100, 0, 0);
      ctx.clearRect(0, 0, 100, 100);
      ctx.drawImage(face, 0, 0, 100, 100);
      ctx.save();
      ctx.translate(50, centerY);
      ctx.rotate(angle(pressure));
      ctx.beginPath();
      ctx.moveTo(-8, -1.8);
      ctx.lineTo(2, -1.4);
      ctx.lineTo(35.8, 0);
      ctx.lineTo(2, 1.55);
      ctx.lineTo(-8, 1.8);
      ctx.closePath();
      ctx.fillStyle = '#882e24';
      ctx.shadowColor = '#42362266';
      ctx.shadowBlur = size * 0.011;
      ctx.shadowOffsetY = size * 0.009;
      ctx.fill();
      ctx.restore();

      const hub = ctx.createLinearGradient(47, 47, 52, 55);
      hub.addColorStop(0, '#e8cf97');
      hub.addColorStop(0.48, '#ac8957');
      hub.addColorStop(1, '#715233');
      circle(ctx, 50, centerY, 3.65, '#52432c');
      circle(ctx, 50, centerY - 0.2, 2.8, hub);
      circle(ctx, 50, centerY, 0.9, '#544634');
      lastPressure = pressure;
    },
  };
}
