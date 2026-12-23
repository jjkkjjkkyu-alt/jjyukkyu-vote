import { Redis } from '@upstash/redis';
import { DEFAULT_TITLE } from './constants';
import { UserError } from './http';

const ITEMS = 'tb:items';
const VOTES = 'tb:votes';
const STATUS = 'tb:status';
const TITLE = 'tb:title';

let client;
export function db() {
  if (!client) {
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    if (!url || !token) {
      throw new UserError(500, 'Redis가 아직 연결되지 않았어요. 저장소를 연결한 뒤 다시 배포해 주세요.');
    }
    client = new Redis({ url, token });
  }
  return client;
}

export async function getBoard() {
  const [items, status, title] = await Promise.all([
    db().hgetall(ITEMS),
    db().get(STATUS),
    db().get(TITLE),
  ]);
  return {
    items: Object.values(items || {}).sort((a, b) => a.createdAt - b.createdAt),
    status: status || 'open',
    title: title === null || title === undefined ? DEFAULT_TITLE : String(title),
  };
}

export const getItem = (id) => db().hget(ITEMS, id);
export const saveItem = (item) => db().hset(ITEMS, { [item.id]: item });
export const removeItem = (id) => db().hdel(ITEMS, id);
export const setStatus = (status) => db().set(STATUS, status);
export const setTitle = (title) => db().set(TITLE, title);

export const getVote = (voterId) => db().hget(VOTES, voterId);
export const saveVote = (voterId, vote) => db().hset(VOTES, { [voterId]: vote });
export const clearVotes = () => db().del(VOTES);
export async function getVotes() {
  return Object.values((await db().hgetall(VOTES)) || {}).sort((a, b) => a.at - b.at);
}

// 득표순 정렬. 동점은 같은 순위 (1위, 1위, 3위)
export function rank(items, votes) {
  const counts = new Map(items.map((item) => [item.id, 0]));
  for (const vote of votes) {
    for (const id of vote.picks) {
      if (counts.has(id)) counts.set(id, counts.get(id) + 1);
    }
  }
  const sorted = items
    .map((item) => ({ ...item, votes: counts.get(item.id) }))
    .sort((a, b) => b.votes - a.votes || a.createdAt - b.createdAt);
  let place = 0;
  return sorted.map((item, index) => {
    if (index === 0 || item.votes !== sorted[index - 1].votes) place = index + 1;
    return { ...item, rank: place };
  });
}
