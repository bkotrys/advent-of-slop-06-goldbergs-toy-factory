import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
const TAU = 2 * Math.PI;
const v = (p: Point) => new THREE.Vector3(...p);
const yAxis = new THREE.Vector3(0, 1, 0);

function canvasMap(width: number, height: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// The rectangular light sources are the window panes, shaded lamps and ceiling
// bounce of the photographed room. HDR intensities keep machined rims reflective.
export function workshopReflections(renderer: THREE.WebGLRenderer) {
  const width = 256,
    height = 128,
    data = new Float32Array(width * height * 4);
  const feather = (n: number) => THREE.MathUtils.smoothstep(n, 0, 1);
  function card(lon: number, lat: number, x: number, y: number, w: number, h: number, edge: number) {
    const dx = Math.abs(Math.atan2(Math.sin(lon - x), Math.cos(lon - x)));
    return feather((w - dx) / edge) * feather((h - Math.abs(lat - y)) / edge);
  }
  for (let j = 0; j < height; j++) {
    const lat = ((j + 0.5) / height - 0.5) * Math.PI;
    for (let i = 0; i < width; i++) {
      const lon = ((i + 0.5) / width - 0.5) * TAU,
        k = (j * width + i) * 4;
      const tungsten = card(lon, lat, 1.85, 0.69, 0.61, 0.37, 0.16);
      const lamp = card(lon, lat, -0.54, 0.72, 0.17, 0.24, 0.045);
      const glazing = card(lon, lat, -2.92, 0.22, 0.54, 0.48, 0.05);
      const mullions =
        Math.abs(Math.sin((lon + 2.94) * 11.5)) < 0.13 || Math.abs(Math.sin((lat - 0.12) * 10)) < 0.13
          ? 0.16
          : 1;
      const window = glazing * mullions;
      const transom = card(lon, lat, 0.38, 0.45, 0.21, 0.67, 0.06);
      const bounce = lat < 0 ? 0.13 : 0.055;
      data[k] = bounce + 5.7 * tungsten + 12 * lamp + 1.44 * window + 2.05 * transom;
      data[k + 1] = bounce * 0.69 + 4.7 * tungsten + 7.2 * lamp + 2.55 * window + 1.67 * transom;
      data[k + 2] = bounce * 0.51 + 3.55 * tungsten + 3.26 * lamp + 4.38 * window + 1.28 * transom;
      data[k + 3] = 1;
    }
  }
  const panorama = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  panorama.mapping = THREE.EquirectangularReflectionMapping;
  panorama.colorSpace = THREE.LinearSRGBColorSpace;
  panorama.needsUpdate = true;
  const generator = new THREE.PMREMGenerator(renderer);
  const reflection = generator.fromEquirectangular(panorama).texture;
  generator.dispose();
  panorama.dispose();
  return reflection;
}

export function seasonMetal(groups: THREE.Group[]) {
  // Hairline abrasion and small casting pits catch the inspection light on
  // bare shafts and painted housings. The toy keeps its separate lithography.
  const wear = canvasMap(256, 256, (c) => {
    let seed = 1937;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const image = c.createImageData(256, 256);
    for (let i = 0; i < image.data.length; i += 4) {
      const value = 226 + 26 * random();
      image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
    c.putImageData(image, 0, 0);
    for (let i = 0; i < 460; i++) {
      const x = random() * 256,
        y = random() * 256;
      c.lineWidth = random() * 0.45 + 0.28;
      c.strokeStyle = i % 5 ? 'rgba(47,40,31,.28)' : 'rgba(255,252,237,.9)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 4 + random() * 30, y + (random() - 0.45) * 1.1);
      c.stroke();
    }
    for (let i = 0; i < 550; i++) {
      c.fillStyle = 'rgba(45,37,29,.3)';
      const x = random() * 256,
        y = random() * 256;
      c.fillRect(x, y, 0.4 + random(), 0.4 + random());
    }
  });
  wear.wrapS = wear.wrapT = THREE.RepeatWrapping;
  const materials = new Set<THREE.MeshStandardMaterial>();
  for (const group of groups)
    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      for (const material of [obj.material].flat()) {
        if (material instanceof THREE.MeshStandardMaterial && material.metalness > 0.19 && !material.map)
          materials.add(material);
      }
    });
  for (const m of materials) {
    m.map = wear;
    m.bumpMap = wear;
    m.bumpScale = 0.0028;
    m.needsUpdate = true;
  }
}

// Project one photograph across the workshop wall and bench. Their different depths
// provide parallax on orbit and keep the timber still under the machine's feet.
export function createRoom(scene: THREE.Scene, invalidate: () => void) {
  const projector = new THREE.Matrix4();
  const crop = new THREE.Vector2(1, 1);
  const ready = { value: 0 };
  const photograph = new THREE.TextureLoader().load(
    new URL('./art/night-workshop.webp', import.meta.url).href,
    () => {
      ready.value = 1;
      invalidate();
    },
  );
  photograph.colorSpace = THREE.SRGBColorSpace;
  photograph.wrapS = photograph.wrapT = THREE.MirroredRepeatWrapping;
  photograph.anisotropy = 4;
  const surface = new THREE.ShaderMaterial({
    uniforms: { photo: { value: photograph }, projector: { value: projector }, crop: { value: crop }, ready },
    toneMapped: false,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform mat4 projector;
      varying vec4 photoPosition;
      void main(){
        vec4 world = modelMatrix * vec4(position,1.);
        photoPosition = projector * world;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D photo;
      uniform vec2 crop;
      uniform float ready;
      varying vec4 photoPosition;
      void main(){
        vec2 uv = .5 + .5 * crop * photoPosition.xy / max(.01, photoPosition.w);
        vec2 edgeUv = clamp(uv,vec2(.003),vec2(.997));
        float outside = length(uv-edgeUv);
        vec3 middle = texture2D(photo,edgeUv).rgb;
        vec3 border = texture2D(photo,uv,3.0+4.0*smoothstep(.0,.12,outside)).rgb * .64;
        vec3 field = mix(middle,border,smoothstep(.0,.10,outside));
        gl_FragColor = vec4(mix(vec3(.025,.021,.019),field,ready),1.);
        #include <colorspace_fragment>
      }`,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(110, 85), surface);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.584, 40.2);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(110, 70), surface);
  wall.position.set(0, 32, -6.5);
  const shadows = new THREE.Mesh(
    floor.geometry,
    new THREE.ShadowMaterial({ color: 0x0e0805, opacity: 0.49, depthWrite: false }),
  );
  shadows.rotation.copy(floor.rotation);
  shadows.position.copy(floor.position).y += 0.001;
  shadows.receiveShadow = true;
  scene.add(floor, wall, shadows);

  // Painted contact occlusion stays anchored both under the machine and under
  // small bolted fixtures whose gaps are too narrow for a realtime shadow map.
  const footShadow = canvasMap(512, 192, (c) => {
    c.filter = 'blur(9px)';
    c.fillStyle = 'rgba(19,10,3,.88)';
    c.fillRect(19, 29, 474, 139);
  });
  const grounded = new THREE.Mesh(
    new THREE.PlaneGeometry(9.0, 3.8),
    new THREE.MeshBasicMaterial({ map: footShadow, transparent: true, depthWrite: false, toneMapped: false }),
  );
  grounded.rotation.x = -Math.PI / 2;
  grounded.position.set(0, -0.581, 0);
  scene.add(grounded);
  const topShadow = canvasMap(768, 256, (c) => {
    const masks = [
      [-3.15, -0.19, 0.62, 0.6],
      [-2.08, 0.22, 0.44, 0.18],
      [-1.72, -0.85, 0.54, 0.56],
      [-0.2, -0.28, 0.85, 0.64],
      [-0.55, 0.3, 0.65, 0.26],
      [1.63, -0.16, 0.73, 0.78],
      [3.07, 0.22, 1, 0.5],
      [3.69, -1, 0.26, 0.22],
    ];
    for (const [x, z, rx, rz] of masks as [number, number, number, number][]) {
      c.save();
      c.translate((0.5 + x / 8.32) * 768, (0.5 + z / 2.72) * 256);
      c.scale(rx * 93, rz * 94);
      const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      gradient.addColorStop(0, 'rgba(25,12,4,.47)');
      gradient.addColorStop(0.4, 'rgba(25,12,4,.31)');
      gradient.addColorStop(1, 'rgba(25,12,4,0)');
      c.fillStyle = gradient;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
  });
  const ambient = new THREE.Mesh(
    new THREE.PlaneGeometry(8.32, 2.72),
    new THREE.MeshBasicMaterial({ map: topShadow, transparent: true, depthWrite: false, toneMapped: false }),
  );
  ambient.rotation.x = -Math.PI / 2;
  ambient.position.y = 0.002;
  scene.add(ambient);
  return (reference: THREE.PerspectiveCamera, aspect: number) => {
    projector.multiplyMatrices(reference.projectionMatrix, reference.matrixWorldInverse);
    const imageAspect = photograph.image ? photograph.image.width / photograph.image.height : 2.5;
    const ratio = aspect / imageAspect;
    crop.set(Math.min(1, ratio), Math.min(1, 1 / ratio));
  };
}

const metal = (color: number, roughness: number, metalness: number) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function gaugeFace() {
  return canvasMap(256, 256, (c) => {
    c.fillStyle = '#e9d9af';
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.strokeStyle = '#61523e';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, 119, 0, TAU);
    c.stroke();
    for (let i = 0; i <= 40; i++) {
      const angle = ((-132 + i * 6.6) * Math.PI) / 180;
      c.save();
      c.rotate(angle);
      c.fillStyle = i > 31 ? '#a74427' : '#332f28';
      c.fillRect(-1.5, -105, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 14 : 7);
      c.restore();
    }
    c.fillStyle = '#302e29';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 17px Georgia, serif';
    for (let i = 0; i <= 4; i++) {
      const a = ((-132 + i * 66) * Math.PI) / 180;
      c.fillText(String(i * 25), Math.sin(a) * 76, -Math.cos(a) * 76);
    }
    c.font = 'bold 14px Georgia, serif';
    c.fillText('STEAM', 0, 40);
    c.font = '10px sans-serif';
    c.fillText('PSI', 0, 54);
  });
}

export function createWorkshop() {
  const group = new THREE.Group();
  group.name = 'Steam supply and inspection lamp';
  const copper = metal(0xb1633a, 0.33, 0.76),
    brass = metal(0xca9956, 0.32, 0.77);
  const iron = metal(0x302c26, 0.52, 0.55),
    edge = metal(0xa5a194, 0.32, 0.78);
  const green = metal(0x254c43, 0.28, 0.47),
    red = metal(0x99432f, 0.29, 0.48);
  const inner = new THREE.MeshStandardMaterial({
    color: 0xf3e3bc,
    emissive: 0xc18446,
    emissiveIntensity: 0.3,
    metalness: 0.1,
    roughness: 0.53,
  });
  const filament = new THREE.MeshBasicMaterial({ color: 0xffe0a3, toneMapped: false });
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function part(g: THREE.BufferGeometry, m: THREE.Material, p: Point) {
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    geo.translate(...p);
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m)!.push(geo);
  }
  function shaft(a: Point, b: Point, r: number, m: THREE.Material, segments = 16) {
    const delta = v(b).sub(v(a));
    const geom = new THREE.CylinderGeometry(r, r, delta.length(), segments);
    const mid = v(a).lerp(v(b), 0.5);
    geom.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(yAxis, delta.normalize()));
    part(geom, m, [mid.x, mid.y, mid.z]);
  }
  function pipe(points: Point[], r: number, m: THREE.Material) {
    const bend = new THREE.CatmullRomCurve3(points.map(v), false, 'centripetal');
    part(new THREE.TubeGeometry(bend, points.length * 6, r, 10, false), m, [0, 0, 0]);
  }
  function horizontalRim(x: number, y: number, z: number, r: number, t: number, m: THREE.Material) {
    part(new THREE.TorusGeometry(r, t, 7, 40).rotateX(Math.PI / 2), m, [x, y, z]);
  }
  function dome(x: number, y: number, z: number, rx: number, ry: number, rz: number, m: THREE.Material) {
    part(new THREE.SphereGeometry(1, 30, 18).scale(rx, ry, rz), m, [x, y, z]);
  }
  const bx = -1.69,
    bz = -0.84;
  // A riveted vertical receiver with a rolled copper head, water sight glass,
  // safety valve, hand shutoff, and a rigid steam main entering the press.
  const profile = [
    [0.31, 0.045],
    [0.38, 0.055],
    [0.4, 0.085],
    [0.39, 0.16],
    [0.31, 0.21],
    [0.34, 0.27],
    [0.36, 0.38],
    [0.36, 1.1],
    [0.35, 1.2],
    [0.32, 1.26],
    [0.24, 1.32],
    [0.11, 1.37],
    [0.045, 1.38],
  ];
  part(
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r!, y!)),
      44,
    ),
    copper,
    [bx, 0, bz],
  );
  part(new THREE.CylinderGeometry(0.4, 0.43, 0.06, 40), iron, [bx, 0.038, bz]);
  for (const y of [0.29, 0.34, 1.11, 1.16]) horizontalRim(bx, y, bz, y < 0.3 ? 0.35 : 0.359, 0.017, brass);
  for (let i = 0; i < 14; i++) {
    const a = (i * TAU) / 14;
    for (const y of [0.315, 1.135])
      dome(bx + 0.367 * Math.cos(a), y, bz + 0.367 * Math.sin(a), 0.023, 0.023, 0.023, brass);
  }
  for (const y of [0.43, 0.91]) {
    shaft([bx - 0.16, y, bz + 0.28], [bx - 0.16, y, bz + 0.419], 0.055, brass, 8);
    shaft([bx - 0.16, y - 0.035, bz + 0.412], [bx - 0.16, y + 0.035, bz + 0.412], 0.046, brass, 8);
  }
  shaft([bx - 0.16, 0.46, bz + 0.411], [bx - 0.16, 0.88, bz + 0.411], 0.025, edge);
  shaft([bx - 0.16, 0.46, bz + 0.418], [bx - 0.16, 0.67, bz + 0.418], 0.024, green);
  shaft([bx, 1.3, bz], [bx, 1.56, bz], 0.071, brass, 8);
  shaft([bx, 1.5, bz], [bx, 1.59, bz], 0.105, copper, 8);
  pipe(
    [
      [bx, 1.55, bz],
      [bx, 1.69, bz],
      [bx + 0.12, 1.77, bz],
      [bx + 0.39, 1.77, bz],
      [-0.92, 1.77, -1.02],
      [0.95, 1.77, -1.02],
      [1.32, 1.77, -0.98],
      [1.5, 1.73, -0.84],
      [1.57, 1.64, -0.56],
    ],
    0.054,
    copper,
  );
  for (const x of [-1.18, -0.68, 0.6, 1.05]) {
    shaft([x - 0.038, 1.77, -1.018], [x + 0.038, 1.77, -1.018], 0.077, brass, 8);
  }
  // Shutoff wheel mounted vertically on the side of the copper vessel.
  shaft([bx + 0.17, 0.62, bz + 0.27], [bx + 0.17, 0.62, bz + 0.53], 0.048, brass, 8);
  part(new THREE.TorusGeometry(0.132, 0.024, 9, 28), red, [bx + 0.17, 0.62, bz + 0.55]);
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4;
    shaft(
      [bx + 0.17, 0.62, bz + 0.55],
      [bx + 0.17 + Math.cos(a) * 0.125, 0.62 + Math.sin(a) * 0.125, bz + 0.55],
      0.015,
      red,
    );
  }
  dome(bx + 0.17, 0.62, bz + 0.55, 0.035, 0.035, 0.031, brass);

  const gx = bx + 0.065,
    gy = 1.13,
    gz = bz + 0.415;
  shaft([gx, gy, gz - 0.17], [gx, gy, gz], 0.19, iron, 36);
  part(new THREE.TorusGeometry(0.179, 0.023, 10, 52), brass, [gx, gy, gz + 0.012]);
  part(
    new THREE.CircleGeometry(0.17, 52),
    new THREE.MeshStandardMaterial({ map: gaugeFace(), roughness: 0.67 }),
    [gx, gy, gz + 0.018],
  );
  const needle = new THREE.Group();
  needle.position.set(gx, gy, gz + 0.026);
  const hand = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.143, 4), red);
  hand.position.y = 0.052;
  needle.add(hand);
  group.add(needle);
  dome(gx, gy, gz + 0.044, 0.018, 0.018, 0.012, brass);

  // Enamel anglepoise lamp is hinged at all three joints and illuminates the output.
  const foot: Point = [3.76, 0.09, -1.01],
    elbow: Point = [3.97, 1.07, -0.97],
    wrist: Point = [3.39, 1.94, -0.73];
  shaft([3.76, 0.012, -1.01], foot, 0.226, green, 36);
  horizontalRim(3.76, 0.076, -1.01, 0.202, 0.014, brass);
  for (const [a, b] of [
    [foot, elbow],
    [elbow, wrist],
  ] as [Point, Point][]) {
    for (const offset of [-0.055, 0.055])
      shaft([a[0] + offset, a[1], a[2]], [b[0] + offset, b[1], b[2]], 0.022, green);
    shaft([a[0], a[1] + 0.05, a[2]], [b[0], b[1] - 0.04, b[2]], 0.012, edge);
  }
  for (const p of [foot, elbow, wrist]) {
    shaft([p[0], p[1], p[2] - 0.045], [p[0], p[1], p[2] + 0.045], 0.092, green, 24);
    shaft([p[0], p[1], p[2] + 0.046], [p[0], p[1], p[2] + 0.068], 0.041, brass, 6);
  }
  const lampTop: Point = [3.15, 2.02, -0.66];
  shaft(wrist, lampTop, 0.037, brass);
  const shadeProfile = [
    [0.1, 0],
    [0.102, -0.07],
    [0.173, -0.1],
    [0.27, -0.19],
    [0.36, -0.25],
    [0.365, -0.274],
  ];
  const tilt = -0.36;
  const shade = shadeProfile.map(([r, y]) => new THREE.Vector2(r!, y!));
  part(new THREE.LatheGeometry(shade.slice().reverse(), 48).rotateZ(tilt), green, lampTop);
  const lining = shade.map((p) => new THREE.Vector2(p.x - 0.008, p.y + 0.003));
  part(new THREE.LatheGeometry(lining, 48).rotateZ(tilt), inner, lampTop);
  const mouthOffset = v([0, -0.274, 0]).applyAxisAngle(v([0, 0, 1]), tilt);
  const mouth: Point = [lampTop[0] + mouthOffset.x, lampTop[1] + mouthOffset.y, lampTop[2]];
  part(new THREE.TorusGeometry(0.36, 0.012, 8, 52).rotateX(Math.PI / 2).rotateZ(tilt), brass, mouth);
  dome(mouth[0] + 0.04, mouth[1] + 0.065, mouth[2], 0.068, 0.095, 0.068, filament);
  const pool = new THREE.SpotLight(0xffc276, 9, 5, 0.68, 0.52, 2);
  pool.position.set(...mouth);
  pool.target.position.set(2.92, 0.31, 0.49);
  group.add(pool, pool.target);

  // A thin, curled delivery pipe returns condensed steam to the receiver.
  pipe(
    [
      [bx - 0.29, 0.49, bz - 0.15],
      [bx - 0.44, 0.49, bz - 0.13],
      [bx - 0.49, 0.38, bz - 0.14],
      [bx - 0.49, 0.19, bz - 0.19],
      [-2.24, 0.15, -0.99],
      [-2.87, 0.15, -0.97],
      [-3.07, 0.2, -0.62],
    ],
    0.031,
    copper,
  );
  const relief: Point = [bx - 0.19, 1.53, bz + 0.05];
  shaft([relief[0], 1.25, relief[2]], relief, 0.046, brass, 8);
  part(new THREE.CylinderGeometry(0.079, 0.06, 0.057, 12), iron, relief);
  for (const [mat, parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    for (const g of parts) g.dispose();
    group.add(mesh);
  }
  const steam = canvasMap(96, 96, (c) => {
    const gradient = c.createRadialGradient(48, 48, 0, 48, 48, 47);
    gradient.addColorStop(0, 'rgba(234,232,219,.66)');
    gradient.addColorStop(0.28, 'rgba(222,224,216,.47)');
    gradient.addColorStop(0.61, 'rgba(224,227,219,.14)');
    gradient.addColorStop(1, 'rgba(221,225,218,0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 96, 96);
  });
  const puffs = Array.from({ length: 8 }, () => {
    const puff = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: steam, transparent: true, depthWrite: false, opacity: 0 }),
    );
    puff.renderOrder = 3;
    group.add(puff);
    return puff;
  });
  let pressure = 58;
  function update(t: number, clock: number) {
    const active = t >= 0 && t < 12;
    needle.rotation.z = ((132 - pressure * 2.64 + (active ? Math.sin(clock * 17) * 1.2 : 0)) * Math.PI) / 180;
    const exhaust = Math.exp(-Math.pow((t - 7) / 0.44, 2)) + 0.6 * Math.exp(-Math.pow((t - 7.78) / 0.29, 2));
    const intensity = Math.min(
      1,
      (active ? 0.16 : 0.07) + 0.75 * exhaust + 0.58 * Math.max(0, (pressure - 57) / 43),
    );
    puffs.forEach((p, i) => {
      const u = (clock * (0.48 + pressure * 0.002) + i / 8) % 1;
      const radius = 0.05 + 0.27 * u;
      p.position.set(
        relief[0] + 0.12 * u + 0.05 * Math.sin(i * 7 + clock * 1.2) * u,
        relief[1] + 0.038 + u * (0.67 + intensity * 0.55),
        relief[2] - 0.11 * u + 0.07 * Math.cos(i * 5) * u,
      );
      p.scale.set(radius * 1.62, radius * 2.05, 1);
      p.material.opacity = intensity * (1 - u) * Math.min(1, u * 11);
    });
  }
  return {
    group,
    update,
    setPressure(value: number) {
      pressure = THREE.MathUtils.clamp(value, 0, 100);
    },
  };
}
