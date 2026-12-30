
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { User, AnalysisResult, Detection } from '../types';
import { analyzeSafetyCompliance } from '../geminiService';

interface DashboardScreenProps {
  user: User;
  history: AnalysisResult[];
  onLogout: () => void;
  onNewAnalysis: (result: AnalysisResult) => void;
}

const SIREN_URL = 'https://actions.google.com/sounds/v1/alarms/emergency_siren.ogg';

const DashboardScreen: React.FC<DashboardScreenProps> = ({ user, history, onLogout, onNewAnalysis }) => {
  const [isLive, setIsLive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [latestDetections, setLatestDetections] = useState<Detection[]>([]);
  const [alertActive, setAlertActive] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sirenRef = useRef<HTMLAudioElement>(null);
  const analysisInterval = useRef<number | null>(null);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsLive(true);
      }
    } catch (err) {
      console.error("Camera access error:", err);
      alert("Unable to access camera. Please ensure permissions are granted.");
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsLive(false);
    if (analysisInterval.current) {
      window.clearInterval(analysisInterval.current);
    }
    setLatestDetections([]);
    setAlertActive(false);
  };

  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isAnalyzing) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw current frame to canvas for analysis
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    const base64Image = canvas.toDataURL('image/jpeg', 0.7);
    
    setIsAnalyzing(true);
    try {
      const result = await analyzeSafetyCompliance(base64Image);
      setLatestDetections(result.detections);
      
      const hasDanger = result.summary.violationsCount > 0 || result.summary.hazardCount > 0 || result.summary.vulnerableCount > 0;
      setAlertActive(hasDanger);
      
      if (hasDanger) {
        onNewAnalysis(result);
        if (sirenRef.current) {
          sirenRef.current.play().catch(e => console.log("Audio play blocked", e));
        }
      } else {
        if (sirenRef.current) {
          sirenRef.current.pause();
          sirenRef.current.currentTime = 0;
        }
      }
    } catch (err) {
      console.error("Auto analysis failed:", err);
    } finally {
      setIsAnalyzing(false);
    }
  }, [isAnalyzing, onNewAnalysis]);

  useEffect(() => {
    if (isLive) {
      analysisInterval.current = window.setInterval(captureAndAnalyze, 5000);
    } else {
      if (analysisInterval.current) window.clearInterval(analysisInterval.current);
    }
    return () => {
      if (analysisInterval.current) window.clearInterval(analysisInterval.current);
    };
  }, [isLive, captureAndAnalyze]);

  const totalScans = history.length;
  const violations = history.reduce((acc, curr) => acc + (curr && curr.summary ? curr.summary.violationsCount : 0), 0);
  const complianceRate = totalScans > 0 
    ? Math.round(((totalScans - history.filter(h => h && h.summary && (h.summary.violationsCount > 0 || h.summary.hazardCount > 0)).length) / totalScans) * 100) 
    : 100;

  return (
    <div className="flex flex-col min-h-screen bg-background-dark">
      <AppHeader user={user} showNav={false} />
      <audio ref={sirenRef} src={SIREN_URL} loop />
      
      <div className="flex flex-1 overflow-hidden">
        <aside className="w-64 flex-shrink-0 flex flex-col bg-surface-dark border-r border-border-dark h-full hidden md:flex pt-6">
          <nav className="flex-1 px-4 space-y-2 overflow-y-auto">
            <Link to="/dashboard" className="flex items-center gap-3 px-4 py-3 rounded-lg bg-primary/10 border border-primary/30 text-white group shadow-neon">
              <span className="material-symbols-outlined text-primary">dashboard</span>
              <span className="font-medium">Live Feed</span>
            </Link>
            <Link to="/upload" className="flex items-center gap-3 px-4 py-3 rounded-lg text-text-secondary hover:bg-background-dark hover:text-white transition-all">
              <span className="material-symbols-outlined">cloud_upload</span>
              <span className="font-medium">Manual Scan</span>
            </Link>
            <Link to="/profile" className="flex items-center gap-3 px-4 py-3 rounded-lg text-text-secondary hover:bg-background-dark hover:text-white transition-all">
              <span className="material-symbols-outlined">person</span>
              <span className="font-medium">Profile</span>
            </Link>
            <button 
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-text-secondary hover:bg-red-500/10 hover:text-red-400 transition-all mt-auto mb-4"
            >
              <span className="material-symbols-outlined">logout</span>
              <span className="font-medium">Logout</span>
            </button>
          </nav>
        </aside>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-3xl font-bold text-white flex items-center gap-3">
                  Live Monitoring 
                  {isLive && <span className="flex size-3 bg-red-500 rounded-full animate-pulse shadow-[0_0_10px_#ef4444]"></span>}
                </h2>
                <p className="text-text-secondary">AI-enhanced real-time industrial surveillance</p>
              </div>
              <div className="flex gap-3">
                {!isLive ? (
                  <button onClick={startCamera} className="bg-primary hover:bg-primary-dark text-white px-6 py-2.5 rounded-lg font-bold shadow-neon flex items-center gap-2">
                    <span className="material-symbols-outlined">videocam</span> Initialize Feed
                  </button>
                ) : (
                  <button onClick={stopCamera} className="bg-red-500/20 text-red-400 border border-red-500/30 px-6 py-2.5 rounded-lg font-bold flex items-center gap-2">
                    <span className="material-symbols-outlined">videocam_off</span> Terminate Feed
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              <div className="lg:col-span-3 bg-black rounded-2xl border border-border-dark overflow-hidden relative min-h-[500px] shadow-2xl flex items-center justify-center">
                {!isLive ? (
                  <div className="flex flex-col items-center gap-4 text-center p-12">
                    <span className="material-symbols-outlined text-6xl text-slate-700">sensors_off</span>
                    <h3 className="text-xl font-bold text-slate-500 uppercase tracking-widest">Feed Offline</h3>
                    <p className="text-slate-600 max-w-xs">Start the camera module to begin real-time safety analysis and hazard detection.</p>
                  </div>
                ) : (
                  <>
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                    <canvas ref={canvasRef} className="hidden" />
                    
                    {/* Visual Scan UI Overlay */}
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute top-0 left-0 w-full h-full border-[20px] border-black/20"></div>
                      <div className="absolute top-10 left-10 text-primary flex flex-col gap-1 font-mono text-[10px]">
                        <div>LAT: 34.0522° N</div>
                        <div>LONG: 118.2437° W</div>
                        <div>AZIMUTH: 184.2°</div>
                        <div className="mt-2 text-white font-bold">FRAME_PROC: {isAnalyzing ? 'ACTIVE' : 'IDLE'}</div>
                      </div>
                      <div className="scan-line absolute left-0 w-full z-20"></div>
                    </div>

                    {/* Detection Overlays */}
                    {latestDetections.map((d, i) => {
                      const color = d.compliant ? '#22c55e' : (d.label === 'Vulnerable Person' || d.label.includes('Danger') ? '#ef4444' : '#f97316');
                      return (
                        <div key={i} className="absolute border-2 pointer-events-none" style={{
                          top: `${d.box.ymin / 10}%`,
                          left: `${d.box.xmin / 10}%`,
                          width: `${(d.box.xmax - d.box.xmin) / 10}%`,
                          height: `${(d.box.ymax - d.box.ymin) / 10}%`,
                          borderColor: color,
                          backgroundColor: `${color}1A`
                        }}>
                          <span className="absolute -top-6 left-0 px-2 py-0.5 text-[9px] font-black text-white uppercase whitespace-nowrap" style={{ backgroundColor: color }}>
                            {d.label} {(d.confidence * 100).toFixed(0)}%
                          </span>
                        </div>
                      );
                    })}

                    {alertActive && (
                      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-red-600 text-white px-8 py-3 rounded-full font-black uppercase tracking-widest animate-bounce shadow-[0_0_30px_#ef4444] z-30 flex items-center gap-3">
                        <span className="material-symbols-outlined">emergency</span>
                        CRITICAL SAFETY ALERT
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="lg:col-span-1 flex flex-col gap-6">
                <div className="bg-surface-dark border border-border-dark rounded-2xl p-6 shadow-xl">
                  <h3 className="text-white font-bold mb-4 uppercase text-xs tracking-widest flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-sm">bar_chart</span> Live Metrics
                  </h3>
                  <div className="space-y-4">
                    <Metric label="Compliance" value={complianceRate + "%"} color="text-green-500" />
                    <Metric label="Current Risk" value={alertActive ? "HIGH" : "LOW"} color={alertActive ? "text-red-500" : "text-green-500"} />
                    <Metric label="Active Violations" value={violations.toString()} color="text-red-400" />
                  </div>
                </div>

                <div className="bg-surface-dark border border-border-dark rounded-2xl p-6 flex-1 shadow-xl overflow-hidden flex flex-col">
                  <h3 className="text-white font-bold mb-4 uppercase text-xs tracking-widest flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-sm">history</span> Incident Log
                  </h3>
                  <div className="flex-1 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                    {history.length > 0 ? history.slice(0, 10).map((h, i) => (
                      <div key={i} className="bg-background-dark/50 p-3 rounded-lg border border-border-dark text-[11px]">
                        <div className="flex justify-between font-bold text-white mb-1">
                          <span>#{h.id.split('-')[1].slice(-4)}</span>
                          <span className={h.summary.violationsCount > 0 ? 'text-red-400' : 'text-green-400'}>
                            {h.summary.violationsCount > 0 ? 'BREACH' : 'CLEARED'}
                          </span>
                        </div>
                        <div className="text-slate-500">{new Date(h.timestamp).toLocaleTimeString()}</div>
                      </div>
                    )) : (
                      <div className="text-center py-10 opacity-30 text-xs italic">No incidents recorded</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

const Metric = ({ label, value, color }: { label: string, value: string, color: string }) => (
  <div className="flex flex-col">
    <span className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">{label}</span>
    <span className={`text-2xl font-black ${color}`}>{value}</span>
  </div>
);

export default DashboardScreen;
