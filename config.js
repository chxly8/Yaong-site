// Supabase 연결 설정
// 비워 두면 '체험 모드'로 돌아가 (이 브라우저 안에서만 저장되는 가짜 서버).
// Supabase 프로젝트를 만든 뒤 Project Settings → API Keys 에서 두 값을 복사해 넣어줘.
// SUPABASE_ANON_KEY 칸에는 'Publishable key'(sb_publishable_...) 또는 예전 이름 'anon public' 키를 넣으면 돼.
// (anon key는 공개돼도 괜찮은 키야. service_role 키는 절대 여기에 넣지 마!)
export const CONFIG = {
  SUPABASE_URL: 'https://lmksdcncwquafvxhxrun.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_v6sGreo-O1qx7bK4cVbo0A_WpDxmxV8',
  LOGIN_EMAIL_DOMAIN: 'yaong.local',   // 아이디 → 아이디@yaong.local 로 로그인
};
