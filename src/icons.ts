type Icon = { fill?: string; line?: string };

const speaker = 'M2 9H6L12 4V20L6 15H2Z';

const icons: Record<string, Icon> = {
  factory: {
    fill: 'M2 21V11L8 7V11L14 7V10L16 9L16.6 3H20.5L21.7 21Z M5 14V17H8V14Z M10.5 14V17H13.5V14Z M16 14V17H19V14Z',
  },
  duck: {
    fill: 'M2 11.5Q4.5 13.2 7 12.1Q9.6 11.4 11.6 12.2Q9 8.7 11.5 5.6Q14 2.4 17.4 4.4Q19.2 5.5 19.5 7.8L23 8.8Q22.5 10.8 19 11.1Q18.7 12.4 18.1 13Q20 14.3 19.2 16.8Q17.8 21 10.6 21Q3.2 21 2.1 15.2Q1.8 13.8 2 11.5Z M16.35 6.4a.95 .95 0 1 0 0 1.9a.95 .95 0 1 0 0-1.9Z M5.7 14.8Q9 17.9 13.6 14.7Q11.8 20.7 5.7 14.8Z',
  },
  orbit: {
    fill: 'M11 2.5L16 5.5L11 8.6Z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5Z',
    line: 'M12.6 5.6C7.4 5 2.5 8.2 2.5 12.4S7.4 19 12 19S21.5 16.1 21.5 12.4Q21.5 9.5 18.9 7.8',
  },
  sound: { fill: speaker, line: 'M15.2 8.5Q18.3 12 15.2 15.5 M18.4 5.4Q25 12 18.4 18.6' },
  mute: { fill: speaker, line: 'M16 9L22 15 M22 9L16 15' },
  frame: {
    line: 'M3 8V3H8 M16 3H21V8 M21 16V21H16 M8 21H3V16',
    fill: 'M12 7.4L16 9.6V14.4L12 16.6L8 14.4V9.6Z',
  },
  play: { fill: 'M6 3L21 12L6 21Z' },
  pause: { fill: 'M5 3H10V21H5Z M14 3H19V21H14Z' },
  reset: { fill: 'M2.3 3L8.9 9.3H2.3Z', line: 'M4.8 7.4A8.3 8.3 0 1 1 4.2 16' },
  feeder: {
    fill: 'M3 5.7H20L14 13.1V15.5H10V13.1Z M5.2 2.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0 M13.4 3.4a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0',
    line: 'M4 15.4L20.7 19.4 M6 16V21 M18.8 19V21',
  },
  wheel: {
    line: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 3V21 M4.2 7.5L19.8 16.5 M4.2 16.5L19.8 7.5',
    fill: 'M12 8.9a3.1 3.1 0 1 0 0 6.2a3.1 3.1 0 1 0 0-6.2Z',
  },
  press: {
    fill: 'M3 20V3H20V7H6V18H21V21H3Z M11.8 7H15.6V11.5H17V14H10V11.5H11.8Z M10 16H17V18H10Z',
  },
};

export function drawIcon(canvas: HTMLCanvasElement, kind: string): void {
  const box = canvas.getBoundingClientRect();
  const size = Math.max(96, Math.ceil(Math.max(box.width, box.height) * window.devicePixelRatio));
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const icon = icons[kind];
  if (!context || !icon) return;

  context.scale(size / 24, size / 24);
  context.strokeStyle = context.fillStyle = getComputedStyle(canvas).color;
  context.lineWidth = 1.85;
  context.lineCap = context.lineJoin = 'round';
  if (icon.fill) context.fill(new Path2D(icon.fill), 'evenodd');
  if (icon.line) context.stroke(new Path2D(icon.line));
}
