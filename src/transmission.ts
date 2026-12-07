import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tau = Math.PI * 2;
const wheelX = -0.23;
const wheelY = 1.16;
const outputX = 0.267;
const outputY = 0.875;
const stroke = 0.131;
const rodLength = 0.39;

function enamel(color: number, metalness: number, roughness: number) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function relief(shape: THREE.Shape, depth: number, bevel = 0.007) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 16,
    steps: 1,
  });
  return geometry.translate(0, 0, -depth / 2);
}

function hole(shape: THREE.Shape, x: number, y: number, radius: number) {
  const cut = new THREE.Path();
  cut.absarc(x, y, radius, 0, tau, true);
  shape.holes.push(cut);
}

function ring(outer: number, inner: number, depth: number) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, tau, false);
  hole(shape, 0, 0, inner);
  return relief(shape, depth);
}

function gear(radius: number, teeth: number) {
  const shape = new THREE.Shape();
  const pitch = tau / teeth;
  for (let tooth = 0; tooth < teeth; tooth++) {
    for (const [fraction, scale] of [
      [0, 0.86],
      [0.15, 0.86],
      [0.31, 1],
      [0.57, 1],
      [0.75, 0.86],
    ] as const) {
      const angle = pitch * (tooth + fraction);
      const x = Math.cos(angle) * radius * scale;
      const y = Math.sin(angle) * radius * scale;
      if (tooth === 0 && fraction === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  hole(shape, 0, 0, 0.044);
  for (let i = 0; i < 5; i++) {
    const angle = (i * tau) / 5;
    hole(shape, radius * 0.54 * Math.cos(angle), radius * 0.54 * Math.sin(angle), radius * 0.145);
  }
  return relief(shape, 0.073, 0.0025);
}

function pedestal() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.45, 0.08);
  shape.lineTo(-0.45, 0.15);
  shape.bezierCurveTo(-0.31, 0.22, -0.21, 0.78, -0.16, 1.15);
  shape.bezierCurveTo(-0.16, 1.37, 0.16, 1.37, 0.16, 1.15);
  shape.bezierCurveTo(0.21, 0.78, 0.31, 0.22, 0.45, 0.15);
  shape.lineTo(0.45, 0.08);
  shape.lineTo(0.23, 0.08);
  shape.bezierCurveTo(0.15, 0.32, 0.12, 0.62, 0.04, 0.74);
  shape.quadraticCurveTo(0, 0.81, -0.04, 0.74);
  shape.bezierCurveTo(-0.12, 0.62, -0.15, 0.32, -0.23, 0.08);
  shape.closePath();
  return relief(shape, 0.102, 0.016);
}

// Distinct materials share a draw call on each rigid part, including its fasteners.
function batchRigidParts(group: THREE.Group) {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const child of [...group.children]) {
    if (child instanceof THREE.Group) {
      batchRigidParts(child);
      continue;
    }
    if (!(child instanceof THREE.Mesh)) continue;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    child.updateMatrix();
    geometry.applyMatrix4(child.matrix);
    const parts = batches.get(child.material) ?? [];
    parts.push(geometry);
    batches.set(child.material, parts);
    group.remove(child);
    child.geometry.dispose();
  }
  for (const [material, parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    parts.forEach((geometry) => geometry.dispose());
  }
}

function rampDistance(seconds: number, rise: number) {
  if (seconds <= 0) return 0;
  return seconds < rise ? (seconds * seconds) / (2 * rise) : seconds - rise / 2;
}

function wheelAngle(t: number) {
  return 4.7 * (rampDistance(t - 4.07, 0.64) - rampDistance(t - 7.3, 2.3));
}

export function createTransmission() {
  const group = new THREE.Group();
  group.name = 'Domino release and flywheel transmission';
  const green = enamel(0x315d56, 0.47, 0.3);
  const red = enamel(0xaa3e30, 0.38, 0.24);
  const brass = enamel(0xc79a48, 0.72, 0.29);
  const steel = enamel(0xa6adb0, 0.8, 0.24);
  const iron = enamel(0x394340, 0.62, 0.35);
  const wood = enamel(0xc99350, 0.04, 0.55);
  const ivory = enamel(0xf0d69e, 0.06, 0.46);
  const ink = enamel(0x312820, 0.12, 0.5);

  function piece(
    parent: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function box(
    parent: THREE.Group,
    width: number,
    height: number,
    depth: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
  ) {
    return piece(parent, new THREE.BoxGeometry(width, height, depth), material, x, y, z);
  }
  function axle(
    parent: THREE.Group,
    radius: number,
    length: number,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    sides = 32,
  ) {
    return piece(
      parent,
      new THREE.CylinderGeometry(radius, radius, length, sides).rotateX(Math.PI / 2),
      material,
      x,
      y,
      z,
    );
  }
  function shaftGroup(name: string, x: number, y: number, z: number) {
    const part = new THREE.Group();
    part.name = name;
    part.position.set(x, y, z);
    group.add(part);
    return part;
  }

  // Open cast-iron frames let the red wheel read clearly through the two bearings.
  for (const z of [-0.64, -0.02]) {
    piece(group, pedestal(), green, wheelX, 0, z);
    box(group, 1.01, 0.09, 0.26, green, wheelX, 0.075, z);
    box(group, 0.99, 0.032, 0.24, iron, wheelX, 0.024, z);
    axle(group, 0.155, 0.14, brass, wheelX, wheelY, z);
    axle(group, 0.112, 0.15, iron, wheelX, wheelY, z);
    for (const dx of [-0.409, 0.409]) {
      piece(group, new THREE.CylinderGeometry(0.036, 0.036, 0.035, 6), steel, wheelX + dx, 0.135, z);
    }
  }
  axle(group, 0.073, 0.99, steel, wheelX, wheelY, -0.23);
  const wheel = shaftGroup('Red cast flywheel', wheelX, wheelY, -0.32);
  piece(wheel, ring(0.748, 0.643, 0.105), red);
  piece(wheel, ring(0.762, 0.737, 0.127), steel);
  for (const z of [-0.057, 0.057]) {
    piece(wheel, new THREE.TorusGeometry(0.701, 0.008, 6, 80), brass, 0, 0, z);
  }
  const spoke = new THREE.Shape();
  spoke.moveTo(0.075, -0.048);
  spoke.bezierCurveTo(0.27, 0.018, 0.43, -0.004, 0.657, -0.102);
  spoke.lineTo(0.669, -0.046);
  spoke.bezierCurveTo(0.48, 0.096, 0.29, 0.16, 0.074, 0.068);
  spoke.closePath();
  for (let i = 0; i < 7; i++) {
    piece(wheel, relief(spoke, 0.064), red).rotation.z = (i * tau) / 7;
  }
  axle(wheel, 0.146, 0.157, red, 0, 0, 0);
  axle(wheel, 0.091, 0.18, brass, 0, 0, 0);

  const driver = shaftGroup('Flywheel pinion', wheelX, wheelY, 0.118);
  piece(driver, gear(0.291, 20), brass);
  axle(driver, 0.07, 0.101, steel, 0, 0, 0, 6);
  const crank = shaftGroup('Countershaft and eccentric crank', outputX, outputY, 0.118);
  const counterStand = pedestal();
  counterStand.scale(0.68, outputY / wheelY, 1);
  piece(group, counterStand, green, outputX, 0, -0.08);
  box(group, 0.68, 0.084, 0.28, green, outputX, 0.048, -0.08);
  axle(group, 0.103, 0.25, brass, outputX, outputY, -0.038);
  piece(crank, gear(0.306, 21), brass);
  axle(crank, 0.076, 0.14, iron, 0, 0, 0);
  const phase = -(wheelAngle(6.2) * 20) / 21;
  const arm = new THREE.Group();
  arm.rotation.z = phase;
  crank.add(arm);
  box(arm, 0.18, 0.052, 0.042, red, 0.065, 0, 0.092);
  axle(arm, 0.039, 0.09, brass, stroke, 0, 0.112);
  axle(arm, 0.037, 0.053, steel, 0, 0, 0.1, 6);

  const rod = shaftGroup('Polished connecting rod', 0, 0, 0.265);
  box(rod, rodLength, 0.034, 0.028, steel, rodLength / 2, 0, 0);
  for (const x of [0, rodLength]) {
    axle(rod, 0.046, 0.032, brass, x, 0, 0);
    axle(rod, 0.023, 0.043, iron, x, 0, 0.002, 6);
  }
  const slider = shaftGroup('Output crosshead', 0, outputY, 0.251);
  box(slider, 0.14, 0.077, 0.09, brass, 0.026, 0, 0);
  box(group, 0.44, 0.054, 0.185, green, 0.638, outputY - 0.071, 0.248);
  for (const x of [0.46, 0.77]) {
    box(group, 0.065, outputY - 0.1, 0.09, iron, x, (outputY - 0.1) / 2, 0.212);
    box(group, 0.16, 0.045, 0.19, green, x, 0.024, 0.212);
  }

  // The short trestle aligns the first ivory domino with the exit of the marble rail.
  const dominoes: THREE.Group[] = [];
  const lane = shaftGroup('Domino trestle', -0.565, 0, 0.333);
  lane.rotation.y = -0.18;
  box(lane, 1.17, 0.083, 0.35, wood, 0, 0.16, 0);
  for (const x of [-0.45, 0.45]) {
    box(lane, 0.09, 0.13, 0.27, green, x, 0.062, 0);
  }
  for (let i = 0; i < 5; i++) {
    const pivot = new THREE.Group();
    lane.add(pivot);
    pivot.position.set(-0.482 + 0.194 * i, 0.202, 0);
    box(pivot, 0.077, 0.445, 0.205, i % 2 === 0 ? ivory : wood, -0.0385, 0.223, 0);
    box(pivot, 0.003, 0.012, 0.155, ink, 0.001, 0.227, 0);
    for (let dot = 0; dot < i + 2; dot++) {
      const y = dot < 3 ? 0.31 + 0.032 * (dot % 2) : 0.13 + 0.028 * (dot % 2);
      const z = ((dot % 3) - 1) * 0.052;
      piece(
        pivot,
        new THREE.CylinderGeometry(0.013, 0.013, 0.004, 9).rotateZ(-Math.PI / 2),
        ink,
        0.002,
        y,
        z,
      );
    }
    dominoes.push(pivot);
  }

  const latch = shaftGroup('Flywheel release latch', -0.08, 0.322, 0.305);
  box(latch, 0.074, 0.365, 0.12, red, 0, 0.112, 0);
  box(latch, 0.077, 0.068, 0.55, iron, 0, -0.048, -0.21);
  axle(group, 0.049, 0.41, brass, -0.08, 0.322, 0.297);
  box(group, 0.075, 0.31, 0.07, green, -0.08, 0.155, 0.145);
  batchRigidParts(group);

  const update = (t: number, _clock: number) => {
    for (let i = 0; i < dominoes.length; i++) {
      const fall = THREE.MathUtils.clamp((t - 3.2 - i * 0.17) / 0.34, 0, 1);
      // Each block rests against the one ahead with the last against the trip lever.
      dominoes[i]!.rotation.z = -(i === 4 ? 1.46 : 1.14) * fall * fall;
    }
    latch.rotation.z = -0.78 * THREE.MathUtils.smoothstep(t, 4.0, 4.25);
    const rotation = wheelAngle(t);
    wheel.rotation.z = driver.rotation.z = -rotation;
    crank.rotation.z = (rotation * 20) / 21;
    const angle = phase + crank.rotation.z;
    const pinX = outputX + Math.cos(angle) * stroke;
    const pinY = outputY + Math.sin(angle) * stroke;
    const deltaY = outputY - pinY;
    const deltaX = Math.sqrt(rodLength * rodLength - deltaY * deltaY);
    rod.position.set(pinX, pinY, 0.265);
    rod.rotation.z = Math.atan2(deltaY, deltaX);
    slider.position.x = pinX + deltaX;
  };
  update(-1, 0);
  return { group, update };
}
