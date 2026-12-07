import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const up = v(0, 1, 0);
const tau = Math.PI * 2;
type Route = 'spiral' | 'bypass';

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
    [0.198, 1.56],
    [0.199, 1.68],
    [0.214, 1.75],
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
      [0.194, 1.5],
      [0.224, 1.515],
      [0.224, 1.57],
      [0.21, 1.61],
      [0.199, 1.615],
    ],
    bronze,
  );
  rim(hx, 1.525, hz, 0.222, 0.012, edge);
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

  // A live section of rail pivots about this trunnion to connect to one of two fixed tracks.
  const pivot = v(-2.87, 1.4, hz);
  const bladeLength = 0.42;
  const bladeDrop = 0.055;
  const bladeYaw = 0.59;
  const spiralStart = v(
    pivot.x + bladeLength * Math.cos(bladeYaw),
    pivot.y - bladeDrop,
    pivot.z + bladeLength * Math.sin(bladeYaw),
  );
  const bypassStart = spiralStart.clone();
  bypassStart.z = pivot.z - bladeLength * Math.sin(bladeYaw);
  const merge = v(-1.33, 0.625, 0.215);
  const delivery = v(-1.05, 0.55, 0.22);
  const feed = new THREE.CatmullRomCurve3([v(hx, 1.48, hz), v(-3.02, 1.435, hz), pivot]);
  const exit = new THREE.CatmullRomCurve3([merge, v(-1.19, 0.593, 0.22), delivery]);

  // One and a third banked turns around a central spindle. The pitch leaves headroom for the ball below.
  const mastX = -2.01,
    mastZ = 0.222;
  const helix: THREE.Vector3[] = [spiralStart, v(-2.475, 1.323, 0.175)];
  for (let i = 0; i <= 60; i++) {
    const u = i / 60;
    const angle = THREE.MathUtils.lerp(2.88, 0.36 - tau, u);
    helix.push(v(mastX + 0.46 * Math.cos(angle), 1.29 - 0.58 * u, mastZ + 0.38 * Math.sin(angle)));
  }
  helix.push(v(-1.45, 0.661, 0.255), merge);
  const spiral = new THREE.CatmullRomCurve3(helix);
  const bypass = new THREE.CatmullRomCurve3([
    bypassStart,
    v(-2.37, 1.3, -0.51),
    v(-2.12, 1.22, -0.62),
    v(-1.74, 1.065, -0.62),
    v(-1.47, 0.949, -0.51),
    v(-1.3, 0.818, -0.31),
    v(-1.29, 0.696, -0.013),
    merge,
  ]);
  const ballRadius = 0.169;
  const railGauge = 0.098;
  const railRadius = 0.023;
  const railDepth = Math.sqrt((ballRadius + railRadius) ** 2 - railGauge ** 2);
  function railPoint(curve: THREE.Curve<THREE.Vector3>, u: number, side: number) {
    const p = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    const bank = curve === spiral ? 0.039 * Math.sin(Math.PI * u) : 0;
    p.addScaledVector(v(-tangent.z, 0, tangent.x).normalize(), side * railGauge);
    p.y += bank * side - railDepth;
    return p;
  }
  function track(curve: THREE.Curve<THREE.Vector3>, finish: THREE.Material, segments: number, ties: number) {
    for (const side of [-1, 1]) {
      const points = Array.from({ length: segments + 1 }, (_, i) => railPoint(curve, i / segments, side));
      part(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, railRadius, 8, false),
        finish,
        v(0, 0, 0),
      );
    }
    for (let i = 0; i < ties; i++) {
      const u = (i + 0.45) / ties;
      const left = railPoint(curve, u, -1.2),
        right = railPoint(curve, u, 1.2);
      left.y -= 0.024;
      right.y -= 0.024;
      rod(left, right, 0.024, curve === spiral ? bronze : enamel);
    }
  }
  track(feed, edge, 12, 2);
  track(spiral, edge, 144, 26);
  track(bypass, iron, 50, 10);
  track(exit, edge, 12, 2);

  // The direct bypass is a teal rolled-steel girder with polished steel rails on top.
  const girder = Array.from({ length: 44 }, (_, i) => {
    const p = bypass.getPointAt(i / 43);
    p.y -= railDepth + 0.064;
    return p;
  });
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(girder), 52, 0.046, 8, false), enamel, v(0, 0, 0));

  function post(x: number, height: number, z: number, width: number) {
    box(width * 4.9, 0.07, width * 3.9, v(x, 0.035, z), enamel);
    rod(v(x, 0.076, z), v(x, height, z), width, enamel);
    rod(v(x, 0.073, z), v(x, 0.18, z), width * 1.32, brass);
    rod(v(x, height - 0.065, z), v(x, height, z), width * 1.4, bronze);
  }
  post(mastX, 1.29, mastZ, 0.085);
  part(new THREE.SphereGeometry(0.092, 18, 12), brass, v(mastX, 1.32, mastZ));
  for (const u of [0.105, 0.25, 0.4, 0.55, 0.7, 0.85]) {
    const p = spiral.getPointAt(u);
    p.y -= railDepth + 0.034;
    const h = p.y - 0.085;
    rod(v(mastX, h, mastZ), p, 0.031, enamel);
    rim(mastX, h, mastZ, 0.085, 0.018, edge);
  }
  post(pivot.x, pivot.y - railDepth - 0.04, pivot.z, 0.047);
  for (const fraction of [0.37, 0.71]) {
    const p = bypass.getPointAt(fraction);
    post(p.x, p.y - railDepth - 0.08, p.z, 0.041);
  }
  post(merge.x, merge.y - railDepth - 0.03, merge.z, 0.045);
  // An enclosed bell at the discharge end gives the flying marble a physical striker.
  const bellX = -1.23,
    bellZ = -0.04;
  post(bellX, 0.5, bellZ, 0.032);
  const bell = new THREE.SphereGeometry(0.14, 28, 16, 0, tau, 0, Math.PI / 2);
  part(bell, brass, v(bellX, 0.49, bellZ));
  rim(bellX, 0.49, bellZ, 0.14, 0.012, edge);
  bolt(bellX, 0.635, bellZ);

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

  const slide = moving(new THREE.BoxGeometry(0.445, 0.035, 0.355), iron, group);
  slide.position.set(hx, 1.52, hz);

  const blade = new THREE.Group();
  blade.name = 'Route switch';
  blade.position.copy(pivot);
  group.add(blade);
  // All blade parts pivot together; the tips of the two moving rails meet the selected fixed rail.
  const bladeSlope = -Math.atan2(bladeDrop, bladeLength);
  const tongue = moving(new THREE.BoxGeometry(bladeLength, 0.038, railGauge * 2.28), enamel, blade);
  tongue.rotation.z = bladeSlope;
  tongue.position.set(bladeLength / 2, -railDepth - bladeDrop / 2 - 0.035, 0);
  for (const side of [-1, 1]) {
    const railTip = moving(
      new THREE.CylinderGeometry(railRadius, railRadius, Math.hypot(bladeLength, bladeDrop), 10),
      edge,
      blade,
    );
    railTip.position.set(bladeLength / 2, -railDepth - bladeDrop / 2, railGauge * side);
    railTip.rotation.z = bladeSlope - Math.PI / 2;
  }
  const lever = moving(new THREE.CylinderGeometry(0.023, 0.024, 0.31, 12), brass, blade);
  lever.rotation.x = Math.PI / 2;
  lever.position.set(0, -railDepth - 0.025, 0.145);
  const grip = moving(new THREE.SphereGeometry(0.066, 16, 10), red, blade);
  grip.position.set(0, -railDepth - 0.025, 0.32);

  // The bypass latch catches the marble before releasing it down the short final drop.
  const latchAt = 0.655;
  const latchPoint = bypass.getPointAt(latchAt);
  const latchTangent = bypass.getTangentAt(latchAt);
  const latch = new THREE.Group();
  latch.position.copy(latchPoint).addScaledVector(latchTangent, ballRadius);
  latch.position.y -= 0.23;
  latch.rotation.y = -Math.atan2(latchTangent.z, latchTangent.x);
  group.add(latch);
  const armature = new THREE.Group();
  latch.add(armature);
  for (const side of [-1, 1]) {
    const finger = moving(new THREE.BoxGeometry(0.055, 0.265, 0.036), red, armature);
    finger.position.set(0, 0.123, side * 0.087);
  }
  const axle = moving(new THREE.CylinderGeometry(0.054, 0.054, 0.32, 12), edge, latch);
  axle.rotation.x = Math.PI / 2;
  const counterweight = moving(new THREE.SphereGeometry(0.081, 16, 10), bronze, armature);
  counterweight.position.set(0, -0.096, 0.15);
  const striker = new THREE.Group();
  striker.position.set(bellX, 0.445, bellZ + 0.12);
  group.add(striker);
  const strikerArm = moving(new THREE.CylinderGeometry(0.013, 0.014, 0.125, 10), iron, striker);
  strikerArm.position.set(0, 0.058, 0);
  const strikerHead = moving(new THREE.SphereGeometry(0.035, 12, 8), bronze, striker);
  strikerHead.position.set(0, 0.13, 0);

  const ball = new THREE.Group();
  ball.name = 'Signal marble';
  group.add(ball);
  moving(new THREE.SphereGeometry(ballRadius, 36, 22), metal(0xe33c23, 0.24, 0.14), ball);
  for (const offset of [-0.02, 0.02]) {
    const stripe = moving(
      new THREE.TorusGeometry(Math.sqrt(ballRadius ** 2 - offset ** 2), 0.0055, 7, 40),
      edge,
      ball,
    );
    stripe.rotation.y = Math.PI / 3;
    stripe.position.set(Math.sin(stripe.rotation.y) * offset, 0, Math.cos(stripe.rotation.y) * offset);
  }
  for (const [mat, parts] of shapes) {
    const merged = mergeGeometries(parts);
    if (merged) moving(merged, mat, group);
    parts.forEach((part) => part.dispose());
  }

  let selected: Route = 'spiral';
  let engaged: Route = 'spiral';
  let previousTime = -1,
    previousClock = 0;
  blade.rotation.y = -bladeYaw;
  function setRoute(route: Route) {
    selected = route;
  }

  function update(t: number, clock: number) {
    const time = Math.max(0, t);
    const branchEntry = 1.03,
      branchExit = 1.24;
    // Keep the path latched while a marble is on the turnout. A later selection applies to the next marble.
    if (time <= branchEntry || previousTime < branchEntry || t < previousTime) engaged = selected;
    const targetYaw = (time < 3.56 ? engaged : selected) === 'spiral' ? -bladeYaw : bladeYaw;
    const dt = Math.max(0, Math.min(0.2, clock - previousClock));
    blade.rotation.y = THREE.MathUtils.lerp(blade.rotation.y, targetYaw, 1 - Math.exp(-dt * 19));
    if (time >= branchEntry && time <= branchExit) blade.rotation.y = targetYaw;
    previousClock = clock;
    previousTime = t;

    const swirl = Math.min(time / 0.79, 1);
    const radius = 0.493 * (1 - swirl);
    const angle = 0.25 + swirl * tau * 1.18;
    ball.visible = t < 3.56;
    if (time <= 0.79) {
      ball.position.set(
        hx + radius * Math.cos(angle),
        2.414 - 0.934 * swirl ** 1.5,
        hz + radius * Math.sin(angle),
      );
    } else if (time < branchEntry) {
      feed.getPointAt((time - 0.79) / (branchEntry - 0.79), ball.position);
    } else if (time < branchExit) {
      ball.position.lerpVectors(
        pivot,
        engaged === 'spiral' ? spiralStart : bypassStart,
        (time - branchEntry) / (branchExit - branchEntry),
      );
    } else if (time < 2.92) {
      if (engaged === 'spiral') {
        const u = (time - branchExit) / (2.92 - branchExit);
        spiral.getPointAt(u ** 1.11, ball.position);
      } else {
        let u = latchAt;
        if (time < 1.96) u = latchAt * ((time - branchExit) / (1.96 - branchExit)) ** 1.12;
        else if (time > 2.46) u += (1 - latchAt) * ((time - 2.46) / 0.46) ** 1.38;
        bypass.getPointAt(Math.min(1, u), ball.position);
      }
    } else if (time <= 3.2) {
      exit.getPointAt(Math.min(1, (time - 2.92) / (3.2 - 2.92)), ball.position);
    } else {
      const drop = Math.min((time - 3.2) / 0.36, 1);
      ball.position.copy(delivery);
      ball.position.y -= drop * drop * 0.65;
      ball.position.x += drop * 0.08;
    }
    const spinTime = engaged === 'bypass' ? time - Math.max(0, Math.min(time, 2.46) - 1.96) : time;
    ball.rotation.set(spinTime * 2.8, spinTime * 1.8, -spinTime * 8.4);
    const release =
      THREE.MathUtils.smoothstep(time, 0.42, 0.68) * (1 - THREE.MathUtils.smoothstep(time, 0.92, 1.13));
    slide.position.x = hx - release * 0.41;
    wheel.rotation.z = release * 1.7 + (t < 0 ? 0.015 * Math.sin(clock * 1.3) : 0);
    const unlatch =
      engaged === 'bypass'
        ? THREE.MathUtils.smoothstep(time, 2.36, 2.51) * (1 - THREE.MathUtils.smoothstep(time, 2.78, 3.02))
        : 0;
    armature.rotation.z = -1.62 * unlatch;
    const ringAge = Math.max(0, time - 3.02);
    striker.rotation.x = -0.22 - 0.86 * Math.sin(ringAge * 39) * Math.exp(-ringAge * 8);
  }
  update(-1, 0);
  return { group, update, setRoute };
}
