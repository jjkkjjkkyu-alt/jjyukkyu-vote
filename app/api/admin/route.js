import { randomUUID } from 'node:crypto';
import { del } from '@vercel/blob';
import { requireAdmin } from '../../../lib/auth';
import { UserError, json, readBody, route } from '../../../lib/http';
import {
  clearVotes,
  getBoard,
  getItem,
  getVotes,
  rank,
  removeItem,
  saveItem,
  setStatus,
  setTitle,
} from '../../../lib/store';

export const dynamic = 'force-dynamic';

const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

function isBlobUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname.endsWith('.public.blob.vercel-storage.com');
  } catch {
    return false;
  }
}

async function findItem(id) {
  const item = typeof id === 'string' && id ? await getItem(id) : null;
  if (!item) throw new UserError(404, '이미 삭제된 떡밥이에요.');
  return item;
}

export const GET = route(async (request) => {
  requireAdmin(request);
  const [board, votes] = await Promise.all([getBoard(), getVotes()]);
  return json({ ...board, votes, ranking: rank(board.items, votes) });
});

export const POST = route(async (request) => {
  requireAdmin(request);
  const body = await readBody(request);

  switch (body.action) {
    case 'add': {
      if (!isBlobUrl(body.url)) throw new UserError(400, '업로드 주소가 올바르지 않아요.');
      await saveItem({
        id: randomUUID(),
        url: body.url,
        kind: body.kind === 'video' ? 'video' : 'image',
        title: text(body.title, 60),
        createdAt: Date.now(),
      });
      break;
    }
    case 'rename': {
      const item = await findItem(body.id);
      await saveItem({ ...item, title: text(body.title, 60) });
      break;
    }
    case 'delete': {
      const item = await findItem(body.id);
      await del(item.url);
      await removeItem(item.id);
      break;
    }
    case 'status': {
      if (!['open', 'closed', 'published'].includes(body.status)) {
        throw new UserError(400, '알 수 없는 상태예요.');
      }
      await setStatus(body.status);
      break;
    }
    case 'title': {
      const title = text(body.title, 40);
      if (!title) throw new UserError(400, '제목을 입력해 주세요.');
      await setTitle(title);
      break;
    }
    case 'reset':
      await clearVotes();
      break;
    default:
      throw new UserError(400, '알 수 없는 요청이에요.');
  }
  return json({ ok: true });
});
