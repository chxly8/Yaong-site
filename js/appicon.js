// 홈 화면에 추가했을 때 아이콘 = 내가 고른 고양이 (3D 얼굴)
import { renderPortrait } from './cat3d.js';

let applied = null;
const BG = { yellow: ['#fff1d2', '#ffd99a'], gray: ['#eef1f6', '#cdd6e4'], black: ['#efe9ff', '#cfc2f2'], calico: ['#fff0e6', '#ffd3b8'], siamese: ['#f3ece4', '#e2d2bf'] };

async function makeIcon(port, kind, size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const [a, b] = BG[kind] || ['#fff4e4', '#ffd9b8'];
  const g = x.createRadialGradient(size / 2, size * 0.42, size * 0.1, size / 2, size / 2, size * 0.75); g.addColorStop(0, a); g.addColorStop(1, b);
  x.fillStyle = g; x.fillRect(0, 0, size, size);   // 꽉 찬 배경 (아이폰·안드로이드가 알아서 둥글게 잘라)
  const img = new Image(); img.src = port; await img.decode();
  const s = size * 1.3; x.drawImage(img, (size - s) / 2, -size * 0.1, s, s);
  return c.toDataURL('image/png');
}

// 브라우저 탭 아이콘: 배경 없이 고양이 얼굴만 크게
async function makeFav(port, size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const img = new Image(); img.src = port; await img.decode();
  const s = size * 1.55; x.drawImage(img, (size - s) / 2, -size * 0.14, s, s);
  return c.toDataURL('image/png');
}
// 사파리(맥)는 코드로 바꾼 탭 아이콘을 못 읽고 회색 글자로 바꿔버려서 → 사파리에선 기본 치즈냥이 파일 그대로 둠
const SAFARI = /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Firefox/.test(navigator.userAgent);
function setFav(url) {
  if (SAFARI) return;
  document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]').forEach(l => l.remove());
  const l = document.createElement('link'); l.rel = 'icon'; l.type = 'image/png'; l.href = url; document.head.append(l);
}
// 지난번에 만든 내 고양이 탭 아이콘을 바로 적용 (3D 그리기 전까지 기다리지 않게)
try { const f = localStorage.getItem('yaong_fav'); if (f) setFav(f); } catch (e) {}

export async function setAppIcon(kind) {
  if (!kind || applied === kind) return; applied = kind;
  try {
    const port = await renderPortrait(kind, [], { headOnly: true, size: 512 });
    const [i180, i192, i512] = await Promise.all([makeIcon(port, kind, 180), makeIcon(port, kind, 192), makeIcon(port, kind, 512)]);
    const fav = await makeFav(port, 64);
    if (applied !== kind) return;
    setFav(fav); try { localStorage.setItem('yaong_fav', fav); } catch (e) {}
    // 아이폰: apple-touch-icon
    let l = document.querySelector('link[rel="apple-touch-icon"]');
    if (!l) { l = document.createElement('link'); l.rel = 'apple-touch-icon'; document.head.append(l); }
    l.href = i180;
    // 안드로이드: 매니페스트를 내 고양이 아이콘으로 새로 만들어 바꿔 끼움
    const base = new URL('./', location.href).href;
    const man = { name: '똥꼬양이 공부시키기', short_name: '똥꼬양이', id: base, start_url: base + '#/home', scope: base, display: 'standalone', background_color: '#fff4e4', theme_color: '#fff4e4',
      icons: [{ src: i192, sizes: '192x192', type: 'image/png' }, { src: i512, sizes: '512x512', type: 'image/png' }, { src: i512, sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
    const m = document.querySelector('link[rel="manifest"]');
    if (m) { const old = m.href; m.href = URL.createObjectURL(new Blob([JSON.stringify(man)], { type: 'application/manifest+json' })); if (old.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(old), 5000); }
    try { localStorage.setItem('yaong_icon_kind', kind); } catch (e) {}
  } catch (e) { applied = null; console.warn('app icon', e); }
}
