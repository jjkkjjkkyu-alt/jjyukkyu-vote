'use client';

import { useCallback, useEffect, useState } from 'react';
import { PICK_COUNT } from '../lib/constants';
import Media from './media';

export default function VotePage() {
  const [board, setBoard] = useState(null);
  const [picks, setPicks] = useState([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [zoomed, setZoomed] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/state');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setBoard(data);
      if (data.myVote) {
        setPicks(data.myVote.picks);
        setName(data.myVote.name);
      }
      setError('');
    } catch (cause) {
      setError(cause.message || '불러오지 못했어요.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!zoomed) return undefined;
    const onKey = (event) => event.key === 'Escape' && setZoomed(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  function toggle(id) {
    if (picks.includes(id)) {
      setPicks(picks.filter((pick) => pick !== id));
      setMessage('');
    } else if (picks.length >= PICK_COUNT) {
      setMessage(`${PICK_COUNT}개까지만 고를 수 있어요. 하나를 먼저 빼 주세요.`);
    } else {
      setPicks([...picks, id]);
      setMessage('');
    }
  }

  async function submit(event) {
    event.preventDefault();
    setSending(true);
    setMessage('');
    try {
      const response = await fetch('/api/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, picks }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await load();
      setMessage('투표했어요. 마감 전까지 다시 고를 수 있어요.');
    } catch (cause) {
      setMessage(cause.message || '투표하지 못했어요.');
    } finally {
      setSending(false);
    }
  }

  if (error) {
    return (
      <main className="page">
        <p className="notice">{error}</p>
        <button type="button" className="button" onClick={load}>다시 불러오기</button>
      </main>
    );
  }
  if (!board) return <main className="page"><p className="notice">불러오는 중…</p></main>;

  const published = board.status === 'published';
  const open = board.status === 'open';
  const ready = board.items.length >= PICK_COUNT;
  const guide = published
    ? `${board.totalVoters}명이 참여한 결과예요.`
    : !open
      ? '투표가 마감됐어요. 곧 순위를 공개할게요.'
      : ready
        ? `가장 좋아하는 떡밥 ${PICK_COUNT}개를 골라 주세요.`
        : '떡밥을 준비하고 있어요.';

  return (
    <main className={open && ready ? 'page has-bar' : 'page'}>
      <header className="head">
        <h1>{board.title}</h1>
        <p>{guide}</p>
      </header>

      {published ? (
        <ol className="ranking">
          {board.ranking.map((item) => (
            <li key={item.id} className={item.rank <= 3 && item.votes > 0 ? 'top' : ''}>
              <span className="place">{item.rank}</span>
              <Media item={item} onOpen={setZoomed} />
              <div className="info">
                {item.title && <strong>{item.title}</strong>}
                <span>{item.votes}표</span>
                {picks.includes(item.id) && <em>내가 고른 떡밥</em>}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="grid">
          {board.items.map((item) => {
            const selected = picks.includes(item.id);
            return (
              <li key={item.id} className={selected ? 'card selected' : 'card'}>
                <Media item={item} onOpen={setZoomed} />
                {item.title && <p className="caption">{item.title}</p>}
                {open && ready ? (
                  <button
                    type="button"
                    className="pick"
                    aria-pressed={selected}
                    onClick={() => toggle(item.id)}
                  >
                    {selected ? '✓ 골랐어요' : '고르기'}
                  </button>
                ) : (
                  selected && <p className="caption mine">내가 고른 떡밥</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {open && ready && (
        <form className="bar" onSubmit={submit}>
          {message && <p role="status">{message}</p>}
          <div>
            <span className="count">{picks.length}/{PICK_COUNT}</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="닉네임"
              aria-label="닉네임"
              maxLength={20}
              required
            />
            <button type="submit" className="button" disabled={sending || picks.length !== PICK_COUNT}>
              {sending ? '보내는 중…' : board.myVote ? '다시 투표' : '투표하기'}
            </button>
          </div>
        </form>
      )}

      {zoomed && (
        <div className="zoom" role="dialog" aria-modal="true" onClick={() => setZoomed(null)}>
          <img src={zoomed.url} alt={zoomed.title || '떡밥 사진'} />
          <button type="button" autoFocus>닫기</button>
        </div>
      )}
    </main>
  );
}
