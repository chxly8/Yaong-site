# 똥꼬양이 공부시키기 🐟

친구들과 3D 공부방에 모여 공부한 시간만큼 멸치를 모으고, 가챠로 고양이를 꾸미는 공부 동기부여 사이트.

- 화면·3D: 정적 사이트(HTML·JS) + Three.js → GitHub Pages에 올리면 끝
- 로그인·DB·실시간: Supabase (무료 플랜)
- `config.js`가 비어 있으면 **체험 모드**로 돌아가요. 이 브라우저 안에서만 저장되는 가짜 서버라서, Supabase 없이도 모든 화면을 눌러볼 수 있어요.
  - 체험 계정 `demo / demo1234`, 관리자 `admin / admin1234`
  - 공부방에서 `⏩ 10분 (체험)` 버튼으로 시간을 빨리 감을 수 있어요 (체험 모드에만 있음)

## 폴더

| 경로 | 내용 |
|---|---|
| `index.html`, `css/`, `js/` | 사이트 |
| `js/cat3d.js` | 3D 고양이 (몸통 메시 + 팔·발 따로, 무늬 투영, 동작, 악세사리 21종) |
| `models/*.bin` | 세 고양이 몸통 메시 (그림 비율로 구운 것) |
| `img/decal_*.png` | 눈·입·무늬 (원본 그림을 깔끔한 선으로 다시 그린 것) |
| `js/rooms.js` | 공부방 4종 (카페·도서관·스터디카페·집) |
| `js/data.js` | 아이템·가챠 기계·확률·음료·대사 (여기서 숫자를 바꾸면 됨) |
| `js/backend.js` | 체험 모드 서버 |
| `js/supabase-backend.js` | Supabase 연결 |
| `supabase/schema.sql` | 테이블·보안 규칙·서버 함수 |
| `supabase/seed.sql` | 아이템·가챠 기계 목록 (`data.js`에서 만든 것) |
| `supabase/functions/admin-users` | 관리자 전용 서버 함수 (비밀번호 초기화, 거절 계정 삭제) |

## 내 컴퓨터에서 열어보기

3D 모델 파일을 불러와야 해서 파일을 더블클릭하면 안 열려요. 폴더에서 간단한 서버를 켜 주세요.

```
cd 이폴더
python3 -m http.server 8000
```
브라우저에서 http://localhost:8000 접속.

## 베타 배포 순서 (Supabase → GitHub → 관리자)

### 1. Supabase
1. https://supabase.com 가입 → **New project** (Region: Northeast Asia (Seoul), DB 비밀번호는 따로 적어 두기)
2. **Authentication → Sign In / Providers → Email** 에서 `Confirm email` **끄기**
   (로그인은 `아이디@yaong.local` 가짜 주소라 확인 메일을 받을 수 없어. 켜 두면 아무도 로그인 못 해!)
3. **SQL Editor → New query** 에 `supabase/schema.sql` 전체를 붙여 넣고 Run → 새 쿼리에 `supabase/seed.sql` 붙여 넣고 Run
   - 사진 저장소(버킷)·정책·실시간 알림까지 이 두 파일이 다 만들어 줘. 여러 번 실행해도 데이터는 안 지워져.
4. (선택) 관리자 비밀번호 초기화·가입 거절 시 계정 삭제 기능: `supabase/functions/admin-users` 배포
   ```
   npm i -g supabase && supabase login
   supabase link --project-ref 프로젝트ID
   supabase functions deploy admin-users
   ```
5. **Project Settings → API** 에서 `Project URL`, `anon public` 키를 복사해 `config.js` 에 넣기
   (⚠️ `service_role` / `secret` 키는 절대 넣지 마!)

### 2. GitHub Pages
1. GitHub 에서 **New repository** (Public) → 이 폴더 안의 파일을 전부 올리기 (`config.js` 포함)
2. 저장소 **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/(root)`** → Save
3. 1~2분 뒤 `https://내아이디.github.io/저장소이름/` 접속
4. 잠들기 방지: **Settings → Secrets and variables → Actions** 에 `SUPABASE_URL`, `SUPABASE_ANON_KEY` 추가
   → `.github/workflows/keepalive.yml` 이 주 2회 Supabase 를 깨워 줘 (무료 플랜은 1주일 쉬면 멈춤)

### 3. 관리자
- 사이트가 열리면 **제일 먼저** 이메일 칸에 `newchaelyn@gmail.com` 을 적어 회원가입 → 바로 관리자로 로그인돼.
- 그다음 베타테스터들에게 주소를 보내면, 가입 신청 → 알림 탭 / 관리자 화면에서 승인.
- 테스터 편지(분수 옆 빨간 우체통)는 관리자 알림 탭에 와.

## 보안 원칙
- 멸치·황금멸치·뽑기 결과·공부시간은 `schema.sql`의 서버 함수로만 바뀌어요. 브라우저에서 테이블을 직접 고치는 건 막혀 있어요 (확인 완료).
- 공부시간은 1분마다 보내는 '아직 공부 중' 신호로 쌓이고, 서버는 마지막 신호에서 최대 75초까지만 인정해요. 창을 닫으면 거기서 멈춰요.
- 가챠는 서버에서 등급을 먼저 뽑고(70/25/5) 그 등급 안에서 고르게 뽑아요. 확률은 화면과 `gacha_machines` 표에 같은 숫자로 있어요. 모든 뽑기는 `gacha_logs`에 남아요.
- 집 사진은 올릴 때 다시 그려서 위치정보(EXIF)를 지우고, 비공개 버킷에 저장해요.
- 음악은 전부 브라우저에서 즉석으로 만드는 곡이라 저작권 걱정이 없어요.

## 2026-12 업데이트 (Supabase 쓸 때)
- SQL Editor 에서 `supabase/schema.sql` → `supabase/seed.sql` 을 **다시 한 번** 실행해줘. 기존 데이터는 지우지 않고 필요한 칸만 추가돼.
  - 가입 신청서에 이메일·관리자에게 한마디 칸 추가 (관리자와 본인만 볼 수 있음)
  - 고양이 5마리(치즈냥이·블루냥이·깜냥이·샴냥이·삼색냥이), 처음 고른 고양이는 서버에서 고정 (다시 고르기·바꾸기 거부)
  - 홈 깜짝 선물은 비눗방울을 눌러야 지갑에 들어감 (안 누르면 그날 안에는 계속 남아 있음)
  - 방 이름 직접 정하기, 디데이 설정 저장
- 로그인은 아이디로 하고, 적어준 이메일은 연락·비밀번호 도움용으로 가입 신청서에 따로 보관해.
- `seed.sql` 은 `js/data.js` 에서 `node supabase/gen_seed.mjs` 로 다시 만들 수 있어.


## 폰 잠금화면 알림 (웹 푸시) 켜기

1. SQL Editor에 `supabase/schema.sql` 전체를 붙여넣고 Run (push_subscriptions 표가 생김, 기존 데이터 그대로)
2. Edge Functions → Deploy a new function → Via Editor → 이름 `push` → `supabase/functions/push/index.ts` 내용 붙여넣기 → Deploy
3. Edge Functions → Secrets 에 두 개 추가
   - `VAPID_PUBLIC_KEY` = config.js 에 있는 공개키
   - `VAPID_PRIVATE_KEY` = 따로 받은 비밀키 (사이트 코드/깃허브에 절대 넣지 말 것)
4. Database → Webhooks → Create a new hook
   - Table: `notifications`, Events: Insert
   - Type: Supabase Edge Functions → `push`
5. 깃허브에 바뀐 파일 업로드: index.html, config.js, sw.js, manifest.webmanifest, img/, js/, css/

아이폰은 Safari → 공유 → "홈 화면에 추가" 한 뒤 그 아이콘으로 열어야 알림 허용 버튼이 동작해 (iOS 16.4+).
