import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Surface = THREE.MeshStandardMaterial;
export type Position = [number, number, number];
const tau = Math.PI * 2;

export function paint(color: THREE.ColorRepresentation, metalness: number, roughness: number) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

// Batch static castings and fittings so the animated machine stays light on small GPUs.
export function castTogether(parent: THREE.Group) {
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const child of [...parent.children]) {
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material)) continue;
    child.updateMatrix();
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(child.matrix);
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    const pieces = parts.get(child.material) ?? [];
    pieces.push(geometry);
    parts.set(child.material, pieces);
    parent.remove(child);
    child.geometry.dispose();
  }
  for (const [material, geometries] of parts) {
    const geometry = mergeGeometries(geometries);
    if (!geometry) continue;
    const part = new THREE.Mesh(geometry, material);
    part.castShadow = part.receiveShadow = true;
    parent.add(part);
    geometries.forEach((item) => item.dispose());
  }
}

export function part(
  owner: THREE.Group,
  geometry: THREE.BufferGeometry,
  mat: Surface,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  owner.add(mesh);
  return mesh;
}
export function block(owner: THREE.Group, mat: Surface, at: Position, size: Position, bevel = 0.025) {
  return part(owner, new RoundedBoxGeometry(...size, 2, bevel), mat, ...at);
}
export function cylinder(
  owner: THREE.Group,
  mat: Surface,
  at: Position,
  radius: number,
  height: number,
  sides = 24,
) {
  return part(owner, new THREE.CylinderGeometry(radius, radius, height, sides), mat, ...at);
}
export function ellipsoid(owner: THREE.Group, mat: Surface, at: Position, size: Position) {
  const shape = part(owner, new THREE.SphereGeometry(1, 32, 20), mat, ...at);
  shape.scale.set(...size);
  return shape;
}
export function pipe(owner: THREE.Group, mat: Surface, coords: Position[], radius: number, segments = 32) {
  const curve = new THREE.CatmullRomCurve3(coords.map((p) => new THREE.Vector3(...p)));
  return part(owner, new THREE.TubeGeometry(curve, segments, radius, 8, false), mat, 0, 0, 0);
}

export type ToyKind = 'duck' | 'robot' | 'rocket';
export type ToyFault = 'none' | 'flat' | 'overblown';
export function createToys() {
  const group = new THREE.Group();
  const duck = new THREE.Group();
  const robot = new THREE.Group();
  const rocket = new THREE.Group();
  group.add(duck, robot, rocket);
  const enamel = new THREE.MeshPhysicalMaterial({
    color: '#ffcb38',
    metalness: 0.39,
    roughness: 0.29,
    clearcoat: 0.62,
    clearcoatRoughness: 0.23,
  });
  const wingEnamel = enamel.clone();
  wingEnamel.color.set('#ecad35');
  const brass = paint('#cca353', 0.78, 0.28);
  const tin = paint('#c4cac3', 0.8, 0.29);
  const iron = paint('#303933', 0.73, 0.32);
  const red = new THREE.MeshPhysicalMaterial({
    color: '#b73c36',
    metalness: 0.56,
    roughness: 0.27,
    clearcoat: 0.65,
  });
  const ivory = paint('#f3e6c5', 0.23, 0.32);
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#317d94',
    metalness: 0.55,
    roughness: 0.12,
    clearcoat: 1,
  });
  const beak = paint('#ec8539', 0.38, 0.33);
  const billSeam = paint('#8e4d30', 0.33, 0.43);
  const eye = paint('#141c1b', 0.13, 0.23);

  // Hand-shaped oval torso with an upswept tail and a flattened tin base.
  const bodyGeometry = new THREE.SphereGeometry(1, 48, 32);
  const vertices = bodyGeometry.attributes.position!;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const tail = Math.pow(Math.max(0, -x), 3.0);
    vertices.setXYZ(
      i,
      0.487 * x - 0.065 * tail,
      Math.max(0.022, 0.287 * y + 0.281 + 0.22 * tail),
      z * 0.322 * (1 - 0.16 * tail),
    );
  }
  bodyGeometry.computeVertexNormals();
  part(duck, bodyGeometry, enamel, 0, 0, 0);
  const head = ellipsoid(duck, enamel, [0.2, 0.623, 0], [0.269, 0.284, 0.249]);
  head.rotation.z = -0.06;
  for (const side of [-1, 1]) {
    const wing = ellipsoid(duck, wingEnamel, [-0.095, 0.32, side * 0.261], [0.293, 0.12, 0.072]);
    wing.rotation.z = 0.2;
    const e = ellipsoid(duck, eye, [0.323, 0.69, side * 0.205], [0.043, 0.049, 0.027]);
    e.rotation.y = side * 0.4;
    ellipsoid(duck, ivory, [0.337, 0.705, side * 0.227], [0.012, 0.012, 0.007]);
  }
  const billX = 0.45;
  ellipsoid(duck, beak, [billX, 0.554, 0], [0.155, 0.065, 0.144]);
  ellipsoid(duck, billSeam, [billX + 0.015, 0.565, 0], [0.149, 0.022, 0.142]);
  const topBill = ellipsoid(duck, beak, [billX + 0.012, 0.591, 0], [0.165, 0.053, 0.147]);
  topBill.rotation.z = -0.045;
  for (const side of [-1, 1]) {
    ellipsoid(duck, billSeam, [billX + 0.04, 0.634, side * 0.065], [0.014, 0.005, 0.01]);
  }

  function child(parent: THREE.Group, at: Position) {
    const node = new THREE.Group();
    node.position.set(...at);
    parent.add(node);
    return node;
  }
  function ring(owner: THREE.Group, mat: Surface, at: Position, radius: number, tube: number) {
    return part(owner, new THREE.TorusGeometry(radius, tube, 8, 32), mat, ...at);
  }
  function faceDisk(owner: THREE.Group, mat: Surface, at: Position, r: number, depth: number) {
    const disk = cylinder(owner, mat, at, r, depth, 36);
    disk.rotation.x = Math.PI / 2;
    return disk;
  }
  function key(owner: THREE.Group, at: Position, yaw: number, size: number) {
    const bushing = child(owner, at);
    bushing.rotation.y = yaw;
    bushing.scale.setScalar(size);
    faceDisk(bushing, iron, [0, 0, 0], 0.075, 0.034);
    faceDisk(bushing, brass, [0, 0, 0.067], 0.032, 0.14);
    const bow = child(bushing, [0, 0, 0.13]);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.051);
    shape.bezierCurveTo(-0.095, 0.172, -0.215, 0.126, -0.206, 0.026);
    shape.bezierCurveTo(-0.197, -0.076, -0.089, -0.111, 0, -0.042);
    shape.bezierCurveTo(0.098, -0.109, 0.206, -0.067, 0.205, 0.035);
    shape.bezierCurveTo(0.203, 0.13, 0.092, 0.169, 0, 0.051);
    for (const side of [-1, 1]) {
      const hole = new THREE.Path();
      hole.absellipse(side * 0.124, 0.027, 0.044, 0.044, 0, tau, true, 0);
      shape.holes.push(hole);
    }
    part(
      bow,
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.022,
        bevelThickness: 0.007,
        bevelSize: 0.005,
        bevelSegments: 2,
        curveSegments: 14,
      }),
      brass,
      0,
      0,
      0,
    );
    castTogether(bow);
    castTogether(bushing);
    return bow;
  }
  const duckKey = key(duck, [-0.33, 0.455, 0.22], 0.24, 0.88);
  for (const side of [-1, 1]) {
    const surface = side * 0.315;
    pipe(
      duck,
      brass,
      [
        [-0.31, 0.326, surface * 0.91],
        [-0.19, 0.31, surface * 1.025],
        [-0.01, 0.335, surface * 1.026],
        [0.095, 0.37, surface * 0.93],
      ],
      0.007,
      18,
    );
    ellipsoid(duck, brass, [0.1, 0.38, side * 0.303], [0.023, 0.023, 0.012]);
  }
  // Crimped bottom seam from two pressed tin halves.
  const duckSeam = ring(duck, brass, [-0.005, 0.122, 0], 1, 0.019);
  duckSeam.rotation.x = Math.PI / 2;
  duckSeam.scale.set(0.398, 0.269, 0.48);

  // Riveted tin walker with a slatted speaker, gauge and moving limb pivots.
  const trunk = child(robot, [0, 0.32, 0]);
  const legs: THREE.Group[] = [],
    arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = child(robot, [side * 0.155, 0.3, 0]);
    legs.push(leg);
    cylinder(leg, brass, [0, -0.06, 0], 0.06, 0.14);
    block(leg, iron, [0, -0.142, 0], [0.135, 0.072, 0.129]);
    block(leg, red, [0, -0.202, 0.046], [0.242, 0.144, 0.306], 0.043);
    block(leg, iron, [0, -0.269, 0.055], [0.246, 0.042, 0.313], 0.015);
    block(leg, ivory, [0, -0.174, 0.17], [0.16, 0.014, 0.024], 0.003);
  }
  block(trunk, enamel, [0, 0.207, 0], [0.475, 0.424, 0.303], 0.074);
  block(trunk, tin, [0, 0.046, 0], [0.471, 0.046, 0.305], 0.017);
  block(trunk, iron, [0, 0.257, 0.154], [0.31, 0.176, 0.039], 0.03);
  block(trunk, ivory, [0, 0.259, 0.175], [0.28, 0.147, 0.014], 0.022);
  for (let i = 0; i < 4; i++) {
    const notch = block(trunk, iron, [-0.104 + i * 0.036, 0.262, 0.19], [0.013, 0.077, 0.012], 0.003);
    notch.rotation.z = -0.13;
  }
  faceDisk(trunk, brass, [0.063, 0.265, 0.194], 0.049, 0.014);
  faceDisk(trunk, glass, [0.063, 0.265, 0.204], 0.037, 0.009);
  const meterHand = block(trunk, ivory, [0.071, 0.275, 0.211], [0.008, 0.039, 0.006], 0.001);
  meterHand.rotation.z = -0.48;
  for (const side of [-1, 1]) {
    faceDisk(trunk, brass, [side * 0.18, 0.102, 0.15], 0.016, 0.023);
    faceDisk(trunk, brass, [side * 0.176, 0.357, 0.15], 0.016, 0.021);
    const arm = child(trunk, [side * 0.262, 0.341, 0]);
    arms.push(arm);
    ellipsoid(arm, brass, [0, 0, 0], [0.077, 0.077, 0.076]);
    cylinder(arm, iron, [0, -0.101, 0], 0.055, 0.15);
    for (let i = 0; i < 3; i++) cylinder(arm, tin, [0, -0.07 - i * 0.043, 0], 0.063, 0.018);
    block(arm, enamel, [0, -0.219, 0.01], [0.121, 0.139, 0.136], 0.026);
    ellipsoid(arm, red, [0, -0.301, 0.038], [0.079, 0.074, 0.09]);
    for (const prong of [-1, 1]) {
      block(arm, tin, [prong * 0.041, -0.336, 0.085], [0.026, 0.057, 0.033], 0.007);
    }
  }
  cylinder(trunk, brass, [0, 0.445, 0], 0.112, 0.095);
  const robotHead = child(trunk, [0, 0.487, 0]);
  block(robotHead, enamel, [0, 0.137, 0], [0.49, 0.295, 0.304], 0.064);
  block(robotHead, iron, [0, 0.158, 0.15], [0.399, 0.169, 0.02], 0.042);
  for (const side of [-1, 1]) {
    faceDisk(robotHead, brass, [side * 0.106, 0.18, 0.165], 0.076, 0.031);
    faceDisk(robotHead, ivory, [side * 0.106, 0.18, 0.186], 0.053, 0.02);
    faceDisk(robotHead, eye, [side * 0.106 + 0.004, 0.18, 0.2], 0.027, 0.01);
    faceDisk(robotHead, ivory, [side * 0.106 + 0.012, 0.191, 0.208], 0.01, 0.008);
    const ear = cylinder(robotHead, brass, [side * 0.252, 0.164, 0], 0.071, 0.062);
    ear.rotation.z = Math.PI / 2;
  }
  block(robotHead, tin, [0, 0.06, 0.152], [0.144, 0.028, 0.018], 0.01);
  cylinder(robotHead, brass, [0, 0.313, -0.018], 0.052, 0.068);
  cylinder(robotHead, tin, [0, 0.391, -0.018], 0.015, 0.14);
  ellipsoid(robotHead, red, [0, 0.472, -0.018], [0.047, 0.047, 0.047]);
  const robotKey = key(trunk, [-0.218, 0.21, -0.058], -1.08, 0.82);
  robot.rotation.y = 0.77;

  // A spun-metal hull with a real turned profile, riveted bands and swept pressed fins.
  function turned(owner: THREE.Group, mat: Surface, profile: Position[]) {
    const silhouette = profile.map(([r, y]) => new THREE.Vector2(r, y));
    return part(owner, new THREE.LatheGeometry(silhouette, 48), mat, 0, 0, 0);
  }
  turned(rocket, enamel, [
    [0.12, 0.218, 0],
    [0.166, 0.241, 0],
    [0.201, 0.319, 0],
    [0.235, 0.48, 0],
    [0.242, 0.62, 0],
    [0.232, 0.785, 0],
    [0.198, 0.893, 0],
  ]);
  turned(rocket, red, [
    [0.197, 0.893, 0],
    [0.169, 0.953, 0],
    [0.094, 1.052, 0],
    [0.035, 1.106, 0],
    [0, 1.133, 0],
  ]);
  turned(rocket, iron, [
    [0.134, 0.138, 0],
    [0.143, 0.156, 0],
    [0.113, 0.206, 0],
    [0.119, 0.244, 0],
    [0.147, 0.265, 0],
  ]);
  cylinder(rocket, brass, [0, 0.888, 0], 0.202, 0.028);
  cylinder(rocket, brass, [0, 0.342, 0], 0.212, 0.026);
  cylinder(rocket, red, [0, 0.386, 0], 0.222, 0.046);
  cylinder(rocket, brass, [0, 0.421, 0], 0.23, 0.018);
  for (const y of [0.44, 0.854]) {
    const radius = y < 0.5 ? 0.228 : 0.207;
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14;
      ellipsoid(rocket, brass, [radius * Math.sin(a), y, radius * Math.cos(a)], [0.011, 0.01, 0.011]);
    }
  }
  faceDisk(rocket, iron, [0, 0.666, 0.225], 0.137, 0.052);
  ring(rocket, brass, [0, 0.666, 0.26], 0.112, 0.02);
  ellipsoid(rocket, glass, [0, 0.666, 0.256], [0.094, 0.094, 0.039]);
  const glint = ellipsoid(rocket, ivory, [-0.031, 0.702, 0.285], [0.01, 0.031, 0.004]);
  glint.rotation.z = -0.65;
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    faceDisk(rocket, tin, [0.113 * Math.sin(a), 0.666 + 0.113 * Math.cos(a), 0.279], 0.009, 0.007);
  }
  for (let i = 0; i < 3; i++) {
    const fin = child(rocket, [0, 0, 0]);
    fin.rotation.y = 0.12 + (i * tau) / 3;
    const blade = new THREE.Shape();
    blade.moveTo(0.183, 0.57);
    blade.quadraticCurveTo(0.31, 0.44, 0.4, 0.25);
    blade.quadraticCurveTo(0.438, 0.166, 0.432, 0.038);
    blade.lineTo(0.348, 0.029);
    blade.quadraticCurveTo(0.313, 0.21, 0.139, 0.242);
    blade.closePath();
    part(
      fin,
      new THREE.ExtrudeGeometry(blade, {
        depth: 0.057,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 3,
        curveSegments: 16,
      }),
      red,
      0,
      0,
      -0.028,
    );
    ellipsoid(fin, brass, [0.39, 0.04, 0], [0.063, 0.04, 0.073]);
    pipe(
      fin,
      brass,
      [
        [0.2, 0.532, 0.039],
        [0.31, 0.39, 0.039],
        [0.392, 0.218, 0.039],
      ],
      0.008,
      16,
    );
    castTogether(fin);
  }
  const exhaust = child(rocket, [0, 0.169, 0]);
  const amber = paint('#ff8535', 0.14, 0.32);
  amber.emissive.set('#ef5318');
  amber.emissiveIntensity = 0.85;
  const pilot = paint('#ffdd85', 0.04, 0.35);
  pilot.emissive.set('#efac55');
  pilot.emissiveIntensity = 0.9;
  const flame = turned(exhaust, amber, [
    [0.001, -0.178, 0],
    [0.059, -0.08, 0],
    [0.071, -0.013, 0],
    [0.065, 0, 0],
  ]);
  flame.scale.x = 0.88;
  const core = turned(exhaust, pilot, [
    [0.002, -0.13, 0],
    [0.041, -0.047, 0],
    [0.049, 0, 0],
  ]);
  core.position.z = 0.046;
  rocket.rotation.y = 0.67;
  for (const node of [...arms, ...legs, robotHead, trunk, duck, robot, rocket, exhaust]) castTogether(node);

  let kind: ToyKind = 'duck';
  function setToy(value: ToyKind) {
    kind = value;
    duck.visible = value === 'duck';
    robot.visible = value === 'robot';
    rocket.visible = value === 'rocket';
  }
  function update(clock: number, activity: number) {
    if (kind === 'duck') duckKey.rotation.z = 0.34 + clock * (0.64 + activity * 0.5);
    if (kind === 'robot') {
      const walk = Math.sin(clock * 5.0);
      legs.forEach((leg, i) => {
        const step = walk * (i === 0 ? 1 : -1);
        leg.rotation.x = 0.3 * step;
        leg.position.y = 0.3 + 0.027 * Math.max(0, step);
      });
      arms.forEach((arm, i) => {
        const s = i === 0 ? 1 : -1;
        arm.rotation.x = -s * 0.33 * walk;
        arm.rotation.z = s * 0.12;
      });
      trunk.rotation.z = 0.033 * walk;
      robotHead.rotation.y = 0.14 * Math.sin(clock * 2.5);
      robotKey.rotation.z = clock * 1.2;
    }
    if (kind === 'rocket') {
      exhaust.scale.set(
        0.92 + 0.14 * Math.sin(clock * 11),
        0.65 + 0.27 * Math.sin(clock * 18) + 0.13 * Math.sin(clock * 27),
        1,
      );
      rocket.position.y = 0.009 + 0.013 * Math.pow(Math.sin(clock * 3.4), 2) * activity;
      rocket.rotation.z = 0.015 * Math.sin(clock * 5.4) * activity;
    }
  }
  function setColor(hex: string) {
    enamel.color.set(hex);
    wingEnamel.color.copy(enamel.color).multiplyScalar(0.83);
  }
  setToy('duck');
  return { group, enamel, setToy, setColor, update };
}

// A repeatable fine casting grain across the long painted cheeks and plated hydraulic fittings.
export function finishCastings(group: THREE.Group, metals: Surface[]) {
  let seed = 4201;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const size = 96,
    pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const brushing = noise() * 0.14;
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4;
      const grain = noise();
      const patina = grain > 0.985 ? 0.44 : 0.78 + brushing + 0.08 * grain;
      pixels[k] = pixels[k + 1] = pixels[k + 2] = Math.round(patina * 255);
      pixels[k + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  for (const mat of metals) {
    mat.map = texture;
    mat.needsUpdate = true;
  }
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh) || !metals.includes(child.material)) continue;
    const geometry = child.geometry,
      pos = geometry.attributes.position!,
      normal = geometry.attributes.normal!;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(normal.getX(i)),
        ny = Math.abs(normal.getY(i)),
        nz = Math.abs(normal.getZ(i));
      uv[i * 2] = (nx > ny && nx > nz ? pos.getZ(i) : pos.getX(i)) * 2.5;
      uv[i * 2 + 1] = (ny > nz && ny > nx ? pos.getZ(i) : pos.getY(i)) * 2.5;
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
}
