import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { AnalysisResult, User, Detection } from '../types';

interface ResultsScreenProps {
  result: AnalysisResult | null;
  user: User;
}

const ResultsScreen: React.FC<ResultsScreenProps> = ({ result, user }) => {
  const navigate = useNavigate();
  const [downloading, setDownloading] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isViolation = result ? (result.summary.violationsCount > 0 || result.summary.hazardCount > 0 || result.summary.vulnerableCount > 0) : false;

  useEffect(() => {
    if (showHeatmap && canvasRef.current && result) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const img = new Image();
      img.src = result.imageUrl;
      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw Heat blobs for risks
        result.detections.forEach(d => {
          const isHighRisk = !d.compliant || d.label.includes('Missing') || ['Hole', 'Danger Zone', 'Vulnerable Person'].includes(d.label);

          if (isHighRisk) {
            const x = ((d.box.xmin + d.box.xmax) / 2000) * canvas.width;
            const y = ((d.box.ymin + d.box.ymax) / 2000) * canvas.height;
            const w = ((d.box.xmax - d.box.xmin) / 1000) * canvas.width;
            const h = ((d.box.ymax - d.box.ymin) / 1000) * canvas.height;
            const radius = Math.max(w, h) * 1.5;

            const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
            const intensity = d.severity === 'high' ? 0.8 : (d.severity === 'medium' ? 0.5 : 0.3);

            // Color heat: red for restricted/hazards, orange for missing PPE
            const isHazard = ['Hole', 'Danger Zone', 'Vulnerable Person'].includes(d.label);
            const color = isHazard ? `255, 60, 60` : `255, 160, 0`;

            gradient.addColorStop(0, `rgba(${color}, ${intensity})`);
            gradient.addColorStop(0.4, `rgba(${color}, ${intensity * 0.4})`);
            gradient.addColorStop(1, `rgba(${color}, 0)`);

            ctx.fillStyle = gradient;
            ctx.globalCompositeOperation = 'screen';
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      };
    }
  }, [showHeatmap, result]);

  if (!result) {
    return (
      <div className="min-h-screen bg-background-dark flex flex-col items-center justify-center">
        <p className="text-white text-xl mb-4">No analysis selected.</p>
        <Link to="/upload" className="text-primary font-bold hover:underline">Start a new scan</Link>
      </div>
    );
  }

  const handleDownloadReport = () => {
    setDownloading(true);
    const reportDate = new Date(result.timestamp).toLocaleString();
    const fileName = `Safety_Report_${result.id}.txt`;
    
    let content = `INDUSTRIAL SAFETY AUDIT REPORT\n`;
    content += `==================================\n`;
    content += `ID: ${result.id}\nDate: ${reportDate}\nOfficer: ${user.name}\n`;
    content += `OVERALL STATUS: ${isViolation ? 'DANGER / VIOLATION DETECTED' : 'SITE SECURE'}\n\n`;
    content += `COMPLIANCE SUMMARY:\n`;
    content += `- Helmets: ${result.summary.helmetCompliant ? 'OK' : 'FAIL'}\n`;
    content += `- Gloves: ${result.summary.glovesCompliant ? 'OK' : 'FAIL'}\n`;
    content += `- Vests: ${result.summary.vestCompliant ? 'OK' : 'FAIL'}\n`;
    content += `- Structural Hazards: ${result.summary.hazardCount}\n`;
    content += `- Restricted Access Personnel: ${result.summary.vulnerableCount}\n\n`;
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setTimeout(() => setDownloading(false), 1000);
  };

  return (
    <div className="flex flex-col min-h-screen bg-background-dark">
      <AppHeader user={user} />
      
      {isViolation && (
        <div className="w-full bg-red-600/90 text-white py-2 px-4 flex items-center justify-center gap-2 animate-pulse-red z-40 sticky top-[60px]">
          <span className="material-symbols-outlined font-bold">warning_amber</span>
          <span className="font-bold tracking-widest uppercase text-xs">Security Alert - Critical Risk Areas Identified</span>
        </div>
      )}

      <main className="flex-1 max-w-[1400px] mx-auto px-4 md:px-8 py-6 w-full">
        <div className="flex justify-between items-center mb-6">
          <div className="flex flex-col gap-1">
             <h1 className="text-white text-3xl font-black tracking-tighter">Audit Review</h1>
             <p className="text-text-secondary text-xs uppercase tracking-widest font-bold">Log ID: #{result.id.split('-')[1].slice(-5)}</p>
          </div>
          <div className="flex gap-3">
             <button 
               onClick={() => setShowHeatmap(!showHeatmap)}
               className={`flex items-center gap-2 px-4 py-2 rounded-lg font-black text-xs uppercase tracking-widest transition-all ${showHeatmap ? 'bg-primary text-white shadow-neon' : 'bg-surface-dark border border-border-dark text-slate-400'}`}
             >
               <span className="material-symbols-outlined text-lg">local_fire_department</span> Risk Heatmap
             </button>
             <button 
               onClick={handleDownloadReport} 
               disabled={downloading}
               className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-dark border border-border-dark text-white font-black text-xs uppercase tracking-widest hover:bg-border-dark disabled:opacity-50"
             >
               <span className="material-symbols-outlined text-lg">description</span> {downloading ? 'Exporting...' : 'Export Log'}
             </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div ref={containerRef} className={`relative w-full rounded-xl overflow-hidden bg-black border-2 transition-all duration-500 ${isViolation ? 'border-red-500/50 shadow-glow' : 'border-border-dark'}`}>
              <div className="w-full relative">
                <img alt="Audit" className="w-full h-auto block" src={result.imageUrl} />
                
                {showHeatmap && (
                  <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none opacity-80 mix-blend-plus-lighter" />
                )}

                {!showHeatmap && result.detections.map((d, idx) => {
                  const isHazard = ['Hole', 'Danger Zone'].includes(d.label);
                  const isVulnerable = d.label === 'Vulnerable Person';
                  const isSafe = d.compliant && !isHazard && !isVulnerable;
                  const color = d.compliant ? '#22c55e' : (isVulnerable || d.label.includes('Danger') || isHazard ? '#ef4444' : '#f97316');
                  
                  return (
                    <div 
                      key={idx}
                      className={`absolute border-2 ${!d.compliant ? 'animate-pulse' : ''}`}
                      style={{
                        top: `${d.box.ymin / 10}%`,
                        left: `${d.box.xmin / 10}%`,
                        width: `${(d.box.xmax - d.box.xmin) / 10}%`,
                        height: `${(d.box.ymax - d.box.ymin) / 10}%`,
                        borderColor: color,
                        backgroundColor: `${color}1A`,
                        borderStyle: 'solid'
                      }}
                    >
                      <div 
                        className="absolute -top-7 left-0 px-2 py-0.5 rounded shadow-lg whitespace-nowrap uppercase tracking-tighter text-[10px] font-black flex items-center gap-1"
                        style={{ backgroundColor: color, color: '#fff' }}
                      >
                        <span className="material-symbols-outlined text-[12px]">
                          {d.compliant ? 'check_circle' : (isVulnerable ? 'person_off' : 'warning')}
                        </span>
                        {isVulnerable ? 'Unauthorized: Child/Elderly' : d.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-surface-dark rounded-xl border border-border-dark p-6 flex flex-col gap-6 shadow-xl h-fit">
              <h2 className="text-white font-black text-sm uppercase tracking-widest flex items-center gap-2 border-b border-border-dark pb-4">
                <span className="material-symbols-outlined text-primary">analytics</span> Security Metrics
              </h2>

              <div className="space-y-6">
                <ComplianceItem label="Hard Hat Compliance" ok={result.summary.helmetCompliant} status={result.ppeStatus?.hardhat} icon="engineering" />
                <ComplianceItem label="Safety Glove Usage" ok={result.summary.glovesCompliant} status={result.ppeStatus?.gloves} icon="pan_tool" />
                <ComplianceItem label="Visibility Vest Policy" ok={result.summary.vestCompliant} status={result.ppeStatus?.vest} icon="apparel" />
                {result.ppeStatus && (
                  <ComplianceItem label="Safety Boots" ok={result.summary.bootsCompliant ?? true} status={result.ppeStatus.boots} icon="steps" />
                )}
                
                <hr className="border-border-dark/50" />
                
                <div className="flex justify-between items-center px-2 py-1">
                   <span className="text-xs text-slate-400 font-bold uppercase tracking-widest">Floor Hazards</span>
                   <span className={`text-lg font-black ${result.summary.hazardCount === 0 ? 'text-slate-500' : 'text-red-500'}`}>
                     {result.summary.hazardCount} Found
                   </span>
                </div>

                {result.summary.vulnerableCount > 0 && (
                  <div className="flex justify-between items-center px-2 py-1 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                    <span className="text-xs text-red-400 font-bold uppercase tracking-widest">Restricted Entry</span>
                    <span className="text-lg font-black text-red-500">
                      {result.summary.vulnerableCount} (Minor/Elderly)
                    </span>
                  </div>
                )}
              </div>

              {isViolation && (
                <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-red-500 shrink-0">emergency</span>
                    <p className="text-[11px] text-red-200 leading-relaxed font-bold uppercase">
                      Site supervisors alerted. Heatmap indicates risk accumulation in active zones.
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-6">
                 <button onClick={() => navigate('/upload')} className="w-full h-12 rounded-lg bg-primary text-white font-black text-xs uppercase tracking-widest shadow-neon hover:bg-primary-dark transition-all">
                   Run Next Analysis
                 </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

const ComplianceItem = ({ label, ok, status, icon }: { label: string, ok: boolean, status?: 'worn' | 'missing' | 'not_confirmed', icon: string }) => {
  const confirmedOk = status ? status === 'worn' : ok;
  const neutral = status === 'not_confirmed';
  return <div className="flex flex-col gap-2">
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-3">
        <div className={`size-10 rounded-lg border flex items-center justify-center ${neutral ? 'bg-slate-500/10 border-slate-500/30 text-slate-400' : confirmedOk ? 'bg-green-500/10 border-green-500/30 text-green-500' : 'bg-red-500/10 border-red-500/30 text-red-500'}`}>
          <span className="material-symbols-outlined text-xl">{icon}</span>
        </div>
        <div>
          <p className="text-white font-black text-xs uppercase">{label}</p>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${neutral ? 'text-slate-400' : confirmedOk ? 'text-green-500' : 'text-red-500'}`}>
            {neutral ? 'Not confirmed' : confirmedOk ? 'Secure' : 'Alert'}
          </p>
        </div>
      </div>
      <span className={`material-symbols-outlined ${neutral ? 'text-slate-400' : confirmedOk ? 'text-green-500' : 'text-red-500 animate-pulse'}`}>
        {neutral ? 'help' : confirmedOk ? 'verified' : 'report'}
      </span>
    </div>
    <div className="w-full bg-background-dark h-1.5 rounded-full overflow-hidden p-[1px]">
       <div className={`h-full rounded-full transition-all duration-1000 ${neutral ? 'bg-slate-500' : confirmedOk ? 'bg-green-500' : 'bg-red-500'}`} style={{ width: neutral ? '50%' : confirmedOk ? '100%' : '20%' }}></div>
    </div>
  </div>
};

export default ResultsScreen;