import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const up = v(0, 1, 0);
const tau = Math.PI * 2;

export function createMarbleRun() {
  const group = new THREE.Group();
  group.name = 'Marble feeder';

  const metal = (color: number, metalness: number, roughness: number) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const brass = metal(0xe4ab54, 0.72, 0.32);
  const edge = metal(0xffcf78, 0.7, 0.23);
  const bronze = metal(0x986235, 0.65, 0.44);
  const iron = metal(0x343e3b, 0.52, 0.4);
  const enamel = metal(0x427b70, 0.34, 0.33);
  const red = metal(0xc54e38, 0.27, 0.28);

  // Bake stationary castings and fasteners together so the station costs one draw per finish.
  const shapes = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function part(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    center: THREE.Vector3,
    orientation?: THREE.Quaternion,
  ) {
    if (orientation) geometry.applyQuaternion(orientation);
    geometry.translate(center.x, center.y, center.z);
    const batch = shapes.get(material);
    if (batch) batch.push(geometry);
    else shapes.set(material, [geometry]);
  }
  function box(w: number, h: number, d: number, center: THREE.Vector3, material: THREE.Material) {
    part(new THREE.BoxGeometry(w, h, d), material, center);
  }
  function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material, sides = 12) {
    const delta = b.clone().sub(a);
    const length = delta.length();
    const align = new THREE.Quaternion().setFromUnitVectors(up, delta.normalize());
    part(new THREE.CylinderGeometry(radius, radius, length, sides), material, a.clone().lerp(b, 0.5), align);
  }
  function rim(x: number, y: number, z: number, radius: number, thickness: number, mat: THREE.Material) {
    const torus = new THREE.TorusGeometry(radius, thickness, 8, 48);
    torus.rotateX(Math.PI / 2);
    part(torus, mat, v(x, y, z));
  }
  function bolt(x: number, y: number, z: number) {
    part(new THREE.CylinderGeometry(0.033, 0.033, 0.024, 6), edge, v(x, y, z));
  }

  const hx = -3.15,
    hz = -0.19;
  const center = v(hx, 0, hz);
  function shell(profile: [number, number][], mat: THREE.Material) {
    part(
      new THREE.LatheGeometry(
        profile.map(([r, y]) => new THREE.Vector2(r, y)),
        48,
      ),
      mat,
      center,
    );
  }

  // A spun-brass hopper, rolled lip, overlapping sheet-metal seams, and a cast outlet collar.
  const wall: [number, number][] = [
    [0.13, 1.56],
    [0.13, 1.68],
    [0.17, 1.75],
    [0.28, 1.88],
    [0.44, 2.01],
    [0.56, 2.12],
    [0.625, 2.26],
    [0.635, 2.38],
  ];
  shell(wall, brass);
  shell(wall.map(([r, y]): [number, number] => [r - 0.021, y]).reverse(), edge);
  shell(
    [
      [0.63, 2.27],
      [0.64, 2.32],
      [0.64, 2.37],
    ],
    enamel,
  );
  rim(hx, 2.385, hz, 0.627, 0.029, edge);
  rim(hx, 2.272, hz, 0.627, 0.012, brass);
  rim(hx, 2.114, hz, 0.561, 0.013, bronze);
  rim(hx, 1.877, hz, 0.281, 0.012, edge);
  shell(
    [
      [0.126, 1.5],
      [0.16, 1.515],
      [0.16, 1.57],
      [0.155, 1.61],
      [0.139, 1.615],
    ],
    bronze,
  );
  rim(hx, 1.525, hz, 0.159, 0.012, edge);
  for (let i = 0; i < 16; i++) {
    const angle = (i * tau) / 16;
    part(
      new THREE.SphereGeometry(0.017, 8, 5),
      edge,
      v(hx + 0.638 * Math.cos(angle), 2.335, hz + 0.638 * Math.sin(angle)),
    );
  }

  // Two A-frames and their diagonal stays carry the hopper without blocking the rail.
  for (const side of [-1, 1]) {
    for (const back of [-1, 1]) {
      const x = hx + side * 0.45;
      const z = hz + back * 0.37;
      const head = v(hx + side * 0.31, 2.008, hz + back * 0.25);
      const foot = v(x, 0.088, z);
      box(0.23, 0.085, 0.17, v(x, 0.045, z), enamel);
      bolt(x + side * 0.066, 0.098, z);
      rod(foot, head, 0.048, enamel, 8);
      rod(foot, foot.clone().lerp(head, 0.12), 0.062, brass, 10);
      rod(head.clone().lerp(foot, 0.085), head, 0.068, bronze, 10);
    }
    rod(v(hx + side * 0.42, 0.38, hz - 0.34), v(hx + side * 0.33, 1.75, hz + 0.265), 0.025, bronze);
  }
  rod(v(hx - 0.38, 1.02, hz + 0.31), v(hx + 0.38, 1.02, hz + 0.31), 0.043, enamel);
  rod(v(hx - 0.42, 0.21, hz - 0.35), v(hx + 0.39, 1.28, hz - 0.29), 0.031, bronze);

  // The spline is the marble's contact path. The two rails follow its lateral normal through each bend.
  const rail = new THREE.CatmullRomCurve3([
    v(hx, 1.48, hz),
    v(-2.97, 1.405, -0.38),
    v(-2.67, 1.26, -0.49),
    v(-2.43, 1.075, -0.35),
    v(-2.42, 0.945, -0.03),
    v(-2.39, 0.845, 0.22),
    v(-2.09, 0.73, 0.41),
    v(-1.66, 0.65, 0.405),
    v(-1.05, 0.55, 0.22),
  ]);
  const railPoint = (fraction: number, side: number) => {
    const p = rail.getPointAt(fraction);
    const tangent = rail.getTangentAt(fraction);
    const horizontalNormal = v(-tangent.z, 0, tangent.x).normalize();
    p.addScaledVector(horizontalNormal, side * 0.082);
    p.y -= 0.112;
    return p;
  };
  for (const side of [-1, 1]) {
    const samples = Array.from({ length: 49 }, (_, i) => railPoint(i / 48, side));
    const curve = new THREE.CatmullRomCurve3(samples);
    part(new THREE.TubeGeometry(curve, 64, 0.023, 8, false), edge, v(0, 0, 0));
  }
  for (const fraction of [0.04, 0.16, 0.3, 0.44, 0.58, 0.72, 0.86, 0.98]) {
    const left = railPoint(fraction, -1.21),
      right = railPoint(fraction, 1.21);
    left.y -= 0.021;
    right.y -= 0.021;
    rod(left, right, 0.023, bronze);
  }
  for (const fraction of [0.28, 0.61, 0.88]) {
    const p = rail.getPointAt(fraction);
    const foot = v(p.x, 0.067, p.z);
    const top = v(p.x, p.y - 0.153, p.z);
    box(0.21, 0.066, 0.19, v(p.x, 0.033, p.z), enamel);
    rod(foot, top, 0.034, enamel);
    rod(foot, foot.clone().lerp(top, 0.23), 0.052, bronze);
    rod(top.clone().add(v(0, -0.064, 0)), top, 0.051, brass);
  }

  const wheel = new THREE.Group();
  wheel.position.set(hx - 0.17, 1.01, hz + 0.47);
  group.add(wheel);
  rod(v(wheel.position.x, wheel.position.y, hz + 0.27), wheel.position, 0.057, bronze);
  function moving(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Group) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  moving(new THREE.TorusGeometry(0.218, 0.032, 10, 36), red, wheel);
  for (let i = 0; i < 3; i++) {
    const arm = moving(new THREE.CylinderGeometry(0.021, 0.026, 0.216, 9), red, wheel);
    const a = (i * tau) / 3;
    arm.position.set(-Math.sin(a) * 0.105, Math.cos(a) * 0.105, 0);
    arm.rotation.z = a;
  }
  const hub = moving(new THREE.CylinderGeometry(0.058, 0.064, 0.065, 12), brass, wheel);
  hub.rotation.x = Math.PI / 2;
  const knob = moving(new THREE.SphereGeometry(0.041, 12, 8), bronze, wheel);
  knob.position.set(0, 0.217, 0.045);
  knob.scale.z = 1.75;

  const slide = moving(new THREE.BoxGeometry(0.35, 0.035, 0.235), iron, group);
  slide.position.set(hx, 1.52, hz);
  const ball = new THREE.Group();
  group.add(ball);
  moving(new THREE.SphereGeometry(0.143, 32, 20), metal(0xd83b21, 0.26, 0.17), ball);
  const stripe = moving(new THREE.TorusGeometry(0.142, 0.005, 7, 36), edge, ball);
  stripe.rotation.y = Math.PI / 3;
  for (const [mat, parts] of shapes) {
    const merged = mergeGeometries(parts);
    if (merged) moving(merged, mat, group);
    parts.forEach((part) => part.dispose());
  }

  const routeEnd = rail.getPointAt(1);
  function update(t: number, clock: number) {
    const time = Math.max(0, t);
    const swirl = Math.min(time / 1.38, 1);
    const radius = 0.502 * (1 - swirl);
    const angle = 0.2 + swirl * tau * 1.27;
    ball.visible = t < 3.56;
    if (time <= 1.38) {
      ball.position.set(
        hx + radius * Math.cos(angle),
        2.396 - 0.916 * swirl ** 1.45,
        hz + radius * Math.sin(angle),
      );
    } else if (time <= 3.2) {
      const progress = Math.min(1, (time - 1.38) / 1.82);
      rail.getPointAt(progress ** 1.24, ball.position);
    } else {
      const drop = Math.min((time - 3.2) / 0.36, 1);
      ball.position.copy(routeEnd);
      ball.position.y -= drop * drop * 0.65;
      ball.position.x += drop * 0.08;
    }
    ball.rotation.set(time * 2.4, time * 1.8, -time * 7.8);
    // The return spring closes the slide once the marble has cleared its throat.
    const release =
      THREE.MathUtils.smoothstep(time, 0.95, 1.28) * (1 - THREE.MathUtils.smoothstep(time, 1.65, 1.94));
    slide.position.x = hx - release * 0.3;
    wheel.rotation.z = release * 1.7 + (t < 0 ? 0.015 * Math.sin(clock * 1.3) : 0);
  }
  update(-1, 0);
  return { group, update };
}
