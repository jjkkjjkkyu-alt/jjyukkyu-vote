import { adminCookie, checkPassword } from '../../../../lib/auth';
import { UserError, json, readBody, route } from '../../../../lib/http';
import { db } from '../../../../lib/store';

export const POST = route(async (request) => {
  const body = await readBody(request);
  const ip = (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
  const key = `tb:login:${ip}`;

  // 10분에 10번까지만 시도 가능
  const attempts = await db().incr(key);
  if (attempts === 1) await db().expire(key, 600);
  if (attempts > 10) throw new UserError(429, '시도가 너무 많아요. 10분 뒤에 다시 해 주세요.');

  if (!checkPassword(body.password || '')) throw new UserError(401, '비밀번호가 맞지 않아요.');
  await db().del(key);
  return json({ ok: true }, { headers: { 'Set-Cookie': adminCookie() } });
});
