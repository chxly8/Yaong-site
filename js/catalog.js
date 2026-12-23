import { xmasShopOpen } from './theme.js';
// 상점가 아이템 목록 — 상점 · 가챠머신 · 아이템(모양 정보 look 포함)
// rarity: common(일반) · rare(레어) · legend(전설) / show: 매장에 진열(1) · 카탈로그만(0)
// 가격: 상점 랜덤 1회 = price 멸치, 5연뽑 = price×4 / 확정 구매: 일반 = price×2 멸치, 레어 = price 황금멸치, 전설 = price×2 황금멸치

export const SHOPS = [
  { id: 's_mongle', name: '몽글 헤어살롱', kind: '미용실', price: 5, npc: { kind: 'yellow', wear: ['h_bob', 'o_apron'] }, ask: '아무 머리나 해주세요!', reply: '맡겨만 달라냥!', color: '#f6c99a', sign: '#8a5a3a' },
  { id: 's_poppop', name: '팝팝 컬러헤어', kind: '미용실', price: 6, npc: { kind: 'gray', wear: ['h_rainbow', 'o_apron_pink'] }, ask: '아무 색으로나 바꿔주세요!', reply: '반짝반짝하게 해줄게냥~', color: '#ff9fd0', sign: '#5a2a6a' },
  { id: 's_twinkle', name: '반짝 소품점', kind: '소품샵', price: 3, npc: { kind: 'calico', wear: ['a_heart_pin', 'a_round_glasses'] }, ask: '아무거나 하나 골라주세요!', reply: '이거 어때냥?', color: '#ffe08a', sign: '#6a4a1a' },
  { id: 's_petal', name: '꽃잎 소품점', kind: '소품샵', price: 3, npc: { kind: 'siamese', wear: ['a_flower_crown'] }, ask: '어울리는 걸로 아무거나요!', reply: '딱 어울리는 거 골라줄게냥', color: '#ffc4d6', sign: '#7a3a4a' },
  { id: 's_school', name: '등교룩 의류점', kind: '옷가게', price: 5, npc: { kind: 'yellow', wear: ['o_blazer'] }, ask: '아무 옷이나 입혀주세요!', reply: '등교 준비 완료다냥!', color: '#a8c4ff', sign: '#2a3a6a' },
  { id: 's_pajama', name: '포근 동물잠옷', kind: '옷가게', price: 5, npc: { kind: 'black', wear: ['o_frog'] }, ask: '아무 잠옷이나 주세요!', reply: '폭신폭신하다냥~', color: '#c8f0b0', sign: '#3a6a2a' },
  { id: 's_hats', name: '모자랑 목도리랑', kind: '옷가게', price: 5, npc: { kind: 'gray', wear: ['o_beret', 'o_scarf_check'] }, ask: '아무 모자나 씌워주세요!', reply: '쓱 씌워줄게냥', color: '#e8d4b8', sign: '#6a4a2a' },
  { id: 's_bags', name: '메고메고 가방점', kind: '가방점', price: 5, npc: { kind: 'calico', wear: ['b_chick'] }, ask: '아무 가방이나 주세요!', reply: '메고메고 가자냥!', color: '#ffd59a', sign: '#7a4a1a' },
  { id: 's_interior', name: '아늑방 인테리어', kind: '인테리어샵', price: 8, npc: { kind: 'gray', wear: ['o_apron'] }, ask: '아무 방이나 꾸며주세요!', reply: '아늑하게 꾸며줄게냥', color: '#d8ecd8', sign: '#2a5a3a' },
  { id: 's_emoji', name: '말랑 이모티콘', kind: '이모티콘샵', price: 2, npc: { kind: 'siamese', wear: ['a_headphones2'] }, ask: '아무 스티커나 주세요!', reply: '말랑한 걸로 줄게냥', color: '#fff0a8', sign: '#7a5a1a' },
  { id: 's_xmas', name: '산타냥 크리스마스 상점', kind: '크리스마스샵', price: 6, limited: true, npc: { kind: 'yellow', wear: ['o_santa', 'o_santahat', 'x_beard'] }, ask: '크리스마스 선물 아무거나 주세요!', reply: '메리 크리스마스다냥~!', color: '#e8484f', sign: '#ffffff' },
  { id: 's_gacha', name: '뽑기방 냥냥', kind: '가챠샵', price: 4, npc: { kind: 'black', wear: ['o_cap', 'o_apron_pink'] }, ask: '', reply: '손잡이를 돌려봐냥!', color: '#ffb0b0', sign: '#6a2a2a' },
];

// 가챠머신 (3D, 손잡이 돌리기) — 가챠샵 6대 + 공부방 4종
export const GACHA_MACHINES = [
  { id: 'g_catfig', name: '똥꼬양이 공부 피규어', where: 'gacha', price: 4, color: '#ffb35c' },
  { id: 'g_dessert', name: '말랑 디저트 냥', where: 'gacha', price: 4, color: '#ff8fb8' },
  { id: 'g_bean', name: '콩알 동물 친구들', where: 'gacha', price: 4, color: '#8fd18a' },
  { id: 'g_store', name: '편의점 미니어처 키링', where: 'gacha', price: 4, color: '#6ab8ff' },
  { id: 'g_stat', name: '문구 미니 키링', where: 'gacha', price: 4, color: '#c79bff' },
  { id: 'g_retro', name: '레트로 게임 키링', where: 'gacha', price: 4, color: '#ff7a6b' },
  { id: 'g_xmas', name: '크리스마스 특별 뽑기', where: 'xmas', price: 5, color: '#2f8a4a', limited: true },
  { id: 'r_pen', name: '필기구 뽑기', where: 'cafe library study', price: 4, color: '#ffd25a' },
  { id: 'r_book', name: '책 뽑기', where: 'cafe library study', price: 4, color: '#7fb3e8' },
  { id: 'r_sleeve', name: '컵홀더 뽑기', where: 'cafe', price: 4, color: '#c9a27a' },
  { id: 'r_ear', name: '이어폰 뽑기', where: 'study', price: 4, color: '#b8c2d6' },
];

const C = 'common', R = 'rare', L = 'legend';
// [id, 이름, 등급, 진열, 설명, look]
const RAW = {
  s_mongle: ['hair', [
    ['h_bob', '단발 보브', C, 1, '턱선까지 오는 둥근 단발', { s: 'bob', c: '#6b4a32' }],
    ['h_bangs', '똑단발 앞머리', C, 0, '일자 앞머리 단발', { s: 'bangs', c: '#2e2a2a' }],
    ['h_hime', '히메컷', R, 1, '옆머리만 일자로 자른 긴 생머리', { s: 'hime', c: '#1f1c22' }],
    ['h_pony', '하이 포니테일', C, 0, '머리 위로 묶은 포니테일', { s: 'pony', c: '#8a5a36' }],
    ['h_half', '반묶음', C, 0, '윗머리만 살짝 묶은 머리', { s: 'half', c: '#5a3d2b' }],
    ['h_braids', '양갈래 땋기', R, 1, '양쪽으로 땋아 내린 머리', { s: 'braids', c: '#c98a4a' }],
    ['h_bun', '똥머리 번', C, 1, '정수리에 동그랗게 올린 머리', { s: 'bun', c: '#4a3426' }],
    ['h_wave', '물결 웨이브', R, 0, '어깨 아래로 굵게 웨이브', { s: 'wave', c: '#a8683a' }],
    ['h_short', '숏컷', C, 0, '귀가 다 보이는 짧은 머리', { s: 'short', c: '#3a2e2a' }],
    ['h_perm', '뽀글 파마', C, 0, '작은 컬이 가득한 파마', { s: 'perm', c: '#6b4a32' }],
    ['h_ribbon', '리본 하프업', R, 0, '반묶음에 큰 리본', { s: 'ribbon', c: '#e8c07a', c2: '#ff7aa8' }],
    ['h_twinbun', '양쪽 똥머리', R, 1, '귀 옆에 작은 번 두 개', { s: 'twinbun', c: '#2e2a2a' }],
  ]],
  s_poppop: ['hair', [
    ['h_twintail', '롱 트윈테일 (핑크)', L, 1, '바닥까지 닿는 아주 긴 양갈래', { s: 'twintail', c: '#ff9ac8', c2: '#2e2a2a' }],
    ['h_cotton', '솜사탕 핑크 컬', R, 0, '분홍 솜사탕처럼 부푼 컬', { s: 'cotton', c: '#ffb8d8' }],
    ['h_rainbow', '무지개 브릿지', R, 0, '앞머리에 무지개 색 줄', { s: 'rainbow', c: '#3a3040' }],
    ['h_silver', '은발 롱', L, 1, '반짝이는 은색 긴 생머리', { s: 'long', c: '#d8dce8' }],
    ['h_starup', '별 장식 업스타일', L, 1, '올린 머리에 별 핀 여러 개', { s: 'starup', c: '#6a4ab8', c2: '#ffd34d' }],
    ['h_mohawk', '펑크 모히칸', R, 0, '가운데만 세운 형광 머리', { s: 'mohawk', c: '#7aff6a' }],
    ['h_afro', '뽀글 아프로', C, 0, '동그랗고 커다란 아프로', { s: 'afro', c: '#3a2a22' }],
    ['h_hipony', '형광 하이 포니', C, 0, '형광색 높은 포니테일', { s: 'pony', c: '#ffef5a' }],
    ['h_drill', '금발 드릴 컬', L, 0, '양옆으로 돌돌 말린 금발 컬', { s: 'drill', c: '#ffd86a' }],
    ['h_catbun', '고양이귀 번', R, 0, '고양이 귀 모양으로 올린 두 번', { s: 'catbun', c: '#8a6ac8' }],
    ['h_mane', '복슬 사자 갈기', R, 1, '얼굴 둘레를 감싼 복슬복슬 갈기 머리', { s: 'mane', c: '#e8a04a' }],
    ['h_bowl', '파란 바가지 머리', C, 0, '동그란 바가지 단발', { s: 'bowl', c: '#5a8ae8' }],
    ['h_twintail_v', '롱 트윈테일 (보라)', L, 0, '바닥까지 닿는 아주 긴 양갈래, 보라', { s: 'twintail', c: '#b48cff', c2: '#2e2a2a' }],
    ['h_mint', '민트 롱 트윈테일', L, 1, '디자이너 한정! 바닥까지 닿는 민트빛 롱 트윈테일, 끝으로 갈수록 진해져', { s: 'mint', c: '#a5e6ea', tip: '#3aa6b0' }],
  ]],
  s_twinkle: ['acc', [
    ['a_heart_pin', '하트 머리핀', C, 1, '빨간 하트 똑딱핀', { k: 'heart_pin', c: '#ff5a7a' }],
    ['a_star_pin', '별 머리핀', C, 0, '노란 별 핀', { k: 'star_pin', c: '#ffd34d' }],
    ['a_berry_pin', '딸기 머리핀', C, 0, '작은 딸기 핀', { k: 'berry_pin' }],
    ['a_round_glasses', '동그란 안경', C, 0, '얇은 금테 동그란 안경', { k: 'glasses', c: '#c9a227', shape: 'round' }],
    ['a_horn_glasses', '뿔테 안경', C, 0, '두꺼운 검정 뿔테', { k: 'glasses', c: '#2a2a2e', shape: 'square', w: 0.03 }],
    ['a_heart_sun', '하트 선글라스', R, 1, '분홍 하트 렌즈', { k: 'shades', c: '#ff7aa8', shape: 'heart' }],
    ['a_star_sun', '별 선글라스', R, 0, '노란 별 렌즈', { k: 'shades', c: '#ffd34d', shape: 'star' }],
    ['a_monocle', '외눈 모노클', R, 0, '한쪽 눈 금테 렌즈', { k: 'monocle' }],
    ['a_bell_ear', '방울 귀걸이', C, 0, '작은 방울 귀걸이', { k: 'earring', c: '#ffd34d', shape: 'bell' }],
    ['a_blush', '볼터치 스티커', C, 0, '볼에 붙이는 분홍 하트', { k: 'blush' }],
    ['a_bandage', '반창고', C, 0, '얼굴에 붙인 반창고', { k: 'bandage' }],
    ['a_sprout', '새싹 꽂이', C, 0, '머리 위 초록 새싹', { k: 'sprout' }],
    ['a_halo', '천사 링', L, 1, '머리 위에 떠 있는 빛나는 링', { k: 'halo' }],
    ['a_headphones2', '하늘 헤드폰', R, 0, '하늘색 귀 헤드폰', { k: 'headphones', c: '#9ad7ff' }],
  ]],
  s_petal: ['acc', [
    ['a_ribbon_pin', '리본 핀', C, 0, '분홍 리본 핀', { k: 'ribbon', c: '#ff8fb8' }],
    ['a_sunflower', '해바라기 핀', C, 0, '귀 옆 해바라기', { k: 'flower', c: '#ffd34d', c2: '#6b4a2a', petals: 10 }],
    ['a_clover', '네잎클로버 핀', R, 0, '초록 네잎클로버', { k: 'clover' }],
    ['a_rainbow_pin', '무지개 핀', R, 0, '무지개 반원 핀', { k: 'rainbow_pin' }],
    ['a_flower_crown', '꽃 화관', R, 1, '들꽃을 엮은 화관', { k: 'flower_crown' }],
    ['a_pearl_ear', '진주 귀걸이', R, 0, '하얀 진주 한 알', { k: 'earring', c: '#fdf8ef', shape: 'pearl' }],
    ['a_choker', '방울 초커', R, 0, '목에 두른 리본과 금방울', { k: 'choker' }],
    ['a_star_ear', '별 귀찌', C, 0, '반짝이 별 귀찌', { k: 'earring', c: '#ffd34d', shape: 'star' }],
    ['a_sakura', '벚꽃 머리장식', R, 0, '벚꽃 송이 장식', { k: 'flower', c: '#ffc4d6', c2: '#ff8fb8', petals: 5, cluster: 3 }],
    ['a_crown', '왕관', L, 1, '보석 박힌 금관', { k: 'crown' }],
    ['a_tiara', '티아라', L, 1, '은빛 공주 티아라', { k: 'tiara' }],
  ]],
  s_school: ['outfit', [
    ['o_blazer', '교복 블레이저', C, 1, '남색 블레이저와 넥타이', { d: 'blazer', c: '#2a3550', c2: '#d8404a' }],
    ['o_sailor', '세일러 교복', R, 1, '하얀 세일러 칼라', { d: 'sailor', c: '#f6f6f2', c2: '#2a3a6a', c3: '#e84a5a' }],
    ['o_gym', '체육복', C, 0, '초록 줄무늬 체육복', { d: 'gym', c: '#3a8a5a', c2: '#ffffff' }],
    ['o_hoodie', '후드티', C, 0, '회색 후드티', { d: 'hoodie', c: '#a8a8b0' }],
    ['o_vest', '니트 조끼', C, 0, '셔츠 위 브이넥 조끼', { d: 'vest', c: '#d8c49a', c2: '#ffffff' }],
    ['o_overall', '멜빵바지', C, 0, '청 멜빵바지', { d: 'overall', c: '#4a6ab8', c2: '#fff6e8' }],
    ['o_shirt', '셔츠와 넥타이', C, 0, '하얀 셔츠, 빨간 넥타이', { d: 'shirt', c: '#ffffff', c2: '#d8404a' }],
    ['o_padding', '롱패딩', R, 1, '무릎까지 오는 검정 롱패딩', { d: 'padding', c: '#2a2a30' }],
    ['o_apron', '카페 앞치마', C, 0, '초록 카페 앞치마', { d: 'apron', c: '#2e7a4a' }],
    ['o_apron_pink', '분홍 앞치마', C, 0, '분홍 앞치마', { d: 'apron', c: '#ff8fc0' }],
  ]],
  s_pajama: ['outfit', [
    ['o_frog', '개구리 동물잠옷', L, 1, '초록 개구리 후드 잠옷, 후드에 눈 두 개', { d: 'onesie', a: 'frog', c: '#9ad46a', c2: '#e8f6c8' }],
    ['o_frogband', '개구리 머리띠', R, 1, '눈 튀어나온 개구리 머리띠', { hat: 'frogband' }],
    ['o_bear', '곰돌이 잠옷', C, 0, '갈색 곰 후드 잠옷', { d: 'onesie', a: 'bear', c: '#a8744a', c2: '#e8cfae' }],
    ['o_bunny', '토끼 잠옷', R, 0, '긴 귀 토끼 후드', { d: 'onesie', a: 'bunny', c: '#fff4f6', c2: '#ffc4d6' }],
    ['o_dino', '공룡 잠옷', R, 0, '등에 가시 달린 초록 공룡', { d: 'onesie', a: 'dino', c: '#6ac46a', c2: '#ffe08a' }],
    ['o_penguin', '펭귄 잠옷', C, 0, '배가 하얀 펭귄', { d: 'onesie', a: 'penguin', c: '#3a4a6a', c2: '#ffffff' }],
    ['o_chick', '병아리 잠옷', C, 0, '노란 병아리 후드', { d: 'onesie', a: 'chick', c: '#ffe066', c2: '#fff4b0' }],
    ['o_shark', '상어 후드', R, 0, '상어 입 모양 후드', { d: 'onesie', a: 'shark', c: '#7a9ab8', c2: '#f4f6f8' }],
    ['o_sheep', '양 잠옷', C, 0, '뽀글 양털 잠옷', { d: 'onesie', a: 'sheep', c: '#fbf8f0', c2: '#f0e6d6' }],
    ['o_panda', '판다 잠옷', R, 0, '흑백 판다 후드', { d: 'onesie', a: 'panda', c: '#fbfbfb', c2: '#2a2a2e' }],
    ['o_strawberry', '딸기 후드', R, 1, '빨간 딸기 후드, 꼭지 달림', { d: 'onesie', a: 'strawberry', c: '#e8505a', c2: '#ffe0e0' }],
  ]],
  s_hats: ['hat', [
    ['o_beanie', '비니', C, 0, '귀까지 덮는 줄무늬 털모자', { hat: 'beanie', c: '#7a5ac8', c2: '#2e2a3a' }],
    ['o_beret', '베레모', C, 1, '빨간 베레모', { hat: 'beret', c: '#d8404a' }],
    ['o_straw', '밀짚모자', C, 0, '리본 달린 밀짚모자', { hat: 'straw', c: '#e8c87a', c2: '#e84a5a' }],
    ['o_cap', '야구모자', C, 0, '파란 야구모자', { hat: 'cap', c: '#3a6ad8' }],
    ['o_bucket', '버킷햇', C, 0, '체크 버킷햇 (귀가 쏙)', { hat: 'bucket', c: '#e8dcc8', c2: '#c86a5a' }],
    ['o_gradcap', '학사모', L, 1, '술 달린 학사모 (합격 기원)', { hat: 'grad' }],
    ['o_earmuff', '털 귀마개', R, 0, '하얀 털 귀마개', { hat: 'earmuff', c: '#fbf8f4' }],
    ['o_scarf_check', '체크 목도리', C, 0, '빨간 체크 목도리', { neck: 'scarf', c: '#d8404a', c2: '#2e2a3a' }],
    ['o_scarf_knit', '니트 목도리', R, 1, '두툼한 노랑 니트 목도리', { neck: 'scarf', c: '#ffd25a', c2: '#e8a83a', knit: 1 }],
    ['o_capsule_hat', '캡슐 모자', R, 0, '가챠 캡슐 모양 모자', { hat: 'capsule', c: '#ff7a7a' }],
    ['o_knit_hood', '냥냥 니트 후드', R, 0, '귀 모양 그대로 감싸는 니트 후드', { hat: 'hood', c: '#d8d0c4', pat: 'knit' }],
  ]],
  s_bags: ['bag', [
    ['b_basic', '기본 검정 백팩', C, 0, '처음부터 메고 있는 가방', { b: 'pack', c: '#2a2a30' }],
    ['b_chick', '노랑 병아리 백팩', R, 1, '병아리 얼굴 백팩', { b: 'pack', c: '#ffe066', face: 'chick' }],
    ['b_clear', '투명 백팩', R, 0, '속이 보이는 투명 백팩', { b: 'pack', c: '#cfe8ff', clear: 1 }],
    ['b_bear', '곰돌이 백팩', C, 0, '곰 얼굴 갈색 백팩', { b: 'pack', c: '#a8744a', face: 'bear' }],
    ['b_cross', '미니 크로스백', C, 0, '작은 가죽 크로스백', { b: 'cross', c: '#a85a3a' }],
    ['b_eco', '에코백', C, 0, '천으로 된 에코백', { b: 'tote', c: '#efe6d2' }],
    ['b_randoseru', '란도셀', R, 0, '빨간 네모 책가방', { b: 'randoseru', c: '#d8404a' }],
    ['b_space', '우주 백팩', L, 1, '창문 달린 우주선 백팩', { b: 'space', c: '#f4f6fa' }],
    ['b_berry', '딸기 백팩', R, 1, '딸기 모양 빨간 백팩', { b: 'berry', c: '#e8505a' }],
    ['b_guitar', '기타 케이스', R, 0, '등에 메는 기타 가방', { b: 'guitar', c: '#2e2a2a' }],
    ['b_lunch', '도시락 가방', C, 0, '체크무늬 보냉 가방', { b: 'lunch', c: '#7ab8e8' }],
    ['b_cloud', '구름 백팩', L, 1, '몽실몽실 구름 백팩', { b: 'cloud', c: '#ffffff' }],
  ]],
  s_interior: ['bg', [
    ['bg_basic', '기본 원룸', C, 0, '지금 홈 배경', { bg: 'basic' }],
    ['bg_bookcafe', '우드 북카페 방', R, 1, '책장 가득 나무 방', { bg: 'bookcafe' }],
    ['bg_princess', '핑크 공주방', R, 0, '캐노피 침대, 분홍 벽', { bg: 'princess' }],
    ['bg_mint', '민트 원룸', C, 0, '민트 벽지 원룸', { bg: 'mint' }],
    ['bg_attic', '다락방', C, 0, '비스듬한 지붕창 다락', { bg: 'attic' }],
    ['bg_tent', '캠핑 텐트', R, 0, '텐트 안 랜턴 불빛', { bg: 'tent' }],
    ['bg_sakura', '벚꽃 창가', R, 1, '창밖 벚꽃이 날림 (봄)', { bg: 'sakura' }],
    ['bg_beach', '여름 바다 테라스', R, 0, '파란 바다가 보이는 테라스', { bg: 'beach' }],
    ['bg_autumn', '가을 단풍 창가', C, 0, '창밖 단풍잎', { bg: 'autumn' }],
    ['bg_rooftop', '별 보는 옥상', L, 1, '밤하늘 별과 망원경', { bg: 'rooftop' }],
    ['bg_space', '우주선 방', L, 0, '창밖 지구가 보이는 우주선', { bg: 'space' }],
    ['bg_aqua', '아쿠아리움 방', L, 0, '벽이 전부 수족관', { bg: 'aqua' }],
    ['bg_cloud', '구름 위 방', R, 0, '하늘에 떠 있는 방', { bg: 'cloud' }],
    ['bg_gamer', '네온 게이머 방', R, 0, '모니터 두 대와 네온 조명', { bg: 'gamer' }],
    ['bg_hanok', '한옥 방', R, 0, '창호지 문과 앉은뱅이 책상', { bg: 'hanok' }],
    ['bg_green', '온실 정원', C, 0, '화분 가득 유리 온실', { bg: 'green' }],
    ['bg_study', '도서관 서재', C, 0, '높은 책장과 사다리', { bg: 'study' }],
    ['bg_class', '방과후 교실', C, 0, '노을 지는 빈 교실', { bg: 'class' }],
    ['bg_train', '기차 창가', R, 0, '달리는 기차 창밖 풍경', { bg: 'train' }],
    ['bg_store', '편의점 앞', C, 0, '밤 편의점 앞 파라솔', { bg: 'store' }],
  ]],
  s_emoji: ['emoji', [
    ['e_thumb', '엄지척', C, 1, '고양이가 엄지를 척', { e: 'thumb' }], ['e_cry', '눈물 콧물', C, 0, '엉엉 우는 고양이', { e: 'cry' }],
    ['e_angry', '화났냥', C, 0, '볼 빵빵 화남', { e: 'angry' }], ['e_sleepy', '졸려', C, 0, '하품하는 고양이', { e: 'sleepy' }],
    ['e_love', '하트 뿅', R, 1, '눈에서 하트가 뿅', { e: 'love' }], ['e_clap', '박수', C, 0, '짝짝짝', { e: 'clap' }],
    ['e_study', '공부 중', C, 0, '머리띠 두르고 집중', { e: 'study' }], ['e_coffee', '커피 수혈', R, 0, '커피잔 들고 비틀', { e: 'coffee' }],
    ['e_fail', '시험 망함', R, 0, '하얗게 질린 고양이', { e: 'fail' }], ['e_pass', '합격!', L, 1, '꽃가루 속 만세', { e: 'pass' }],
    ['e_shock', '깜짝', C, 0, '털이 쭈뼛', { e: 'shock' }], ['e_shy', '부끄', C, 0, '볼 빨개짐', { e: 'shy' }],
    ['e_tongue', '메롱', C, 0, '혀 쏙', { e: 'tongue' }], ['e_night', '굿나잇', C, 0, '잠옷 입고 꾸벅', { e: 'night' }],
    ['e_fight', '파이팅', R, 0, '주먹 불끈', { e: 'fight' }], ['e_hungry', '배고파', C, 0, '빈 그릇 들고', { e: 'hungry' }],
    ['e_blank', '멍~', C, 0, '영혼이 빠져나감', { e: 'blank' }], ['e_party', '축하 폭죽', R, 0, '폭죽 팡', { e: 'party' }],
    ['e_sorry', '미안해', C, 0, '두 손 모아 사과', { e: 'sorry' }], ['e_best', '최고야', L, 1, '왕관 쓰고 반짝', { e: 'best' }],
  ]],
  g_catfig: ['fig', [
    ['f_cat_study', '공부하는 치즈냥이', C, 1, '연필 쥐고 문제 푸는 포즈', { f: 'cat', kind: 'yellow', prop: 'pencil' }],
    ['f_cat_sleep', '꾸벅 조는 블루냥이', C, 0, '책 위에 엎드려 졸기', { f: 'cat', kind: 'gray', prop: 'sleep' }],
    ['f_cat_test', '시험지 든 깜냥이', C, 0, '100점 시험지 번쩍', { f: 'cat', kind: 'black', prop: 'paper' }],
    ['f_cat_coffee', '커피 마시는 샴냥이', R, 0, '머그컵 두 손으로', { f: 'cat', kind: 'siamese', prop: 'mug' }],
    ['f_cat_books', '책탑 쌓은 삼색냥이', R, 0, '책을 높이 쌓고 뿌듯', { f: 'cat', kind: 'calico', prop: 'books' }],
    ['f_cat_gold', '시크릿: 황금 똥꼬양이', L, 1, '온몸이 금색, 학사모', { f: 'cat', kind: 'yellow', prop: 'grad', gold: 1 }],
  ]],
  g_dessert: ['fig', [
    ['f_d_taiyaki', '붕어빵 냥', C, 0, '붕어빵 속에 쏙', { f: 'dessert', d: 'taiyaki' }],
    ['f_d_macaron', '마카롱 냥', C, 0, '마카롱 모자', { f: 'dessert', d: 'macaron' }],
    ['f_d_cake', '딸기케이크 냥', R, 0, '케이크 조각 위에 앉음', { f: 'dessert', d: 'cake' }],
    ['f_d_pudding', '푸딩 냥', C, 0, '푸딩 컵에서 빼꼼', { f: 'dessert', d: 'pudding' }],
    ['f_d_donut', '도넛 냥', C, 0, '도넛 튜브', { f: 'dessert', d: 'donut' }],
    ['f_d_bingsu', '시크릿: 무지개 빙수 냥', L, 0, '무지개 빙수 산 꼭대기', { f: 'dessert', d: 'bingsu' }],
  ]],
  g_bean: ['fig', [
    ['f_b_hamster', '콩알 햄스터', C, 0, '해바라기씨 안고', { f: 'bean', a: 'hamster' }],
    ['f_b_bunny', '콩알 토끼', C, 0, '당근 들고', { f: 'bean', a: 'bunny' }],
    ['f_b_bear', '콩알 곰', C, 0, '꿀단지', { f: 'bean', a: 'bear' }],
    ['f_b_duck', '콩알 오리', R, 0, '튜브 끼고', { f: 'bean', a: 'duck' }],
    ['f_b_frog', '콩알 개구리', R, 0, '연잎 우산', { f: 'bean', a: 'frog' }],
    ['f_b_unicorn', '시크릿: 콩알 유니콘', L, 0, '무지개 갈기', { f: 'bean', a: 'unicorn' }],
  ]],
  g_store: ['key', [
    ['k_onigiri', '삼각김밥 키링', C, 0, '김 두른 삼각김밥', { k: 'onigiri' }], ['k_milk', '바나나우유 키링', C, 0, '노란 단지 우유', { k: 'milk' }],
    ['k_ramen', '컵라면 키링', C, 0, '뚜껑 반쯤 열린 컵라면', { k: 'ramen' }], ['k_icecream', '아이스크림 키링', R, 0, '콘 아이스크림', { k: 'icecream' }],
    ['k_jelly', '젤리 키링', C, 0, '곰돌이 젤리 봉지', { k: 'jelly' }], ['k_bento', '시크릿: 황금 도시락 키링', L, 0, '금빛 도시락', { k: 'bento' }],
  ]],
  g_stat: ['key', [
    ['k_eraser', '미니 지우개 키링', C, 0, '말랑 지우개', { k: 'eraser' }], ['k_pencil', '미니 샤프 키링', C, 0, '노랑 샤프', { k: 'pencil' }],
    ['k_marker', '형광펜 키링', C, 0, '형광 노랑 펜', { k: 'marker' }], ['k_tape', '수정테이프 키링', R, 0, '투명 수정테이프', { k: 'tape' }],
    ['k_cards', '단어장 키링', R, 0, '고리 단어장', { k: 'cards' }], ['k_medal', '시크릿: 금메달 키링', L, 0, '1등 금메달', { k: 'medal' }],
  ]],
  g_retro: ['key', [
    ['k_handheld', '휴대 게임기 키링', C, 0, '네모난 휴대 게임기', { k: 'handheld' }], ['k_stick', '조이스틱 키링', C, 0, '빨간 볼 조이스틱', { k: 'stick' }],
    ['k_tape2', '카세트테이프 키링', C, 0, '투명 카세트', { k: 'cassette' }], ['k_arcade', '오락기 키링', R, 0, '미니 오락실 기계', { k: 'arcade' }],
    ['k_coin', '동전 키링', C, 0, '오락실 코인', { k: 'coin' }], ['k_rainbowgame', '시크릿: 무지개 게임기 키링', L, 0, '반짝이 게임기', { k: 'handheld', rainbow: 1 }],
  ]],
  r_pen: ['pen', [
    ['p_pencil', '기본 연필', C, 0, '노란 HB 연필', { p: 'pencil', c: '#ffd25a' }], ['p_sharp', '노랑 샤프', C, 0, '지금 쓰는 샤프', { p: 'sharp', c: '#9ad7ff' }],
    ['p_paw', '고양이 발 볼펜', C, 0, '끝에 젤리 발바닥', { p: 'paw', c: '#ffc4d6' }], ['p_marker', '형광펜', C, 0, '형광 노랑', { p: 'marker', c: '#f4ff5a' }],
    ['p_4color', '4색 볼펜', C, 0, '딸깍 4색', { p: 'multi', c: '#ffffff' }], ['p_gel', '투명 젤펜', C, 0, '속이 비치는 젤펜', { p: 'gel', c: '#bfe3ff' }],
    ['p_rainbow', '무지개 색연필', R, 0, '한 자루에 무지개 심', { p: 'rainbow', c: '#ff8f6b' }], ['p_feather', '깃털 펜', R, 0, '하얀 깃털 펜', { p: 'feather', c: '#ffffff' }],
    ['p_star', '별 지우개 연필', R, 0, '끝에 별 지우개', { p: 'star', c: '#c79bff' }], ['p_fountain', '금 만년필', L, 0, '금빛 만년필', { p: 'fountain', c: '#2a2a3a' }],
  ]],
  r_book: ['book', [
    ['bk_math', '수학 문제집', C, 0, '빨간 표지 문제집', { c: '#e85a5a', t: '수학' }], ['bk_eng', '영어 단어장', C, 0, '손바닥만 한 단어장', { c: '#5a9ae8', t: 'VOCA' }],
    ['bk_kor', '국어 기출', C, 0, '두꺼운 기출 모음', { c: '#5ac48a', t: '국어' }], ['bk_note', '오답 노트', C, 0, '포스트잇 붙은 노트', { c: '#ffd25a', t: '오답' }],
    ['bk_mock', '모의고사 묶음', C, 0, '스테이플러로 찍은 시험지', { c: '#f4f4f0', t: '모의' }], ['bk_diary', '그림 일기장', C, 0, '크레파스 그림 표지', { c: '#ffb8d0', t: '일기' }],
    ['bk_novel', '고양이 소설책', R, 0, '고양이가 그려진 소설', { c: '#8a6ac8', t: '냥' }], ['bk_star', '별자리 도감', R, 0, '반짝이 별 표지', { c: '#2a3a6a', t: '★' }],
    ['bk_dict', '두꺼운 사전', R, 0, '벽돌만 한 사전', { c: '#6b4a2e', t: '사전' }], ['bk_magic', '빛나는 마법서', L, 0, '페이지가 빛나는 책', { c: '#3a2a5a', t: '✦', glow: 1 }],
  ]],
  r_sleeve: ['sleeve', [
    ['sl_kraft', '크라프트 슬리브', C, 0, '기본 갈색 종이', { c: '#c9a27a' }], ['sl_check', '체크 슬리브', C, 0, '빨간 체크', { c: '#e85a5a', pat: 'check' }],
    ['sl_sakura', '벚꽃 슬리브', C, 0, '분홍 벚꽃 무늬', { c: '#ffc4d6', pat: 'dots' }],
    ['sl_paw', '고양이 발 실리콘', R, 0, '말랑 발바닥 홀더', { c: '#ffb8d0', paw: 1 }], ['sl_knit', '니트 컵워머', R, 0, '뜨개 컵워머', { c: '#e8dcc8', pat: 'knit' }],
    ['sl_leather', '가죽 홀더', R, 0, '갈색 가죽 손잡이', { c: '#8a5a3a', handle: 1 }], ['sl_gold', '금박 슬리브', L, 0, '반짝 금박', { c: '#ffd34d', shine: 1 }],
  ]],
  r_ear: ['ear', [
    ['er_basic', '기본 유선 이어폰', C, 0, '지금 쓰는 흰색 이어폰', { c: '#fafafa' }], ['er_wireless', '흰색 무선 이어폰', R, 0, '줄 없는 흰색 무선 이어폰 + 충전 케이스', { c: '#fafafa', wireless: 1 }],
    ['er_pink', '핑크 무선 이어폰', R, 0, '분홍 무선 이어폰', { c: '#ffb8d0', wireless: 1 }], ['er_clear', '투명 이어폰', C, 0, '속이 비치는 유선 이어폰', { c: '#cfe8ff' }],
    ['er_neck', '블루투스 넥밴드', C, 0, '목에 거는 이어폰', { c: '#3a3a42', neck: 1 }], ['er_cat', '고양이귀 헤드폰', R, 0, '귀 달린 헤드폰', { c: '#ffc4d6', head: 'cat' }],
    ['er_retro', '레트로 카세트 헤드폰', R, 0, '주황 스펀지 헤드폰', { c: '#c0c4cc', head: 'retro' }], ['er_nc', '노이즈캔슬링 헤드폰', L, 0, '두툼한 검정 헤드폰', { c: '#2a2a30', head: 'nc' }],
  ]],
};

export const ITEMS = [];
for (const [src, [type, rows]] of Object.entries(RAW)) for (const [id, name, rarity, show, desc, look] of rows) ITEMS.push({ id, type, src, name, rarity, show: !!show, desc, look });
// 크리스마스 한정 (12/25까지만 살 수 있음 · 산 건 보관함에 계속 남음) — [종류, id, 이름, 등급, 진열, 설명, look]
const XMAS_RAW = {
  s_xmas: [
    ['hat', 'o_santahat', '산타 모자', R, 1, '방울 달린 산타 모자', { hat: 'santa' }],
    ['hat', 'x_elfhat', '엘프 모자', R, 1, '끝에 금방울 달린 초록 엘프 모자', { hat: 'santa', c: '#2f8a4a', c2: '#d83a3a', tip: 'bell' }],
    ['hat', 'x_antler', '루돌프 뿔 머리띠', L, 1, '나뭇가지 뿔과 호랑가시 잎', { hat: 'antler' }],
    ['hat', 'x_snowbeanie', '눈꽃 니트 비니', C, 0, '하얀 눈꽃 줄무늬 비니', { hat: 'beanie', c: '#ffffff', c2: '#8fbfee' }],
    ['hat', 'x_scarf', '크리스마스 목도리', C, 0, '빨강·초록 체크 목도리', { neck: 'scarf', c: '#c8323a', c2: '#2f7a46' }],
    ['hair', 'x_treehair', '트리 업스타일', L, 0, '초록 올림머리에 금별 장식', { s: 'starup', c: '#2f8a4a', c2: '#ffd34d' }],
    ['hair', 'x_candyhair', '캔디케인 트윈테일', L, 0, '사탕처럼 새빨간 롱 트윈테일', { s: 'twintail', c: '#e8323a', c2: '#ffffff' }],
    ['hair', 'x_snowhair', '눈송이 화이트 롱', R, 0, '눈처럼 하얀 긴 생머리', { s: 'long', c: '#f2f6ff' }],
    ['hair', 'x_santacurl', '산타 할아버지 뽀글', C, 0, '하얗게 뽀글뽀글한 파마', { s: 'perm', c: '#f6f4f0' }],
    ['acc', 'x_beard', '산타 수염', R, 1, '복슬복슬 하얀 산타 수염', { k: 'beard' }],
    ['acc', 'x_rednose', '루돌프 빨간 코', C, 0, '반짝이는 빨간 코', { k: 'rednose' }],
    ['acc', 'x_holly', '호랑가시 핀', C, 0, '초록 잎에 빨간 열매', { k: 'holly' }],
    ['acc', 'x_canepin', '지팡이사탕 핀', C, 0, '빨강·하양 사탕 지팡이', { k: 'canepin' }],
    ['acc', 'x_snowpin', '눈꽃 핀', R, 0, '반짝 하늘색 눈송이', { k: 'snowpin', c: '#bfe3ff' }],
    ['acc', 'x_ornament_ear', '오너먼트 귀걸이', C, 0, '빨간 트리 장식 방울', { k: 'earring', c: '#e8323a' }],
    ['outfit', 'o_santa', '산타 옷', L, 1, '빨간 산타 옷', { d: 'santa', c: '#d83a3a', c2: '#ffffff' }],
    ['outfit', 'x_elf', '엘프 옷', R, 0, '초록 엘프 옷', { d: 'santa', c: '#2f8a4a', c2: '#ffffff' }],
    ['outfit', 'x_rudolph', '루돌프 잠옷', L, 0, '뿔 달린 갈색 루돌프 후드 잠옷', { d: 'onesie', a: 'rudolph', c: '#a8744a', c2: '#f2dcc0' }],
    ['bg', 'bg_xmas', '크리스마스 거실', L, 0, '트리와 선물 상자', { bg: 'xmas' }],
    ['bg', 'bg_snow', '눈 오는 밤', R, 0, '창밖 눈, 따뜻한 조명', { bg: 'snow' }],
    ['sleeve', 'sl_xmas', '크리스마스 슬리브', R, 0, '트리 무늬', { c: '#3a8a5a', pat: 'stripe' }],
    ['sleeve', 'x_sl_cane', '사탕 줄무늬 슬리브', C, 0, '빨강 사탕 줄무늬', { c: '#e8323a', pat: 'stripe' }],
  ],
  r_pen: [
    ['pen', 'x_p_cane', '지팡이사탕 펜', R, 0, '빨강·하양 사탕 지팡이 펜', { p: 'cane', c: '#ffffff' }],
    ['pen', 'x_p_santa', '산타 볼펜', R, 0, '산타 모자 달린 빨간 볼펜', { p: 'santa', c: '#d83a3a' }],
    ['pen', 'x_p_tree', '트리 별 연필', C, 0, '초록 연필 끝에 금별', { p: 'star', c: '#2f8a4a' }],
  ],
  r_ear: [
    ['ear', 'x_er_rudolph', '루돌프 헤드폰', L, 0, '뿔 달린 갈색 헤드폰', { c: '#a8744a', head: 'rudolph' }],
    ['ear', 'x_er_santa', '산타 헤드폰', R, 0, '하얀 털 장식 빨간 헤드폰', { c: '#d83a3a', head: 'santa' }],
    ['ear', 'x_er_green', '트리 그린 무선 이어폰', C, 0, '초록 무선 이어폰', { c: '#3c9a56', wireless: 1 }],
  ],
  r_sleeve: [
    ['sleeve', 'x_sl_snow', '눈꽃 니트 컵워머', R, 0, '하얀 눈꽃 뜨개 워머', { c: '#f4f8ff', pat: 'knit' }],
    ['sleeve', 'x_sl_ginger', '진저브레드 슬리브', C, 0, '생강쿠키색 땡땡이', { c: '#c98a4a', pat: 'dots' }],
    ['sleeve', 'x_sl_rudolph', '루돌프 발바닥 홀더', R, 0, '갈색 말랑 발바닥 홀더', { c: '#a8744a', paw: 1 }],
  ],
  g_xmas: [
    ['key', 'x_k_cane', '지팡이사탕 키링', C, 0, '빨강·하양 사탕', { k: 'cane' }],
    ['key', 'x_k_ginger', '진저브레드 키링', C, 0, '단추 달린 생강쿠키', { k: 'ginger' }],
    ['key', 'x_k_snowman', '눈사람 키링', C, 0, '모자 쓴 눈사람', { k: 'snowman' }],
    ['key', 'x_k_gift', '선물상자 키링', C, 0, '금리본 선물상자', { k: 'gift' }],
    ['key', 'x_k_sock', '크리스마스 양말 키링', R, 0, '선물 넣는 빨간 양말', { k: 'sock' }],
    ['key', 'x_k_rudolph', '루돌프 키링', R, 0, '빨간 코 루돌프 얼굴', { k: 'rudolph' }],
    ['key', 'x_k_globe', '스노우볼 키링', L, 0, '안에 트리가 든 스노우볼', { k: 'globe' }],
    ['fig', 'x_f_snowman', '눈사람 피규어', C, 0, '목도리 두른 눈사람', { f: 'xmas', d: 'snowman' }],
    ['fig', 'x_f_tree', '미니 트리 피규어', C, 0, '별 달린 작은 트리', { f: 'xmas', d: 'tree' }],
    ['fig', 'x_f_house', '과자집 피규어', R, 0, '눈 덮인 생강쿠키 집', { f: 'xmas', d: 'house' }],
    ['fig', 'x_f_santa', '산타냥 피규어', R, 0, '산타 모자 쓰고 선물 든 고양이', { f: 'cat', kind: 'yellow', prop: 'santa' }],
    ['fig', 'x_f_sleigh', '썰매 탄 고양이 피규어', L, 0, '선물 싣고 썰매 탄 고양이', { f: 'xmas', d: 'sleigh' }],
  ],
};
for (const [src, rows] of Object.entries(XMAS_RAW)) for (const [type, id, name, rarity, show, desc, look] of rows) ITEMS.push({ id, type, src, name, rarity, show: !!show, desc, look, limited: true });
// 비매품 선물 (어디서도 안 팔고, 크리스마스 안내창에서 한 번 받음)
ITEMS.push({ id: 'x_gift_mustache', type: 'acc', src: 'gift', name: '하얀 산타 콧수염', rarity: 'legend', show: false, desc: '2026 크리스마스 선물 · 비매품 한정판', look: { k: 'mustache' }, gift: true });
export const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
// 장착 자리: 같은 자리에는 하나만
export const SLOT_OF = it => it.type === 'hair' ? 'hair' : it.type === 'bag' ? 'bag'
  : it.type === 'outfit' ? (it.look.hat ? 'hat' : 'outfit')
  : it.type === 'hat' ? (it.look.neck ? 'neck' : 'hat')
  : it.type === 'acc' ? ({ glasses: 'face', shades: 'face', monocle: 'face', blush: 'cheek', bandage: 'cheek', earring: 'earring', choker: 'neck', halo: 'halo', crown: 'hat', tiara: 'hat', flower_crown: 'hat', headphones: 'hat', sprout: 'top', beard: 'beard', mustache: 'beard', rednose: 'nose' })[it.look.k] || 'pin'
  : it.type;
export const WEARABLE = new Set(['hair', 'hat', 'outfit', 'bag', 'acc']);
export const SHOP_OF = id => SHOPS.find(s => s.id === ITEM[id]?.src) || null;
export const MACHINE_OF = id => GACHA_MACHINES.find(m => m.id === ITEM[id]?.src) || null;
// 크리스마스 한정 아이템은 기간이 끝나면 뽑기에서 빠짐 (가진 건 그대로)
export const XMAS_UNTIL = '2026-12-26T00:00:00+09:00';
const onSale = i => !i.limited || xmasShopOpen();
// 상점 가챠(랜덤)와 가챠머신을 하나의 '뽑기' 목록으로
export const SHOP_MACHINES = [
  ...SHOPS.filter(s => s.id !== 's_gacha').map(s => ({ id: s.id, name: s.name, currency: 'melchi', price: s.price, pool: ITEMS.filter(i => i.src === s.id && onSale(i)).map(i => i.id), rates: { common: 70, rare: 25, legend: 5 }, dupRefund: 1, kind: 'shop' })),
  ...GACHA_MACHINES.map(m => ({ id: m.id, name: m.name, currency: 'melchi', price: m.price, pool: ITEMS.filter(i => i.src === m.id && onSale(i)).map(i => i.id), rates: m.id.startsWith('g_') ? { common: 60, rare: 32, legend: 8 } : { common: 70, rare: 25, legend: 5 }, dupRefund: 1, kind: m.id.startsWith('g_') ? 'gacha' : 'room' })),
];
// 확정 구매 가격: 일반 = 랜덤가×2 멸치, 레어 = 랜덤가 황금멸치, 전설 = 랜덤가×2 황금멸치
export function buyPrice(id) {
  const it = ITEM[id]; if (!it || it.src.startsWith('r_') || it.gift) return null;
  if (it.limited && !xmasShopOpen()) return null;   // 크리스마스 한정: 기간이 지나면 못 삼 (가진 건 그대로)
  const base = (SHOPS.find(s => s.id === it.src) || GACHA_MACHINES.find(m => m.id === it.src)).price;
  return it.rarity === 'common' ? { currency: 'melchi', price: base * 2 } : { currency: 'gold', price: it.rarity === 'rare' ? base : base * 2 };
}
export const FIVE_MULT = 4;   // 5연뽑 = 4회 가격
// 중복이 나오면: 일반 = 그 뽑기 1회 값의 절반(내림, 최소 1) 멸치 · 레어 = 황금멸치 1 · 전설 = 황금멸치 2
export const dupRefund = (rarity, price) => rarity === 'common' ? { melchi: Math.max(1, Math.floor(price / 2)), gold: 0 } : { melchi: 0, gold: rarity === 'legend' ? 2 : 1 };
export const COMPLETE_GOLD = 5;   // 한 뽑기의 아이템을 전부 모으면 (올클) 황금멸치 5, 그 뒤론 못 뽑음
export const CAT_CHANGE_GOLD = 30;
