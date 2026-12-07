import './style.css';
import { drawIcon } from './icons';
import { bindCrank } from './crank';
import { FactoryAudio } from './audio';
import { stationMessage, inspectionTicket, squeakMessage } from './inspection';
import type { createFactory } from './scene';

function element<T extends HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing element ' + id);
  return node as T;
}
const allButtons = (selector: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
const stations = allButtons('[data-station]');
const swatches = allButtons('[data-color]');
const speeds = allButtons('[data-speed]');
const run = element<HTMLButtonElement>('run');
const reset = element<HTMLButtonElement>('reset');
const squeak = element<HTMLButtonElement>('squeak');
const sound = element<HTMLButtonElement>('sound');
const crank = element<HTMLButtonElement>('crank');
const dispatch = element('dispatch');
const timer = element('timer');
const progress = document.querySelector<HTMLElement>('.progress')!;
const bar = progress.querySelector('i')!;
const audio = new FactoryAudio();
const duration = 12;

function saved(key: string) {
  try {
    return localStorage.getItem('goldberg-works-' + key);
  } catch {
    return null;
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem('goldberg-works-' + key, value);
  } catch {
    /* Current visit still works. */
  }
}
const storedCount = () => Math.max(0, Number.parseInt(saved('ducks') ?? '0', 10) || 0);
type State = 'standby' | 'running' | 'paused' | 'manual' | 'complete';
type Factory = ReturnType<typeof createFactory>;
let factory: Factory;
let state: State = 'standby';
let time = -1,
  speed = 1,
  count = storedCount(),
  squeaks = 0;
let muted = saved('muted') === 'true';
let color = swatches[0]!;
let station = -1,
  selected: number | null = null;
let previous = 0,
  lastFrame = 0,
  lastSecond = -1;
let raf = 0;
let dirtyUntil = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function invalidate(seconds = 1) {
  dirtyUntil = performance.now() + seconds * 1000;
}
function updateCount() {
  element('count').textContent = String(count).padStart(3, '0');
}
function syncSound() {
  audio.setMuted(muted);
  sound.setAttribute('aria-pressed', String(!muted));
  sound.title = muted ? 'Enable sound' : 'Mute sound';
  drawIcon(sound.querySelector('canvas')!, muted ? 'mute' : 'sound');
}
function updateTime() {
  const elapsed = Math.max(0, time);
  bar.style.transform = 'scaleX(' + elapsed / duration + ')';
  const sec = Math.floor(elapsed);
  if (sec === lastSecond) return;
  lastSecond = sec;
  timer.textContent = '00:' + String(sec).padStart(2, '0') + ' / 00:12';
  progress.setAttribute('aria-valuenow', String(sec));
}
function stationAt(t: number) {
  return t < 3.2 ? 0 : t < 6.2 ? 1 : t < 10.62 ? 2 : 3;
}
function updateStation() {
  const index = state === 'standby' || state === 'complete' ? -1 : stationAt(time);
  if (index !== station) {
    station = index;
    stations.forEach((button, i) => button.classList.toggle('current', i === index));
    if (index >= 0) dispatch.textContent = stationMessage(index);
  }
}
function controls() {
  element('viewer').dataset.state = state;
  const label = {
    standby: 'Run machine',
    running: 'Pause machine',
    paused: 'Resume cycle',
    manual: 'Run motor',
    complete: 'Run again',
  }[state];
  run.querySelector('span')!.textContent = label;
  drawIcon(run.querySelector('canvas')!, state === 'running' ? 'pause' : 'play');
  run.disabled = !factory;
  reset.disabled = state === 'standby';
  crank.disabled = !factory || state === 'running';
  squeak.disabled = !factory || (time >= 0.05 && time < 8.36);
  element('status').textContent = {
    standby: 'Standby',
    running: 'In production',
    paused: 'Cycle paused',
    manual: 'Hand drive',
    complete: 'Inspection passed',
  }[state];
}
function finish() {
  state = 'complete';
  count = Math.max(count, storedCount()) + 1;
  save('ducks', String(count));
  updateCount();
  updateStation();
  controls();
  dispatch.textContent = inspectionTicket(count, color.dataset.name!);
}
function moveMachine(seconds: number) {
  const old = time;
  time = Math.min(duration, Math.max(0, time) + seconds);
  audio.tick(old, time);
  updateTime();
  updateStation();
  squeak.disabled = time >= 0.05 && time < 8.36;
  if (time >= duration) finish();
}
function advance(now: number) {
  if (state !== 'running') return;
  moveMachine((Math.max(0, now - previous) * speed) / 1000);
  previous = now;
}
function handTurn(turns: number, firstTurn: boolean) {
  if (crank.disabled) return;
  if (state === 'complete') {
    if (!firstTurn) return;
    time = -1;
  }
  audio.enable();
  state = 'manual';
  moveMachine(turns * 2);
  controls();
  invalidate();
}
function toggleRun() {
  if (!factory) return;
  const now = performance.now();
  if (state === 'running') {
    advance(now);
    if (time >= duration) return;
    state = 'paused';
    audio.stop();
  } else {
    audio.enable();
    if (state !== 'paused' && state !== 'manual') {
      time = 0;
      station = -1;
    }
    state = 'running';
    previous = now;
    updateStation();
    dispatch.textContent = stationMessage(station);
  }
  updateTime();
  controls();
  invalidate();
}
function resetCycle() {
  audio.stop();
  state = 'standby';
  time = -1;
  updateStation();
  updateTime();
  controls();
  dispatch.textContent = 'Work order cleared. Ready to run again.';
  invalidate();
}
function selectCamera(index: number | null) {
  if (!factory) return;
  selected = index;
  const name = index === null ? 'Assembly view' : stations[index]!.querySelectorAll('span')[1]!.textContent!;
  element('view-name').textContent = name;
  factory.focus(index);
  stations.forEach((s, i) => s.setAttribute('aria-pressed', String(i === index)));
  invalidate();
}
function testDuck() {
  if (!factory || squeak.disabled) return;
  audio.enable();
  audio.squeak();
  factory.squeak();
  dispatch.textContent = squeakMessage(++squeaks);
  invalidate();
}
function onPick(pick: number | 'duck') {
  if (pick === 'duck') testDuck();
  else if (pick === 0 && (state === 'standby' || state === 'complete')) toggleRun();
  else selectCamera(pick === selected ? null : pick);
}
function frame(now: number) {
  raf = requestAnimationFrame(frame);
  if (document.hidden) return;
  advance(now);
  const interactive = state === 'running' || now < dirtyUntil;
  if (!interactive && (reduced.matches || now - lastFrame < 125)) return;
  if (interactive && now - lastFrame < 1000 / 60 - 0.75) return;
  lastFrame = now;
  factory.render(time, now / 1000);
}
function setup() {
  document
    .querySelectorAll<HTMLCanvasElement>('canvas[data-icon]')
    .forEach((c) => drawIcon(c, c.dataset.icon!));
  updateCount();
  syncSound();
  run.addEventListener('click', toggleRun);
  bindCrank(crank, handTurn);
  reset.addEventListener('click', resetCycle);
  squeak.addEventListener('click', testDuck);
  sound.addEventListener('click', () => {
    muted = !muted;
    save('muted', String(muted));
    syncSound();
    if (!muted) audio.enable();
  });
  swatches.forEach((button) => {
    // Treat pigments as artwork so browser color themes preserve the actual paint samples.
    const chip = document.createElement('canvas');
    chip.width = chip.height = 40;
    chip.setAttribute('aria-hidden', 'true');
    const brush = chip.getContext('2d')!;
    brush.fillStyle = button.dataset.color!;
    brush.fillRect(0, 0, 40, 40);
    button.append(chip);
    button.addEventListener('click', () => {
      color = button;
      factory?.setColor(color.dataset.color!);
      element('color-name').textContent = color.dataset.name!;
      swatches.forEach((s) => s.setAttribute('aria-pressed', String(s === button)));
      if (state === 'complete') dispatch.textContent = inspectionTicket(count, color.dataset.name!);
      invalidate();
    });
  });
  speeds.forEach((button) =>
    button.addEventListener('click', () => {
      advance(performance.now());
      speed = Number(button.dataset.speed);
      speeds.forEach((s) => s.setAttribute('aria-pressed', String(s === button)));
    }),
  );
  stations.forEach((button, index) =>
    button.addEventListener('click', () => selectCamera(selected === index ? null : index)),
  );
  element('home-view').addEventListener('click', () => selectCamera(null));
  element('zoom-in').addEventListener('click', () => {
    factory?.changeZoom(1.2);
    invalidate();
  });
  element('zoom-out').addEventListener('click', () => {
    factory?.changeZoom(1 / 1.2);
    invalidate();
  });
  const viewer = element('viewer');
  for (const event of ['pointermove', 'pointerup', 'keydown'])
    viewer.addEventListener(event, () => invalidate());
  new ResizeObserver(() => invalidate()).observe(viewer);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'running') toggleRun();
    if (!document.hidden) invalidate();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === 'goldberg-works-ducks') {
      count = storedCount();
      updateCount();
    }
  });
}
async function boot() {
  setup();
  let canvas = element<HTMLCanvasElement>('factory');
  try {
    const { createFactory } = await import('./scene');
    factory = createFactory(canvas, onPick);
    factory.render(-1, performance.now() / 1000);
    element('viewer').dataset.renderer = '3d';
  } catch {
    const replacement = canvas.cloneNode(false) as HTMLCanvasElement;
    canvas.replaceWith(replacement);
    canvas = replacement;
    const { createSchematic } = await import('./schematic');
    factory = createSchematic(canvas, onPick);
    element('viewer').dataset.renderer = 'schematic';
    const hint = document.querySelector<HTMLElement>('.orbit-hint')!;
    hint.textContent = 'Schematic view';
    canvas.setAttribute('aria-label', 'Animated factory schematic. Select a station below for a close-up.');
  }
  factory.setColor(color.dataset.color!);
  element('load-state').hidden = true;
  controls();
  invalidate();
  factory.render(time, performance.now() / 1000);
  raf = requestAnimationFrame(frame);
  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(raf);
    audio.stop();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      invalidate();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    }
  });
}
void boot();
