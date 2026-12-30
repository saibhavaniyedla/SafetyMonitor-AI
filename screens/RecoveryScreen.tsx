
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

const RecoveryScreen: React.FC = () => {
  const [step, setStep] = useState<'forgot' | 'reset'>('forgot');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Validation
    if (!oldPassword || !newPassword || !confirmPassword) {
      setError('All fields are required');
      return;
    }

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (oldPassword === newPassword) {
      setError('New password must be different from old password');
      return;
    }

    setLoading(true);

    try {
      const currentUser = localStorage.getItem('safety_session_user');
      if (!currentUser) {
        setError('No active session found. Please login first.');
        setLoading(false);
        return;
      }

      const user = JSON.parse(currentUser);

      const response = await fetch('http://localhost:3001/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: user.email,
          oldPassword,
          newPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Failed to change password');
        setLoading(false);
        return;
      }

      setSuccess('Password changed successfully! Redirecting to login...');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');

      setTimeout(() => {
        localStorage.removeItem('safety_session_user');
        navigate('/');
      }, 2000);
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'forgot' && sent) {
    return (
      <div className="bg-background-dark min-h-screen flex flex-col items-center justify-center px-4 font-display">
        <div className="relative w-full max-w-md bg-surface-dark rounded-xl p-8 border border-border-dark text-center shadow-glow">
          <div className="flex items-center justify-center w-20 h-20 rounded-full bg-primary/20 text-primary mb-6 mx-auto ring-1 ring-primary/30">
            <span className="material-symbols-outlined text-[40px]">mark_email_read</span>
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">Instructions Sent</h1>
          <p className="text-text-secondary text-sm mb-6">Check your corporate email for reset instructions.</p>
          <div className="space-y-3">
            <button
              onClick={() => {
                setSent(false);
                setEmail('');
              }}
              className="w-full flex items-center justify-center rounded-lg h-12 px-6 bg-primary hover:bg-primary-dark text-white font-bold shadow-neon transition-all"
            >
              Try Again
            </button>
            <Link to="/" className="w-full flex items-center justify-center rounded-lg h-12 px-6 bg-surface-dark border border-border-dark text-white font-bold hover:bg-border-dark transition-all">
              Return to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'reset') {
    return (
      <div className="bg-background-dark min-h-screen flex flex-col items-center justify-center px-4 font-display">
        <div className="relative z-10 w-full max-w-[480px] bg-surface-dark border border-border-dark rounded-xl p-8 flex flex-col gap-6 shadow-glow">
          <div className="flex flex-col gap-2 text-center">
            <div className="mx-auto mb-2 size-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-2xl">lock</span>
            </div>
            <h1 className="text-3xl font-bold text-white">Change Password</h1>
            <p className="text-slate-400 text-sm">Enter your old password and set a new one</p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-400 flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">error</span>
              {error}
            </div>
          )}

          {success && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg px-4 py-3 text-sm text-green-400 flex items-center gap-2">
              <span className="material-symbols-outlined text-lg">check_circle</span>
              {success}
            </div>
          )}

          <form className="flex flex-col gap-5 mt-2" onSubmit={handleResetSubmit}>
            {/* Old Password */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-200">Current Password</label>
              <input
                type="password"
                placeholder="Enter your current password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                disabled={loading}
                className="block w-full rounded-lg border border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                required
              />
            </div>

            {/* New Password */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-200">New Password</label>
              <input
                type="password"
                placeholder="Enter new password (min 6 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={loading}
                className="block w-full rounded-lg border border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                required
              />
            </div>

            {/* Confirm Password */}
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-200">Confirm New Password</label>
              <input
                type="password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
                className="block w-full rounded-lg border border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center rounded-lg h-12 px-6 bg-primary hover:bg-primary-dark text-white font-bold shadow-neon transition-all disabled:opacity-50 disabled:cursor-not-allowed gap-2"
            >
              {loading ? (
                <>
                  <span className="material-symbols-outlined animate-spin">refresh</span>
                  Updating...
                </>
              ) : (
                <>
                  <span>Update Password</span>
                  <span className="material-symbols-outlined">arrow_forward</span>
                </>
              )}
            </button>
          </form>

          <div className="flex gap-2 text-center">
            <button
              onClick={() => setStep('forgot')}
              className="flex-1 text-sm font-medium text-slate-400 hover:text-primary transition-colors"
            >
              Forgot Password?
            </button>
            <div className="w-px bg-border-dark" />
            <Link to="/" className="flex-1 text-sm font-medium text-slate-400 hover:text-primary transition-colors">
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Forgot Password Step
  return (
    <div className="bg-background-dark min-h-screen flex flex-col items-center justify-center px-4 font-display">
      <div className="relative z-10 w-full max-w-[480px] bg-surface-dark border border-border-dark rounded-xl p-8 flex flex-col gap-6 shadow-glow">
        <div className="flex flex-col gap-2 text-center">
          <div className="mx-auto mb-2 size-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-2xl">lock_reset</span>
          </div>
          <h1 className="text-3xl font-bold text-white">Account Recovery</h1>
          <p className="text-slate-400 text-sm">Choose how you'd like to recover your account</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => setStep('forgot')}
            className={`p-4 rounded-lg border-2 transition-all ${
              step === 'forgot'
                ? 'border-primary bg-primary/10'
                : 'border-border-dark bg-transparent hover:border-primary/50'
            }`}
          >
            <span className="material-symbols-outlined block text-2xl mb-2 mx-auto">mail</span>
            <p className="text-xs font-bold text-white uppercase">Email Recovery</p>
          </button>
          <button
            onClick={() => setStep('reset')}
            className={`p-4 rounded-lg border-2 transition-all ${
              step === 'reset'
                ? 'border-primary bg-primary/10'
                : 'border-border-dark bg-transparent hover:border-primary/50'
            }`}
          >
            <span className="material-symbols-outlined block text-2xl mb-2 mx-auto">lock</span>
            <p className="text-xs font-bold text-white uppercase">Change Password</p>
          </button>
        </div>

        <form className="flex flex-col gap-5 mt-2" onSubmit={handleForgotSubmit}>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-200">Registered Email Address</label>
            <input
              className="block w-full rounded-lg border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary"
              type="email"
              placeholder="safety.officer@site.ai"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <button
            className="w-full flex items-center justify-center rounded-lg h-12 px-6 bg-primary hover:bg-primary-dark text-white font-bold shadow-neon transition-all gap-2"
            type="submit"
          >
            <span>Send Reset Link</span>
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
        </form>

        <div className="text-center">
          <Link to="/" className="text-sm font-medium text-slate-400 hover:text-primary transition-colors">
            Remember password? Return to Log in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RecoveryScreen;
