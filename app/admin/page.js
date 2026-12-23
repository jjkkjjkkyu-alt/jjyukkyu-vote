'use client';

import { useCallback, useEffect, useState } from 'react';
import { upload } from '@vercel/blob/client';
import { ALLOWED_TYPES, MAX_FILE_MB, PICK_COUNT } from '../../lib/constants';
import Media from '../media';

const STATUSES = [
  ['open', '투표 받기'],
  ['closed', '마감'],
  ['published', '순위 공개'],
];

async function request(url, body) {
  const response = await fetch(url, body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || '요청에 실패했어요.');
    error.status = response.status;
    throw error;
  }
  return data;
}

// 큰 JPEG는 긴 변 2000px로 줄여 저장 공간과 전송량을 아낀다
async function shrink(file) {
  if (file.type !== 'image/jpeg' || file.size < 1024 * 1024) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

function downloadCsv(board) {
  const titles = new Map(board.items.map((item, index) => [item.id, item.title || `떡밥 ${index + 1}`]));
  const cell = (value) => {
    const text = String(value);
    // 엑셀이 수식으로 실행하지 않도록 막는다
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [
    ['닉네임', ...Array.from({ length: PICK_COUNT }, (_, index) => `선택 ${index + 1}`), '투표 시각'],
    ...board.votes.map((vote) => [
      vote.name,
      ...vote.picks.map((id) => titles.get(id) || '(삭제됨)'),
      new Date(vote.at).toLocaleString('ko-KR'),
    ]),
  ];
  const csv = '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = '떡밥투표.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AdminPage() {
  const [board, setBoard] = useState(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [progress, setProgress] = useState('');

  const load = useCallback(async () => {
    try {
      setBoard(await request('/api/admin'));
      setNeedLogin(false);
    } catch (error) {
      if (error.status === 401) setNeedLogin(true);
      else setMessage(error.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function login(event) {
    event.preventDefault();
    setMessage('');
    try {
      await request('/api/admin/login', { password });
      setPassword('');
      await load();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function act(body) {
    setMessage('');
    try {
      await request('/api/admin', body);
    } catch (error) {
      setMessage(error.message);
      if (error.status === 401) setNeedLogin(true);
    }
    await load();
  }

  async function addFiles(event) {
    const input = event.target;
    const files = [...input.files];
    const failed = [];
    setMessage('');
    for (const [index, original] of files.entries()) {
      const label = `${index + 1}/${files.length}`;
      setProgress(`${label} 준비 중`);
      try {
        if (!ALLOWED_TYPES.includes(original.type)) throw new Error('지원하지 않는 형식');
        const file = await shrink(original);
        if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`${MAX_FILE_MB}MB 초과`);
        const extension = file.type.split('/')[1].replace('quicktime', 'mov').replace('jpeg', 'jpg');
        const blob = await upload(`media/file.${extension}`, file, {
          access: 'public',
          handleUploadUrl: '/api/upload',
          contentType: file.type,
          multipart: file.size > 20 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => setProgress(`${label} 올리는 중 ${Math.round(percentage)}%`),
        });
        await request('/api/admin', {
          action: 'add',
          url: blob.url,
          kind: file.type.startsWith('video/') ? 'video' : 'image',
        });
      } catch (error) {
        failed.push(`${original.name}: ${error.message}`);
      }
    }
    input.value = '';
    setProgress('');
    if (failed.length) setMessage(`올리지 못한 파일 ${failed.length}개. ${failed.join(' / ')}`);
    await load();
  }

  if (needLogin) {
    return (
      <main className="page narrow">
        <h1>관리자 로그인</h1>
        <form className="login" onSubmit={login}>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="비밀번호"
            aria-label="비밀번호"
            autoComplete="current-password"
            required
          />
          <button type="submit" className="button">들어가기</button>
        </form>
        {message && <p className="notice" role="alert">{message}</p>}
      </main>
    );
  }
  if (!board) {
    return <main className="page"><p className="notice">{message || '불러오는 중…'}</p></main>;
  }

  return (
    <main className="page">
      <header className="head">
        <h1>떡밥 관리</h1>
        <p><a href="/" target="_blank" rel="noreferrer">투표 페이지 열기</a></p>
      </header>
      {message && <p className="notice" role="alert">{message}</p>}

      <section>
        <h2>진행 상태</h2>
        <div className="segments">
          {STATUSES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={board.status === value}
              onClick={() => act({ action: 'status', status: value })}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="field">
          투표 제목
          <input
            key={board.title}
            defaultValue={board.title}
            maxLength={40}
            onBlur={(event) => {
              const title = event.target.value.trim();
              if (title !== board.title) act({ action: 'title', title });
            }}
          />
        </label>
      </section>

      <section>
        <h2>떡밥 {board.items.length}개</h2>
        <label className={progress ? 'uploader busy' : 'uploader'}>
          <strong>{progress || '사진·영상 여러 개 올리기'}</strong>
          <span>{progress ? '끝날 때까지 이 창을 닫지 마세요' : `JPG, PNG, WebP, GIF, MP4, MOV · 파일당 ${MAX_FILE_MB}MB까지`}</span>
          <input
            type="file"
            multiple
            accept={ALLOWED_TYPES.join(',')}
            onChange={addFiles}
            disabled={Boolean(progress)}
          />
        </label>
        <ul className="grid">
          {board.items.map((item) => (
            <li key={item.id} className="card">
              <Media item={item} />
              <input
                key={item.title}
                className="rename"
                defaultValue={item.title}
                placeholder="이름 붙이기"
                aria-label="떡밥 이름"
                maxLength={60}
                onBlur={(event) => {
                  const title = event.target.value.trim();
                  if (title !== item.title) act({ action: 'rename', id: item.id, title });
                }}
              />
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  if (window.confirm('이 떡밥을 삭제할까요? 받은 표도 집계에서 빠져요.')) {
                    act({ action: 'delete', id: item.id });
                  }
                }}
              >
                삭제
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>집계 · {board.votes.length}명 참여</h2>
        <div className="actions">
          <button type="button" className="button" onClick={load}>새로고침</button>
          <button type="button" className="button" disabled={!board.votes.length} onClick={() => downloadCsv(board)}>
            CSV 받기
          </button>
          <button
            type="button"
            className="text-button"
            disabled={!board.votes.length}
            onClick={() => {
              if (window.confirm('모든 투표를 지울까요? 되돌릴 수 없어요.')) act({ action: 'reset' });
            }}
          >
            투표 초기화
          </button>
        </div>
        <ol className="ranking">
          {board.ranking.map((item) => (
            <li key={item.id}>
              <span className="place">{item.rank}</span>
              <Media item={item} />
              <div className="info">
                <strong>{item.title || '이름 없음'}</strong>
                <span>{item.votes}표</span>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
