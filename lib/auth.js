import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { UserError, getCookie, makeCookie } from './http';

const COOKIE = 'tb_admin';
const MAX_AGE = 60 * 60 * 24 * 7;

function password() {
  const value = process.env.ADMIN_PASSWORD || '';
  if (value.length < 8) {
    throw new UserError(500, 'ADMIN_PASSWORD 환경 변수를 8자 이상으로 설정한 뒤 다시 배포해 주세요.');
  }
  return value;
}

function same(a, b) {
  const hash = (value) => createHash('sha256').update(String(value)).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function sign(expires) {
  return createHmac('sha256', password()).update(`admin:${expires}`).digest('hex');
}

export function checkPassword(input) {
  return same(input, password());
}

export function adminCookie() {
  const expires = Date.now() + MAX_AGE * 1000;
  return makeCookie(COOKIE, `${expires}.${sign(expires)}`, MAX_AGE);
}

export function requireAdmin(request) {
  const [expires, signature] = getCookie(request, COOKIE).split('.');
  if (!expires || !signature || !(Number(expires) > Date.now()) || !same(signature, sign(expires))) {
    throw new UserError(401, '관리자 로그인이 필요해요.');
  }
}
