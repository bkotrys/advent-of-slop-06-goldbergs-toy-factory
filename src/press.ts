import * as THREE from 'three';
import {
  paint,
  castTogether,
  block,
  cylinder,
  ellipsoid,
  pipe,
  part,
  createToys,
  finishCastings,
  type Position,
  type ToyFault,
} from './toys';
const tau = Math.PI * 2;

export function createPress() {
  const group = new THREE.Group();
  group.name = 'Duck forming press and delivery conveyor';
  const casting = new THREE.Group();
  const ram = new THREE.Group();
  const spring = new THREE.Group();
  const dialPointer = new THREE.Group();
  const trigger = new THREE.Group();
  const toys = createToys();
  const product = toys.group;
  product.name = 'duck';
  const tread = new THREE.Group();
  const blank = new THREE.Group();
  group.add(casting, ram, spring, dialPointer, trigger, tread, product, blank);

  const teal = paint('#266563', 0.49, 0.34);
  const greenEdge = paint('#53847b', 0.53, 0.37);
  const iron = paint('#293538', 0.76, 0.41);
  const steel = paint('#aeb7ac', 0.83, 0.25);
  const brass = paint('#bc914d', 0.79, 0.29);
  const copper = paint('#bf6c43', 0.68, 0.29);
  const belt = paint('#333c3a', 0.13, 0.76);
  const treadRubber = paint('#515955', 0.15, 0.64);
  const lacquer = paint('#a73f2e', 0.42, 0.34);
  const ivory = paint('#f0ddaf', 0.16, 0.55);
  const pressX = 1.69,
    laneZ = 0.15;
  block(casting, iron, [pressX, 0.065, -0.11], [1.37, 0.13, 1.61], 0.065);
  block(casting, teal, [pressX, 0.18, -0.12], [1.3, 0.2, 1.52], 0.075);
  for (const x of [pressX - 0.53, pressX + 0.53]) {
    for (const z of [-0.74, 0.51]) {
      cylinder(casting, brass, [x, 0.282, z], 0.067, 0.022);
      cylinder(casting, iron, [x, 0.31, z], 0.049, 0.045, 6);
    }
  }

  // Two deep curved cheeks form an open throat. The die faces forward over the belt.
  const cheek = new THREE.Shape();
  cheek.moveTo(-0.72, 0.25);
  cheek.lineTo(-0.27, 0.25);
  cheek.quadraticCurveTo(-0.38, 0.67, -0.39, 1.35);
  cheek.quadraticCurveTo(-0.4, 1.79, -0.16, 1.84);
  cheek.lineTo(0.41, 1.84);
  cheek.lineTo(0.41, 2.2);
  cheek.lineTo(-0.22, 2.2);
  cheek.quadraticCurveTo(-0.75, 2.2, -0.77, 1.72);
  cheek.lineTo(-0.77, 0.45);
  cheek.closePath();
  for (const x of [pressX - 0.32, pressX + 0.18]) {
    const side = new THREE.ExtrudeGeometry(cheek, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.035,
      bevelThickness: 0.027,
      curveSegments: 18,
    });
    // Shape X is world Z. Extrusion depth points to world -X.
    side.rotateY(-Math.PI / 2);
    part(casting, side, teal, x + 0.15, 0, 0);
  }
  block(casting, teal, [pressX, 2.0, -0.02], [0.7, 0.38, 0.8], 0.07);
  for (const z of [-0.58, -0.24]) {
    cylinder(casting, brass, [pressX - 0.33, 1.02, z], 0.045, 0.07, 6).rotation.z = Math.PI / 2;
    cylinder(casting, brass, [pressX + 0.36, 1.02, z], 0.045, 0.07, 6).rotation.z = Math.PI / 2;
  }

  // Copper feed line and the pressure gauge are connected to the hydraulic cylinder.
  pipe(
    casting,
    copper,
    [
      [pressX + 0.24, 0.3, -0.64],
      [pressX + 0.36, 0.43, -0.64],
      [pressX + 0.36, 1.63, -0.64],
      [pressX + 0.36, 2.16, -0.57],
      [pressX + 0.35, 2.25, -0.42],
      [pressX + 0.1, 2.25, -0.36],
    ],
    0.038,
  );
  cylinder(casting, brass, [pressX, 2.16, laneZ], 0.19, 0.22);
  cylinder(casting, teal, [pressX, 2.33, laneZ], 0.145, 0.22);
  cylinder(casting, brass, [pressX, 2.45, laneZ], 0.16, 0.043);
  cylinder(casting, iron, [pressX, 1.77, laneZ], 0.22, 0.17);
  cylinder(casting, brass, [pressX, 1.7, laneZ], 0.244, 0.048);

  // Split retaining collars, a knurled filler cap, and an external oil-level sight tube.
  for (const y of [2.22, 2.37, 2.405]) cylinder(casting, brass, [pressX, y, laneZ], 0.151, 0.014, 32);
  cylinder(casting, iron, [pressX, 2.489, laneZ], 0.1, 0.045, 18);
  for (const y of [0.67, 1.43]) {
    block(casting, teal, [pressX + 0.37, y, -0.54], [0.09, 0.097, 0.19], 0.014);
    cylinder(casting, brass, [pressX + 0.395, y, -0.47], 0.063, 0.086, 12);
  }
  cylinder(casting, steel, [pressX + 0.395, 1.05, -0.47], 0.042, 0.73);
  cylinder(casting, copper, [pressX + 0.395, 0.855, -0.47], 0.046, 0.36);
  for (const y of [0.78, 0.91, 1.04, 1.17, 1.3])
    cylinder(casting, iron, [pressX + 0.395, y, -0.47], 0.046, 0.012);
  for (const x of [pressX - 0.238, pressX + 0.238]) {
    cylinder(casting, brass, [x, 1.875, 0.386], 0.033, 0.026, 6).rotation.x = Math.PI / 2;
  }

  const gaugeX = pressX,
    gaugeY = 2.09,
    gaugeZ = 0.452;
  cylinder(casting, brass, [gaugeX, gaugeY, gaugeZ], 0.148, 0.07, 40).rotation.x = Math.PI / 2;
  cylinder(casting, ivory, [gaugeX, gaugeY, gaugeZ + 0.038], 0.122, 0.012, 40).rotation.x = Math.PI / 2;
  for (let i = 0; i < 11; i++) {
    const a = -2.2 + i * 0.44;
    const mark = block(
      casting,
      iron,
      [gaugeX + Math.sin(a) * 0.098, gaugeY + Math.cos(a) * 0.098, gaugeZ + 0.047],
      [0.008, i % 2 === 0 ? 0.026 : 0.014, 0.008],
      0.001,
    );
    mark.rotation.z = -a;
  }
  dialPointer.position.set(gaugeX, gaugeY, gaugeZ + 0.058);
  block(dialPointer, lacquer, [0, 0.046, 0], [0.012, 0.094, 0.012], 0.003);
  cylinder(casting, brass, [gaugeX, gaugeY, gaugeZ + 0.068], 0.017, 0.012, 16).rotation.x = Math.PI / 2;

  // The spring sits between the fixed bearing and the moving platen.
  ram.position.set(pressX, 1.48, laneZ);
  cylinder(ram, steel, [0, 0.25, 0], 0.092, 0.64);
  cylinder(ram, brass, [0, 0.025, 0], 0.21, 0.075);
  block(ram, iron, [0, -0.045, 0], [0.63, 0.12, 0.58], 0.045);
  cylinder(ram, brass, [0, -0.145, 0], 0.23, 0.095);
  spring.position.set(pressX, 1.51, laneZ);
  const coil: Position[] = [];
  for (let i = 0; i <= 112; i++) {
    const f = i / 112,
      a = f * 7 * tau;
    coil.push([Math.cos(a) * 0.152, f * 0.18, Math.sin(a) * 0.152]);
  }
  pipe(spring, copper, coil, 0.016, 140);

  trigger.position.set(1.13, 0.61, 0.25);
  cylinder(casting, brass, [1.13, 0.61, 0.25], 0.075, 0.12).rotation.x = Math.PI / 2;
  block(casting, teal, [1.13, 0.424, 0.23], [0.15, 0.4, 0.14]);
  block(trigger, brass, [0, 0.124, 0], [0.055, 0.28, 0.052]);
  block(trigger, brass, [-0.124, 0.277, 0], [0.265, 0.058, 0.052]);
  ellipsoid(trigger, lacquer, [-0.263, 0.28, 0], [0.05, 0.062, 0.061]);

  // Main belt with turning rollers, raised steel guides, and cast iron legs.
  const beltY = 0.454;
  block(casting, belt, [2.4, beltY, laneZ], [2.62, 0.18, 0.64], 0.082);
  for (const x of [1.13, 3.66]) {
    cylinder(casting, iron, [x, beltY, laneZ], 0.095, 0.76, 30).rotation.x = Math.PI / 2;
    cylinder(casting, brass, [x, beltY, laneZ + 0.386], 0.059, 0.047, 18).rotation.x = Math.PI / 2;
  }
  for (const z of [laneZ - 0.363, laneZ + 0.363]) {
    block(casting, teal, [2.41, 0.39, z], [2.65, 0.155, 0.052], 0.04);
    block(casting, greenEdge, [2.41, 0.467, z], [2.51, 0.025, 0.057], 0.009);
    for (const x of [1.3, 1.95, 2.61, 3.5]) {
      cylinder(casting, brass, [x, 0.393, z + Math.sign(z - laneZ) * 0.036], 0.027, 0.025, 6).rotation.x =
        Math.PI / 2;
    }
  }
  for (const x of [2.48, 3.48]) {
    for (const z of [laneZ - 0.28, laneZ + 0.28]) {
      block(casting, iron, [x, 0.195, z], [0.105, 0.38, 0.105]);
      block(casting, brass, [x, 0.034, z], [0.18, 0.06, 0.16]);
    }
  }
  for (let i = 0; i < 26; i++) {
    block(tread, treadRubber, [1.15 + i * 0.1, 0.546, laneZ], [0.018, 0.008, 0.58], 0.003);
  }
  // A shallow brass rail catches the toy before the end of the belt.
  for (const z of [laneZ - 0.38, laneZ + 0.38]) {
    pipe(
      casting,
      brass,
      [
        [3.12, 0.47, z],
        [3.16, 0.585, z],
        [3.24, 0.62, z],
        [3.6, 0.62, z],
        [3.66, 0.56, z],
        [3.66, 0.48, z],
      ],
      0.021,
    );
  }
  block(casting, lacquer, [3.69, 0.55, laneZ], [0.07, 0.14, 0.63]);

  cylinder(blank, toys.enamel, [0, 0.024, 0], 0.223, 0.048, 40);
  blank.position.set(pressX, 0.55, laneZ);

  for (const body of [casting, ram, spring, tread, trigger, dialPointer, blank]) castTogether(body);

  finishCastings(casting, [teal, iron, brass, steel, copper]);
  const escapedSpring = new THREE.Group();
  const springPoints: Position[] = [];
  for (let i = 0; i <= 96; i++) {
    const progress = i / 96,
      angle = progress * 4 * tau;
    springPoints.push([0.11 * Math.cos(angle), progress, 0.11 * Math.sin(angle)]);
  }
  pipe(escapedSpring, brass, springPoints, 0.013, 96);
  castTogether(escapedSpring);
  group.add(escapedSpring);
  let fault: ToyFault = 'none';

  function ease(t: number, from: number, to: number) {
    const f = THREE.MathUtils.clamp((t - from) / (to - from), 0, 1);
    return f * f * (3 - 2 * f);
  }

  let lastTime = -1,
    lastClock = 0;
  function update(t: number, clock: number) {
    lastTime = t;
    lastClock = clock;
    const idle = t < 0;
    const stamp = ease(t, 6.23, 6.87) - ease(t, 7.12, 7.58);
    const proof = ease(t, 7.6, 7.86) - ease(t, 7.94, 8.23);
    const travel = ease(t, 8.35, 10.62);
    const drop = stamp * 0.711 + proof * 0.483;
    ram.position.y = 1.48 - drop;
    spring.position.y = 1.51 - drop;
    spring.scale.y = 1 + drop / 0.18;
    trigger.rotation.z = -0.46 * (ease(t, 6.12, 6.46) - ease(t, 7.78, 8.18));
    dialPointer.rotation.z = 0.72 - 0.045 * Math.sin(clock * 1.8) - 1.95 * (stamp + 0.48 * proof);
    blank.visible = !idle && t < 7.17;
    tread.position.x = (travel * 1.54) % 0.1;

    const outgoing = idle || t < 0.72;
    // The product remains a blank while the dies meet. Its silhouette unfolds as
    // the carriage clears the throat, then the inspector can see the full form.
    const formed = ease(t, 7.16, 8.24);
    const emerges = ease(t, 8.35, 9.69);
    const farewell = outgoing && !idle ? ease(t, 0.04, 0.7) : 0;
    product.visible = outgoing || t >= 7.16;
    const landingAge = Math.max(0, t - 10.62);
    const landing = Math.sin(landingAge * 17) * Math.exp(-landingAge * 3.9);
    const inspect = ease(t, 10.7, 10.98) - ease(t, 11.45, 11.78);
    const reveal = outgoing ? 1 : formed * (0.25 + 0.75 * emerges);
    const handoff = outgoing ? 1 - farewell * 0.97 : 1;
    const faultWeight = outgoing ? 1 : emerges;
    const flat = fault === 'flat' ? faultWeight : 0;
    const inflated = fault === 'overblown' ? faultWeight : 0;
    const bounce = Math.sin(clock * 7.4);
    const springHeight = inflated * (0.12 + 0.07 * bounce);
    const width = (1 + 0.32 * flat + 0.24 * inflated) * handoff;
    product.position.set(
      outgoing ? 3.16 + farewell * 0.14 : pressX + (3.16 - pressX) * travel,
      0.549 + 0.038 * Math.abs(landing) + springHeight,
      laneZ + 0.15 * (outgoing ? 1 : travel),
    );
    product.scale.set(
      width,
      Math.max(0.015, reveal) *
        handoff *
        (1 - 0.67 * flat + 0.27 * inflated) *
        (1 - 0.075 * Math.abs(landing)),
      width * (1 + 0.1 * flat),
    );
    product.rotation.set(
      0.055 * inflated * Math.cos(clock * 6.2),
      -0.63 - 0.29 * inspect,
      0.075 * landing + 0.12 * inflated * bounce + 0.075 * flat + 0.008 * (idle ? Math.sin(clock * 1.7) : 0),
    );
    escapedSpring.visible = product.visible && inflated > 0.01;
    escapedSpring.position.set(product.position.x, 0.548, product.position.z);
    escapedSpring.scale.set(handoff, springHeight, handoff);
    toys.update(clock, outgoing ? 1 : emerges);
  }
  function setFault(value: ToyFault) {
    fault = value;
    update(lastTime, lastClock);
  }
  update(-1, 0);
  return { group, update, setColor: toys.setColor, setToy: toys.setToy, setFault };
}
