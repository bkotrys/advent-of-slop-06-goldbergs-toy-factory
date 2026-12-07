import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createMarbleRun } from './marble';
import { createTransmission } from './transmission';
import { createPress } from './press';
import { createBench } from './bench';

export const cameraNames = ['Marble feeder', 'Flywheel drive', 'Duck press', 'Quality control'];
const cameras = [
  { target: [-2.45, 1.08, 0], height: 3.35 },
  { target: [-0.17, 0.92, 0.16], height: 2.8 },
  { target: [1.73, 1.05, 0.05], height: 3.1 },
  { target: [3.05, 0.89, 0.28], height: 1.95 },
];

export function createFactory(canvas: HTMLCanvasElement, onPick: (station: number | 'duck') => void) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.91;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe2dfd1);
  scene.fog = new THREE.Fog(0xe2dfd1, 19, 36);
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const reflections = pmrem.fromScene(room, 0.035);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.68;
  room.dispose();
  pmrem.dispose();

  const sky = new THREE.HemisphereLight(0xfff5df, 0x817865, 0.5);
  const key = new THREE.DirectionalLight(0xffe2b9, 2.75);
  key.position.set(-4.5, 8.5, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5.5, right: 5.5, top: 4.7, bottom: -4.3, near: 0.3, far: 23 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.016;
  key.shadow.bias = -0.00018;
  key.shadow.radius = 3;
  const fill = new THREE.DirectionalLight(0xddf5ff, 0.72);
  fill.position.set(5, 4, -5);
  scene.add(sky, key, fill);

  const marble = createMarbleRun(),
    gears = createTransmission(),
    press = createPress();
  const bench = createBench();
  scene.add(bench, marble.group, gears.group, press.group);
  // A drafting mat gives the miniature a scale reference in every camera view.
  const paper = document.createElement('canvas');
  paper.width = paper.height = 128;
  const pen = paper.getContext('2d')!;
  pen.fillStyle = '#d6d3c5';
  pen.fillRect(0, 0, 128, 128);
  pen.fillStyle = '#c3c4b6';
  pen.fillRect(0, 0, 1, 128);
  pen.fillRect(0, 0, 128, 1);
  pen.fillStyle = '#adb2a4';
  pen.fillRect(0, 0, 5, 1);
  pen.fillRect(0, 0, 1, 5);
  const grid = new THREE.CanvasTexture(paper);
  grid.colorSpace = THREE.SRGBColorSpace;
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping;
  grid.repeat.set(160, 160);
  grid.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ map: grid, roughness: 0.94, metalness: 0, envMapIntensity: 0.28 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.585;
  floor.receiveShadow = true;
  scene.add(floor);

  // A concentrated contact shadow ties the broad wooden base to the drafting surface.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext('2d')!;
  ctx.filter = 'blur(8px)';
  ctx.fillStyle = 'rgba(57,47,25,.42)';
  ctx.fillRect(24, 29, 208, 70);
  const groundShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(9.4, 4.3),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  groundShadow.rotation.x = -Math.PI / 2;
  groundShadow.position.y = -0.58;
  scene.add(groundShadow);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 140);
  const center = new THREE.Vector3(0, 0.63, 0),
    goal = center.clone();
  const defaultYaw = 0.24,
    defaultPitch = 0.32;
  let yaw = defaultYaw,
    pitch = defaultPitch,
    desiredYaw = yaw,
    desiredPitch = pitch;
  let viewHeight = 4.3,
    zoom = 1,
    selected: number | null = null;
  let moving = false,
    previousClock = 0,
    squeakAge = 2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function desiredHeight() {
    const v =
      selected === null
        ? Math.max(4.55, 10.5 / camera.aspect)
        : Math.max(cameras[selected]!.height, 3.1 / camera.aspect);
    return v / zoom;
  }
  function placeCamera() {
    const distance = viewHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const flat = distance * Math.cos(pitch);
    camera.position.set(
      center.x + Math.sin(yaw) * flat,
      center.y + Math.sin(pitch) * distance,
      center.z + Math.cos(yaw) * flat,
    );
    camera.lookAt(center);
    camera.updateMatrixWorld();
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    viewHeight = desiredHeight();
    placeCamera();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function focus(index: number | null) {
    selected = index;
    zoom = 1;
    if (index === null) goal.set(0, 0.63, 0);
    else goal.fromArray(cameras[index]!.target);
    desiredYaw = index === 3 ? 0.28 : defaultYaw;
    desiredPitch = index === 3 ? 0.19 : defaultPitch;
  }
  function orbit(dx: number, dy: number) {
    desiredYaw = THREE.MathUtils.clamp(desiredYaw - dx * 0.008, -Math.PI, Math.PI);
    desiredPitch = THREE.MathUtils.clamp(desiredPitch + dy * 0.007, 0.05, 1.23);
  }
  function changeZoom(factor: number) {
    zoom = THREE.MathUtils.clamp(zoom * factor, 0.75, 2.25);
  }

  const ray = new THREE.Raycaster();
  const machines = [marble.group, gears.group, press.group];
  function pick(x: number, y: number) {
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2),
      camera,
    );
    const hit = ray.intersectObjects(machines, true).find((hit) => {
      let p: THREE.Object3D | null = hit.object;
      while (p) {
        if (!p.visible) return false;
        p = p.parent;
      }
      return true;
    });
    let p: THREE.Object3D | null = hit?.object ?? null;
    while (p) {
      if (p.name === 'duck') {
        onPick('duck');
        return;
      }
      const station = machines.findIndex((group) => group === p);
      if (station >= 0) {
        onPick(station);
        return;
      }
      p = p.parent;
    }
  }
  let pointer: number | null = null,
    firstX = 0,
    firstY = 0,
    lastX = 0,
    lastY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    moving = false;
    firstX = lastX = e.clientX;
    firstY = lastY = e.clientY;
    canvas.setPointerCapture(pointer);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    if (!moving && Math.hypot(e.clientX - firstX, e.clientY - firstY) < 5) return;
    moving = true;
    orbit(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (pointer !== e.pointerId) return;
    pointer = null;
    if (!moving) pick(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointercancel', () => {
    pointer = null;
  });
  canvas.addEventListener('keydown', (e) => {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-15, 0],
      ArrowRight: [15, 0],
      ArrowDown: [0, -12],
      ArrowUp: [0, 12],
    };
    const step = steps[e.key];
    if (step) {
      e.preventDefault();
      orbit(...step);
    }
  });

  const duck = press.group.getObjectByName('duck');
  function render(t: number, clock: number) {
    const dt = Math.max(0, Math.min(0.1, clock - previousClock));
    previousClock = clock;
    const blend = reduced.matches ? 1 : 1 - Math.exp(-dt * 13);
    center.lerp(goal, blend);
    yaw = THREE.MathUtils.lerp(yaw, desiredYaw, blend);
    pitch = THREE.MathUtils.lerp(pitch, desiredPitch, blend);
    viewHeight = THREE.MathUtils.lerp(viewHeight, desiredHeight(), blend);
    placeCamera();
    marble.update(t, clock);
    gears.update(t, clock);
    press.update(t, clock);
    squeakAge += dt;
    if (duck && squeakAge < 0.46) {
      const squash = Math.sin((Math.PI * squeakAge) / 0.46);
      duck.scale.y *= 1 - 0.22 * squash;
      duck.scale.x *= 1 + 0.08 * squash;
      duck.scale.z *= 1 + 0.08 * squash;
    }
    renderer.render(scene, camera);
  }
  return {
    render,
    focus,
    changeZoom,
    setColor: press.setColor,
    squeak: () => {
      squeakAge = 0;
    },
  };
}
