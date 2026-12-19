/* Procedural canvas PBR maps. No external image requests. */
import * as THREE from 'three';

function makeCanvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return c;
}

function toTex(canvas, { srgb = true, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function noise(ctx, size, alpha = 18) {
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * alpha;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

export function charcoalMaps() {
  const albedo = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#3E4348';
    ctx.fillRect(0, 0, s, s);
    const pw = 64, ph = 96;
    for (let y = 0; y < s; y += ph) {
      for (let x = 0; x < s; x += pw) {
        const shade = 58 + ((x * 13 + y * 7) % 18);
        ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
        ctx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
      }
    }
    ctx.strokeStyle = 'rgba(18,20,22,0.85)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= s; x += pw) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s); ctx.stroke(); }
    for (let y = 0; y <= s; y += ph) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke(); }
    noise(ctx, s, 10);
  });
  const rough = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#B0B0B0';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 28);
  });
  const bump = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 3;
    for (let x = 0; x <= s; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s); ctx.stroke(); }
    for (let y = 0; y <= s; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke(); }
  });
  return {
    map: toTex(albedo, { repeat: 6 }),
    roughnessMap: toTex(rough, { srgb: false, repeat: 6 }),
    bumpMap: toTex(bump, { srgb: false, repeat: 6 }),
  };
}

export function cortenMaps() {
  const albedo = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#7A3E28';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = `rgba(${90 + Math.random() * 50},${40 + Math.random() * 30},${20 + Math.random() * 16},${0.18 + Math.random() * 0.25})`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 8 + Math.random() * 28, 4 + Math.random() * 18);
    }
    noise(ctx, s, 16);
  });
  return { map: toTex(albedo, { repeat: 2 }) };
}

export function woodMaps() {
  const albedo = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#8A5A32';
    ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 10) {
      ctx.fillStyle = x % 20 === 0 ? '#9A6840' : '#7A4E2C';
      ctx.fillRect(x, 0, 8, s);
      ctx.fillStyle = 'rgba(40,22,10,0.25)';
      ctx.fillRect(x + 8, 0, 2, s);
    }
    noise(ctx, s, 12);
  });
  return { map: toTex(albedo, { repeat: 4 }) };
}

export function asphaltMaps() {
  const albedo = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#2C3138';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 22);
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * s, Math.random() * s);
      ctx.lineTo(Math.random() * s, Math.random() * s);
      ctx.stroke();
    }
  });
  return { map: toTex(albedo, { repeat: 28 }) };
}

export function concreteMaps() {
  const albedo = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#D8DCE1';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 14);
    ctx.strokeStyle = 'rgba(160,168,176,0.35)';
    for (let i = 0; i < s; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
  });
  return { map: toTex(albedo, { repeat: 8 }) };
}

export function clayMaps() {
  const albedo = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#E6E8EB';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 8);
  });
  return { map: toTex(albedo, { repeat: 2 }) };
}

export function roofMaps() {
  const albedo = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#C5CAD0';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 12);
  });
  return { map: toTex(albedo, { repeat: 4 }) };
}

export function dirtMaps() {
  const albedo = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#A88858';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 20);
  });
  return { map: toTex(albedo, { repeat: 10 }) };
}
