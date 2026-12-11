// Supabase Edge Function: 관리자 전용 작업 (비밀번호 초기화, 거절한 가입 신청 계정 지우기)
// 관리자 키(service_role)는 이 서버 함수 안에서만 쓰고, 사이트 코드에는 절대 넣지 않음.
// 배포: supabase functions deploy admin-users
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  // 부른 사람이 관리자인지 확인
  const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return new Response(JSON.stringify({ error: '로그인 필요' }), { status: 401, headers: cors });
  const { data: me } = await admin.from('profiles').select('role, approved').eq('id', user.id).single();
  if (me?.role !== 'admin' || !me?.approved) return new Response(JSON.stringify({ error: '관리자만' }), { status: 403, headers: cors });

  const body = await req.json();
  if (body.action === 'reset-password') {
    if (!body.password || body.password.length < 6) return new Response(JSON.stringify({ error: '비밀번호는 6자 이상' }), { status: 400, headers: cors });
    const { data: p } = await admin.from('profiles').select('id').eq('login', body.login).single();
    if (!p) return new Response(JSON.stringify({ error: '없는 유저' }), { status: 404, headers: cors });
    const { error } = await admin.auth.admin.updateUserById(p.id, { password: body.password });
    return new Response(JSON.stringify({ ok: !error, error: error?.message }), { headers: cors });
  }
  if (body.action === 'delete-rejected') {
    const { data: r } = await admin.from('signup_requests').select('user_id, status').eq('id', body.request).single();
    if (r?.status === 'rejected' && r.user_id) await admin.auth.admin.deleteUser(r.user_id); // 프로필·신청 기록도 같이 지워짐
    return new Response(JSON.stringify({ ok: true }), { headers: cors });
  }
  return new Response(JSON.stringify({ error: '모르는 작업' }), { status: 400, headers: cors });
});
