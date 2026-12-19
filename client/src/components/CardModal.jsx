import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';

export default function CardModal({ cardId, members, boardId, onClose }) {
  const qc = useQueryClient();
  const card = useQuery({ queryKey: ['card', cardId], queryFn: () => api.get(`/cards/${cardId}`).then((r) => r.data) });
  const [form, setForm] = useState(null);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (card.data) {
      setForm({
        title: card.data.title,
        description: card.data.description || '',
        labels: card.data.labels.join(', '),
        dueDate: card.data.dueDate ? card.data.dueDate.slice(0, 10) : '',
        assigneeId: card.data.assigneeId ?? '',
      });
    }
  }, [card.data]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['board', boardId] });
    qc.invalidateQueries({ queryKey: ['card', cardId] });
  };

  const save = useMutation({
    mutationFn: () => api.patch(`/cards/${cardId}`, {
      title: form.title,
      description: form.description || null,
      labels: form.labels.split(',').map((l) => l.trim()).filter(Boolean),
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      assigneeId: form.assigneeId === '' ? null : Number(form.assigneeId),
    }),
    onSuccess: () => { refresh(); onClose(); },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/cards/${cardId}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['board', boardId] }); onClose(); },
  });
  const addComment = useMutation({
    mutationFn: () => api.post(`/cards/${cardId}/comments`, { text: comment }),
    onSuccess: () => { setComment(''); refresh(); },
  });

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {!form ? <p className="muted">Loading card…</p> : (
          <>
            <label>Title<input value={form.title} onChange={set('title')} maxLength={120} /></label>
            <label>Description<textarea rows={4} value={form.description} onChange={set('description')} maxLength={2000} /></label>
            <div className="row">
              <label>Labels (comma separated)<input value={form.labels} onChange={set('labels')} /></label>
              <label>Due date<input type="date" value={form.dueDate} onChange={set('dueDate')} /></label>
              <label>
                Assignee
                <select value={form.assigneeId} onChange={set('assigneeId')}>
                  <option value="">Unassigned</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
            </div>
            {(save.isError || remove.isError) && <p className="error">{errorMessage(save.error || remove.error)}</p>}
            <div className="row actions">
              <button className="primary" onClick={() => save.mutate()} disabled={!form.title.trim() || save.isPending}>Save changes</button>
              <button onClick={onClose}>Cancel</button>
              <span className="spacer" />
              <button className="danger" onClick={() => { if (confirm('Delete this card?')) remove.mutate(); }}>Delete card</button>
            </div>

            <h4>Comments</h4>
            <ul className="comments">
              {card.data.comments.length === 0 && <li className="muted">No comments yet.</li>}
              {card.data.comments.map((c) => (
                <li key={c.id}><strong>{c.user.name}</strong> <span>{c.text}</span></li>
              ))}
            </ul>
            <form className="inline" onSubmit={(e) => { e.preventDefault(); if (comment.trim()) addComment.mutate(); }}>
              <input placeholder="Write a comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
              <button>Post comment</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
