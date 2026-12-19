import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, errorMessage } from '../api/client';

export default function SidePanel({ board, canInvite }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');

  const activity = useQuery({
    queryKey: ['activity', board.id],
    queryFn: () => api.get(`/boards/${board.id}/activity`).then((r) => r.data),
  });

  const invite = useMutation({
    mutationFn: () => api.post(`/boards/${board.id}/members`, { email, role }),
    onSuccess: () => { setEmail(''); qc.invalidateQueries({ queryKey: ['board', board.id] }); },
  });

  return (
    <aside className="side">
      <h4>Members</h4>
      <ul className="members">
        {board.members.map((m) => (
          <li key={m.id}><span className="avatar">{m.name[0].toUpperCase()}</span>{m.name}<small>{m.role.toLowerCase()}</small></li>
        ))}
      </ul>
      {canInvite && (
        <form className="invite" onSubmit={(e) => { e.preventDefault(); invite.mutate(); }}>
          <input type="email" placeholder="Invite by email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="MEMBER">Member</option>
            {board.role === 'OWNER' && <option value="ADMIN">Admin</option>}
          </select>
          <button>Invite</button>
          {invite.isError && <p className="error">{errorMessage(invite.error)}</p>}
        </form>
      )}

      <h4>Activity</h4>
      <ul className="activity">
        {activity.data?.map((a) => (
          <li key={a.id}><strong>{a.user}</strong> {a.action}<time>{new Date(a.createdAt).toLocaleString()}</time></li>
        ))}
      </ul>
    </aside>
  );
}
