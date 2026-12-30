
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User } from '../types';

interface AppHeaderProps {
  user?: User;
  showNav?: boolean;
}

const AppHeader: React.FC<AppHeaderProps> = ({ user, showNav = true }) => {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 w-full glass-panel border-b border-border-dark px-4 md:px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div 
          className="flex items-center gap-3 text-white cursor-pointer" 
          onClick={() => navigate('/dashboard')}
        >
          <div className="size-8 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl">shield_person</span>
          </div>
          <h2 className="text-white text-lg md:text-xl font-bold leading-tight tracking-tight">
            SafetyAI <span className="text-primary font-light hidden sm:inline">Monitor</span>
          </h2>
        </div>
        
        {showNav && (
          <nav className="hidden md:flex flex-1 justify-center gap-8">
            <Link to="/dashboard" className="text-slate-400 hover:text-primary transition-colors text-sm font-medium">Dashboard</Link>
            <Link to="/upload" className="text-slate-400 hover:text-primary transition-colors text-sm font-medium">New Scan</Link>
            <Link to="/profile" className="text-slate-400 hover:text-primary transition-colors text-sm font-medium">Profile</Link>
          </nav>
        )}

        <div className="flex items-center gap-4">
          {user ? (
            <div 
              className="flex items-center gap-3 md:pl-6 md:border-l md:border-border-dark cursor-pointer group" 
              onClick={() => navigate('/profile')}
            >
              <div className="text-right hidden sm:block">
                <p className="text-xs font-bold text-white group-hover:text-primary transition-colors">{user.name}</p>
                <p className="text-[10px] text-primary uppercase font-bold">{user.role}</p>
              </div>
              <div 
                className="bg-center bg-no-repeat bg-cover rounded-full size-9 border-2 border-border-dark shadow-neon" 
                style={{backgroundImage: `url("${user.avatar}")`}}
              ></div>
            </div>
          ) : (
            <Link to="/" className="text-sm font-bold text-slate-400 hover:text-primary">Log In</Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
