// 폰 잠금화면 알림 (웹 푸시) — 사이트 '알림' 탭에 오는 것들이 폰에도 뜨게
import { CONFIG } from '../config.js';

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!CONFIG.VAPID_PUBLIC_KEY;

// 지금 상태: on(받는 중) · off(아직 안 켬) · denied(거절함) · ios-home(아이폰: 홈 화면에 추가 필요) · unsupported
export async function pushState() {
  if (isIOS() && !isStandalone()) return 'ios-home';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); return sub && Notification.permission === 'granted' ? 'on' : 'off'; } catch (e) { return 'off'; }
}

const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };

// 알림 허용 → 구독 → 서버에 저장. 결과: { ok, msg }
export async function enablePush(api) {
  const st = await pushState();
  if (st === 'ios-home') return { ok: false, msg: '아이폰은 Safari 공유 버튼 → "홈 화면에 추가" 후, 홈 화면 아이콘으로 열어서 다시 눌러줘' };
  if (st === 'unsupported') return { ok: false, msg: '이 브라우저는 폰 알림을 지원하지 않아. 크롬이나 사파리로 열어줘' };
  if (st === 'denied') return { ok: false, msg: '알림이 차단돼 있어. 브라우저(또는 폰) 설정에서 이 사이트 알림을 허용으로 바꿔줘' };
  try {
    const reg = await navigator.serviceWorker.register('sw.js');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return { ok: false, msg: '알림을 허용해야 받을 수 있어' };
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(CONFIG.VAPID_PUBLIC_KEY) });
    const j = sub.toJSON();
    const r = await api.savePush({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (r && r.ok === false) return { ok: false, msg: r.msg || '저장하지 못했어' };
    return { ok: true, msg: '폰 알림을 켰어! 이제 알림 탭 소식이 잠금화면에도 떠' };
  } catch (e) { console.warn(e); return { ok: false, msg: '알림을 켜지 못했어: ' + (e.message || e) }; }
}

export async function disablePush(api) {
  try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); if (sub) { await api.deletePush && api.deletePush(sub.endpoint); await sub.unsubscribe(); } return { ok: true, msg: '폰 알림을 껐어' }; }
  catch (e) { return { ok: false, msg: '끄지 못했어' }; }
}

// 이미 허용한 사람: 들어올 때마다 구독을 조용히 다시 저장 (기기를 바꾸거나 구독이 갱신돼도 계속 받게)
export async function refreshPush(api) {
  try { if (!pushSupported() || Notification.permission !== 'granted') return; const reg = await navigator.serviceWorker.register('sw.js'); const sub = await reg.pushManager.getSubscription(); if (!sub) return; const j = sub.toJSON(); await api.savePush({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }); } catch (e) {}
}
