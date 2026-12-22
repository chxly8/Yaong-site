// 보드게임 카드 그림: 고양이 화투(48장) · 트럼프(원카드) · 냥냥 종치기(3D 고양이 얼굴)
import { HW, hwMonth, ocSuit, ocRank, BELL_CATS } from './bgrules.js';
import { renderPortrait } from './cat3d.js';

const cache = {};
const CAT_COL = { yellow: ['#ffcf7a', '#e8a33a'], gray: ['#c9ced6', '#8a93a3'], black: ['#3a3640', '#1d1a22'], calico: ['#fff4e6', '#e8823a'], siamese: ['#f3e6d4', '#6b4a3a'], white: ['#ffffff', '#d9d2c6'] };

// 작은 고양이 (얼굴 + 몸) — 화투 그림 속 동물 대신
function cat(x, cx, cy, s, kind = 'yellow', pose = 'sit') {
  const [a, b] = CAT_COL[kind] || CAT_COL.yellow; x.save(); x.translate(cx, cy); x.scale(s, s);
  x.lineWidth = 2.2; x.strokeStyle = '#2a1f1a';
  if (pose === 'fly') { x.fillStyle = a; x.beginPath(); x.ellipse(-10, 6, 16, 8, -0.3, 0, 7); x.fill(); x.stroke(); x.fillStyle = b; x.beginPath(); x.ellipse(-12, -2, 9, 4, -1.0, 0, 7); x.fill(); x.stroke(); }
  else if (pose === 'run') { x.fillStyle = a; x.beginPath(); x.ellipse(-8, 8, 18, 9, 0, 0, 7); x.fill(); x.stroke(); for (const lx of [-20, -12, 0, 6]) { x.beginPath(); x.moveTo(lx, 14); x.lineTo(lx + (lx < -5 ? -4 : 4), 22); x.stroke(); } x.beginPath(); x.moveTo(-26, 4); x.quadraticCurveTo(-36, -6, -30, -12); x.stroke(); }
  else { x.fillStyle = a; x.beginPath(); x.ellipse(0, 16, 13, 12, 0, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.moveTo(11, 20); x.quadraticCurveTo(24, 18, 20, 4); x.stroke(); }
  // 머리
  x.fillStyle = a; x.beginPath(); x.moveTo(-12, -4); x.lineTo(-10, -18); x.lineTo(-3, -10); x.lineTo(3, -10); x.lineTo(10, -18); x.lineTo(12, -4); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.ellipse(0, -1, 12, 10, 0, 0, 7); x.fill(); x.stroke();
  if (kind === 'calico') { x.fillStyle = b; x.beginPath(); x.ellipse(-6, -5, 5, 4, 0.3, 0, 7); x.fill(); }
  if (kind === 'siamese') { x.fillStyle = b; x.beginPath(); x.ellipse(0, 2, 6, 5, 0, 0, 7); x.fill(); }
  x.fillStyle = kind === 'black' ? '#ffe27a' : '#2a1f1a'; x.beginPath(); x.arc(-4.5, -2, 1.8, 0, 7); x.arc(4.5, -2, 1.8, 0, 7); x.fill();
  x.fillStyle = '#ff8fae'; x.beginPath(); x.arc(0, 2, 1.3, 0, 7); x.fill();
  x.restore();
}
function blossom(x, cx, cy, r, c, center = '#ffd25a') { x.fillStyle = c; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; x.beginPath(); x.arc(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.55, 0, 7); x.fill(); } x.fillStyle = center; x.beginPath(); x.arc(cx, cy, r * 0.3, 0, 7); x.fill(); }
function ribbon(x, kind, W, H) {
  const col = kind === 'chung' ? '#2f5db8' : '#d8302a', txt = kind === 'hong' ? '홍단' : kind === 'chung' ? '청단' : kind === 'cho' ? '초단' : '';
  x.save(); x.translate(W * 0.5, H * 0.52); x.rotate(-0.12); x.fillStyle = col; x.strokeStyle = '#2a1f1a'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(-14, -48); x.lineTo(14, -48); x.lineTo(14, 44); x.lineTo(0, 34); x.lineTo(-14, 44); x.closePath(); x.fill(); x.stroke();
  if (txt) { x.fillStyle = '#ffffff'; x.font = '900 15px sans-serif'; x.textAlign = 'center'; [...txt].forEach((ch, i) => x.fillText(ch, 0, -22 + i * 22)); }
  x.restore();
}
function kwang(x, W) { x.fillStyle = '#d8302a'; x.beginPath(); x.arc(W - 22, 22, 15, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '900 19px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('光', W - 22, 23); x.textBaseline = 'alphabetic'; }
// 달마다 식물 배경 (실제 화투 그림 참고: 송학·매조·벚꽃·흑싸리·난초·모란·홍싸리·공산·국화·단풍·오동·비)
function plant(x, m, W, H, t) {
  const g = '#2f7a3a', dk = '#1f4d2a';
  if (m === 1) { x.fillStyle = dk; for (const [cx, cy, r] of [[30, H - 30, 26], [64, H - 46, 30], [86, H - 22, 22], [20, H - 70, 18]]) { x.beginPath(); x.ellipse(cx, cy, r, r * 0.55, 0, 0, 7); x.fill(); } if (t === 'G') { x.fillStyle = '#e8473c'; x.beginPath(); x.arc(W * 0.66, 52, 22, 0, 7); x.fill(); } }
  if (m === 2) { x.strokeStyle = '#4a2a1a'; x.lineWidth = 4; x.beginPath(); x.moveTo(8, H - 10); x.quadraticCurveTo(50, H * 0.5, W - 10, 30); x.stroke(); for (const [cx, cy] of [[30, H - 40], [52, H * 0.55], [72, H * 0.38], [86, 44], [40, H * 0.7]]) blossom(x, cx, cy, 9, '#e8473c'); }
  if (m === 3) { for (let i = 0; i < 9; i++) blossom(x, 12 + (i * 37) % (W - 20), 22 + (i * 53) % (H * 0.55), 10, '#ffb3c6', '#ff6f91'); if (t === 'G') { x.fillStyle = '#e8473c'; x.fillRect(8, H * 0.58, W - 16, H * 0.3); x.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) x.fillRect(14 + i * 17, H * 0.6, 8, H * 0.26); } }
  if (m === 4) { x.strokeStyle = '#2a1f2a'; x.lineWidth = 3; for (let i = 0; i < 5; i++) { const sx = 14 + i * 18; x.beginPath(); x.moveTo(sx, 8); x.quadraticCurveTo(sx + 6, 50, sx - 2, 90); x.stroke(); x.fillStyle = '#4a2a5a'; for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(sx + 2, 30 + k * 18, 5, 7, 0, 0, 7); x.fill(); } } }
  if (m === 5) { x.fillStyle = g; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(10 + i * 16, H - 6); x.quadraticCurveTo(14 + i * 16, H * 0.5, 4 + i * 18, H * 0.3); x.lineTo(12 + i * 16, H - 6); x.fill(); } for (const [cx, cy] of [[30, H * 0.4], [70, H * 0.33]]) { x.fillStyle = '#6a4ad8'; x.beginPath(); x.ellipse(cx, cy, 10, 7, 0, 0, 7); x.ellipse(cx - 6, cy - 7, 5, 8, -0.5, 0, 7); x.ellipse(cx + 6, cy - 7, 5, 8, 0.5, 0, 7); x.fill(); }
    if (t === 'Y') { x.strokeStyle = '#8a5a3a'; x.lineWidth = 6; x.beginPath(); x.moveTo(6, H * 0.72); x.lineTo(W - 6, H * 0.62); x.stroke(); x.lineWidth = 3; for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(12 + i * 20, H * 0.71 - i * 2); x.lineTo(12 + i * 20, H * 0.8 - i * 2); x.stroke(); } } }
  if (m === 6) { for (const [cx, cy, r] of [[34, H * 0.62, 18], [70, H * 0.45, 15]]) { x.fillStyle = '#d8302a'; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; x.beginPath(); x.arc(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.55, 0, 7); x.fill(); } x.fillStyle = '#ff8fae'; x.beginPath(); x.arc(cx, cy, r * 0.45, 0, 7); x.fill(); } x.fillStyle = g; x.beginPath(); x.ellipse(24, H - 22, 20, 9, 0.5, 0, 7); x.ellipse(76, H - 30, 20, 9, -0.5, 0, 7); x.fill(); }
  if (m === 7) { x.strokeStyle = '#6a3a2a'; x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(10 + i * 26, H - 6); x.quadraticCurveTo(20 + i * 26, H * 0.45, 6 + i * 26, 14); x.stroke(); } x.fillStyle = '#d8302a'; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(8 + (i * 29) % (W - 14), 16 + (i * 41) % (H * 0.6), 3.4, 0, 7); x.fill(); } }
  if (m === 8) { x.fillStyle = '#1d1a22'; x.beginPath(); x.moveTo(0, H * 0.55); x.quadraticCurveTo(W * 0.5, H * 0.3, W, H * 0.55); x.lineTo(W, H); x.lineTo(0, H); x.fill(); x.strokeStyle = '#f2efe6'; x.lineWidth = 1.5; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(6 + i * 12, H * 0.62); x.lineTo(10 + i * 12, H * 0.52); x.stroke(); }
    if (t === 'G') { x.fillStyle = '#fff3c9'; x.beginPath(); x.arc(W * 0.5, H * 0.3, 26, 0, 7); x.fill(); x.strokeStyle = '#e8a33a'; x.lineWidth = 2; x.stroke(); } }
  if (m === 9) { for (const [cx, cy, r] of [[28, H * 0.66, 14], [68, H * 0.5, 12], [76, H * 0.78, 10]]) { x.fillStyle = '#ffc23d'; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.5, r * 0.2, a, 0, 7); x.fill(); } x.fillStyle = '#e8823a'; x.beginPath(); x.arc(cx, cy, r * 0.3, 0, 7); x.fill(); } }
  if (m === 10) { for (let i = 0; i < 8; i++) { const cx = 14 + (i * 31) % (W - 24), cy = 18 + (i * 47) % (H * 0.6); x.fillStyle = i % 2 ? '#e8473c' : '#ff9a3a'; x.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k / 5 * Math.PI * 2; x.lineTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11); x.lineTo(cx + Math.cos(a + 0.6) * 4, cy + Math.sin(a + 0.6) * 4); } x.fill(); } }
  if (m === 11) { x.fillStyle = '#1d1a22'; for (const [cx, cy] of [[30, H - 34], [70, H - 40], [50, H - 18]]) { x.beginPath(); x.ellipse(cx, cy, 22, 14, 0, 0, 7); x.fill(); } x.fillStyle = '#8a6ad8'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(28 + i * 14, H - 66 + (i % 2) * 6, 5, 0, 7); x.fill(); } }
  if (m === 12) { x.strokeStyle = '#2f7a3a'; x.lineWidth = 2; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(W - 10 - i * 6, 4); x.quadraticCurveTo(W - 30 - i * 8, H * 0.4, W - 20 - i * 9, H * 0.7); x.stroke(); } x.strokeStyle = 'rgba(80,120,200,.5)'; x.lineWidth = 1.5; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(8 + i * 8, 10 + (i % 3) * 20); x.lineTo(4 + i * 8, 24 + (i % 3) * 20); x.stroke(); }
    if (t === 'PP') { x.fillStyle = '#d8302a'; x.beginPath(); x.arc(W * 0.42, H * 0.6, 20, 0, 7); x.fill(); x.strokeStyle = '#ffd25a'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#ffd25a'; x.font = '900 18px sans-serif'; x.textAlign = 'center'; x.fillText('⚡', W * 0.42, H * 0.6 + 6); } }
}
// 열끗 · 광 카드의 고양이 (원래 동물 자리에)
function animal(x, c, W, H) {
  const m = c.m, t = c.t;
  if (m === 1 && t === 'G') cat(x, W * 0.38, H * 0.5, 1.5, 'white');                // 학 → 흰 고양이
  if (m === 2 && t === 'Y') cat(x, W * 0.56, H * 0.34, 1.1, 'yellow', 'fly');       // 꾀꼬리 → 노랑이 (고도리)
  if (m === 3 && t === 'G') cat(x, W * 0.5, H * 0.42, 1.3, 'calico');               // 벚꽃 만막 앞에 삼색이
  if (m === 4 && t === 'Y') cat(x, W * 0.55, H * 0.7, 1.1, 'gray', 'fly');          // 두견새 → 회색이 (고도리)
  if (m === 5 && t === 'Y') cat(x, W * 0.5, H * 0.5, 1.1, 'siamese');               // 다리 위 샴
  if (m === 6 && t === 'Y') { for (const [cx, cy] of [[30, 30], [74, 70]]) { x.fillStyle = '#ffd25a'; x.strokeStyle = '#2a1f1a'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(cx - 6, cy, 7, 10, -0.5, 0, 7); x.ellipse(cx + 6, cy, 7, 10, 0.5, 0, 7); x.fill(); x.stroke(); } cat(x, W * 0.5, H * 0.82, 0.8, 'yellow'); }
  if (m === 7 && t === 'Y') cat(x, W * 0.55, H * 0.68, 1.25, 'calico', 'run');      // 멧돼지 → 달리는 삼색이
  if (m === 8 && t === 'G') cat(x, W * 0.5, H * 0.72, 1.0, 'black');               // 보름달 아래 까망이
  if (m === 8 && t === 'Y') { for (const [cx, cy] of [[30, 40], [56, 30], [80, 46]]) cat(x, cx, cy, 0.6, 'gray', 'fly'); }   // 기러기 → 나는 고양이 셋 (고도리)
  if (m === 9 && t === 'Y') { x.fillStyle = '#d8302a'; x.strokeStyle = '#2a1f1a'; x.lineWidth = 2; x.beginPath(); x.moveTo(W * 0.3, H * 0.3); x.lineTo(W * 0.7, H * 0.3); x.lineTo(W * 0.62, H * 0.48); x.lineTo(W * 0.38, H * 0.48); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#9ad0ff'; x.font = '900 18px sans-serif'; x.textAlign = 'center'; x.fillText('🐟', W * 0.5, H * 0.44); }
  if (m === 10 && t === 'Y') cat(x, W * 0.5, H * 0.66, 1.3, 'gray', 'run');         // 사슴 → 회색이
  if (m === 11 && t === 'G') { cat(x, W * 0.5, H * 0.42, 1.4, 'yellow'); x.strokeStyle = '#d8302a'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(W * 0.58, H * 0.5); x.quadraticCurveTo(W * 0.8, H * (0.45 + i * 0.06), W * 0.9, H * (0.55 + i * 0.07)); x.stroke(); } }   // 봉황 → 꼬리 화려한 노랑이
  if (m === 12 && t === 'G') { cat(x, W * 0.42, H * 0.66, 1.2, 'siamese'); x.fillStyle = '#d8302a'; x.beginPath(); x.arc(W * 0.5, H * 0.38, 26, Math.PI, 0); x.fill(); x.strokeStyle = '#2a1f1a'; x.lineWidth = 2; x.beginPath(); x.moveTo(W * 0.5, H * 0.38); x.lineTo(W * 0.5, H * 0.62); x.stroke(); }   // 우산 쓴 샴
  if (m === 12 && t === 'Y') cat(x, W * 0.5, H * 0.45, 0.9, 'black', 'fly');        // 제비 → 나는 까망이
}
export function hwatuUrl(id) { const k = 'hw' + id; return cache[k] || (cache[k] = hwatuCanvas(id).toDataURL('image/png')); }
export function hwatuCanvas(id) {
  const k = 'hwc' + id; if (cache[k]) return cache[k];
  const c = HW[id], W = 100, H = 160, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const x = cv.getContext('2d'); x.scale(2, 2);
  x.fillStyle = '#d8302a'; x.beginPath(); x.roundRect(0, 0, W, H, 9); x.fill();
  x.fillStyle = '#fffaf0'; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 6); x.fill();
  x.save(); x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 6); x.clip();
  plant(x, c.m, W, H, c.t);
  if (c.t === 'R') ribbon(x, c.x, W, H);
  if (c.t === 'G' || c.t === 'Y') animal(x, c, W, H);
  x.restore();
  if (c.t === 'G') kwang(x, W);
  if (c.t === 'PP') { x.fillStyle = '#2a3a6a'; x.beginPath(); x.roundRect(W - 34, H - 26, 28, 18, 6); x.fill(); x.fillStyle = '#fff'; x.font = '900 12px sans-serif'; x.textAlign = 'center'; x.fillText('×2', W - 20, H - 13); }
  x.fillStyle = '#2a1f1a'; x.font = '900 13px sans-serif'; x.textAlign = 'left'; x.fillText(c.m + '월', 9, 19);
  return cache[k] = cv;
}
export const HW_TYPE_NAME = { G: '광', Y: '열끗', R: '띠', P: '피', PP: '쌍피' };

// 원카드 트럼프 카드 (HTML)
const SUIT_CH = { S: '♠', H: '♥', D: '♦', C: '♣' };
export const suitChar = s => SUIT_CH[s] || '';
export function cardEl(c, { small = false, dim = false, onclick } = {}) {
  const el = document.createElement('button'); el.className = 'pcard' + (small ? ' small' : '') + (dim ? ' dim' : '');
  if (c === 'BJ' || c === 'CJ') { el.classList.add('joker', c === 'CJ' ? 'color' : 'mono'); el.innerHTML = `<b>JOKER</b><span>${c === 'CJ' ? '🌈' : '🐾'}</span><i>${c === 'CJ' ? '+7' : '+5'}</i>`; }
  else { const s = ocSuit(c), r = ocRank(c); el.classList.add(s === 'H' || s === 'D' ? 'red' : 'black'); el.innerHTML = `<b>${r}</b><span>${SUIT_CH[s]}</span><i>${r}${SUIT_CH[s]}</i>`; }
  if (onclick) el.onclick = onclick; else el.disabled = true;
  return el;
}
export function cardBack(n, small) { const el = document.createElement('div'); el.className = 'pcard back' + (small ? ' small' : ''); el.innerHTML = n != null ? `<span>${n}</span>` : ''; return el; }

// 냥냥 종치기 카드: 3D 고양이 얼굴 n마리
export async function bellFaces() {
  if (cache.bell) return cache.bell;
  const out = {}; for (const k of BELL_CATS) { try { out[k] = await renderPortrait(k, [], { headOnly: true, size: 160 }); } catch (e) { out[k] = null; } }
  return cache.bell = out;
}
export function bellCardEl(card, faces) {
  const el = document.createElement('div'); el.className = 'bcard';
  if (!card) { el.classList.add('empty'); return el; }
  const k = BELL_CATS[card.c]; el.dataset.cat = k;
  const pos = { 1: [[50, 50]], 2: [[50, 28], [50, 72]], 3: [[50, 20], [50, 50], [50, 80]], 4: [[30, 30], [70, 30], [30, 70], [70, 70]], 5: [[28, 24], [72, 24], [50, 50], [28, 76], [72, 76]] }[card.n];
  for (const [px, py] of pos) { const im = document.createElement(faces && faces[k] ? 'img' : 'span'); if (faces && faces[k]) im.src = faces[k]; else im.textContent = '🐱'; im.style.left = px + '%'; im.style.top = py + '%'; el.append(im); }
  return el;
}

/* ---------- 3D 테이블용 카드 그림 (캔버스) ---------- */
const RR = (x, X, Y, W, H, r) => { x.beginPath(); x.roundRect(X, Y, W, H, r); };
// 트럼프 앞면
export function pcardCanvas(c) {
  const k = 'pc' + c; if (cache[k]) return cache[k];
  const W = 180, H = 260, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  x.fillStyle = '#fffdf8'; RR(x, 0, 0, W, H, 18); x.fill(); x.lineWidth = 6; x.strokeStyle = '#e6dccb'; RR(x, 3, 3, W - 6, H - 6, 16); x.stroke();
  if (c === 'BJ' || c === 'CJ') {
    if (c === 'CJ') { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#fff1c9'); g.addColorStop(0.5, '#ffd6ec'); g.addColorStop(1, '#d6e8ff'); x.fillStyle = g; RR(x, 10, 10, W - 20, H - 20, 12); x.fill(); }
    x.fillStyle = c === 'CJ' ? '#d8302a' : '#1d1a22'; x.font = '900 30px sans-serif'; x.textAlign = 'center'; x.fillText('JOKER', W / 2, 46);
    cat(x, W / 2, H / 2 + 6, 2.6, c === 'CJ' ? 'calico' : 'black');
    x.font = '900 34px sans-serif'; x.fillStyle = '#d8302a'; x.fillText(c === 'CJ' ? '+7' : '+5', W / 2, H - 22);
    return cache[k] = cv;
  }
  const s = ocSuit(c), r = ocRank(c), red = s === 'H' || s === 'D', col = red ? '#d8302a' : '#1d1a22', ch = SUIT_CH[s];
  x.fillStyle = col; x.textAlign = 'center';
  x.font = '900 44px sans-serif'; x.fillText(r, 30, 52); x.font = '900 30px sans-serif'; x.fillText(ch, 30, 84);
  x.save(); x.translate(W - 30, H - 52); x.rotate(Math.PI); x.font = '900 44px sans-serif'; x.fillText(r, 0, 0); x.font = '900 30px sans-serif'; x.fillText(ch, 0, 32); x.restore();
  if (['J', 'Q', 'K'].includes(r)) { x.fillStyle = red ? '#ffe3e0' : '#e8ecf6'; RR(x, 52, 50, W - 104, H - 100, 12); x.fill(); cat(x, W / 2, H / 2 + 6, 2.2, r === 'K' ? 'yellow' : r === 'Q' ? 'calico' : 'gray'); if (r === 'K' || r === 'Q') { x.fillStyle = '#ffc23d'; x.beginPath(); x.moveTo(W / 2 - 22, H / 2 - 44); x.lineTo(W / 2 - 14, H / 2 - 62); x.lineTo(W / 2, H / 2 - 48); x.lineTo(W / 2 + 14, H / 2 - 62); x.lineTo(W / 2 + 22, H / 2 - 44); x.fill(); } }
  else { x.font = '900 96px sans-serif'; x.fillText(ch, W / 2, H / 2 + 34); }
  return cache[k] = cv;
}
// 카드 뒷면 (트럼프·종치기 = 남색 발바닥, 화투 = 빨강)
export function backCanvas(kind = 'card') {
  const k = 'back' + kind; if (cache[k]) return cache[k];
  const W = kind === 'hw' ? 100 : 180, H = kind === 'hw' ? 160 : 260, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const [a, b] = kind === 'hw' ? ['#d8302a', '#b8221c'] : kind === 'bell' ? ['#e8473c', '#c8322a'] : ['#2a3a6a', '#3a4f8a'];
  x.fillStyle = '#fffdf8'; RR(x, 0, 0, W, H, kind === 'hw' ? 9 : 18); x.fill();
  x.fillStyle = a; RR(x, 7, 7, W - 14, H - 14, kind === 'hw' ? 6 : 12); x.fill();
  x.fillStyle = b; for (let i = -H; i < W + H; i += 18) { x.save(); x.beginPath(); x.roundRect(7, 7, W - 14, H - 14, 10); x.clip(); x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 9, 0); x.lineTo(i + 9 - H, H); x.lineTo(i - H, H); x.fill(); x.restore(); }
  // 발바닥
  x.fillStyle = 'rgba(255,255,255,.85)'; const cx = W / 2, cy = H / 2, s = W / 180;
  x.beginPath(); x.ellipse(cx, cy + 12 * s, 24 * s, 20 * s, 0, 0, 7); x.fill();
  for (const [dx, dy] of [[-26, -16], [-9, -30], [9, -30], [26, -16]]) { x.beginPath(); x.ellipse(cx + dx * s, cy + dy * s, 9 * s, 11 * s, 0, 0, 7); x.fill(); }
  if (kind === 'bell') { x.fillStyle = '#fff'; x.font = `900 ${22 * s}px sans-serif`; x.textAlign = 'center'; x.fillText('냥냥 종치기', cx, H - 26 * s); }
  return cache[k] = cv;
}
// 종치기 앞면: 3D 고양이 얼굴 n마리 (얼굴 그림을 다 불러오면 한 번 더 그림)
const faceImgs = {}; let faceReady = null;
export function loadFaceImgs() {
  if (faceReady) return faceReady;
  return faceReady = bellFaces().then(f => Promise.all(BELL_CATS.map(k => new Promise(res => { if (!f[k]) return res(); const im = new Image(); im.onload = () => { faceImgs[k] = im; res(); }; im.onerror = () => res(); im.src = f[k]; }))));
}
export function bellCanvas(card) {
  const k = 'bc' + card.c + '_' + card.n + (faceImgs[BELL_CATS[card.c]] ? 'f' : ''); if (cache[k]) return cache[k];
  const W = 200, H = 200, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const tint = ['#fff4d6', '#eef1f6', '#efe9ff', '#fff0e6', '#f6eee4'][card.c];
  x.fillStyle = '#fffdf8'; RR(x, 0, 0, W, H, 22); x.fill(); x.fillStyle = tint; RR(x, 8, 8, W - 16, H - 16, 16); x.fill();
  x.lineWidth = 5; x.strokeStyle = ['#e8a33a', '#8a93a3', '#6a4ad8', '#e8823a', '#6b4a3a'][card.c]; RR(x, 8, 8, W - 16, H - 16, 16); x.stroke();
  const pos = { 1: [[50, 50]], 2: [[50, 28], [50, 72]], 3: [[24, 26], [50, 50], [76, 74]], 4: [[30, 30], [70, 30], [30, 70], [70, 70]], 5: [[28, 26], [72, 26], [50, 50], [28, 74], [72, 74]] }[card.n];
  const im = faceImgs[BELL_CATS[card.c]], sz = card.n === 1 ? 120 : card.n <= 3 ? 74 : 62;
  for (const [px, py] of pos) { const cx = px / 100 * W, cy = py / 100 * H; if (im) x.drawImage(im, cx - sz * 0.65, cy - sz * 0.62, sz * 1.3, sz * 1.3); else cat(x, cx, cy + 6, sz / 40, BELL_CATS[card.c]); }
  return cache[k] = cv;
}
// 게임 상자 (테이블 위 · 기다리는 동안) — 직접 디자인한 고양이 게임 상자
export function boxCanvas(game) {
  const k = 'box' + game; if (cache[k]) return cache[k];
  const W = 512, H = 384, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const theme = { onecard: ['#ffd25a', '#e8473c', '원카드', 'ONE CARD'], bell: ['#8fd3ff', '#6a4ad8', '냥냥 종치기', 'MEOW BELL'], matgo: ['#d8302a', '#2a1f1a', '맞고', 'MATGO'], gostop: ['#d8302a', '#2a1f1a', '고스톱', 'GO-STOP'] }[game] || ['#ffd25a', '#e8473c', '게임', 'GAME'];
  const g = x.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, W * 0.7); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, theme[0]); g.addColorStop(1, theme[1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  // 햇살 무늬
  x.save(); x.translate(W / 2, H / 2 + 20); x.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 16; i++) { x.rotate(Math.PI / 8); x.beginPath(); x.moveTo(0, 0); x.lineTo(-30, -400); x.lineTo(30, -400); x.fill(); } x.restore();
  // 그림: 게임마다 다른 주인공
  if (game === 'bell') { x.fillStyle = '#ffc23d'; x.beginPath(); x.arc(W / 2, H / 2 + 60, 70, Math.PI, 0); x.fill(); x.fillStyle = '#e8a33a'; x.fillRect(W / 2 - 90, H / 2 + 58, 180, 20); x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(W / 2 - 22, H / 2 + 24, 14, 0, 7); x.fill(); cat(x, 110, H / 2 + 60, 2.6, 'gray'); cat(x, W - 110, H / 2 + 60, 2.6, 'calico'); }
  else if (game === 'onecard') { for (const [dx, r, c2] of [[-70, -0.3, 'H'], [0, 0, 'S'], [70, 0.3, 'D']]) { x.save(); x.translate(W / 2 + dx, H / 2 + 70); x.rotate(r); x.fillStyle = '#fff'; RR(x, -40, -58, 80, 116, 10); x.fill(); x.fillStyle = c2 === 'S' ? '#1d1a22' : '#d8302a'; x.font = '900 52px sans-serif'; x.textAlign = 'center'; x.fillText(SUIT_CH[c2], 0, 18); x.restore(); } cat(x, W / 2, H / 2 - 20, 2.4, 'black'); }
  else { for (const [dx, r, id] of [[-60, -0.25, 0], [0, 0, 32], [60, 0.25, 44]]) { x.save(); x.translate(W / 2 + dx, H / 2 + 60); x.rotate(r); x.drawImage(hwatuCanvas(id), -42, -67, 84, 134); x.restore(); } }
  // 제목 (외곽선 굵게)
  x.textAlign = 'center'; x.lineJoin = 'round';
  x.font = '900 74px sans-serif'; x.lineWidth = 14; x.strokeStyle = '#2a1f1a'; x.strokeText(theme[2], W / 2, 96); x.fillStyle = '#ffffff'; x.fillText(theme[2], W / 2, 96);
  x.font = '900 30px sans-serif'; x.lineWidth = 8; x.strokeText(theme[3], W / 2, 140); x.fillStyle = '#ffd25a'; x.fillText(theme[3], W / 2, 140);
  return cache[k] = cv;
}
// 큰 글자 표지 (예: "1/2", "차례")
export function bigTextCanvas(text, { w = 512, h = 256, font = 170, fill = '#ffffff', stroke = '#2a1f1a', sw = 22 } = {}) {
  const k = 'bt' + text + fill + w; if (cache[k]) return cache[k];
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d');
  x.font = `900 ${font}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = sw; x.strokeStyle = stroke; x.strokeText(text, w / 2, h / 2 + 6); x.fillStyle = fill; x.fillText(text, w / 2, h / 2 + 6);
  return cache[k] = cv;
}
