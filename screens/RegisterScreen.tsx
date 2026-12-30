
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { User } from '../types';

interface RegisterScreenProps {
  onRegister: (user: User) => void;
}

const validatePassword = (password: string): string | null => {
  const missing: string[] = [];
  if (!password || password.length < 8) {
    missing.push('at least 8 characters');
  }
  if (!/[A-Z]/.test(password)) {
    missing.push('uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    missing.push('lowercase letter');
  }
  if (!/\d/.test(password)) {
    missing.push('number');
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    missing.push('special character');
  }
  if (missing.length > 0) {
    return `Password is missing: ${missing.join(', ')}`;
  }
  return null; // Valid password
};

const RegisterScreen: React.FC<RegisterScreenProps> = ({ onRegister }) => {
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });

  const [error, setError] = useState<string | null>(null);

  const [passwordStrength, setPasswordStrength] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Client-side password validation
    const passwordError = validatePassword(formData.password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    try {
      const resp = await fetch('http://localhost:3001/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: formData.name, email: formData.email, password: formData.password })
      });

      if (resp.status === 409) {
        setError('An account with that email already exists.');
        return;
      }
      if (!resp.ok) {
        const body = await resp.json().catch(() => ({}));
        setError(body.error || 'Registration failed');
        return;
      }

      const data = await resp.json();
      onRegister(data.user);
    } catch (err) {
      setError('Network error, please try again');
    }
  };

  return (
    <div className="flex flex-col min-h-screen lg:flex-row bg-background-dark font-display">
      <div className="flex-1 flex items-center justify-center p-6 md:p-12 lg:p-16">
        <div className="w-full max-w-[480px] flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary border border-primary/20 w-fit">Enterprise Onboarding</span>
            <h1 className="text-white text-4xl md:text-5xl font-bold leading-tight">Join the Safety Network</h1>
            <p className="text-text-secondary text-lg">Deploy AI-powered monitoring for your facility.</p>
          </div>
          
          <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-2">
              <label htmlFor="register-name" className="text-white text-sm font-medium">Full Name</label>
              <input 
                id="register-name"
                name="name"
                autoComplete="name"
                className="w-full rounded-xl border border-border-dark bg-surface-dark px-4 py-3.5 text-white focus:border-primary focus:ring-1 focus:ring-primary" 
                placeholder="Enter full name" 
                type="text"
                required
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="register-email" className="text-white text-sm font-medium">Email Address</label>
              <input 
                id="register-email"
                name="email"
                autoComplete="email"
                className="w-full rounded-xl border border-border-dark bg-surface-dark px-4 py-3.5 text-white focus:border-primary focus:ring-1 focus:ring-primary" 
                placeholder="name@company.com" 
                type="email"
                required
                onChange={e => setFormData({...formData, email: e.target.value})}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="register-password" className="text-white text-sm font-medium">Password</label>
              <input 
                id="register-password"
                name="password"
                autoComplete="new-password"
                className="w-full rounded-xl border border-border-dark bg-surface-dark px-4 py-3.5 text-white focus:border-primary focus:ring-1 focus:ring-primary" 
                type="password"
                placeholder="Strong password (8+ chars, uppercase, lowercase, number, special)"
                required
                onChange={e => {
                  const newPassword = e.target.value;
                  setFormData({...formData, password: newPassword});
                  // Update password strength indicators
                  setPasswordStrength({
                    length: newPassword.length >= 8,
                    uppercase: /[A-Z]/.test(newPassword),
                    lowercase: /[a-z]/.test(newPassword),
                    number: /\d/.test(newPassword),
                    special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword)
                  });
                }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <div className="text-xs text-text-secondary">Password Requirements:</div>
              <div className="grid grid-cols-1 gap-1 text-xs">
                <div className={`flex items-center gap-2 ${passwordStrength.length ? 'text-green-400' : 'text-red-400'}`}>
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  At least 8 characters
                </div>
                <div className={`flex items-center gap-2 ${passwordStrength.uppercase ? 'text-green-400' : 'text-red-400'}`}>
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  Uppercase letter (A-Z)
                </div>
                <div className={`flex items-center gap-2 ${passwordStrength.lowercase ? 'text-green-400' : 'text-red-400'}`}>
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  Lowercase letter (a-z)
                </div>
                <div className={`flex items-center gap-2 ${passwordStrength.number ? 'text-green-400' : 'text-red-400'}`}>
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  Number (0-9)
                </div>
                <div className={`flex items-center gap-2 ${passwordStrength.special ? 'text-green-400' : 'text-red-400'}`}>
                  <span className="w-2 h-2 rounded-full bg-current"></span>
                  Special character (!@#$%^&*)
                </div>
              </div>
              {Object.values(passwordStrength).every(Boolean) && (
                <div className="text-green-400 text-xs font-medium">✓ Strong password</div>
              )}
            </div>
            <button className="mt-4 flex w-full items-center justify-center rounded-xl bg-primary py-4 px-8 text-base font-bold text-white shadow-neon hover:bg-primary-dark transition-all" type="submit">
              Create Officer Account
            </button>
            <div className="flex justify-center mt-4">
              <p className="text-text-secondary text-sm">Already have an account? <Link to="/" className="text-primary font-bold hover:underline ml-1">Log in</Link></p>
            </div>
            {error && <div className="mt-2 text-sm text-red-400">{error}</div>}
          </form>
        </div>
      </div>
      <div className="hidden lg:flex flex-1 relative bg-background-dark border-l border-border-dark overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img className="w-full h-full object-cover opacity-30 mix-blend-luminosity" src="https://picsum.photos/seed/workers/1200/1200" alt="Worksite" />
        </div>
      </div>
    </div>
  );
};

export default RegisterScreen;
