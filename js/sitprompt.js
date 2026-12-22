// 의자 가까이 가면 뜨는 반투명 '앉기' 버튼 (로블록스처럼 의자 위에 떠 있음, PC는 E키)
import * as THREE from 'three';
import { h } from './ui.js';
const v = new THREE.Vector3();
export function makeSitPrompt(parent) {
  let cur = null;
  const btn = h('button', { class: 'sit-prompt', 'aria-label': '앉기' }, h('span', { class: 'sit-key' }, 'E'), h('span', {}, '앉기'));
  btn.style.display = 'none';
  const fire = e => { e.preventDefault(); e.stopPropagation(); if (cur) cur.go(); };
  btn.addEventListener('pointerdown', e => e.stopPropagation());
  btn.addEventListener('click', fire);
  parent.append(btn);
  return {
    get cand() { return cur; },
    // c = { x, y, z (버튼 띄울 위치), go() } 또는 null
    set(c, cam, canvas) {
      cur = c; if (!c) { btn.style.display = 'none'; return; }
      v.set(c.x, c.y, c.z).project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { btn.style.display = 'none'; return; }
      const r = canvas.getBoundingClientRect(), pr = parent.getBoundingClientRect();
      const sx = (v.x + 1) / 2 * r.width + r.left - pr.left, sy = (1 - v.y) / 2 * r.height + r.top - pr.top;
      btn.style.display = ''; btn.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -100%)`;
    },
  };
}
