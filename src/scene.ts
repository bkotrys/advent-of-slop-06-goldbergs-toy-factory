import * as THREE from 'three';
import { createMarbleRun } from './marble';
import { createTransmission } from './transmission';
import { createPress } from './press';
import { createBench } from './bench';
import { createRoom, createWorkshop, workshopReflections, seasonMetal } from './workshop';

export const cameraNames = ['Marble feeder', 'Flywheel drive', 'Toy press', 'Quality control'];
const cameras = [
  { target: [-2.45, 1.08, 0], height: 3.35 },
  { target: [-0.17, 0.92, 0.16], height: 2.8 },
  { target: [1.73, 1.05, 0.05], height: 3.1 },
  { target: [3.08, 1.39, 0.28], height: 2.82 },
];

export function createFactory(canvas: HTMLCanvasElement, onPick: (station: number | 'duck') => void) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x211d1b, 1);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x211d1b);
  scene.environment = workshopReflections(renderer);
  scene.environmentIntensity = 0.9;

  const sky = new THREE.HemisphereLight(0xffefd6, 0x644635, 0.33);
  const key = new THREE.DirectionalLight(0xffe2bc, 2.57);
  key.position.set(-3.5, 7.8, 4.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5.5, right: 5.5, top: 4.7, bottom: -4.3, near: 0.3, far: 23 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.009;
  key.shadow.radius = 2.0;
  key.shadow.bias = -0.00011;
  const window = new THREE.DirectionalLight(0x9ccaff, 1.1);
  window.position.set(-5.2, 3.1, -3.5);
  const rim = new THREE.DirectionalLight(0xffb468, 1.28);
  rim.position.set(3.8, 4.3, -3.8);
  scene.add(sky, key, window, rim);

  const marble = createMarbleRun(),
    gears = createTransmission(),
    press = createPress();
  const bench = createBench();
  scene.add(bench, marble.group, gears.group, press.group);
  const workshop = createWorkshop();
  scene.add(workshop.group);
  seasonMetal([marble.group, gears.group, press.group, workshop.group]);
  let lastTime = -1,
    lastClock = 0;
  const projectRoom = createRoom(scene, () => {
    resize();
    render(lastTime, lastClock);
  });

  const camera = new THREE.PerspectiveCamera(26, 1, 0.04, 125);
  const reference = camera.clone();
  const center = new THREE.Vector3(0, 1.0, 0),
    goal = center.clone();
  const defaultYaw = 0.135,
    defaultPitch = 0.235;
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
  function assemblyHeight() {
    const width = THREE.MathUtils.lerp(9.8, 11.12, THREE.MathUtils.smoothstep(camera.aspect, 1.35, 2.5));
    return Math.max(4.28, width / camera.aspect);
  }
  function assemblyCenter() {
    return new THREE.Vector3(0, 0.65 + Math.max(0, assemblyHeight() - 4) * 0.19, 0);
  }
  function desiredHeight() {
    return (
      (selected === null ? assemblyHeight() : Math.max(cameras[selected]!.height, 3.2 / camera.aspect)) / zoom
    );
  }
  function alignCamera(
    cam: THREE.PerspectiveCamera,
    target: THREE.Vector3,
    height: number,
    bearing: number,
    angle: number,
  ) {
    const distance = height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    const flat = distance * Math.cos(angle);
    cam.position.set(
      target.x + Math.sin(bearing) * flat,
      target.y + Math.sin(angle) * distance,
      target.z + Math.cos(bearing) * flat,
    );
    cam.lookAt(target);
    cam.updateMatrixWorld();
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = reference.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();
    reference.updateProjectionMatrix();
    const home = assemblyCenter();
    alignCamera(reference, home, assemblyHeight(), defaultYaw, defaultPitch);
    projectRoom(reference, camera.aspect);
    if (selected === null) {
      goal.copy(home);
      center.copy(home);
    }
    viewHeight = desiredHeight();
    alignCamera(camera, center, viewHeight, yaw, pitch);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function focus(index: number | null) {
    selected = index;
    zoom = 1;
    if (index === null) goal.copy(assemblyCenter());
    else goal.fromArray(cameras[index]!.target);
    desiredYaw = index === 3 ? 0.23 : defaultYaw;
    desiredPitch = index === 3 ? 0.17 : defaultPitch;
  }
  function orbit(dx: number, dy: number) {
    desiredYaw = THREE.MathUtils.clamp(desiredYaw - dx * 0.005, -0.48, 0.62);
    desiredPitch = THREE.MathUtils.clamp(desiredPitch + dy * 0.004, 0.105, 0.55);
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
    lastTime = t;
    lastClock = clock;
    const dt = Math.max(0, Math.min(0.1, clock - previousClock));
    previousClock = clock;
    const blend = reduced.matches ? 1 : 1 - Math.exp(-dt * 13);
    center.lerp(goal, blend);
    yaw = THREE.MathUtils.lerp(yaw, desiredYaw, blend);
    pitch = THREE.MathUtils.lerp(pitch, desiredPitch, blend);
    viewHeight = THREE.MathUtils.lerp(viewHeight, desiredHeight(), blend);
    alignCamera(camera, center, viewHeight, yaw, pitch);
    marble.update(t, clock);
    gears.update(t, clock);
    press.update(t, clock);
    workshop.update(t, clock);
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
    setToy: press.setToy,
    setFault: press.setFault,
    setRoute: marble.setRoute,
    setPressure: workshop.setPressure,
    squeak: () => {
      squeakAge = 0;
    },
  };
}
