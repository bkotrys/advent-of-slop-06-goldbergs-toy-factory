import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d')!;
}

function texture(ctx: CanvasRenderingContext2D) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function walnut() {
  const ctx = surface(1024, 344);
  const { width, height } = ctx.canvas;
  const pixels = ctx.createImageData(width, height);
  let seed = 24468;
  // Offset the growth rings around a knot and along the length of the board.
  const warped = new Float32Array(width);
  const knot = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    warped[x] = 7 * Math.sin(x / 121) + 3.8 * Math.sin(x / 76 + 1.8);
    knot[x] = Math.exp(-Math.pow((x - 676) / 139, 2));
  }
  for (let y = 0; y < height; y++) {
    const knotDrift = 42 * Math.sin((y - 179) / 68) * Math.exp(-Math.pow((y - 179) / 90, 2));
    const broadTone = 2.0 * Math.sin(y / 29);
    for (let x = 0; x < width; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = y + warped[x]! + knot[x]! * knotDrift;
      const latewood = (0.5 + 0.5 * Math.sin(grain * 0.42 + Math.sin(grain * 0.13))) ** 5;
      const pores = (seed / 4294967296 - 0.5) * 5;
      const tone = broadTone + 5 * Math.sin(grain * 0.118) - 12 * latewood + pores;
      const i = (y * width + x) * 4;
      pixels.data[i] = 151 + tone;
      pixels.data[i + 1] = 96 + tone * 0.83;
      pixels.data[i + 2] = 56 + tone * 0.62;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const map = texture(ctx);

  // The photographed worktop supplies real pores and old tool marks. Remove
  // its broad lighting gradient so the scene lights can shade the varnish.
  const source = new Image();
  source.onload = () => {
    ctx.drawImage(
      source,
      source.width * 0.23,
      source.height * 0.67,
      source.width * 0.55,
      source.height * 0.23,
      0,
      0,
      width,
      height,
    );
    const sample = ctx.getImageData(0, 0, width, height);
    const low = surface(width, height);
    low.filter = 'blur(13px)';
    low.drawImage(ctx.canvas, 0, 0);
    const blurred = low.getImageData(0, 0, width, height).data;
    const walnutBase = [120, 89, 68];
    for (let i = 0; i < sample.data.length; i += 4) {
      const detail =
        sample.data[i]! * 0.3 +
        sample.data[i + 1]! * 0.59 +
        sample.data[i + 2]! * 0.11 -
        blurred[i]! * 0.3 -
        blurred[i + 1]! * 0.59 -
        blurred[i + 2]! * 0.11;
      // Grain layers stay subtle under oblique scenic light.
      for (let c = 0; c < 3; c++)
        sample.data[i + c] =
          pixels.data[i + c]! * 0.48 + sample.data[i + c]! * 0.22 + walnutBase[c]! * 0.3 + detail * 0.66;
    }
    ctx.putImageData(sample, 0, 0);
    map.needsUpdate = true;
  };
  source.src = new URL('./art/night-workshop.webp', import.meta.url).href;
  return map;
}

function makersPlate() {
  const ctx = surface(512, 80);
  const brushed = ctx.createLinearGradient(0, 0, 512, 80);
  brushed.addColorStop(0, '#a77e47');
  brushed.addColorStop(0.42, '#e2ba76');
  brushed.addColorStop(0.68, '#ce9d5a');
  brushed.addColorStop(1, '#bc904f');
  ctx.fillStyle = brushed;
  ctx.fillRect(0, 0, 512, 80);
  for (let y = 0; y < 80; y += 2) {
    ctx.fillStyle = y % 6 === 0 ? '#fff6c212' : '#6b4d2910';
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.strokeStyle = '#684b30';
  ctx.lineWidth = 2;
  ctx.strokeRect(7, 7, 498, 66);
  ctx.font = 'bold 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3d596';
  ctx.fillText('GOLDBERG WORKS', 257, 43);
  ctx.fillStyle = '#382d23';
  ctx.fillText('GOLDBERG WORKS', 256, 41);
  return texture(ctx);
}

export function createBench(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Walnut machine bench';
  const woodGrain = walnut();
  const wood = new THREE.MeshStandardMaterial({
    map: woodGrain,
    bumpMap: woodGrain,
    bumpScale: 0.009,
    color: 0xe3d4c5,
    roughness: 0.39,
    metalness: 0.02,
  });
  const enamel = new THREE.MeshStandardMaterial({ color: 0x314a43, roughness: 0.36, metalness: 0.48 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xcf9f58, roughness: 0.38, metalness: 0.75 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x343731, roughness: 0.52, metalness: 0.4 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x252a26, roughness: 0.86 });
  const label = new THREE.MeshStandardMaterial({ map: makersPlate(), roughness: 0.46, metalness: 0.45 });
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();

  function add(shape: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    if (geometry !== shape) shape.dispose();
    geometry.translate(x, y, z);
    const batch = batches.get(material);
    if (batch) batch.push(geometry);
    else batches.set(material, [geometry]);
  }
  function slab(w: number, h: number, d: number, radius: number, y: number, material: THREE.Material) {
    add(new RoundedBoxGeometry(w, h, d, 2, radius), material, 0, y, 0);
  }
  slab(8.35, 0.18, 2.75, 0.043, -0.09, wood);
  slab(8.28, 0.026, 2.7, 0.011, -0.193, brass);
  slab(8.19, 0.178, 2.62, 0.041, -0.295, enamel);
  slab(8.27, 0.036, 2.68, 0.015, -0.402, enamel);
  slab(8.18, 0.035, 2.62, 0.013, -0.4375, iron);

  for (const x of [-3.8, 3.8]) {
    for (const z of [-1.05, 1.05]) {
      add(new THREE.CylinderGeometry(0.12, 0.151, 0.056, 20), brass, x, -0.483, z);
      add(new THREE.CylinderGeometry(0.164, 0.177, 0.069, 20), rubber, x, -0.5455, z);
    }
  }

  // Recessed slotted screws along the apron and around the inlaid maker's plate.
  for (const side of [-1, 1]) {
    for (const x of [-3.83, -2.51, -0.72, 0.72, 2.51, 3.83]) {
      add(
        new THREE.CylinderGeometry(0.035, 0.038, 0.014, 16).rotateX(Math.PI / 2),
        brass,
        x,
        -0.296,
        side * 1.313,
      );
      add(new THREE.BoxGeometry(0.049, 0.006, 0.002).rotateZ(x * 0.82), iron, x, -0.296, side * 1.321);
    }
    for (const z of [-1.12, 0, 1.12]) {
      add(
        new THREE.CylinderGeometry(0.035, 0.038, 0.014, 16).rotateZ(Math.PI / 2),
        brass,
        side * 4.096,
        -0.296,
        z,
      );
    }
  }
  add(new RoundedBoxGeometry(1.23, 0.153, 0.023, 2, 0.009), brass, 0, -0.296, 1.322);
  add(new THREE.PlaneGeometry(1.204, 0.14), label, 0, -0.296, 1.334);

  for (const [material, parts] of batches) {
    const geometry = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}
