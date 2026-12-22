// 똥꼬양이 공부시키기 — 게임 데이터 (아이템, 가챠 기계, 대사, 공부방)
import { ITEMS as SHOP_ITEMS } from './catalog.js';
export const RARITY = {
  common: { label: '일반', color: '#8fa3b8', prob: 70 },
  rare:   { label: '레어', color: '#5aa7ff', prob: 25 },
  legend: { label: '전설', color: '#ffb330', prob: 5 },
};

/* ---------- 캐릭터 ---------- */
export const CHARACTERS = [
  { id: 'char_yellow', type: 'char', kind: 'yellow', name: '치즈냥이', rarity: 'rare', desc: '치즈색 줄무늬, 이마에 두 줄' },
  { id: 'char_gray',   type: 'char', kind: 'gray',   name: '블루냥이', rarity: 'rare', desc: '흰 눈썹에 파란 눈이 매력 포인트' },
  { id: 'char_black',  type: 'char', kind: 'black',  name: '깜냥이', rarity: 'rare', desc: '친구랑 싸우다 귀가 찢어졌다' },
  { id: 'char_calico', type: 'char', kind: 'calico', name: '삼색냥이', rarity: 'rare', desc: '주황·고동 얼룩이 매력, 가슴엔 하트 무늬' },
  { id: 'char_siamese', type: 'char', kind: 'siamese', name: '샴냥이', rarity: 'rare', desc: '고동색 가면을 쓴 새침한 친구' },
];

/* ---------- 악세사리 (3D 소품) ---------- */
export const ACCESSORY_ITEMS = [
  ['party_hat', '고깔모자', 'common'], ['sprout', '새싹', 'common'], ['ribbon', '리본', 'common'], ['flower_pin', '꽃핀', 'common'],
  ['star_pin', '별핀', 'common'], ['cherry_pin', '체리핀', 'common'], ['heart_pin', '하트핀', 'common'], ['bandage', '반창고', 'common'],
  ['bow_tie', '나비넥타이', 'common'], ['bell', '방울 목걸이', 'common'], ['scarf', '목도리', 'common'],
  ['beanie', '비니', 'rare'], ['round_glasses', '동그란 안경', 'rare'], ['bunny_band', '토끼 머리띠', 'rare'], ['headphones', '헤드폰', 'rare'],
  ['santa_hat', '산타모자', 'rare'], ['pumpkin', '호박모자', 'rare'], ['pearl', '진주 목걸이', 'rare'],
  ['sunglasses', '선글라스', 'legend'], ['crown', '왕관', 'legend'], ['grad_cap', '학사모', 'legend'],
].map(([k, name, rarity]) => ({ id: 'acc_' + k, type: 'acc', key: k, name, rarity }));

/* ---------- 이모지 ---------- */
export const EMOJI_ITEMS = [
  ['👍', '좋아요', 'common'], ['📚', '책', 'common'], ['✏️', '연필', 'common'], ['☕', '커피', 'common'], ['😴', '졸려', 'common'],
  ['🔥', '불타오르네', 'common'], ['💯', '백점', 'common'], ['🍀', '네잎클로버', 'common'], ['🌙', '밤샘', 'common'], ['🐟', '멸치', 'common'],
  ['🫶', '하트손', 'rare'], ['🤯', '머리 터짐', 'rare'], ['🙌', '만세', 'rare'], ['🎧', '집중 모드', 'rare'], ['😭', '으앙', 'rare'],
  ['🏆', '우승', 'legend'], ['🌈', '무지개', 'legend'], ['👑', '수능왕', 'legend'],
].map(([e, name, rarity], i) => ({ id: 'emo_' + i, type: 'emoji', emoji: e, name, rarity }));
export const DEFAULT_EMOJIS = ['e_thumb', 'e_clap', 'e_study']; // 처음부터 가진 이모지

/* ---------- 프로필 사진 (배경 × 고양이 × 소품) ---------- */
export const PFP_BGS = {
  peach: ['#ffd9c7', '#ffc2a8'], mint: ['#d4f3e3', '#b4e8cf'], sky: ['#d6ecff', '#b8dcff'], lilac: ['#e7dcff', '#d3c2ff'],
  lemon: ['#fff3bf', '#ffe680'], dots: ['#ffe4ec', '#ff9ab8'], check: ['#eaf5ff', '#9cc9f5'], stars: ['#2b2d5c', '#ffe680'],
  hearts: ['#ffe9f1', '#ff7aa8'], stripes: ['#e8fff2', '#7fd9a8'], sakura: ['#fff0f5', '#ffb6cf'], sunset: ['#ffb38a', '#a68bff'],
  night: ['#1f2440', '#8a7bff'], gold: ['#fff4d1', '#ffc94d'], rainbow: ['#ffd1d1', '#d1e8ff'],
};
export const PFP_ITEMS = [
  ['peach', 'yellow', [], '복숭아 프사', 'common'], ['mint', 'gray', [], '민트 프사', 'common'], ['sky', 'black', [], '하늘 프사', 'common'],
  ['lilac', 'yellow', ['acc_ribbon'], '라일락 리본', 'common'], ['lemon', 'gray', ['acc_sprout'], '레몬 새싹', 'common'], ['dots', 'black', ['acc_heart_pin'], '땡땡이 하트', 'common'],
  ['check', 'yellow', ['acc_round_glasses'], '체크 안경', 'common'], ['stripes', 'gray', ['acc_bow_tie'], '줄무늬 넥타이', 'common'],
  ['sakura', 'black', ['acc_flower_pin'], '벚꽃 프사', 'common'],
  ['hearts', 'yellow', ['acc_bunny_band'], '하트 토끼', 'rare'], ['stars', 'black', ['acc_party_hat'], '별밤 파티', 'rare'],
  ['sunset', 'gray', ['acc_headphones'], '노을 헤드폰', 'rare'], ['night', 'yellow', ['acc_beanie'], '밤샘 비니', 'rare'],
  ['mint', 'black', ['acc_santa_hat'], '크리스마스', 'rare'],
  ['gold', 'yellow', ['acc_crown'], '황금 왕관', 'legend'], ['rainbow', 'gray', ['acc_grad_cap'], '합격 기원', 'legend'],
  ['night', 'black', ['acc_sunglasses'], '밤의 선글라스', 'legend'],
  ['peach', 'calico', [], '복숭아 얼룩', 'common'], ['sky', 'siamese', [], '하늘 가면', 'common'],
  ['sakura', 'calico', ['acc_flower_pin'], '벚꽃 핀', 'common'], ['lemon', 'siamese', ['acc_bow_tie'], '레몬 넥타이', 'common'],
  ['hearts', 'calico', ['acc_ribbon'], '하트 리본', 'rare'], ['night', 'siamese', ['acc_round_glasses'], '밤샘 안경', 'rare'],
  ['gold', 'calico', ['acc_crown'], '황금 얼룩', 'legend'], ['rainbow', 'siamese', ['acc_grad_cap'], '합격 학사모', 'legend'],
].map(([bg, kind, acc, name, rarity], i) => ({ id: 'pfp_' + i, type: 'pfp', bg, kind, acc, name, rarity }));

// 예전 악세사리·이모지·프사는 정리됨 (상점가 아이템만 씀)
export const ALL_ITEMS = Object.fromEntries([...CHARACTERS, ...SHOP_ITEMS].map(i => [i.id, i]));
export const LEGACY_PREFIX = /^(acc_|emo_|pfp_)/;
export const TYPE_LABEL = { char: '캐릭터', acc: '악세사리', emoji: '이모지', pfp: '프로필사진', hair: '머리', outfit: '의상', hat: '모자·목도리', bag: '가방', bg: '홈 배경', fig: '피규어', key: '키링', pen: '필기구', book: '책', sleeve: '컵홀더', ear: '이어폰' };

/* ---------- 가챠 기계 ---------- */
// currency: melchi(멸치) / gold(황금멸치). rates: 등급별 확률(%)
export const MACHINES = [];   // 옛 가챠샵 기계 (상점가로 바뀜)
export const TEN_PULL_MULT = 9;   // 10연 뽑기 = 1회 가격 × 9

/* ---------- 카페 음료 ---------- */
export const DRINKS = [
  { size: 'tall', name: '톨', minutes: 30, cost: 2, refundMult: 2 },
  { size: 'grande', name: '그란데', minutes: 60, cost: 4, refundMult: 2.5 },
  { size: 'venti', name: '벤티', minutes: 90, cost: 6, refundMult: 3 },
];
// 카페 메뉴: style = 컵 모양 (iced 투명컵+얼음 / hot 종이컵+슬리브 / frap 돔뚜껑+휘핑 / tea 머그)
export const MENU = [
  { name: '아이스 아메리카노', cat: '커피', style: 'iced', liquid: '#3b2414' },
  { name: '카페 라떼', cat: '커피', style: 'hot', liquid: '#d9b48a' },
  { name: '바닐라 라떼', cat: '커피', style: 'iced', liquid: '#e7cfa8', top: '#f6ead3' },
  { name: '카라멜 마키아토', cat: '커피', style: 'iced', liquid: '#caa073', top: '#f3e3c4', drizzle: '#b06a1e' },
  { name: '콜드브루', cat: '커피', style: 'iced', liquid: '#2a170c' },
  { name: '딸기 라떼', cat: '논커피', style: 'iced', liquid: '#ffd9e2', bottom: '#e8505b' },
  { name: '녹차 라떼', cat: '논커피', style: 'hot', liquid: '#9cc46a' },
  { name: '초코 라떼', cat: '논커피', style: 'hot', liquid: '#7a4a2a' },
  { name: '자바칩 프라푸치노', cat: '프라푸치노', style: 'frap', liquid: '#8a5a3a', chips: '#3b2414' },
  { name: '망고 스무디', cat: '프라푸치노', style: 'frap', liquid: '#ffbf3d', top: '#ffe08a' },
  { name: '자몽 허니 블랙티', cat: '티', style: 'tea', liquid: '#e2703a' },
  { name: '얼그레이 티', cat: '티', style: 'tea', liquid: '#a8642a' },
  { name: '멸치 스무디(?)', cat: '시그니처', style: 'frap', liquid: '#9fb9cf', fish: true },
];
export const DRINK_MENU = MENU.map(m => m.name);

/* ---------- 공부방 ---------- */
// 아직 공개 안 하는 기능 (true로 바꾸면 켜짐)
export const FEATURES = { boardCafe: false };
// 창밖 시간·날씨 (방 만들 때 '현실 반영' 또는 직접 고르기)
export const ENV_TIMES = { dawn: ['새벽', 5.6], day: ['낮', 13], sunset: ['노을', 18.4], night: ['밤', 22] };
export const ENV_WEATHERS = { clear: '맑음', cloudy: '흐림', rain: '비', snow: '눈' };
export const ROOM_TYPES = {
  cafe:    { name: '카페', icon: '☕', desc: '음료를 사고 목표 시간만큼 공부하면 멸치 환급' },
  library: { name: '도서관', icon: '📚', desc: '2층 도서관에서 자유 공부, 방장이 LP판으로 선곡' },
  study:   { name: '스터디카페', icon: '✏️', desc: '늘 열려 있는 혼공 광장, 지정좌석 + 뽀모도로' },
  home:    { name: '줌', icon: '🏠', desc: '줌 스터디윗미, 각자 집 사진 앞에서 화면으로 같이 공부' },
};
export const VISIBILITY = { public: '모두 공개', friends: '친구 공개', code: '비공개 (코드 입장)', solo: '혼공' };

/* ---------- 홈 말풍선 대사 ---------- */
export const LINES = {
  welcome: ['왔냐옹! 오늘도 같이 공부하자옹', '멸치 냄새 맡고 왔냐옹?', '오늘 목표는 몇 시간이냥?'],
  longAbsence: ['왜 이렇게 오랜만이냥… 기다렸다옹', '어디 갔다 왔냥! 공부 안 하고 놀았지옹?', '보고 싶었다옹… 이제 안 사라질 거지?'],
  lowStudy: ['요즘 공부 시간이 너무 적다옹… 같이 조금만 해보자옹!', '가챠만 돌리고 공부는 안 하냥?', '오늘은 딱 30분만 해보자옹!'],
  good: ['요즘 열심히 하는구냥! 멋지다옹', '이 기세면 합격이다옹!', '멸치 부자 되겠다옹'],
  night: ['밤늦게까지 고생한다옹… 너무 무리하진 말라옹'],
  morning: ['좋은 아침이다옹! 아침 공부가 최고다옹'],
  poke: ['간지럽다옹!', '공부하러 가자옹!', '냐아앙~', '멸치 하나만…', '나 오늘 귀엽냥?'],
};

/* ---------- 춤 (처음부터 다 쓸 수 있음 — 9장 결정 대기) ---------- */
export const DANCES = [
  { id: 'wiggle', name: '흔들흔들' },
  { id: 'take_l', name: 'L을 가져가' },
  { id: 'spin', name: '빙글빙글' },
];

/* ---------- 음악 (직접 만든 곡: 브라우저에서 즉석 합성) ---------- */
export const TRACKS = [
  { id: 'lofi1', name: '멸치 로파이', bpm: 78, key: 0, mood: 'lofi' },
  { id: 'lofi2', name: '새벽 3시의 수학', bpm: 70, key: 3, mood: 'lofi' },
  { id: 'rain', name: '빗소리 독서', bpm: 64, key: 5, mood: 'rain' },
  { id: 'jazz', name: '카페 재즈 야옹', bpm: 92, key: 7, mood: 'jazz' },
  { id: 'chip', name: '8비트 가챠', bpm: 110, key: 2, mood: 'chip' },
];

export const STUDY_CAFE_SEATS = 28;
export const MELCHI_PER_SECONDS = 600; // 공부 10분 = 멸치 1마리
export const START_MELCHI = 10;

// 받침에 따라 와/과
export function wa(n) { const c = (n || '').charCodeAt(n.length - 1); return n + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '과' : '와'); }
