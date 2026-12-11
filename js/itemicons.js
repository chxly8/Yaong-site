// 아이템 그림 (상점 카탈로그 · 보관함 · 뽑기 결과) — 내 고양이가 직접 써 보는 모습으로 그림
import * as THREE from 'three';
import { Cat, catReady } from './cat3d.js';
import { ITEM } from './catalog.js';
import { wearReady, buildEarModel, buildBagModel, buildKeyring, buildFigure, buildPenModel, bookCoverTex, buildSleeve } from './items3d.js';
import { stickerDataUrl } from './icons.js';
import { homeBgUrl } from './homebg.js';

let R = null, Q = Promise.resolve();
const cache = new Map();
function init() {
  R = { r: new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), scene: new THREE.Scene() };
  R.r.outputColorSpace = THREE.SRGBColorSpace;
  R.scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b0, 2.2)); const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(1, 2, 3); R.scene.add(dl);
}
function frame(obj, cam, size) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const rad = Math.max(s.x, s.y, s.z) * 0.62 + 0.01; cam.fov = 28; cam.position.set(c.x + rad * 0.9, c.y + rad * 0.7, c.z + rad / Math.tan(14 * Math.PI / 180)); cam.lookAt(c); cam.updateProjectionMatrix();
}
async function draw(id, kind, size) {
  const it = ITEM[id]; if (!it) return '';
  if (it.type === 'emoji') return stickerDataUrl(id, size);
  if (it.type === 'bg') return homeBgUrl(it.look.bg, 240, 180);
  if (!R) init();
  const { r, scene } = R; r.setSize(size, size); r.setPixelRatio(1); r.setClearColor(0x000000, 0);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.01, 60); const holder = new THREE.Group(); scene.add(holder);
  try {
    const L = it.look;
    if (['hair', 'hat', 'outfit', 'acc'].includes(it.type)) {
      await catReady(kind); const cat = new Cat(kind); cat.equip([id]); cat.update(0.016); await wearReady(); cat.update(0.016); cat.shadow.visible = false; holder.add(cat.root);
      const full = it.type === 'outfit' && !L.hat || L.neck || L.k === 'choker';
      if (full) { cam.position.set(1.6, 1.6, 6.4); cam.lookAt(0, 1.0, 0); } else { cam.position.set(1.1, 1.85, 4.9); cam.lookAt(0, 1.52, 0); }
      if (L.d === 'onesie' || ['hood', 'beanie', 'santa'].includes(L.hat)) { cam.position.set(1.3, 1.9, 5.6); cam.lookAt(0, 1.35, 0); }
      if (it.type === 'hair' && ['twintail', 'drill', 'braids', 'long', 'hime', 'wave'].includes(L.s)) { cam.position.set(1.3, 1.7, 6.2); cam.lookAt(0, 1.25, 0); }
    } else {
      let obj;
      if (it.type === 'bag') { obj = buildBagModel(L); obj.rotation.y = Math.PI + 0.5; }
      else if (it.type === 'key') { obj = buildKeyring(L); obj.rotation.y = 0.4; }
      else if (it.type === 'fig') { await Promise.all(['yellow', 'gray', 'black', 'calico', 'siamese'].map(catReady)); obj = buildFigure(L, k => new Cat(k)); obj.rotation.y = -0.3; }
      else if (it.type === 'pen') { obj = buildPenModel(L); obj.rotation.z = -0.8; }
      else if (it.type === 'book') { obj = new THREE.Group(); const m = new THREE.MeshLambertMaterial({ map: bookCoverTex(L) }); const side = new THREE.MeshLambertMaterial({ color: '#fffbf1' }); const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.07), [side, side, side, side, m, side]); b.rotation.y = -0.4; obj.add(b); }
      else if (it.type === 'sleeve') { obj = new THREE.Group(); obj.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.3, 24), new THREE.MeshToonMaterial({ color: '#ffffff' }))); obj.add(new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 24), new THREE.MeshToonMaterial({ color: '#f2f2f2' })).translateY(0.16)); const sl = buildSleeve(L, 0.1, 0.12); obj.add(sl); }
      else if (it.type === 'ear') { obj = buildEarIcon(L); }
      if (obj) holder.add(obj);
      frame(holder, cam, size);
    }
    await new Promise(res => setTimeout(res, 0));
    r.render(scene, cam); return r.domElement.toDataURL('image/png');
  } finally { scene.remove(holder); }
}
export const buildEarIcon = buildEarModel;
// 아이템 그림 dataURL (kind: 입혀 볼 고양이)
export function itemIcon(id, kind = 'yellow', size = 160) {
  const k = id + kind + size; if (cache.has(k)) return cache.get(k);
  const job = Q.then(() => draw(id, kind, size)); Q = job.catch(() => {}); cache.set(k, job); return job;
}
