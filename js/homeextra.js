// 홈 화면 보조 창: (i) 게임 정보·조작법, (₩) 제작자에게 후원하기(장난 버튼)
import { h, modal, toast } from './ui.js';
import { ic } from './icons.js';

// 2D 고양이 일러스트 (털색은 내 고양이에 맞춤) — mood: thanks(고마워하는 얼굴) · awkward(머쓱한 얼굴)
const PAL = {
  yellow: { f: '#ffe1a8', s: '#f4a24c', e: '#ffc29a' }, gray: { f: '#d6d6dc', s: '#9b9ba5', e: '#ffc7d2' }, black: { f: '#55555f', s: '#3a3a42', e: '#e8a8b4', dark: 1 },
  calico: { f: '#fff3ea', s: '#f0a050', e: '#ffc29a', calico: 1 }, siamese: { f: '#fff7e6', s: '#8a6a55', e: '#d9b8a8', siam: 1 },
};
export function catArt(kind = 'yellow', mood = 'thanks') {
  const P = PAL[kind] || PAL.yellow, K = '#5b3f24', inner = P.dark ? '#f2d0d6' : '#ffd0dc';
  const torn = kind === 'black';
  const earL = torn ? 'M44 58 L40 22 L56 30 L52 36 L64 34 L74 44Z' : 'M44 58 L40 20 L74 44Z';
  const face = mood === 'thanks'
    ? `<path d="M68 92 q8 -9 16 0" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/><path d="M116 92 q8 -9 16 0" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/>
       <path d="M92 104 q8 8 16 0" fill="none" stroke="${K}" stroke-width="3.4" stroke-linecap="round"/><path d="M97 99 h6 l-3 3z" fill="${K}"/>
       <ellipse cx="66" cy="106" rx="9" ry="6" fill="#ff9fb2" opacity=".85"/><ellipse cx="134" cy="106" rx="9" ry="6" fill="#ff9fb2" opacity=".85"/>`
    : `<circle cx="80" cy="92" r="5.4" fill="${K}"/><circle cx="126" cy="92" r="5.4" fill="${K}"/><circle cx="82" cy="90" r="1.8" fill="#fff"/><circle cx="128" cy="90" r="1.8" fill="#fff"/>
       <path d="M70 80 l16 -4 M118 76 l16 4" stroke="${K}" stroke-width="3" stroke-linecap="round"/>
       <path d="M90 108 q5 -5 10 0 q5 5 10 0" fill="none" stroke="${K}" stroke-width="3.2" stroke-linecap="round"/>
       <ellipse cx="66" cy="106" rx="8" ry="5" fill="#ff9fb2" opacity=".6"/><ellipse cx="134" cy="106" rx="8" ry="5" fill="#ff9fb2" opacity=".6"/>
       <path d="M150 52 q-7 12 0 16 q7 -4 0 -16z" fill="#9fd8ff" stroke="#5aa8e0" stroke-width="2"/>`;
  const marks = P.calico ? `<path d="M52 70 q10 -16 30 -12 q-4 16 -26 22z" fill="#f0a050"/><path d="M128 56 q18 0 22 18 q-14 4 -24 -6z" fill="#55555f"/>`
    : P.siam ? `<ellipse cx="100" cy="102" rx="26" ry="19" fill="#c9a790" opacity=".8"/>` : `<path d="M92 50 v14 M100 48 v16 M108 50 v14" stroke="${P.s}" stroke-width="5" stroke-linecap="round"/>`;
  // 몸 + 앞발 (고마워: 두 앞발로 하트 / 머쓱: 한 발로 뒤통수 긁적)
  const paws = mood === 'thanks'
    ? `<path d="M100 170 c-14 -12 -26 -20 -26 -32 c0 -8 6 -13 13 -13 c6 0 10 4 13 9 c3 -5 7 -9 13 -9 c7 0 13 5 13 13 c0 12 -12 20 -26 32z" fill="#ff7f9e" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/>
       <ellipse cx="74" cy="150" rx="13" ry="11" fill="${P.f}" stroke="${K}" stroke-width="3.5"/><ellipse cx="126" cy="150" rx="13" ry="11" fill="${P.f}" stroke="${K}" stroke-width="3.5"/>
       <path d="M30 60 l4 -8 l4 8 l8 4 l-8 4 l-4 8 l-4 -8 l-8 -4z" fill="#ffd25e"/><path d="M168 118 l3 -6 l3 6 l6 3 l-6 3 l-3 6 l-3 -6 l-6 -3z" fill="#ffd25e"/>`
    : `<path d="M150 150 C164 128 166 96 150 74" fill="none" stroke="${K}" stroke-width="20" stroke-linecap="round"/><path d="M150 150 C164 128 166 96 150 74" fill="none" stroke="${P.f}" stroke-width="13" stroke-linecap="round"/>
       <ellipse cx="148" cy="70" rx="12" ry="10" fill="${P.f}" stroke="${K}" stroke-width="3.5"/><ellipse cx="80" cy="168" rx="13" ry="10" fill="${P.f}" stroke="${K}" stroke-width="3.5"/>
       <path d="M162 58 q6 -6 12 0 M166 50 q6 -6 12 0" fill="none" stroke="#b9a48e" stroke-width="2.5" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 200 200" class="cat-art ${mood}">
    <ellipse cx="100" cy="190" rx="58" ry="7" fill="#000" opacity=".08"/>
    <path d="M56 186 C48 150 60 128 100 126 C140 128 152 150 144 186Z" fill="${P.f}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
    <path d="${earL}" fill="${P.f}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/><path d="M156 58 L160 20 L126 44Z" fill="${P.f}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M50 46 L48 32 L62 42Z" fill="${inner}"/><path d="M150 46 L152 32 L138 42Z" fill="${inner}"/>
    <path d="M36 92 C34 58 60 40 100 40 C140 40 166 58 164 92 C162 124 136 136 100 136 C64 136 38 124 36 92Z" fill="${P.f}" stroke="${K}" stroke-width="4"/>
    ${marks}${face}
    <path d="M40 98 h-14 M41 106 l-13 4 M160 98 h14 M159 106 l13 4" stroke="${K}" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>
    ${paws}</svg>`;
}

export function infoModal() {
  const sec = (icon, title, ...lines) => h('div', { class: 'info-sec' }, h('b', { class: 'lbl' }, ic(icon, 22), title), h('ul', {}, ...lines.map(l => h('li', {}, l))));
  const tabs = h('div', { class: 'tabs' }); const body = h('div', { class: 'info-body' });
  const PAGES = {
    play: ['조작법', () => [
      sec('paws', '고양이 움직이기', '화면 왼쪽 아래 조이스틱을 끌면 걸어가. 컴퓨터는 방향키/WASD도 돼.', '바닥을 톡 누르면 그 자리까지 걸어가.', '빈 곳을 두 손가락으로 벌리거나 휠을 굴리면 확대·축소, 끌면 시점이 돌아가.'),
      sec('chair', '앉기 · 공부하기', '의자나 소파를 누르면 가서 앉아.', '[공부 시작]을 누르면 타이머가 돌고 10분마다 멸치가 쌓여.', '스터디카페는 내 지정석(번호와 닉네임이 적힌 자리)에서만 공부할 수 있어.'),
      sec('react', '친구랑 놀기', '이모지 · 춤추기 · 점프 · 메시지 버튼으로 반응할 수 있어. 공부방과 상점가 어디서든 돼.', '[친구초대]를 누르면 접속 중인 친구에게 바로 알림이 가. 상점가는 최대 8명까지 같이 다녀.'),
    ]],
    money: ['멸치 · 가챠', () => [
      sec('fish', '멸치', '공부 10분마다 1마리. 홈에서 비눗방울 선물도 가끔 떠.', '상점가 가게에서 아이템을 사거나 랜덤 뽑기를 할 수 있어.'),
      sec('goldfish', '황금멸치', '일부러 귀하게 만들었어! 중복 레어·전설이 나오거나 가챠를 올클하면 받아.', `고양이를 바꿀 때 30마리가 들어.`),
      sec('gacha', '가챠 규칙', '이미 가진 게 나오면 일반은 멸치 절반, 레어는 황금멸치 1, 전설은 2로 돌려줘.', '한 기계를 다 모으면(올클) 황금멸치 5 보상, 그 기계는 더 못 뽑아.'),
    ]],
    place: ['장소', () => [
      sec('cafe', '공부방', '카페 · 도서관 · 줌(친구와 화면 나눠 보기) · 스터디카페(지정석).', '방장은 공개 범위와 인원을 바꿀 수 있어.'),
      sec('shop', '상점가', '가게 문으로 걸어 들어가면 가게 안으로 들어가. 점원을 누르면 물건을 볼 수 있어.', '오른쪽 위 지도 버튼으로 원하는 가게에 바로 갈 수 있어.'),
      sec('storage', '보관함', '가진 아이템을 입혀 보고 저장해. 안 가진 아이템도 [미보유 보기]로 구경할 수 있어.'),
      sec('bell', '알림', '친구 신청 · 초대 · 관리자 선물 · 자리 변경을 모아 봐. 선물은 [받기]를 눌러야 들어와.'),
    ]],
    about: ['정보', () => [
      sec('paws', '똥꼬양이 공부시키기', '고양이와 함께 공부하는 우리 학교 공부방이야.', '음악은 저작권 걱정 없는 곡만 써.', '사진은 같은 방 친구에게만 보이고, 위치 정보는 지우고 올라가.'),
      sec('letter', '문의', '문제가 생기면 관리자에게 알려줘!'),
    ]],
  };
  let cur = 'play';
  const draw = () => { tabs.innerHTML = ''; for (const [k, [l]] of Object.entries(PAGES)) tabs.append(h('button', { class: cur === k ? 'on' : '', onclick: () => { cur = k; draw(); } }, l)); body.innerHTML = ''; body.append(...PAGES[cur][1]()); body.scrollTop = 0; };
  draw();
  modal('게임 정보', h('div', { class: 'list info-modal' }, tabs, body));
}

export function donateModal(api, me) {
  // 후원 고양이: 3D 샴냥이 (고마워 → 꾸벅 인사, 버튼 누르면 → 머쓱하게 뒤통수 긁적)
  const stage = h('div', { class: 'donate-stage' }); const fx = h('div', { class: 'donate-fx thanks' }, ...['♥', '♥', '✦', '♥'].map((c, i) => h('i', { style: { '--i': i } }, c)));
  const wrap = h('div', { class: 'donate-art3d' }, stage, fx);
  const msg = h('b', { class: 'donate-title' }, '제작자에게 후원하기');
  const sub = h('p', { class: 'muted', style: { margin: 0 } }, '맛있는 츄르 하나 사 줄래옹?');
  const pay = h('button', { class: 'won-btn' }, ic('won', 26), '9900₩');
  const body = h('div', { class: 'list donate' }, wrap, msg, sub, pay);
  let st = null;
  const m = modal(null, body, { onClose: () => st && st.dispose() });
  import('./ui.js').then(({ miniStage }) => { st = miniStage(stage, { kind: 'siamese', acc: [], ground: true, cam: [0, 1.5, 5.2], look: [0, 1.0, 0], fov: 30 }); if (st.main) st.main.pose = 'thanks'; });
  pay.onclick = () => {
    api.donateTry && api.donateTry().catch(() => {});   // 제작자(관리자)에게 "(닉네임)님이 후원을 시도했습니다!" 알림
    if (st && st.main) st.main.pose = 'shy';
    fx.className = 'donate-fx shy'; fx.innerHTML = ''; fx.append(h('i', { class: 'sweat' }), h('i', { class: 'sweat s2' }));
    msg.textContent = '사실 그런 기능은 없어요..';
    sub.innerHTML = ''; sub.append('아직은 그런 ‘기능’ 만들 줄 몰라요.. 마음만이라도 감사합니다..', h('span', { class: 'heart' }, '♥'));
    pay.replaceWith(h('button', { class: 'btn block', onclick: () => m.close() }, '닫기'));
  };
}

// 폰 잠금화면 알림 켜기 안내 (베타 팝업 · 알림 탭에서 같이 씀)
export function pushPanel(api, { compact = false } = {}) {
  const box = h('div', { class: 'push-panel' + (compact ? ' compact' : '') });
  const draw = async () => {
    const P = await import('./push.js'); const st = await P.pushState(); box.innerHTML = '';
    const head = h('div', { class: 'push-head' }, ic('bell', 26), h('div', {}, h('b', {}, '폰 잠금화면 알림 받기'), h('div', { class: 'muted' }, '친구 신청 · 초대 · 관리자 선물 · 자리 변경 · 공지가 폰에 바로 떠')));
    box.append(head);
    if (st === 'on') { box.append(h('div', { class: 'push-on' }, ic('check', 18), '이 기기는 알림을 받고 있어'), h('button', { class: 'btn small ghost', onclick: async () => { const r = await P.disablePush(api); toast(r.msg); draw(); } }, '알림 끄기')); return; }
    if (st === 'ios-home') {
      box.append(h('p', { class: 'push-ios-note' }, '아이폰은 먼저 홈 화면에 추가해야 [알림 허용하기] 버튼이 생겨!'), h('ol', { class: 'push-steps' },
        h('li', {}, 'Safari 아래쪽 ', h('b', {}, '공유 버튼(□↑)'), '을 눌러'),
        h('li', {}, h('b', {}, '"홈 화면에 추가"'), '를 눌러 (안 보이면 목록을 아래로 내려 봐)'),
        h('li', {}, '홈 화면에 생긴 ', h('b', {}, '똥꼬양이 아이콘'), '으로 열어서 로그인하고'),
        h('li', {}, '홈 화면 오른쪽 ', h('b', {}, '알림'), ' 탭 → ', h('b', {}, '[알림 허용하기]'), ' → "허용"')),
        h('p', { class: 'muted', style: { margin: 0, fontSize: '12px' } }, '아이폰은 홈 화면에 추가한 사이트만 알림을 받을 수 있어 (iOS 16.4 이상)'));
      return;
    }
    if (st === 'unsupported') { box.append(h('p', { class: 'muted', style: { margin: 0 } }, '이 브라우저는 폰 알림을 지원하지 않아. 안드로이드는 크롬, 아이폰은 Safari로 열어줘')); return; }
    if (st === 'denied') { box.append(h('p', { class: 'muted', style: { margin: 0 } }, '알림이 차단돼 있어. 폰(또는 브라우저) 설정 → 사이트 알림에서 이 사이트를 "허용"으로 바꾼 뒤 다시 눌러줘'), h('button', { class: 'btn small', onclick: draw }, '다시 확인')); return; }
    box.append(h('p', { class: 'muted', style: { margin: 0, fontSize: '12.5px' } }, '아래 버튼을 누르고, 뜨는 창에서 "허용"을 눌러줘. 언제든 알림 탭에서 끌 수 있어.'),
      h('button', { class: 'btn block push-btn', onclick: async e => { e.target.disabled = true; const r = await P.enablePush(api); toast(r.msg, r.ok ? 'good' : '', 'bell'); draw(); } }, ic('bell', 20), ' 알림 허용하기'));
  };
  draw(); return box;
}

// 베타테스터 환영 팝업 (고양이를 고른 직후 한 번): 아래에서 다섯 고양이가 빙글빙글 돌며 춤춤
export function betaModal(api, onDone = null) {
  const stage = h('div', { class: 'beta-stage' });
  const body = h('div', { class: 'list beta' },
    h('div', { class: 'beta-badge' }, 'BETA TESTER'),
    h('b', { class: 'beta-title' }, '당신은 ‘똥꼬양이 공부시키기’의', h('br'), '베타테스터로 선정되셨습니다!!'),
    h('p', { class: 'beta-text' }, h('span', {}, '사이트를 재미있게 즐긴 후'), h('br'), h('span', {}, '감상평이나 의견을 자유롭게 알려주세요.')),
    h('div', { class: 'beta-mail' }, ic('mailbox', 30), h('p', {}, h('span', {}, '상점가 분수 옆'), ' ', h('b', {}, '빨간 우체통'), '에', h('br'), h('span', {}, '편지를 넣으면 제작자에게 바로 가요!'))),
    h('div', { class: 'beta-stage-wrap' }, stage, h('div', { class: 'beta-bubble' }, '다들 사랑합니다💖', h('br'), '기말고사 화이팅!!')));
  let st = null, raf = 0, alive = true;
  let done = false; const finish = () => { if (done) return; done = true; alive = false; cancelAnimationFrame(raf); st && st.dispose(); onDone && setTimeout(onDone, 250); };
  const m = modal(null, body, { onClose: finish });
  m.box.classList.add('beta-box');
  import('./ui.js').then(({ miniStage }) => {
    if (!alive) return;
    const kinds = ['yellow', 'gray', 'black', 'calico', 'siamese'];
    st = miniStage(stage, { kind: null, extra: kinds.map((k, i) => ({ kind: k, x: (i - 2) * 1.25, z: i % 2 ? -0.35 : 0.15 })), cam: [0, 2.0, 11.2], look: [0, 1.55, 0], fov: 30, ground: false });
    const dances = ['wiggle', 'neon', 'take_l'];
    st.cats.forEach((c, i) => { const go = () => { if (alive) c.startDance(dances[(i + Math.floor(Math.random() * 3)) % 3], go); }; setTimeout(go, i * 180); });
    const t0 = performance.now();
    const spin = t => { if (!alive) return; raf = requestAnimationFrame(spin); const s = (t - t0) / 1000; st.cats.forEach((c, i) => { c.root.rotation.y = s * 1.6 + i * 1.2; }); };
    raf = requestAnimationFrame(spin);
  });
  body.append(h('button', { class: 'btn block', onclick: () => { m.close(); finish(); } }, '좋아, 시작할게!'));
  return m;
}

// 폰 알림 안내 팝업 (베타 팝업 다음에 따로)
export function pushModal(api) {
  const body = h('div', { class: 'list push-pop' },
    h('div', { class: 'push-pop-bell' }, ic('bell', 54)),
    h('b', { class: 'beta-title' }, '폰으로도 알림 받을래?'),
    h('p', { class: 'beta-text' }, h('span', {}, '친구 신청이나 초대, 선물이 오면'), h('br'), h('span', {}, '폰 잠금화면에 바로 알려줄게!')),
    pushPanel(api));
  const m = modal(null, body);
  m.box.classList.add('beta-box');
  body.append(h('button', { class: 'btn block ghost', onclick: () => m.close() }, '나중에 할게'));
  return m;
}

// 크리스마스 업데이트 안내 (12/25까지 한 번만): 이벤트 아이템을 입은 고양이들이 춤추며 소개
export function xmasNoticeModal(api, onDone = null, { me = null, refreshMe = null } = {}) {
  const stage = h('div', { class: 'beta-stage xmas-stage' });
  const row = (icon, title, text) => h('div', { class: 'xn-row' }, h('span', { class: 'xn-ic' }, icon), h('p', {}, h('b', {}, title), h('br'), text));
  const body = h('div', { class: 'list beta' },
    h('div', { class: 'beta-badge xmas-badge' }, 'CHRISTMAS UPDATE'),
    h('b', { class: 'beta-title' }, '똥꼬양이 마을에', h('br'), '크리스마스가 찾아왔어요!'),
    h('div', { class: 'beta-stage-wrap' }, stage, h('div', { class: 'beta-bubble xmas-bubble' }, '메리 크리스마스다냥!')),
    h('div', { class: 'xn-list' },
      row('🎄', '크리스마스 버전', '상점가 분수가 대형 트리로! 공부방엔 트리·눈사람·루돌프, 창밖엔 눈이 펑펑, 노래는 캐롤로 바뀌어요.'),
      row('🎁', '산타냥 크리스마스 상점 (12/25까지)', '상점가 서쪽 길에 문을 열었어요. 산타·엘프 모자, 루돌프 뿔, 산타 수염, 트리 머리 등 한정 아이템과 크리스마스 특별 뽑기!'),
      row('⏰', '한정 판매', '12월 25일이 지나면 가게가 사라지고 더는 살 수 없어요. 산 아이템은 보관함에 계속 남아요.'),
      row('🔔', '끄고 싶다면', '홈 화면 위쪽 [크리스마스] 버튼으로 켜고 끌 수 있어요.')));
  let st = null, raf = 0, alive = true;
  let done = false; const finish = () => { if (done) return; done = true; alive = false; cancelAnimationFrame(raf); st && st.dispose(); onDone && setTimeout(onDone, 250); };
  const m = modal(null, body, { onClose: finish });
  m.box.classList.add('beta-box', 'xmas-box');
  import('./ui.js').then(({ miniStage }) => {
    if (!alive) return;
    const cats = [
      { kind: 'calico', acc: ['x_elf', 'x_elfhat'] },
      { kind: 'gray', acc: ['x_rudolph'] },
      { kind: 'yellow', acc: ['o_santa', 'o_santahat', 'x_beard'] },
      { kind: 'black', acc: ['x_antler', 'x_rednose', 'x_scarf'] },
      { kind: 'siamese', acc: ['x_treehair', 'x_snowpin'] },
    ];
    st = miniStage(stage, { kind: null, extra: cats.map((c, i) => ({ ...c, x: (i - 2) * 1.5, z: i === 2 ? 0.35 : i % 2 ? -0.3 : 0.05 })), cam: [0, 2.1, 13.2], look: [0, 1.6, 0], fov: 30, ground: false });
    const dances = ['wiggle', 'neon', 'take_l'];
    st.cats.forEach((c, i) => { const go = () => { if (alive) c.startDance(dances[(i + Math.floor(Math.random() * 3)) % 3], go); }; setTimeout(go, i * 200); });
    const t0 = performance.now();
    const spin = t => { if (!alive) return; raf = requestAnimationFrame(spin); const s = (t - t0) / 1000; st.cats.forEach((c, i) => { c.root.rotation.y = Math.sin(s * 0.9 + i) * 0.6; }); };
    raf = requestAnimationFrame(spin);
  });
  // 크리스마스 선물: 비매품 '하얀 산타 콧수염' (계정당 한 번, 서버에서 지급)
  const gift = h('div', { class: 'xn-gift' }, h('div', { class: 'xn-gift-img' }), h('div', { class: 'xn-gift-txt' }, h('b', {}, '크리스마스 선물 도착!'), h('p', {}, '선물 상자를 여는 중…')));
  body.append(gift);
  (async () => {
    const r = api.claimXmasGift ? await api.claimXmasGift() : { ok: false };
    const txt = gift.querySelector('.xn-gift-txt'); txt.innerHTML = '';
    if (!r || r.ok === false) { txt.append(h('b', {}, '크리스마스 선물'), h('p', {}, (r && r.msg) || '선물을 못 받았어. 잠시 뒤 다시 들어와 줘')); return; }
    txt.append(h('b', {}, '🎁 하얀 산타 콧수염'), h('p', {}, '어디서도 팔지 않는 비매품 한정판 선물이에요!', h('br'), r.new === false ? '(이미 받은 선물이에요)' : '보관함에 넣어 뒀어요.'));
    if (me) {
      const { renderPortrait } = await import('./cat3d.js');
      try { const url = await renderPortrait(me.equip.char || me.starter || 'yellow', ['x_gift_mustache'], { headOnly: true, size: 160 }); const im = new Image(); im.src = url; im.alt = '콧수염을 단 내 고양이'; gift.querySelector('.xn-gift-img').append(im); } catch (e) { }
      const wear = h('button', { class: 'btn sm', onclick: async () => {
        const { withItem } = await import('./shopui.js'); const acc = withItem(me.equip.acc || [], 'x_gift_mustache');
        const rr = await api.equip({ acc }); if (rr && rr.ok === false) return toast(rr.msg || '착용 못 했어');
        me.equip.acc = acc; refreshMe && refreshMe(); wear.disabled = true; wear.textContent = '착용했어!'; toast('콧수염 착용 완료! 메리 크리스마스', 'good'); } }, '바로 착용하기');
      if ((me.equip.acc || []).includes('x_gift_mustache')) { wear.disabled = true; wear.textContent = '착용 중'; }
      txt.append(wear);
    }
  })();
  body.append(h('button', { class: 'btn block xmas-go', onclick: () => { m.close(); finish(); } }, '크리스마스 구경 가기!'));
  return m;
}
