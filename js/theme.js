// 크리스마스 버전 켜기/끄기 + 크리스마스 상점 운영 기간
// - 크리스마스 꾸미기: 12월 한 달 동안 홈 화면 위쪽 버튼으로 켜고 끌 수 있음 (계정 설정에 저장)
// - 크리스마스 상점: 크리스마스(12/25)까지만 열림. 끝나면 가게가 사라지고 살 수 없지만, 산 물건은 보관함에 그대로
export const XMAS = {
  themeFrom: Date.parse('2026-12-01T00:00:00+09:00'),
  themeUntil: Date.parse('2027-01-01T00:00:00+09:00'),
  shopUntil: Date.parse('2026-12-26T00:00:00+09:00'),
};
export const XMAS_SHOP = 's_xmas', XMAS_GACHA = 'g_xmas';
const KEY = 'yaong_xmas';
let pref = null;
try { const v = localStorage.getItem(KEY); if (v != null) pref = v === '1'; } catch (e) { }
const now = () => Date.now();
export const xmasSeason = () => now() >= XMAS.themeFrom && now() < XMAS.themeUntil;
export const xmasShopOpen = () => now() < XMAS.shopUntil;
export const xmasOn = () => xmasSeason() && pref !== false;   // 기본은 켜짐
// 크리스마스 한정 아이템인가 (상점·뽑기 이름표에 '한정' 표시)
export const isXmasSrc = src => src === XMAS_SHOP || src === XMAS_GACHA;
export function initTheme(me) {
  const s = me && me.settings; if (s && typeof s.xmas === 'boolean') { pref = s.xmas; try { localStorage.setItem(KEY, pref ? '1' : '0'); } catch (e) { } }
  applyBody();
}
export async function setXmas(on, api) {
  pref = !!on; try { localStorage.setItem(KEY, pref ? '1' : '0'); } catch (e) { }
  applyBody(); window.dispatchEvent(new CustomEvent('yaong-theme'));
  if (api && api.setSettings) try { await api.setSettings({ xmas: pref }); } catch (e) { }
}
function applyBody() { try { document.body.classList.toggle('xmas', xmasOn()); } catch (e) { } }
