import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, errorMessage, session } from '../api/client';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/auth/${mode}`, form);
      session.save(data);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <h1>TaskFlow</h1>
        <p className="muted">{isRegister ? 'Create an account to start a board.' : 'Sign in to open your boards.'}</p>
        {isRegister && (
          <label>Name<input value={form.name} onChange={set('name')} required maxLength={60} /></label>
        )}
        <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
        <label>
          Password
          <input type="password" value={form.password} onChange={set('password')} required minLength={isRegister ? 8 : 1} />
        </label>
        {isRegister && <small className="muted">At least 8 characters.</small>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{isRegister ? 'Create account' : 'Sign in'}</button>
        <p className="muted">
          {isRegister ? 'Already registered? ' : 'New here? '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </form>
    </main>
  );
}
