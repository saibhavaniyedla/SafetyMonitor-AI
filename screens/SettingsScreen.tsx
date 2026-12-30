
import React, { useState, useEffect } from 'react';
import AppHeader from '../components/AppHeader';

const SettingsScreen: React.FC = () => {
  const [sound, setSound] = useState(localStorage.getItem('safety_alert_sound') || 'siren');
  const [audioEnabled, setAudioEnabled] = useState(localStorage.getItem('safety_audio_enabled') !== 'false');
  const [sensitivity, setSensitivity] = useState(parseInt(localStorage.getItem('safety_sensitivity') || '85'));

  const handleSave = () => {
    localStorage.setItem('safety_alert_sound', sound);
    localStorage.setItem('safety_audio_enabled', audioEnabled.toString());
    localStorage.setItem('safety_sensitivity', sensitivity.toString());
    alert("System configurations applied successfully.");
  };

  return (
    <div className="flex flex-col min-h-screen bg-background-dark font-display">
      <AppHeader />
      <main className="flex-1 max-w-[800px] w-full mx-auto py-8 px-4">
        <div className="flex flex-col gap-2 mb-8">
          <h1 className="text-3xl md:text-4xl font-black text-white uppercase tracking-tight">System Configuration</h1>
          <p className="text-text-secondary text-base">Adjust detection parameters and emergency protocols.</p>
        </div>

        <div className="flex flex-col gap-6">
          {/* Audio Settings */}
          <section className="p-8 rounded-3xl bg-surface-dark border border-border-dark shadow-xl">
            <div className="flex items-center gap-3 mb-8 border-b border-border-dark pb-4">
              <span className="material-symbols-outlined text-primary">campaign</span>
              <h2 className="text-lg font-bold text-white uppercase tracking-widest">Alert Protocols</h2>
            </div>

            <div className="space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-white font-bold">Audio Alerts</p>
                  <p className="text-xs text-text-secondary">Enable audible alarms for safety breaches.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer" 
                    checked={audioEnabled}
                    onChange={(e) => setAudioEnabled(e.target.checked)}
                  />
                  <div className="w-14 h-7 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              <div className={`space-y-4 transition-opacity duration-300 ${audioEnabled ? 'opacity-100' : 'opacity-30 pointer-events-none'}`}>
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Alarm Sound Selection</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SoundOption id="siren" label="Industrial Siren" active={sound === 'siren'} onClick={setSound} icon="emergency" />
                  <SoundOption id="beep" label="Pulse Beep" active={sound === 'beep'} onClick={setSound} icon="notifications_active" />
                  <SoundOption id="alarm" label="Digital Alarm" active={sound === 'alarm'} onClick={setSound} icon="alarm" />
                </div>
              </div>
            </div>
          </section>

          {/* AI Settings */}
          <section className="p-8 rounded-3xl bg-surface-dark border border-border-dark shadow-xl">
            <div className="flex items-center gap-3 mb-8 border-b border-border-dark pb-4">
              <span className="material-symbols-outlined text-primary">psychology</span>
              <h2 className="text-lg font-bold text-white uppercase tracking-widest">AI Vision Engine</h2>
            </div>

            <div className="space-y-6">
              <div className="flex flex-col gap-4">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-400 font-bold uppercase">Confidence Threshold</span>
                  <span className="font-black text-primary">{sensitivity}%</span>
                </div>
                <input 
                  type="range" 
                  className="w-full h-2 bg-background-dark rounded-lg appearance-none cursor-pointer accent-primary" 
                  min="50" max="99" 
                  value={sensitivity}
                  onChange={(e) => setSensitivity(parseInt(e.target.value))}
                />
                <p className="text-[10px] text-slate-500 italic">Lower values increase detection rate but may cause false positives.</p>
              </div>
            </div>
          </section>
        </div>

        <div className="flex justify-end pt-8 pb-12">
          <button 
            onClick={handleSave}
            className="px-10 py-4 rounded-xl bg-primary text-white font-black uppercase tracking-widest shadow-neon hover:bg-primary-dark transition-all transform hover:scale-105"
          >
            Deploy Configurations
          </button>
        </div>
      </main>
    </div>
  );
};

const SoundOption = ({ id, label, active, onClick, icon }: any) => (
  <button 
    onClick={() => onClick(id)}
    className={`flex items-center gap-3 p-4 rounded-xl border transition-all ${active ? 'bg-primary/10 border-primary text-primary' : 'bg-background-dark border-border-dark text-slate-500 hover:border-slate-600'}`}
  >
    <span className="material-symbols-outlined">{icon}</span>
    <span className="text-xs font-bold uppercase">{label}</span>
  </button>
);

export default SettingsScreen;
