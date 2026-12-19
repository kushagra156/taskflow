import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage, session } from '../api/client';

export default function BoardsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const user = session.user;

  const boards = useQuery({ queryKey: ['boards'], queryFn: () => api.get('/boards').then((r) => r.data) });

  const create = useMutation({
    mutationFn: () => api.post('/boards', { title }).then((r) => r.data),
    onSuccess: (board) => {
      qc.invalidateQueries({ queryKey: ['boards'] });
      navigate(`/boards/${board.id}`);
    },
  });

  async function logout() {
    try { await api.post('/auth/logout', { refreshToken: session.refresh }); } catch { /* ignore */ }
    session.clear();
    navigate('/login');
  }

  return (
    <div className="page">
      <header className="topbar">
        <strong className="brand">TaskFlow</strong>
        <span className="spacer" />
        <span className="muted">{user?.name}</span>
        <button onClick={logout}>Sign out</button>
      </header>

      <main className="boards">
        <h2>Your boards</h2>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); if (title.trim()) create.mutate(); }}>
          <input placeholder="New board name" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
          <button className="primary" disabled={create.isPending}>Create board</button>
        </form>
        {create.isError && <p className="error">{errorMessage(create.error)}</p>}

        {boards.isLoading && <p className="muted">Loading boards…</p>}
        {boards.data?.length === 0 && <p className="muted">No boards yet. Name one above to get started.</p>}
        <ul className="board-grid">
          {boards.data?.map((b) => (
            <li key={b.id}>
              <Link to={`/boards/${b.id}`}>
                <span>{b.title}</span>
                <small>{b.role.toLowerCase()}</small>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
