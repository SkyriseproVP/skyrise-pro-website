// Open action items on the SAMPLE suite: numbered pins where each item sits, and the list beside the model.
// Every item is invented for the demo. No real project, company or person.
import * as THREE from 'three';
import { roomById } from './layout.js';

export const KINDS = {
  punch: { name: 'Punch list', css: '#e5484d' },
  rfi: { name: 'RFI', css: '#d9820a' },
  sub: { name: 'Submittal', css: '#15935f' },
  insp: { name: 'Inspection', css: '#0a84c6' },
};

// x, z: where it is on the floor (feet). y: its height when you are walking the suite. days: days open.
export const OPEN_ITEMS = [
  { kind: 'punch', room: 'conference', x: -6, z: -22, y: 8.6, title: 'Stained ceiling tile to replace', who: 'General contractor', days: 2 },
  { kind: 'punch', room: 'office2', x: -26, z: -16, y: 4.5, title: 'Door closer slams: adjust', who: 'General contractor', days: 5 },
  { kind: 'punch', room: 'open', x: -40, z: 6, y: 5, title: 'Paint touch-up on the window wall', who: 'General contractor', days: 3 },
  { kind: 'punch', room: 'break', x: 22, z: -28, y: 4, title: 'Gap in the caulk at the backsplash', who: 'General contractor', days: 6 },
  { kind: 'punch', room: 'menrr', x: 33, z: -22, y: 2.2, title: 'Cracked floor tile at the door', who: 'General contractor', days: 4 },
  { kind: 'punch', room: 'team', x: 23, z: 14, y: 3, title: 'Cover plate missing on a floor outlet', who: 'Electrical', days: 1 },
  { kind: 'rfi', room: 'reception', x: -5, z: 20, y: 7.8, title: 'Sprinkler head sits under a light fixture', who: 'Architect', days: 9 },
  { kind: 'rfi', room: 'break', x: 14, z: -18, y: 4.2, title: 'Confirm counter height at the sink', who: 'Architect', days: 4 },
  { kind: 'sub', room: 'lounge', x: 38, z: 22, y: 3, title: 'Flooring sample waiting for sign-off', who: 'Tenant', days: 12 },
  { kind: 'sub', room: 'lobby', x: 6, z: 9, y: 6, title: 'Door hardware submittal not approved yet', who: 'Landlord project manager', days: 7 },
  { kind: 'insp', room: 'it', x: 40, z: -9, y: 5.5, title: 'Label the electrical panel before final', who: 'Electrical', days: 3 },
  { kind: 'insp', room: 'corridor', x: 20, z: -11, y: 7.5, title: 'Fire alarm device to be re-tested', who: 'Fire protection', days: 2 },
  { kind: 'insp', room: 'mech2', x: 20, z: -4, y: 6, title: 'Air balance report not turned in', who: 'HVAC', days: 8 },
];
OPEN_ITEMS.forEach((it, i) => { it.n = i + 1; });

const PLAN_Y = 13;   // pins float clear of the 9 ft cutaway walls in plan view
const PIN = 0.047;   // pin size on screen (does not shrink with distance)

function pinTexture(css, n) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160;
  const g = c.getContext('2d');
  g.shadowColor = 'rgba(13,21,38,.35)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  g.fillStyle = css;
  g.beginPath(); g.moveTo(64, 154); g.lineTo(27, 88); g.arc(64, 60, 48, Math.PI * 0.82, Math.PI * 0.18, false); g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 60, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = css; g.font = '800 40px Orbitron, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(n), 64, 63);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildItems(scene) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const ringGeo = new THREE.RingGeometry(1.05, 1.75, 40).rotateX(-Math.PI / 2);
  const list = OPEN_ITEMS.map((it) => {
    const css = KINDS[it.kind].css;
    const pin = new THREE.Sprite(new THREE.SpriteMaterial({ map: pinTexture(css, it.n), sizeAttenuation: false, depthWrite: false, toneMapped: false }));
    pin.center.set(0.5, 0.02); pin.renderOrder = 20; pin.scale.set(PIN * 0.8, PIN, 1); pin.userData.item = it;
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: css, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    ring.position.set(it.x, 0.25, it.z); ring.raycast = () => {};
    const stem = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(it.x, 0.3, it.z), new THREE.Vector3(it.x, PLAN_Y, it.z)]),
      new THREE.LineBasicMaterial({ color: css, transparent: true, opacity: 0.75, toneMapped: false }));
    stem.raycast = () => {};
    group.add(ring, stem, pin);
    return { it, pin, ring, stem };
  });
  let walking = false, filter = null, picked = 0;
  // the walking camera has a much wider lens, so the pins are drawn larger to read the same
  const size = (m) => { const s = (walking ? 2.1 : 1) * (m.it.n === picked ? 1.35 : 1); m.pin.scale.set(PIN * 0.8 * s, PIN * s, 1); m.pin.renderOrder = m.it.n === picked ? 21 : 20; };
  function place() {
    for (const m of list) {
      const shown = !filter || m.it.kind === filter;
      m.pin.visible = m.ring.visible = shown;
      m.stem.visible = shown && !walking;
      m.pin.position.set(m.it.x, walking ? m.it.y : PLAN_Y, m.it.z);
      // walking: walls hide the pins behind them, and the pins read a little smaller
      m.pin.material.depthTest = walking; m.pin.material.needsUpdate = true;
      size(m);
    }
  }
  place();
  return {
    group,
    show(v) { group.visible = v; },
    setWalking(v) { if (v !== walking) { walking = v; place(); } },
    setFilter(k) { filter = k; place(); },
    select(n) { picked = n; list.forEach(size); },
    pick(ray) {
      if (!group.visible) return null;
      const hit = ray.intersectObjects(list.filter((m) => m.pin.visible).map((m) => m.pin), false)[0];
      return hit ? hit.object.userData.item : null;
    },
    pointOf: (it) => new THREE.Vector3(it.x, walking ? it.y : PLAN_Y, it.z),
    roomName: (it) => roomById[it.room]?.name || '',
  };
}
