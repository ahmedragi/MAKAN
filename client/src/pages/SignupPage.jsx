import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import useTitle from '../lib/useTitle';

export default function SignupPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state, search } = useLocation(); // state.from: page to return to
  useTitle('Create account');
  const [form, setForm] = useState({
    name: '', email: '', password: '',
    role: new URLSearchParams(search).get('role') === 'host' ? 'HOST' : 'GUEST',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function onChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/signup', form);
      login(data.token, data.user);
      navigate(state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Signup failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container auth-page">
      <h1 className="page-title">Create account</h1>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <form onSubmit={onSubmit}>
        <div className="form-group">
          <label htmlFor="name">Full name</label>
          <input id="name" autoComplete="name" name="name" type="text" value={form.name} onChange={onChange} required />
        </div>
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} required />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={onChange} required minLength={8} aria-describedby="password-hint" />
          <p id="password-hint" className="field-hint">At least 8 characters</p>
        </div>
        <div className="form-group">
          <label htmlFor="role">I am a…</label>
          <select id="role" name="role" value={form.role} onChange={onChange}>
            <option value="GUEST">Guest: I want to book stays</option>
            <option value="HOST">Host: I want to list properties</option>
          </select>
        </div>
        <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link to="/login" state={state} className="text-link">Sign in</Link>
      </p>
    </div>
  );
}
