import { getCookie, json, route } from '../../../lib/http';
import { getBoard, getVote, getVotes, rank } from '../../../lib/store';

export const dynamic = 'force-dynamic';

export const GET = route(async (request) => {
  const board = await getBoard();
  const voterId = getCookie(request, 'tb_voter');
  const vote = voterId ? await getVote(voterId) : null;
  const exists = new Set(board.items.map((item) => item.id));

  // 득표 수는 순위를 공개한 뒤에만 내려보낸다
  let ranking = null;
  let totalVoters = null;
  if (board.status === 'published') {
    const votes = await getVotes();
    ranking = rank(board.items, votes);
    totalVoters = votes.length;
  }

  return json({
    ...board,
    myVote: vote ? { name: vote.name, picks: vote.picks.filter((id) => exists.has(id)) } : null,
    ranking,
    totalVoters,
  });
});
