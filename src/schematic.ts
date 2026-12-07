import { orders, type Fault, type Route, type ToyKind } from './orders';

const tau = Math.PI * 2;
const ink = '#35392e';
const brass = '#d6b377';
const enamel = '#91a9a0';
const paper = '#dfcc9e';
const vermilion = '#c96950';

function fraction(t: number, start: number, end: number) {
  return Math.min(1, Math.max(0, (t - start) / (end - start)));
}

function ease(t: number, start: number, end: number) {
  const f = fraction(t, start, end);
  return f * f * (3 - 2 * f);
}

const stations = [
  { x: 134, y: 136, width: 270 },
  { x: 332, y: 154, width: 234 },
  { x: 489, y: 145, width: 195 },
  { x: 624, y: 174, width: 165 },
];

export function createSchematic(canvas: HTMLCanvasElement, onPick: (station: number | 'duck') => void) {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('The schematic needs a 2D canvas.');
  const ctx = c;
  const shapes = new Map<string, Path2D>();
  let selected: number | null = null;
  let toy: ToyKind = 'duck';
  let route: Route = 'spiral',
    engaged: Route = route;
  let fault: Fault = 'none';
  let pressure = 0;
  let zoom = 1,
    pigment = '#f4b32c',
    squeakedAt = -2;
  let lastTime = -1,
    lastClock = 0;
  let originX = 0,
    originY = 0,
    scale = 1,
    toyX = 620,
    toyY = 188,
    scaleX = 1,
    scaleY = 1;

  function draw(shape: string | Path2D, fill?: string, weight = 1.8) {
    let path = typeof shape === 'string' ? shapes.get(shape) : shape;
    if (!path && typeof shape === 'string') {
      path = new Path2D(shape);
      shapes.set(shape, path);
    }
    if (!path) return;
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight;
    ctx.stroke(path);
  }
  function circle(x: number, y: number, radius: number, fill: string, weight = 1.6) {
    const p = new Path2D();
    p.arc(x, y, radius, 0, tau);
    draw(p, fill, weight);
  }
  function rivet(x: number, y: number) {
    circle(x, y, 1.8, brass, 1);
  }
  function wheel(x: number, y: number, r: number, angle: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    circle(0, 0, r, vermilion);
    circle(0, 0, r - 5, paper);
    const spokes = new Path2D();
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      spokes.moveTo(0, 0);
      spokes.lineTo(Math.cos(a) * (r - 5), Math.sin(a) * (r - 5));
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.8;
    ctx.stroke(spokes);
    ctx.strokeStyle = vermilion;
    ctx.lineWidth = 2.4;
    ctx.stroke(spokes);
    circle(0, 0, r * 0.2, brass);
    circle(0, 0, r * 0.075, ink);
    ctx.restore();
  }

  function branchPoint(route: Route, u: number): [number, number] {
    const radius = Math.sin(Math.PI * u),
      turn = tau * 2.4 * u;
    return route === 'spiral'
      ? [128 + 130 * u + 17 * radius * Math.sin(turn), 143 + 31 * u - radius * (17 - 11 * Math.cos(turn))]
      : [128 + 130 * u, 143 + 31 * u + radius * 14];
  }
  function rail(selected: Route) {
    const track = new Path2D();
    for (let n = 0; n <= 100; n++) {
      const [x, y] = branchPoint(selected, n / 100);
      if (n === 0) track.moveTo(x, y + 6.5);
      else track.lineTo(x, y + 6.5);
    }
    return track;
  }
  const tracks = { spiral: rail('spiral'), bypass: rail('bypass') };

  function feeder(t: number) {
    draw('M86 98h8v107h-8z M164 98h8v107h-8z', enamel);
    draw('M86 111l86 76 M172 111l-86 76', undefined, 1);
    draw('M77 202h26v6H77z M156 202h25v6h-25z', brass);
    draw('M69 66h119l-4 12-47 45v15h-18v-15L73 78z', brass);
    draw('M72 74q57 7 113 0 M85 84q45 4 86 0 M102 99l20 19', undefined, 1);
    draw('M67 63q60-11 122 0v7q-62 8-122 0z', '#ead3a5');
    draw('M69 65q61 6 118 0', undefined, 1);
    draw('M115 132h26v8h-26z', enamel);
    draw('M127 149l-7 56h-5l7-56 M225 180v26h-5v-28', enamel);
    const active = t > 3.56 ? route : engaged;
    for (const side of [active === 'spiral' ? 'bypass' : 'spiral', active] as const) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = ink;
      ctx.stroke(tracks[side]);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = side === active ? '#d99946' : '#8d8f77';
      ctx.stroke(tracks[side]);
    }
    ctx.save();
    ctx.translate(129, 150);
    ctx.rotate(active === 'bypass' ? 0.64 : -0.46);
    draw('M0 0h18', undefined, 3);
    circle(18, 0, 2.9, vermilion);
    ctx.restore();
    rivet(129, 150);
    // The bypass holds the ball at its latch while the spiral keeps rolling.
    const roll =
      engaged === 'spiral' ? fraction(t, 1.03, 3.2) : 0.64 * ease(t, 1.03, 1.96) + 0.36 * ease(t, 2.46, 3.2);
    if (t < 3.42) {
      const [x, railY] = branchPoint(engaged, roll);
      const y = t < 1.03 ? 57 + 86 * ease(t, 0, 1.03) : railY + 16 * ease(t, 3.2, 3.42);
      circle(x, y, 6.4, vermilion);
      ctx.fillStyle = '#f4d3b7';
      ctx.beginPath();
      ctx.arc(x - 2.1, y - 2.4, 1.6, 0, tau);
      ctx.fill();
    }
  }

  function transmission(t: number) {
    draw('M251 183h67v8h-67z M257 191h5v15h-5z M305 191h5v15h-5z', enamel);
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(260 + i * 11, 183);
      ctx.rotate(1.15 * ease(t, 3.2 + 0.14 * i, 3.48 + 0.14 * i));
      draw('M-2 0v-23h5V0z', i === 4 ? brass : '#eee3c5', 1.3);
      draw('M-1 -11h3', undefined, 1);
      ctx.restore();
    }
    draw('M313 204l18-59h10l29 59z M311 203h64v6h-64z', enamel);
    const angle = 2.2 * tau * ease(t, 3.86, 7.18);
    wheel(341, 146, 38, angle);
    wheel(393, 162, 15, -angle * 2.5);
    draw('M382 203l7-43h8l13 43z', enamel);
    const crank = 13,
      pinX = 393 + Math.cos(-angle * 2.5) * crank,
      pinY = 162 + Math.sin(-angle * 2.5) * crank;
    const rod = new Path2D();
    rod.moveTo(pinX, pinY);
    rod.lineTo(447 + (pinX - 393) * 0.25, 162);
    draw(rod, undefined, 5);
    rivet(pinX, pinY);
  }

  function press(t: number) {
    draw('M437 202V95q0-13 13-13h61q14 0 14 14v12h-26V99h-39v103z', enamel, 2.4);
    draw('M442 196V98q0-10 12-10h50 M466 87h29', undefined, 1);
    draw('M430 202h41v7h-41z', brass);
    // Mechanical Bourdon dial, with the current work order's acceptable pressure marked in green.
    const gx = 466,
      gy = 70,
      radius = 19;
    draw('M463 87h6v8h-6z', brass);
    circle(gx, gy, radius, brass);
    circle(gx, gy, radius - 2, '#f4dfad', 1);
    const angle = (value: number) => Math.PI * (0.78 + (1.44 * value) / 100);
    const order = orders.find((o) => o.kind === toy)!;
    ctx.beginPath();
    ctx.arc(gx, gy, radius - 5, angle(order.min), angle(order.max));
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#59856e';
    ctx.stroke();
    for (let i = 0; i <= 100; i += 10) {
      const a = angle(i);
      ctx.beginPath();
      ctx.moveTo(gx + 13 * Math.cos(a), gy + 13 * Math.sin(a));
      ctx.lineTo(gx + 15 * Math.cos(a), gy + 15 * Math.sin(a));
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    const needle = angle(pressure);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 13 * Math.cos(needle), gy + 13 * Math.sin(needle));
    ctx.strokeStyle = '#a34229';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    circle(gx, gy, 1.8, ink, 0.8);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = 'bold 5.4px monospace';
    ctx.fillText(Math.round(pressure) + ' PSI', gx, gy + 10);

    const stroke =
      29 * (ease(t, 6.23, 6.87) - ease(t, 7.12, 7.58)) + 21 * (ease(t, 7.6, 7.86) - ease(t, 7.94, 8.23));
    const spring = new Path2D();
    spring.moveTo(505, 108);
    for (let i = 1; i <= 11; i++) spring.lineTo(i % 2 ? 518 : 505, 108 + ((13 + stroke) * i) / 11);
    draw(spring, undefined, 2.5);
    ctx.save();
    ctx.translate(0, stroke);
    draw('M501 121h22v9h-22z M507 130h10v13h-10z M489 143h47v8h-47z', brass);
    ctx.restore();
    draw('M477 188h188a7 7 0 0 1 0 14H477a7 7 0 0 1 0-14z', '#c8cec0');
    for (let x = 478; x < 668; x += 12) {
      const offset = 9 * ease(t, 8.35, 10.62);
      circle(x + offset, 195, 2.5, brass, 1.15);
    }
    draw('M482 203h8v5h-8z M650 203h8v5h-8z', enamel);
  }

  function duck() {
    draw('M-28-28q9 8 21 8-2-7 1-16 4-13 16-13 15 0 16 14 1 11-9 15 3 16-18 19-24 2-29-27z', pigment);
    draw('M22-33q7 3 13 0-4 9-14 8z', '#dc8550');
    draw('M-18-19q11 3 18-2-2 11-14 11', undefined, 1.3);
    circle(17, -37, 1.9, ink, 1);
  }

  function robot(clock: number) {
    const step = Math.sin(clock * 5.6);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 7, -15);
      ctx.rotate(side * 0.24 * step);
      draw('M-3 0h6v11h3v3h-11v-3h2z', enamel, 1.5);
      rivet(0, 6);
      ctx.restore();
    }
    draw('M-12-38h26v23h-26z', pigment);
    draw('M-4-33l4 3 4-3 M0-30v9', undefined, 1.2);
    draw('M-10-39v-15h21v15z M-3-54v-4h5v4', brass, 1.4);
    draw('M-6-49h4m5 0h4 M-3-43h8', undefined, 1.6);
    circle(-13, -33, 2.6, brass);
    circle(14, -33, 2.6, brass);
    draw('M-14-31l-4 11 M15-31l6 6 5-5', undefined, 2.7);
    draw('M15-31h21l-3 2H18z', enamel, 1.2);
    draw('M21-37h7v5h-7z M28-36q5-1 2 3h-2', paper, 1);
  }

  function rocket() {
    draw('M-9-26q-11 4-13 25l13-7z M10-26q11 4 13 25l-13-7z', vermilion);
    draw('M0-61q21 17 13 47l-4 7H-9l-4-7Q-20-44 0-61z', pigment);
    draw('M0-61q7 6 10 14H-10q4-9 10-14z', vermilion, 1.4);
    circle(0, -35, 7.8, brass, 1.3);
    circle(0, -35, 5.1, '#759ca0', 1.2);
    draw('M-8-7H8l2 6h-20z', enamel, 1.4);
    draw('M-5-37l3-2', undefined, 0.9);
  }

  function product(t: number, clock: number) {
    const outgoing = t < 0.72,
      formed = outgoing ? 1 - ease(t, 0.05, 0.72) : ease(t, 7.12, 8.36);
    toyX = outgoing ? 624 : 512 + 112 * ease(t, 8.35, 10.62);
    const faultWeight = outgoing ? 1 : ease(t, 8.35, 9.69);
    const flat = fault === 'flat' ? faultWeight : 0,
      inflated = fault === 'overblown' ? faultWeight : 0;
    const squash = 0.17 * Math.sin(Math.PI * fraction(clock, squeakedAt, squeakedAt + 0.42));
    const bounce = (2.8 + 2 * Math.sin(clock * 7.4)) * inflated;
    toyY = 188 - bounce;
    scaleX = formed * (1 + 0.36 * flat + 0.34 * inflated) * (1 + squash * 0.4);
    scaleY = formed * (1 - 0.68 * flat + 0.31 * inflated) * (1 - squash);
    if (formed < 0.01) return;
    if (inflated > 0.2) {
      const coil = new Path2D();
      coil.moveTo(toyX, 188);
      for (let i = 1; i <= 8; i++) coil.lineTo(toyX + (i % 2 ? 4 : -4), 188 - (bounce * i) / 8);
      draw(coil, undefined, 1.3);
    }
    ctx.save();
    ctx.translate(toyX, toyY);
    ctx.scale(scaleX, scaleY);
    ctx.rotate(
      0.09 * inflated * Math.sin(clock * 6.2) +
        0.075 * Math.sin((t - 10.65) * 15) * Math.max(0, 1 - Math.abs(t - 10.85) * 3),
    );
    if (toy === 'robot') robot(clock);
    else if (toy === 'rocket') rocket();
    else duck();
    ctx.restore();
  }

  function render(t: number, clock: number) {
    if (t <= 1.03 || lastTime < 1.03 || t < lastTime) engaged = route;
    lastTime = t;
    lastClock = clock;
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * dpr),
      pixelHeight = Math.round(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lamplight = ctx.createRadialGradient(
      width * 0.42,
      height * 0.37,
      0,
      width * 0.47,
      height * 0.48,
      Math.max(width * 0.65, height * 0.85),
    );
    lamplight.addColorStop(0, '#f0d9a7');
    lamplight.addColorStop(0.65, '#d1b98a');
    lamplight.addColorStop(1, '#9e8866');
    ctx.fillStyle = lamplight;
    ctx.fillRect(0, 0, width, height);
    const grid = new Path2D();
    for (let i = 0; i <= width; i += 16) {
      grid.moveTo(i + 0.5, 0);
      grid.lineTo(i + 0.5, height);
    }
    for (let i = 0; i <= height; i += 16) {
      grid.moveTo(0, i + 0.5);
      grid.lineTo(width, i + 0.5);
    }
    ctx.strokeStyle = '#715c3b40';
    ctx.lineWidth = 0.55;
    ctx.stroke(grid);

    const station = selected === null ? null : stations[selected];
    scale = Math.min(width / (station?.width ?? 715), height / (station ? 197 : 276)) * zoom;
    originX = width / 2 - (station?.x ?? 355) * scale;
    originY = height / 2 - (station?.y ?? 140) * scale;
    ctx.translate(originX, originY);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    draw('M47 208h632v10H47z', '#bcad88');
    draw('M51 218h624v9H51z M64 227h18v5H64z M645 227h18v5h-18z', enamel);
    for (let x = 58; x < 675; x += 33) rivet(x, 222);
    feeder(t);
    transmission(t);
    press(t);
    product(t, clock);
  }

  canvas.addEventListener('click', (e) => {
    const box = canvas.getBoundingClientRect();
    const x = (e.clientX - box.left - originX) / scale,
      y = (e.clientY - box.top - originY) / scale;
    if (x < 48 || x > 679 || y < 47 || y > 228) return;
    if (
      scaleX > 0.2 &&
      Math.abs(x - toyX) < 35 * scaleX &&
      y > toyY - (toy === 'duck' ? 52 : 62) * scaleY &&
      y <= toyY + 1
    )
      onPick('duck');
    else onPick(x < 253 ? 0 : x < 431 ? 1 : x < 570 ? 2 : 3);
  });

  return {
    render,
    focus(index: number | null) {
      selected = index;
      zoom = 1;
      render(lastTime, lastClock);
    },
    changeZoom(factor: number) {
      zoom = Math.min(2.25, Math.max(0.75, zoom * factor));
      render(lastTime, lastClock);
    },
    setToy(kind: ToyKind) {
      toy = kind;
      render(lastTime, lastClock);
    },
    setRoute(value: Route) {
      route = value;
      render(lastTime, lastClock);
    },
    setFault(value: Fault) {
      fault = value;
      render(lastTime, lastClock);
    },
    setPressure(psi: number) {
      const reading = Math.min(100, Math.max(0, Math.round(psi)));
      if (!Number.isFinite(reading) || reading === pressure) return;
      pressure = reading;
      render(lastTime, lastClock);
    },
    setColor(hex: string) {
      pigment = hex;
      render(lastTime, lastClock);
    },
    squeak() {
      squeakedAt = lastClock;
    },
  };
}
