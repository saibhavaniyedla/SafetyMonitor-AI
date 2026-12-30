import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import AppHeader from '../components/AppHeader';
import { User } from '../types';

interface ProfileScreenProps {
  user: User;
}

const ProfileScreen: React.FC<ProfileScreenProps> = ({ user }) => {
  const navigate = useNavigate();
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');

  const handlePasswordReset = async (e: React.FormEvent) => {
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

      setSuccess('Password changed successfully! Logging out...');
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

  const handleDownloadJSON = async () => {
    if (!selectedDate) {
      alert('Please select a date.');
      return;
    }

    try {
      console.log('Downloading report for date:', selectedDate, 'for user:', user.email);
      const response = await axios.get(`/api/scans/${selectedDate}/download-json`, {
        params: { officerId: user.email },
        responseType: 'blob',
      });
      console.log('Response received:', response);
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Daily_Scan_Report_${selectedDate}.json`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (error) {
      console.error('Error downloading JSON report:', error);
      if (error.response) {
        console.error('Response status:', error.response.status);
        console.error('Response data:', error.response.data);
      } else if (error.request) {
        console.error('No response received:', error.request);
      } else {
        console.error('Error message:', error.message);
      }
      alert('Failed to download the JSON report. Check console for details.');
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background-dark font-display">
      <AppHeader user={user} />
      <main className="flex-1 max-w-[1280px] w-full mx-auto py-8 px-4 md:px-8">
        <div className="w-full flex flex-wrap justify-between items-end gap-4 mb-8 border-b border-border-dark pb-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-white text-4xl font-black">Officer Profile</h1>
            <p className="text-text-secondary text-base">Security clearance and credential management</p>
          </div>
        </div>

        <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="bg-surface-dark rounded-xl p-6 border border-border-dark shadow-lg">
              <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
                <div 
                  className="bg-center bg-no-repeat bg-cover rounded-full size-32 border-4 border-background-dark shadow-xl" 
                  style={{backgroundImage: `url("${user.avatar}")`}}
                ></div>
                <div className="flex flex-col flex-1 text-center sm:text-left pt-2 gap-1">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-center sm:justify-start">
                    <h2 className="text-white text-2xl font-bold">{user.name}</h2>
                    <span className="bg-primary/20 text-primary text-xs font-bold px-2 py-1 rounded border border-primary/20 w-fit mx-auto sm:mx-0 uppercase tracking-widest">
                      {user.role}
                    </span>
                  </div>
                  <p className="text-text-secondary text-base">Industrial Safety Operations Manager</p>
                </div>
              </div>
            </div>

            <div className="bg-surface-dark rounded-xl border border-border-dark p-6">
              <h3 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
                <span className="material-symbols-outlined text-primary">badge</span> Credentials
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium text-text-secondary">Official Name</span>
                  <div className="w-full bg-background-dark border border-border-dark rounded-lg px-4 py-3 text-white opacity-80">{user.name}</div>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium text-text-secondary">Security Level</span>
                  <div className="w-full bg-background-dark border border-border-dark rounded-lg px-4 py-3 text-white opacity-80">Level 4 - Admin</div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="bg-surface-dark rounded-xl border border-border-dark p-6">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">lock</span> Account Security
              </h3>
              <div className="flex justify-between items-center py-3 border-b border-border-dark/50">
                <div>
                  <p className="text-sm font-medium text-white">2FA Authentication</p>
                  <p className="text-xs text-text-secondary">Currently Enabled</p>
                </div>
                <span className="text-success material-symbols-outlined">check_circle</span>
              </div>
              <div className="flex justify-between items-center py-3">
                <div>
                  <p className="text-sm font-medium text-white">Password</p>
                  <p className="text-xs text-text-secondary">Last changed 42 days ago</p>
                </div>
                <button
                  onClick={() => setShowPasswordModal(true)}
                  className="text-sm font-bold text-primary hover:underline transition-colors"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Report Download Section */}
            <div className="bg-surface-dark rounded-xl border border-border-dark p-6">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">file_download</span> Daily Report
              </h3>
              <div className="flex flex-col gap-4">
                <label htmlFor="report-date" className="text-sm font-medium text-slate-200">
                  Select Date:
                </label>
                <input
                  type="date"
                  id="report-date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full rounded-lg border border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
                <button
                  onClick={handleDownloadJSON}
                  className="w-full px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-white font-bold shadow-neon transition-all flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined">download</span>
                  Download Report
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Password Reset Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-surface-dark border border-border-dark rounded-xl p-8 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <span className="material-symbols-outlined">lock_reset</span> Change Password
              </h2>
              <button
                onClick={() => {
                  setShowPasswordModal(false);
                  setError('');
                  setSuccess('');
                  setOldPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                }}
                className="text-slate-500 hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-4 py-3 text-sm text-red-400 flex items-center gap-2 mb-4">
                <span className="material-symbols-outlined text-lg">error</span>
                {error}
              </div>
            )}

            {success && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg px-4 py-3 text-sm text-green-400 flex items-center gap-2 mb-4">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                {success}
              </div>
            )}

            <form onSubmit={handlePasswordReset} className="space-y-4">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-200">Current Password</label>
                <input
                  type="password"
                  placeholder="Enter your current password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-lg border border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-200">New Password</label>
                <input
                  type="password"
                  placeholder="Enter new password (min 6 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-lg border border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-slate-200">Confirm New Password</label>
                <input
                  type="password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-lg border border-border-dark bg-background-dark/50 text-white p-3 focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordModal(false);
                    setError('');
                    setSuccess('');
                    setOldPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                  disabled={loading}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-border-dark text-white font-bold hover:bg-border-dark transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-white font-bold shadow-neon transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="material-symbols-outlined animate-spin">refresh</span>
                      Updating...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined">lock</span>
                      Update Password
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileScreen;
