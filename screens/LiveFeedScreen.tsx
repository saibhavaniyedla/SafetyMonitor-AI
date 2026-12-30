import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { User, AnalysisResult, Detection } from '../types';
import { analyzeLocalPPEImage, getDetectionHealthUrl, PPEStatusMap } from '../localDetectionService';

interface LiveFeedScreenProps {
  user: User;
  onNewAnalysis: (result: AnalysisResult) => void;
}

const LiveFeedScreen: React.FC<LiveFeedScreenProps> = ({ user, onNewAnalysis }) => {
  const navigate = useNavigate();
  const [isLive, setIsLive] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [latestDetections, setLatestDetections] = useState<Detection[]>([]);
  const [ppeStatus, setPpeStatus] = useState<PPEStatusMap | null>(null);
  const [alertActive, setAlertActive] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [message, setMessage] = useState<string>('');
  const [alerts, setAlerts] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analysisInterval = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestInFlight = useRef(false);
  const activeViolation = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);

  const addLog = (msg: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 10));
  };

  const startCamera = async () => {
    setLoading(true);
    setMessage('Connecting to local PPE detector...');
    setAlerts([]);
    addLog('SYSTEM: Connecting to local YOLO detector...');
    try {
      const health = await fetch(getDetectionHealthUrl());
      if (!health.ok) throw new Error('Local detection service is not ready.');

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsLive(true);
      addLog('SYSTEM_READY: Local webcam and YOLO detector active');
      setMessage('Live PPE detection active');
    } catch (err) {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      const detail = err instanceof Error ? err.message : 'Camera permission denied or device not found.';
      addLog(`ERROR: ${detail}`);
      setMessage(detail);
    }
    setLoading(false);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsLive(false);
    if (analysisInterval.current) window.clearInterval(analysisInterval.current);
    analysisInterval.current = null;
    requestInFlight.current = false;
    activeViolation.current = false;
    addLog('SYSTEM_OFFLINE: Local feed stopped');
  };

  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || requestInFlight.current || videoRef.current.readyState < 2) return;

    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetWidth = Math.min(video.videoWidth, 960);
    canvas.width = targetWidth;
    canvas.height = Math.round((video.videoHeight / video.videoWidth) * targetWidth);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const image = canvas.toDataURL('image/jpeg', 0.75);
    requestInFlight.current = true;
    setIsAnalyzing(true);
    setMessage('Running local YOLO inference...');
    try {
      const { result, ppeStatus: nextPpeStatus, inferenceMs } = await analyzeLocalPPEImage(image);
      setLatestDetections(result.detections);
      setPpeStatus(nextPpeStatus);

      const missingItems = Object.entries(nextPpeStatus)
        .filter(([, state]) => state.status === 'missing')
        .map(([item]) => item);
      const hasDanger = missingItems.length > 0;
      setAlertActive(hasDanger);

      if (hasDanger) {
        const readableItems = missingItems.map(item => item.replace(/^\w/, letter => letter.toUpperCase())).join(', ');
        setAlerts([`PPE NOT DETECTED: ${readableItems}`]);
        addLog(`ALERT: Explicit missing-PPE detection - ${readableItems}`);
        if (!activeViolation.current) {
          onNewAnalysis(result);
        }
        if (audioRef.current) {
          audioRef.current.play().catch(() => {});
        }
        activeViolation.current = true;
      } else {
        activeViolation.current = false;
        setAlerts([]);
        addLog('STATUS: No explicit missing-PPE detections');
      }
      setMessage(`Local inference complete · ${inferenceMs} ms`);
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Unable to analyze this frame.';
      addLog(`ERROR: ${detail}`);
      setMessage(detail);
    } finally {
      requestInFlight.current = false;
      setIsAnalyzing(false);
    }
  }, [onNewAnalysis]);

  useEffect(() => {
    if (isLive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(err => {
        const detail = err instanceof Error ? err.message : 'Unable to start webcam playback.';
        addLog(`ERROR: ${detail}`);
        setMessage(detail);
      });
    }
  }, [isLive]);

  useEffect(() => {
    if (isLive) {
      analysisInterval.current = window.setInterval(captureAndAnalyze, 900);
    }
    return () => {
      if (analysisInterval.current) window.clearInterval(analysisInterval.current);
    };
  }, [isLive, captureAndAnalyze]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    if (analysisInterval.current) window.clearInterval(analysisInterval.current);
  }, []);

  const getLabelColor = (label: string) => {
    const l = label.toLowerCase();
    if (l.includes('missing')) return '#ef4444';
    if (l === 'hardhat') return '#f97316';
    if (l === 'vest') return '#eab308';
    if (l === 'gloves') return '#14b8a6';
    return '#22c55e';
  };

  return (
    <div className="flex flex-col h-screen bg-background-dark overflow-hidden font-display">
      <AppHeader user={user} showNav={false} />
      
      <main className="flex-1 relative flex flex-col md:flex-row overflow-hidden">
        {/* Main Feed Container */}
        <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden">
          {!isLive ? (
            <div className="flex flex-col items-center gap-6 z-50 text-center p-8">
               <div className="size-24 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center animate-pulse shadow-neon">
                 <span className="material-symbols-outlined text-4xl text-primary">sensors</span>
               </div>
               <div>
                <h2 className="text-white text-xl font-black uppercase tracking-[0.3em] mb-2">Initialize Vision Uplink</h2>
                <p className="text-slate-500 text-xs font-medium max-w-xs">Webcam frames are analyzed locally by the SafeMonitor YOLO model on this laptop.</p>
               </div>
               <button 
                 onClick={startCamera} 
                 disabled={loading}
                 className="bg-primary text-white px-10 py-4 rounded-xl font-black uppercase tracking-widest shadow-neon-strong hover:scale-105 active:scale-95 transition-all"
               >
                 {loading ? 'Connecting...' : 'Connect to Camera'}
               </button>
               {message && <p role="status" className="text-red-400 text-xs">{message}</p>}
            </div>
          ) : (
            <div className="relative w-full h-full max-w-full max-h-full flex items-center justify-center aspect-video overflow-hidden">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                className={`w-full h-full object-contain transition-all duration-500 ${isAnalyzing ? 'scale-[1.02] blur-[2px] opacity-80' : 'opacity-100'}`} 
              />
              <canvas ref={canvasRef} className="hidden" />
              
              {/* Analysis Overlay */}
              {isAnalyzing && (
                <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[1px] transition-all duration-300">
                  <div className="relative mb-6">
                    <div className="size-20 border-4 border-primary/10 rounded-full"></div>
                    <div className="size-20 border-4 border-primary border-t-transparent rounded-full animate-spin absolute inset-0"></div>
                    <div className="absolute inset-0 flex items-center justify-center">
                       <span className="material-symbols-outlined text-primary text-2xl animate-pulse">psychology</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-center text-center">
                    <span className="text-primary font-black text-xs uppercase tracking-[0.4em] animate-pulse">Running_PPE_Audit</span>
                    <span className="text-[10px] text-slate-400 font-mono mt-2 tracking-tighter uppercase">Local YOLO inference</span>
                  </div>
                </div>
              )}

              {/* HUD / Decoration Overlays */}
              <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
                <div className="scan-line absolute left-0 w-full z-10 opacity-40"></div>
                
                {/* HUD Data Corners */}
                <div className="absolute top-8 left-8 p-4 bg-black/60 backdrop-blur-md border border-primary/20 rounded-lg font-mono text-[9px] text-primary space-y-1.5 shadow-2xl">
                  <div className="flex justify-between gap-4"><span>STATUS:</span> <span className="text-green-400 font-bold">LOCAL</span></div>
                  <div className="flex justify-between gap-4"><span>ENGINE:</span> <span>YOLO_LOCAL</span></div>
                  <div className="flex justify-between gap-4"><span>BUFFER:</span> <span className={isAnalyzing ? 'text-yellow-400' : 'text-primary'}>{isAnalyzing ? 'PROCESSING' : 'READY'}</span></div>
                </div>

                <div className="absolute bottom-8 right-8 p-3 bg-black/60 border border-primary/10 rounded-lg font-mono text-[8px] text-slate-500 flex flex-col items-end gap-1">
                  <div>SITE_REF: {user.role.toUpperCase()}_ADMIN_01</div>
                  <div>DEVICE_ID: CAM_SITE_SECURE_77X</div>
                </div>

                {alertActive && !isAnalyzing && (
                  <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-red-600 px-8 py-3 rounded-xl text-white font-black text-sm shadow-neon-strong animate-bounce flex items-center gap-3 border-2 border-red-400/50">
                    <span className="material-symbols-outlined font-bold">report</span> 
                    <span>EXPLICIT_MISSING_PPE_DETECTED</span>
                  </div>
                )}
              </div>

              {/* DETECTION OVERLAYS */}
              <div className="absolute inset-0 z-20 pointer-events-none">
                {latestDetections.map((d, i) => {
                  const color = getLabelColor(d.label);
                  const isHighRisk = color === '#ef4444';
                  return (
                    <div 
                      key={i} 
                      className={`absolute border-2 transition-all duration-300 ${isHighRisk ? 'animate-pulse' : ''}`}
                      style={{
                        top: `${d.box.ymin / 10}%`,
                        left: `${d.box.xmin / 10}%`,
                        width: `${(d.box.xmax - d.box.xmin) / 10}%`,
                        height: `${(d.box.ymax - d.box.ymin) / 10}%`,
                        borderColor: color,
                        backgroundColor: isHighRisk ? 'rgba(239, 68, 68, 0.1)' : 'rgba(34, 197, 94, 0.05)',
                        boxShadow: isHighRisk ? `0 0 15px ${color}44` : 'none'
                      }}
                    >
                      <div 
                        className="absolute -top-6 left-0 px-2 py-0.5 whitespace-nowrap uppercase font-black text-[9px] text-white flex items-center gap-1.5 shadow-xl rounded-sm"
                        style={{ backgroundColor: color }}
                      >
                        <span className="material-symbols-outlined text-[10px]">
                          {isHighRisk ? 'warning' : 'verified'}
                        </span>
                        {d.label} {(d.confidence * 100).toFixed(0)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Side Control Panel */}
        <div className="w-full md:w-80 bg-surface-dark border-l border-border-dark flex flex-col p-6 shadow-2xl z-50">
          <div className="flex-1 overflow-hidden flex flex-col">
            <h3 className="text-white font-black text-[10px] uppercase tracking-widest mb-4 flex items-center gap-2 border-b border-border-dark pb-4">
              <span className="material-symbols-outlined text-primary text-sm">terminal</span> Mission_Control_Log
            </h3>
            <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar font-mono text-[9px] pr-2">
              {logs.length === 0 ? (
                <div className="text-slate-700 italic py-4">Awaiting system initialization...</div>
              ) : logs.map((log, i) => (
                <div key={i} className={`py-1 border-b border-white/5 ${log.includes('ALERT') ? 'text-red-500 font-black animate-pulse' : 'text-slate-500'}`}>
                  {log}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 space-y-3">
            <section aria-label="PPE status" className="rounded-xl border border-border-dark bg-background-dark p-4">
              <h4 className="text-slate-400 font-black text-[9px] uppercase tracking-widest mb-3">PPE Status</h4>
              <div className="space-y-2">
                {(['boots', 'gloves', 'hardhat', 'vest'] as const).map(item => {
                  const status = ppeStatus?.[item].status || 'not_confirmed';
                  const statusStyle = status === 'missing' ? 'text-red-400' : status === 'worn' ? 'text-green-400' : 'text-slate-500';
                  return (
                    <div key={item} className="flex justify-between gap-2 text-[10px] font-mono uppercase">
                      <span className="text-slate-400">{item}</span>
                      <span className={statusStyle}>{status.replace('_', ' ')}</span>
                    </div>
                  );
                })}
              </div>
            </section>
            <button 
              onClick={() => navigate('/dashboard')} 
              className="w-full py-4 rounded-xl bg-background-dark border border-border-dark text-slate-500 font-black text-xs uppercase tracking-widest hover:text-white hover:bg-white/5 transition-all"
            >
              Exit Terminal
            </button>
            {isLive && (
              <button 
                onClick={stopCamera} 
                className="w-full py-4 rounded-xl bg-red-600/10 border border-red-600/20 text-red-500 font-black text-xs uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all shadow-glow"
              >
                Kill Uplink
              </button>
            )}
          </div>
        </div>
      </main>

      {/* Optional sound alert (small beep). Replace src with your sound file if desired */}
      <audio ref={audioRef} src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=" />
    </div>
  );
};

export default LiveFeedScreen;
