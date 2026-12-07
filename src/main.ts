import './style.css';
import { bindCrank } from './crank';
import { drawIcon } from './icons';
import { FactoryAudio } from './audio';
import { createGauge } from './gauge';
import { gradeOrder, orders, type Order, type Route, type ToyKind } from './orders';
import type { createFactory } from './scene';
import duckPhoto from './art/duck.webp';
import robotPhoto from './art/robot.webp';
import rocketPhoto from './art/rocket.webp';

type Factory = ReturnType<typeof createFactory>;
type State = 'standby' | 'running' | 'paused' | 'manual' | 'gate' | 'charging' | 'handpress' | 'done';
type Ledger = { shipped: number; best: Record<ToyKind, number> };
const patterns = {
  duck: {
    photo: duckPhoto,
    color: '#e4ac31',
    alt: 'Enamel bath duck with a brass winding key',
    test: 'One quack. The lifeguard salutes.',
  },
  robot: {
    photo: robotPhoto,
    color: '#52887f',
    alt: 'Tin clockwork butler with a square green head',
    test: 'Tea service tested. The inspector has ordered biscuits.',
  },
  rocket: {
    photo: rocketPhoto,
    color: '#e9dcb4',
    alt: 'Cream and red clockwork space rocket',
    test: 'Ignition tested. The ceiling tile has requested a transfer.',
  },
};
const duration = 12;
const clutch = 6.2;
const nightKey = 'goldberg-works-night';
function el<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing element ' + id);
  return node as T;
}
const buttons = (selector: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* The ledger still works for this visit. */
  }
}
function natural(value: unknown) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}
function loadLedger(): Ledger {
  const legacy = natural(read('goldberg-works-ducks'));
  const ledger = { shipped: legacy, best: { duck: 0, robot: 0, rocket: 0 } };
  try {
    const data = JSON.parse(read(nightKey) ?? 'null');
    if (data) {
      ledger.shipped = Math.max(legacy, natural(data.shipped));
      for (const { kind } of orders) ledger.best[kind] = Math.min(115, natural(data.best?.[kind]));
    }
  } catch {
    /* An unreadable record starts a fresh shift. */
  }
  return ledger;
}

const viewer = el('viewer');
const run = el<HTMLButtonElement>('run');
const reset = el<HTMLButtonElement>('reset');
const crank = el<HTMLButtonElement>('crank');
const test = el<HTMLButtonElement>('squeak');
const sound = el<HTMLButtonElement>('sound');
const camera = el<HTMLSelectElement>('camera');
const manual = el<HTMLDialogElement>('guide');
const receipt = el('receipt');
const status = el('status');
const dispatch = el('dispatch');
const gaugeCanvas = el<HTMLCanvasElement>('gauge');
const gauge = createGauge(gaugeCanvas);
const progress = document.querySelector<HTMLElement>('.progress')!;
const progressBar = progress.querySelector('i')!;
const numberNode = el('pressure').firstChild!;
const deck = document.querySelector<HTMLElement>('.console')!;
const target = el('target');
const audio = new FactoryAudio();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const railButtons = buttons('[data-route]');
const speedButtons = buttons('[data-speed]');
const finishButtons = buttons('[data-finish]');
const orderButtons = new Map<ToyKind, HTMLButtonElement>();
let ledger = loadLedger();
let order = orders[0]!;
let state: State = 'standby';
let resumeFrom: 'running' | 'charging' = 'running';
let factory: Factory | undefined;
let judgment: ReturnType<typeof gradeOrder> | null = null;
let route: Route = 'spiral';
let finish = 'stock';
let muted = read('goldberg-works-muted') === 'true';
let time = -1;
let pressure = 0;
let speed = 1;
let station = -1;
let previous = 0;
let lastFrame = -1000;
let dirtyUntil = 0;
let raf = 0;
let lastSecond = -1;
function invalidate() {
  dirtyUntil = performance.now() + 1100;
}
const isFree = () => state === 'standby' || state === 'done';
const band = () => order.min + '–' + order.max;

function updateLedger() {
  const scores = Object.values(ledger.best);
  el('count').textContent = String(ledger.shipped).padStart(3, '0');
  el('score').textContent = String(scores.reduce((sum, score) => sum + score, 0)).padStart(4, '0');
  el('ledger').textContent = scores.filter(Boolean).length + ' / 3 designs shipped';
  for (const [kind, card] of orderButtons) {
    card.querySelector('.job-state')!.textContent = ledger.best[kind]
      ? 'Best ' + ledger.best[kind] + ' pts'
      : 'Open order';
  }
}
function paintToy() {
  const color =
    finish === 'coral' ? '#d87862' : finish === 'seafoam' ? '#9ac9ad' : patterns[order.kind].color;
  factory?.setColor(color);
  invalidate();
}
function setPressure(value: number) {
  pressure = Math.min(100, Math.max(0, value));
  const whole = Math.round(pressure);
  const charging = state === 'charging' || state === 'handpress';
  const range = !charging || whole < order.min ? 'low' : whole > order.max ? 'high' : 'ready';
  if (range !== deck.dataset.band) {
    deck.dataset.band = range;
    target.textContent =
      range === 'ready' ? 'In range · Strike!' : range === 'high' ? 'Over pressure' : 'Target ' + band();
  }
  if (numberNode.nodeValue !== whole + ' ') numberNode.nodeValue = whole + ' ';
  gauge.draw(pressure, order.min, order.max);
  factory?.setPressure(pressure);
  invalidate();
}
function selectOrder(next: Order) {
  if (!isFree()) return;
  if (state === 'done') clearCycle();
  order = next;
  const pattern = patterns[order.kind];
  const portrait = el<HTMLImageElement>('portrait');
  portrait.src = pattern.photo;
  portrait.alt = pattern.alt;
  el('job-name').textContent = order.name;
  el('job-code').textContent = order.code;
  el('job-brief').textContent = order.brief;
  el('job-band').textContent = band() + ' PSI';
  el('target').textContent = 'Target ' + band();
  for (const [kind, card] of orderButtons)
    card.setAttribute('aria-pressed', String(kind === order.kind));
  factory?.setToy(order.kind);
  audio.setToy(order.kind);
  paintToy();
  setPressure(0);
}
function makeOrderBook() {
  for (const item of orders) {
    const card = document.createElement('button');
    card.className = 'order-card';
    card.dataset.order = item.kind;
    const photo = document.createElement('img');
    photo.src = patterns[item.kind].photo;
    photo.alt = '';
    const info = document.createElement('span');
    for (const [classname, label] of [
      ['job-num', item.code],
      ['toy-name', item.name],
      ['job-state', 'Open order'],
    ] as const) {
      const text = document.createElement('span');
      text.className = classname;
      text.textContent = label;
      info.append(text);
    }
    card.append(photo, info);
    card.addEventListener('click', () => selectOrder(item));
    el('order-cards').append(card);
    orderButtons.set(item.kind, card);
  }
}
function syncCamera() {
  const view = camera.value;
  const focus =
    view === 'auto'
      ? reduced.matches || station < 0
        ? null
        : station
      : view === 'wide'
        ? null
        : Number(view);
  factory?.focus(focus);
  invalidate();
}
function syncTime() {
  const elapsed = Math.max(0, time);
  progressBar.style.transform = 'scaleX(' + elapsed / duration + ')';
  const sec = Math.floor(elapsed);
  if (sec === lastSecond) return;
  lastSecond = sec;
  el('timer').textContent = '00:' + String(sec).padStart(2, '0') + ' / 00:12';
  progress.setAttribute('aria-valuenow', String(sec));
}
function syncStation() {
  const next = time < 0 ? -1 : time < 3.2 ? 0 : time < clutch ? 1 : time < 10.62 ? 2 : 3;
  if (next !== station) {
    station = next;
    if (camera.value === 'auto') syncCamera();
  }
}
function controls() {
  const action = {
    standby: 'Release marble',
    running: 'Pause motor',
    paused: 'Resume',
    manual: 'Run motor',
    gate: 'Charge boiler',
    charging: 'Strike press',
    handpress: 'Strike press',
    done: 'Run again',
  }[state];
  const label = {
    standby: 'Standby',
    running: 'Motor running',
    paused: 'Paused',
    manual: 'Hand drive',
    gate: 'Press ready',
    charging: 'Charging',
    handpress: 'Hand pump',
    done: judgment?.fault === 'none' ? 'Shipped' : 'Factory second',
  }[state];
  viewer.dataset.state = state;
  run.querySelector('span')!.textContent = action;
  drawIcon(
    run.querySelector('canvas')!,
    state === 'running' ? 'pause' : state === 'handpress' || state === 'charging' ? 'press' : 'play',
  );
  status.textContent = label;
  if (state !== 'charging' && state !== 'handpress') {
    delete deck.dataset.band;
    target.textContent = 'Target ' + band();
  }
  run.disabled = !factory;
  crank.disabled = !factory || state === 'running' || state === 'charging';
  reset.disabled = !factory || state === 'standby';
  test.disabled = !factory || (time >= 0.05 && time < 8.36);
  for (const button of [...railButtons, ...orderButtons.values()]) button.disabled = !isFree();
  let message = '';
  switch (state) {
    case 'standby':
      message = 'Choose a rail and release the marble.';
      break;
    case 'gate':
      message = 'Charge the boiler or tap the crank. Strike at ' + band() + ' PSI.';
      break;
    case 'handpress':
      message = 'Each tap adds 5 PSI. Strike at ' + band() + ' PSI.';
      break;
    case 'charging':
      message = 'Watch the needle. Strike at ' + band() + ' PSI.';
      break;
    case 'paused':
      message = 'Work held. Resume when ready.';
      break;
    case 'done':
      message =
        judgment?.fault === 'none'
          ? 'Shipment signed. Choose another order or try for a better score.'
          : 'Inspection rejected the toy. Reset the press and try again.';
      break;
    default:
      message = [
        route === 'spiral'
          ? 'Marble in the spiral. Next stop, domino row.'
          : 'Marble on the bypass. Counterweight is armed.',
        'Dominoes down. The flywheel is taking the load.',
        'The die is forming your ' + order.name + '.',
        'The inspector is examining the merchandise.',
      ][Math.max(0, station)]!;
  }
  dispatch.textContent = message;
  invalidate();
}
function clearCycle() {
  audio.stop();
  time = -1;
  judgment = null;
  state = 'standby';
  receipt.hidden = true;
  factory?.setFault('none');
  setPressure(0);
  syncStation();
  syncTime();
  controls();
}
function finishCycle() {
  if (!judgment) return;
  state = 'done';
  const pass = judgment.fault === 'none';
  if (pass) {
    const stored = loadLedger();
    for (const { kind } of orders) ledger.best[kind] = Math.max(ledger.best[kind], stored.best[kind]);
    ledger.best[order.kind] = Math.max(ledger.best[order.kind], judgment.points);
    ledger.shipped = Math.max(ledger.shipped, stored.shipped) + 1;
    write(nightKey, JSON.stringify(ledger));
    updateLedger();
  }
  receipt.classList.toggle('reject', !pass);
  el('receipt-stamp').textContent = pass ? 'Shipped' : 'Reject';
  el('receipt-title').textContent =
    judgment.title + ' · ' + (pass ? judgment.points + ' pts' : Math.round(pressure) + ' PSI');
  el('receipt-copy').textContent = judgment.message;
  receipt.hidden = false;
}
function moveLine(seconds: number) {
  const old = time;
  const oldStation = station;
  time = Math.min(judgment ? duration : clutch, Math.max(0, old) + seconds);
  audio.tick(old, time);
  syncStation();
  syncTime();
  test.disabled = time >= 0.05 && time < 8.36;
  if (time === duration) finishCycle();
  else if (time === clutch && !judgment) state = 'gate';
  if (station !== oldStation || state === 'gate' || state === 'done') controls();
}
function strike() {
  judgment = gradeOrder(order, pressure, route);
  factory?.setFault(judgment.fault);
  audio.boiler(pressure >= 100 ? 'vent' : 'strike', judgment.fault);
  state = 'running';
  previous = performance.now();
  controls();
}
function advance(now: number) {
  const seconds = Math.max(0, now - previous) / 1000;
  previous = now;
  if (state === 'running') moveLine(seconds * speed);
  else if (state === 'charging') {
    setPressure(pressure + seconds * order.rate * (route === 'bypass' ? 1.55 : 1));
    if (pressure >= 100) strike();
  }
}
function pause() {
  advance(performance.now());
  if (state !== 'running' && state !== 'charging') return;
  resumeFrom = state;
  state = 'paused';
  audio.stop();
  controls();
}
function primary() {
  if (!factory) return;
  audio.enable();
  if (state === 'running') {
    pause();
    return;
  }
  if (state === 'charging' || state === 'handpress') {
    advance(performance.now());
    if (!judgment) strike();
    return;
  }
  if (isFree()) {
    clearCycle();
    time = 0;
    syncStation();
  }
  state = state === 'gate' || (state === 'paused' && resumeFrom === 'charging') ? 'charging' : 'running';
  if (state === 'charging') audio.boiler('charge');
  previous = performance.now();
  controls();
}
function handTurn(turns: number, firstTurn: boolean) {
  if (crank.disabled) return;
  audio.enable();
  if (isFree()) {
    if (!firstTurn) return;
    clearCycle();
  }
  if (time === clutch && !judgment) {
    state = 'handpress';
    setPressure(pressure + 10 * turns);
    if (pressure >= 100) strike();
  } else {
    state = 'manual';
    moveLine(turns * 2);
  }
  controls();
}
function testToy() {
  if (test.disabled) return;
  audio.enable();
  audio.testToy(order.kind);
  factory?.squeak();
  dispatch.textContent = patterns[order.kind].test;
  invalidate();
}
function onPick(pick: number | 'duck') {
  if (pick === 'duck') testToy();
  else if (pick === 0 && isFree()) primary();
  else {
    camera.value = camera.value === String(pick) ? 'wide' : String(pick);
    syncCamera();
  }
}
function soundState() {
  audio.setMuted(muted);
  sound.setAttribute('aria-pressed', String(!muted));
  sound.title = muted ? 'Enable sound' : 'Mute sound';
  drawIcon(sound.querySelector('canvas')!, muted ? 'mute' : 'sound');
}
function frame(now: number) {
  raf = requestAnimationFrame(frame);
  if (document.hidden || !factory) return;
  advance(now);
  const active = state === 'running' || state === 'charging' || now < dirtyUntil;
  if (!active && (reduced.matches || now - lastFrame < 125)) return;
  if (now - lastFrame < 1000 / 60 - 0.75) return;
  lastFrame = now;
  factory.render(time, now / 1000);
}
function openGuide() {
  if (state === 'running' || state === 'charging') pause();
  manual.showModal();
}
function setup() {
  document
    .querySelectorAll<HTMLCanvasElement>('canvas[data-icon]')
    .forEach((c) => drawIcon(c, c.dataset.icon!));
  makeOrderBook();
  selectOrder(order);
  updateLedger();
  soundState();
  controls();
  syncTime();
  run.addEventListener('click', primary);
  reset.addEventListener('click', clearCycle);
  bindCrank(crank, handTurn);
  test.addEventListener('click', testToy);
  railButtons.forEach((button) =>
    button.addEventListener('click', () => {
      route = button.dataset.route as Route;
      if (state === 'done') clearCycle();
      factory?.setRoute(route);
      railButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      dispatch.textContent =
        route === 'bypass'
          ? 'Bypass selected. Faster boiler charge, 15 bonus points on a good strike.'
          : 'Spiral selected. A gentler charge for a steadier strike.';
      invalidate();
    }),
  );
  finishButtons.forEach((button) =>
    button.addEventListener('click', () => {
      finish = button.dataset.finish!;
      finishButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      paintToy();
    }),
  );
  speedButtons.forEach((button) =>
    button.addEventListener('click', () => {
      advance(performance.now());
      speed = Number(button.dataset.speed);
      speedButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    }),
  );
  sound.addEventListener('click', () => {
    muted = !muted;
    write('goldberg-works-muted', String(muted));
    soundState();
    if (!muted) {
      audio.enable();
      if (state === 'charging') audio.boiler('charge');
    }
  });
  camera.addEventListener('change', syncCamera);
  el('home-view').addEventListener('click', () => {
    camera.value = 'wide';
    syncCamera();
  });
  for (const [id, amount] of [
    ['zoom-in', 1.2],
    ['zoom-out', 1 / 1.2],
  ] as const) {
    el(id).addEventListener('click', () => {
      factory?.changeZoom(amount);
      invalidate();
    });
  }
  el('manual').addEventListener('click', openGuide);
  el('mobile-manual').addEventListener('click', openGuide);
  document.addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || manual.open) return;
    if (e.code === 'KeyP') {
      if (state === 'running' || state === 'charging') pause();
      else if (state === 'paused') primary();
    }
    if (
      e.code !== 'Space' ||
      e
        .composedPath()
        .some((n) => n instanceof Element && n.matches('button,a,select,input,summary,advent-badge'))
    )
      return;
    e.preventDefault();
    primary();
  });
  for (const event of ['pointermove', 'pointerup', 'keydown', 'wheel'])
    viewer.addEventListener(event, invalidate, { passive: true });
  new ResizeObserver(() => {
    gauge.draw(pressure, order.min, order.max);
    invalidate();
  }).observe(gaugeCanvas);
  new ResizeObserver(invalidate).observe(viewer);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (state === 'running' || state === 'charging')) pause();
    previous = performance.now();
    invalidate();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === nightKey || event.key === 'goldberg-works-ducks' || event.key === null) {
      ledger = loadLedger();
      updateLedger();
    }
  });
}
async function boot() {
  setup();
  let canvas = el<HTMLCanvasElement>('factory');
  try {
    const { createFactory } = await import('./scene');
    factory = createFactory(canvas, onPick);
    factory.render(-1, performance.now() / 1000);
    viewer.dataset.renderer = '3d';
  } catch {
    const replacement = canvas.cloneNode(false) as HTMLCanvasElement;
    canvas.replaceWith(replacement);
    canvas = replacement;
    const { createSchematic } = await import('./schematic');
    factory = createSchematic(canvas, onPick);
    viewer.dataset.renderer = 'schematic';
    viewer.querySelector('.orbit span')!.textContent = 'Schematic view';
    canvas.setAttribute(
      'aria-label',
      'Animated factory schematic. Use the camera selector for a closer view.',
    );
  }
  factory.setRoute(route);
  selectOrder(order);
  el('load-state').hidden = true;
  controls();
  factory.render(time, performance.now() / 1000);
  raf = requestAnimationFrame(frame);
  window.addEventListener('pagehide', () => {
    cancelAnimationFrame(raf);
    audio.stop();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      invalidate();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    }
  });
}
void boot();
