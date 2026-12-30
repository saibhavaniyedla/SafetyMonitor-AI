import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { User } from '../types';

interface LoginScreenProps {
  onLogin: (user: User) => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    (async () => {
      setError(null);
      try {
        const resp = await fetch('http://localhost:3001/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        if (!resp.ok) {
          const body = await resp.json().catch(() => ({}));
          setError(body.error || 'Login failed');
          return;
        }

        const data = await resp.json();
        setError(null);
        onLogin(data.user);
      } catch (err) {
        setError('Network error, please try again');
      }
    })();
  };

  return (
    <div className="flex min-h-screen w-full flex-row bg-background-dark overflow-hidden font-display">
      <div className="flex w-full flex-col justify-center px-6 py-12 lg:w-1/2 lg:px-20 xl:px-32 z-10 relative">
        <div className="mb-12 flex items-center gap-3 text-white">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <span className="material-symbols-outlined text-3xl">security</span>
          </div>
          <h2 className="text-xl font-bold leading-tight tracking-tight">SafetyMonitor AI</h2>
        </div>
        
        <div className="mb-8">
          <h1 className="mb-2 text-4xl font-bold leading-tight tracking-tight text-white">Secure Access</h1>
          <p className="text-slate-400">Enter your credentials to access the Worker Safety Portal</p>
        </div>

        <form className="flex w-full flex-col gap-6" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="login-email" className="mb-2 block text-sm font-medium text-white">Username or Email</label>
            <input 
              id="login-email"
              name="email"
              autoComplete="email"
              className="peer w-full rounded-lg border border-border-dark bg-surface-dark px-4 py-3.5 text-white placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary transition-all" 
              placeholder="name@safetymonitor.ai" 
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="mb-2 block text-sm font-medium text-white">Password</label>
            <input 
              id="login-password"
              name="password"
              autoComplete="current-password"
              className="peer w-full rounded-lg border border-border-dark bg-surface-dark px-4 py-3.5 text-white placeholder-slate-500 focus:border-primary focus:ring-1 focus:ring-primary transition-all" 
              type="password" 
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 text-base font-bold text-white shadow-neon transition-all hover:bg-primary/90 hover:shadow-neon-strong" type="submit">
            <span>SECURE LOGIN</span> 
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
          {error && <div className="mt-2 text-sm text-red-400">{error}</div>}
        </form>

        <div className="mt-8 text-center text-sm text-slate-400">
          Don't have an account? <Link to="/register" className="font-bold text-primary hover:underline">Request Access</Link>
        </div>
        <div className="mt-4 text-center text-sm">
          <Link to="/recovery" className="text-slate-500 hover:text-primary">Forgot Password?</Link>
        </div>
      </div>

      <div className="relative hidden w-1/2 lg:block">
        <div className="absolute inset-0 bg-slate-900">
          <img alt="Industrial Background" className="h-full w-full object-cover opacity-60 mix-blend-overlay" src="https://picsum.photos/seed/industrial/1200/1200" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-background-dark/95 via-background-dark/80 to-primary/20"></div>
        <div className="absolute inset-0 flex flex-col items-center justify-center p-20 text-center">
          <h2 className="mb-4 text-3xl font-bold text-white">AI-Powered Safety Compliance</h2>
          <p className="max-w-md text-lg text-slate-300 font-light">
            Real-time detection of helmets, vests, and gloves to ensure a secure workplace environment.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;
