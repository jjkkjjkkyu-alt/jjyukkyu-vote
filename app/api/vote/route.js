import { randomUUID } from 'node:crypto';
import { PICK_COUNT } from '../../../lib/constants';
import { UserError, getCookie, json, makeCookie, readBody, route } from '../../../lib/http';
import { getBoard, saveVote } from '../../../lib/store';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const POST = route(async (request) => {
  const body = await readBody(request);
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 20) : '';
  const picks = Array.isArray(body.picks) ? [...new Set(body.picks)] : [];
  if (!name) throw new UserError(400, '닉네임을 입력해 주세요.');
  if (picks.length !== PICK_COUNT) throw new UserError(400, `떡밥을 ${PICK_COUNT}개 골라 주세요.`);

  const board = await getBoard();
  if (board.status !== 'open') throw new UserError(403, '투표가 마감됐어요.');
  const exists = new Set(board.items.map((item) => item.id));
  if (!picks.every((id) => exists.has(id))) {
    throw new UserError(409, '삭제된 떡밥이 포함돼 있어요. 새로고침한 뒤 다시 골라 주세요.');
  }

  // 같은 브라우저에서 다시 투표하면 기존 표를 덮어쓴다
  const cookie = getCookie(request, 'tb_voter');
  const voterId = UUID.test(cookie) ? cookie : randomUUID();
  await saveVote(voterId, { name, picks, at: Date.now() });

  return json(
    { ok: true },
    { headers: { 'Set-Cookie': makeCookie('tb_voter', voterId, 60 * 60 * 24 * 365) } },
  );
});
