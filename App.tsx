
import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation, Link } from 'react-router-dom';
import axios from 'axios';
import { AnalysisResult, User } from './types';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import DashboardScreen from './screens/DashboardScreen';
import LiveFeedScreen from './screens/LiveFeedScreen';
import UploadScreen from './screens/UploadScreen';
import ResultsScreen from './screens/ResultsScreen';
import ProfileScreen from './screens/ProfileScreen';
import SettingsScreen from './screens/SettingsScreen';
import RecoveryScreen from './screens/RecoveryScreen';
import ErrorBoundary from './components/ErrorBoundary';

interface ProtectedRouteProps {
  children: React.ReactNode;
  currentUser: User | null;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, currentUser }) => {
  if (!currentUser) return <Navigate to="/" />;
  return <>{children}</>;
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('safety_session_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [history, setHistory] = useState<AnalysisResult[]>(() => {
    const savedUser = localStorage.getItem('safety_session_user');
    if (!savedUser) return [];
    
    const user = JSON.parse(savedUser);
    const userHistoryKey = `safety_audit_history_${user.email}`;
    const savedHistory = localStorage.getItem(userHistoryKey);
    
    if (savedHistory) {
      try {
        return JSON.parse(savedHistory);
      } catch (e) { 
        console.error(e);
        return [];
      }
    }
    return [];
  });
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisResult | null>(null);
  const [notifications, setNotifications] = useState<{id: string, message: string, type: 'danger' | 'warning' | 'success'}[]>([]);
  
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogin = (user: User) => {
    const updatedUser = { ...user, lastLogin: Date.now() };
    setCurrentUser(updatedUser);
    localStorage.setItem('safety_session_user', JSON.stringify(updatedUser));
    
    // Load user-specific history
    const userHistoryKey = `safety_audit_history_${user.email}`;
    const savedHistory = localStorage.getItem(userHistoryKey);
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error(e);
        setHistory([]);
      }
    } else {
      setHistory([]);
    }
    
    navigate('/dashboard');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setHistory([]);
    localStorage.removeItem('safety_session_user');
    navigate('/');
  };

  const pushNotification = (message: string, type: 'danger' | 'warning' | 'success') => {
    const id = Math.random().toString(36).substr(2, 9);
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  const handleAnalysisComplete = useCallback(async (result: AnalysisResult) => {
    // Save scan to database first to get the database ID
    let databaseId: string | undefined;
    if (currentUser) {
      try {
        const response = await axios.post('/api/scans', {
          officerId: currentUser.email,
          scanDetails: result
        });
        databaseId = response.data.scanId;
        console.log('Scan saved to database with ID:', databaseId);
      } catch (error) {
        console.error('Failed to save scan to database:', error);
      }
    }

    // Add databaseId to result
    const resultWithDbId = { ...result, databaseId };

    setHistory(prev => {
      const newHistory = [resultWithDbId, ...prev].slice(0, 100);

      // Save history with user-specific key
      if (currentUser) {
        const userHistoryKey = `safety_audit_history_${currentUser.email}`;
        localStorage.setItem(userHistoryKey, JSON.stringify(newHistory));
      }

      return newHistory;
    });
    setCurrentAnalysis(resultWithDbId);

    if (result.summary.violationsCount > 0) pushNotification("PPE BREACH DETECTED!", 'danger');
    if (result.summary.hazardCount > 0) pushNotification("ENVIRONMENTAL HAZARD!", 'danger');
  }, [currentUser]);

  const addManualAnalysis = (result: AnalysisResult) => {
    handleAnalysisComplete(result);
    navigate('/results');
  };

  const deleteScan = async (scanId: string) => {
    try {
      // Call API to delete from database
      await axios.delete(`/api/scans/${scanId}`);

      // Remove from history state (which will update localStorage)
      setHistory(prev => {
        const newHistory = prev.filter(scan => scan.id !== scanId);

        // Save updated history to localStorage
        if (currentUser) {
          const userHistoryKey = `safety_audit_history_${currentUser.email}`;
          localStorage.setItem(userHistoryKey, JSON.stringify(newHistory));
        }

        return newHistory;
      });

      console.log('Scan deleted successfully');
    } catch (error) {
      console.error('Failed to delete scan:', error);
      throw error; // Re-throw to handle in component
    }
  };

  const isAuthPage = location.pathname === '/' || location.pathname === '/register' || location.pathname === '/recovery';

  return (
    <div className="relative min-h-screen bg-background-dark flex flex-col">
      {/* Notifications */}
      <div className="fixed top-4 left-4 right-4 md:top-auto md:left-auto md:bottom-6 md:right-6 z-[100] flex flex-col gap-3 pointer-events-none max-w-sm w-auto mx-auto md:mx-0">
        {notifications.map(n => (
          <div key={n.id} className={`pointer-events-auto flex items-center gap-3 px-6 py-4 rounded-xl shadow-2xl border transition-all duration-300 transform ${
            n.type === 'danger' ? 'bg-red-600 border-red-400 text-white animate-pulse' : 
            n.type === 'warning' ? 'bg-orange-600 border-orange-400 text-white' : 
            'bg-green-600 border-green-500 text-white'
          }`}>
            <span className="material-symbols-outlined">{n.type === 'danger' ? 'emergency' : (n.type === 'warning' ? 'report' : 'verified')}</span>
            <span className="font-black text-xs uppercase tracking-tight">{n.message}</span>
          </div>
        ))}
      </div>

      <div className="flex-1 flex flex-col overflow-hidden pb-20 md:pb-0">
        <Routes>
          <Route path="/" element={<LoginScreen onLogin={handleLogin} />} />
          <Route path="/register" element={<RegisterScreen onRegister={handleLogin} />} />
          <Route path="/recovery" element={<RecoveryScreen />} />
          
          <Route path="/dashboard" element={
            <ProtectedRoute currentUser={currentUser}>
              <DashboardScreen
                user={currentUser!}
                history={history}
                onLogout={handleLogout}
                onNewAnalysis={handleAnalysisComplete}
                onDeleteScan={deleteScan}
              />
            </ProtectedRoute>
          } />

          <Route path="/live" element={
            <ProtectedRoute currentUser={currentUser}>
              <LiveFeedScreen 
                user={currentUser!} 
                onNewAnalysis={handleAnalysisComplete}
              />
            </ProtectedRoute>
          } />
          
          <Route path="/upload" element={
            <ProtectedRoute currentUser={currentUser}>
              <UploadScreen onAnalysisComplete={addManualAnalysis} user={currentUser!} />
            </ProtectedRoute>
          } />
          
          <Route path="/results" element={
            <ProtectedRoute currentUser={currentUser}>
              <ResultsScreen result={currentAnalysis} user={currentUser!} />
            </ProtectedRoute>
          } />
          
          <Route path="/profile" element={
            <ProtectedRoute currentUser={currentUser}>
              <ProfileScreen user={currentUser!} />
            </ProtectedRoute>
          } />
          
          <Route path="/settings" element={
            <ProtectedRoute currentUser={currentUser}>
              <SettingsScreen />
            </ProtectedRoute>
          } />
        </Routes>
      </div>

      {/* Mobile Bottom Navigation */}
      {!isAuthPage && currentUser && (
        <nav className="fixed bottom-0 left-0 right-0 bg-[#0a141a]/90 backdrop-blur-xl border-t border-primary/20 flex justify-around items-center px-4 py-3 md:hidden z-[60] shadow-[0_-10px_30px_rgba(0,0,0,0.5)]">
          <MobileNavLink to="/dashboard" icon="grid_view" label="Stats" active={location.pathname === '/dashboard'} />
          <MobileNavLink to="/live" icon="videocam" label="Live" active={location.pathname === '/live'} />
          <MobileNavLink to="/upload" icon="add_circle" label="Scan" active={location.pathname === '/upload'} />
          <MobileNavLink to="/profile" icon="person" label="Me" active={location.pathname === '/profile'} />
        </nav>
      )}
    </div>
  );
};

const MobileNavLink = ({ to, icon, label, active }: { to: string, icon: string, label: string, active: boolean }) => (
  <Link to={to} className={`flex flex-col items-center gap-1 transition-all ${active ? 'text-primary scale-110' : 'text-slate-500'}`}>
    <span className={`material-symbols-outlined ${active ? 'fill-1' : ''}`}>{icon}</span>
    <span className="text-[10px] font-black uppercase tracking-tighter">{label}</span>
    {active && <div className="w-1 h-1 rounded-full bg-primary absolute -bottom-1"></div>}
  </Link>
);

export default App;
