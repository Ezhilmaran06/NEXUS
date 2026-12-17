import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { ChevronRight, CloudCog, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { user, loading, login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: 'admin@nexus.dev',
    password: 'Password123!',
  });

  if (!loading && user) {
    return <Navigate to="/" replace />;
  }

  const submit = async (e) => {
    e.preventDefault();
    if (mode === 'register' && form.name.trim().length < 2) {
      toast.error('Please enter your full name (min 2 characters)');
      return;
    }
    if (form.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
        toast.success('Account created — welcome to NEXUS');
      } else {
        await login({
          email: form.email.trim(),
          password: form.password,
        });
        toast.success('Signed in to NEXUS');
      }
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <motion.div
        initial={{ opacity: 0, x: -30 }}
        animate={{ opacity: 1, x: 0 }}
        className="auth-brand"
      >
        <div className="brand-mark">
          <CloudCog />
        </div>
        <h1>NEXUS</h1>
        <p>REAL-TIME DEVOPS INTELLIGENCE</p>
        <div className="auth-status">
          <span className="pulse" /> All operational channels ready
        </div>
      </motion.div>

      <motion.form
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        onSubmit={submit}
        className="auth-card"
      >
        <div className="auth-tabs">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={mode === 'login' ? 'active' : ''}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={mode === 'register' ? 'active' : ''}
          >
            Create account
          </button>
        </div>

        <h2>{mode === 'login' ? 'Welcome back' : 'Join NEXUS'}</h2>
        <p className="muted">Access your operational command center</p>

        {mode === 'register' && (
          <label>
            Full name
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Jordan Blake"
              required
              minLength={2}
            />
          </label>
        )}

        <label>
          Work email
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="name@nexus.dev"
            required
          />
        </label>

        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
            minLength={6}
          />
        </label>

        <button className="primary wide" type="submit" disabled={submitting}>
          {submitting
            ? 'Authenticating...'
            : mode === 'login'
              ? 'Enter command center'
              : 'Create account'}
          <ChevronRight size={16} />
        </button>

        {mode === 'login' && (
          <div className="demo-note">
            <ShieldCheck size={15} /> Demo: admin@nexus.dev / Password123!
          </div>
        )}
      </motion.form>
    </div>
  );
}
