import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, AnalysisResult } from '../types';
import SafetyBarChart from '../components/SafetyBarChart';
import PPEBarChart from '../components/PPEBarChart';

interface DashboardScreenProps {
  user: User;
  history: AnalysisResult[];
  onLogout: () => void;
  onNewAnalysis: (result: AnalysisResult) => void;
  onDeleteScan: (scanId: string) => Promise<void>;
}

const DashboardScreen: React.FC<DashboardScreenProps> = ({ user, history, onLogout, onNewAnalysis, onDeleteScan }) => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [detectionData, setDetectionData] = useState<any>(null); // State for PPE detection data
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [scanToDelete, setScanToDelete] = useState<{id: string, onDelete: () => void} | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const totalScans = history.length;
  const helmetViolations = history.filter(h => h && h.summary && !h.summary.helmetCompliant).length;
  const gloveViolations = history.filter(h => h && h.summary && !h.summary.glovesCompliant).length;
  const vestViolations = history.filter(h => h && h.summary && !h.summary.vestCompliant).length;

  const unsafeScansCount = history.filter(h => 
    h && h.summary && (h.summary.violationsCount > 0 || h.summary.hazardCount > 0 || h.summary.vulnerableCount > 0)
  ).length;
  const safeScansCount = totalScans - unsafeScansCount;
  const safetyScore = totalScans > 0 ? Math.round((safeScansCount / totalScans) * 100) : 100;

  // Export only scans from the selected date
  const [selectedDate, setSelectedDate] = useState<string>("");

  const handleExportAuditLogs = () => {
    if (history.length === 0) return;
    let filtered = history;
    if (selectedDate) {
      // selectedDate is in yyyy-mm-dd format
      filtered = history.filter(item => {
        if (!item.timestamp) return false;
        const itemDate = new Date(item.timestamp);
        // Format as yyyy-mm-dd
        const itemDateStr = itemDate.toISOString().slice(0, 10);
        return itemDateStr === selectedDate;
      });
    }
    if (filtered.length === 0) {
      alert("No scans found for the selected date.");
      return;
    }
    const dataStr = JSON.stringify(filtered, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const element = document.createElement("a");
    element.href = url;
    element.download = `SafetyMonitor_Scan_Report_${selectedDate || 'All'}.json`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleResetScans = () => {
    if (window.confirm('Are you sure you want to reset all scan data?')) {
      onNewAnalysis([]); // Clear the history data
      alert('All scan data has been reset.');
    }
  };

  const filteredHistory = history.filter(item => 
    item && item.id && item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item && item.timestamp && new Date(item.timestamp).toLocaleString().toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleCloseModal = () => {
    setSelectedImage(null);
    setDetectionData(null);
  };



  // Ensure selectedImage and detectionData are set correctly
  const handleView = (item: AnalysisResult) => {
    if (!item.imageUrl || !item.detections) {
      console.error('Invalid image URL or detection data:', { imageUrl: item.imageUrl, detections: item.detections });
      return;
    }
    setSelectedImage(item.imageUrl);
    const transformedData = item.detections.filter(detection => detection.label !== 'Missing Glove').map(detection => ({
      x: detection.box.xmin,
      y: detection.box.ymin,
      width: detection.box.xmax - detection.box.xmin,
      height: detection.box.ymax - detection.box.ymin,
      label: detection.label,
      confidence: detection.confidence,
      missing: detection.label.startsWith('Missing') || !detection.compliant
    }));
    setDetectionData(transformedData);
    console.log('Selected Image:', item.imageUrl);
    console.log('Detection Data:', transformedData);
  };

  // Ensure canvas and image references are attached
  useEffect(() => {
    if (!selectedImage || !detectionData) return;

    const canvas = canvasRef.current;
    const image = imageRef.current;

    if (!canvas || !image || !detectionData) {
      console.log('Canvas, image, or detection data is missing:', { canvas, image, detectionData });
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.log('Canvas context is not available');
      return;
    }

    image.onload = () => {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw PPE boxes: green for detected, red for missing
      detectionData.forEach((box) => {
        const { x, y, width, height, label, confidence, missing } = box;
        // Only draw for PPE (not person/worker)
        const ppeLabels = ['helmet', 'glove', 'vest'];
        if (ppeLabels.includes(label.toLowerCase())) {
          const scaledX = x * image.naturalWidth;
          const scaledY = y * image.naturalHeight;
          const scaledWidth = width * image.naturalWidth;
          const scaledHeight = height * image.naturalHeight;

          const color = missing ? '#ff3333' : '#00cc66'; // red for missing, green for present
          ctx.strokeStyle = color;
          ctx.lineWidth = 4;
          ctx.strokeRect(scaledX, scaledY, scaledWidth, scaledHeight);

          ctx.fillStyle = color;
          ctx.font = 'bold 15px Arial';
          const text = missing ? `MISSING ${label.toUpperCase()} ${confidence}%` : `${label.toUpperCase()} ${confidence}%`;
          // Draw label background for readability
          const textWidth = ctx.measureText(text).width;
          ctx.fillRect(scaledX, scaledY - 22, textWidth + 8, 20);
          ctx.fillStyle = '#fff';
          ctx.fillText(text, scaledX + 4, scaledY - 7);
        }
      });

      // Draw worker/person box in orange (if present)
      const workerBox = detectionData.find((box) => box.label.toLowerCase() === 'person' || box.label.toLowerCase() === 'worker');
      if (workerBox) {
        const { x, y, width, height, confidence } = workerBox;
        const scaledX = x * image.naturalWidth;
        const scaledY = y * image.naturalHeight;
        const scaledWidth = width * image.naturalWidth;
        const scaledHeight = height * image.naturalHeight;

        ctx.strokeStyle = '#ff9900'; // orange
        ctx.lineWidth = 4;
        ctx.strokeRect(scaledX, scaledY, scaledWidth, scaledHeight);

        ctx.fillStyle = '#ff9900';
        ctx.font = 'bold 15px Arial';
        const text = `WORKER ${confidence}%`;
        const textWidth = ctx.measureText(text).width;
        ctx.fillRect(scaledX, scaledY - 22, textWidth + 8, 20);
        ctx.fillStyle = '#fff';
        ctx.fillText(text, scaledX + 4, scaledY - 7);
      }
    };

    if (image.complete) {
      image.onload();
    }

    console.log('Canvas rendering completed');
  }, [selectedImage, detectionData]);

  // Debugging detection data
  console.log('Selected Image:', selectedImage);
  console.log('Detection Data:', detectionData);

  return (
    <div className="flex h-full bg-background-dark text-slate-300 font-display overflow-hidden">
      {/* Sidebar - Desktop Only */}
      <aside className="hidden md:flex w-64 bg-[#0a141a] border-r border-border-dark flex-col z-20">
        <div className="p-8 mb-4">
          <div className="flex items-center gap-3">
            <div className="size-10 bg-primary rounded-lg flex items-center justify-center text-white shadow-neon">
              <span className="material-symbols-outlined text-2xl">shield_person</span>
            </div>
            <div>
              <h2 className="text-white font-black leading-none tracking-tight text-lg">SafetyAI</h2>
              <p className="text-[10px] text-primary font-bold uppercase tracking-widest mt-1">Admin Panel</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-4 space-y-1">
          <SidebarNavItem to="/dashboard" icon="grid_view" label="Dashboard" active />
          <SidebarNavItem to="/live" icon="videocam" label="LIVE MONITOR" />
          <SidebarNavItem to="/upload" icon="cloud_upload" label="Manual Scan" />
          <SidebarNavItem to="/profile" icon="person" label="Personnel" />
        </nav>
        <div className="mt-auto border-t border-border-dark p-4">
          <div className="flex items-center gap-3 px-4 py-3 cursor-pointer group rounded-xl hover:bg-white/5 transition-colors" onClick={() => navigate('/profile')}>
            <img src={user.avatar} className="size-10 rounded-full border-2 border-primary/20" alt="Profile" />
            <div className="overflow-hidden">
              <p className="text-white text-xs font-bold truncate">{user.name}</p>
              <p className="text-[10px] text-slate-500 font-medium uppercase truncate">{user.role}</p>
            </div>
          </div>
          <button onClick={onLogout} className="w-full mt-2 text-left px-4 py-2 text-[10px] font-black text-slate-500 hover:text-red-400 uppercase tracking-widest">Sign Out</button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-y-auto custom-scrollbar bg-[#0f1c23]">
        <header className="px-6 md:px-10 py-6 md:py-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h1 className="text-white text-3xl md:text-4xl font-black tracking-tighter">Site Dashboard</h1>
            <p className="text-slate-500 text-sm mt-1 font-medium">Real-time telemetry and PPE audit results</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button onClick={() => navigate('/live')} className="flex-1 md:flex-none bg-primary/10 border border-primary/30 text-primary px-5 py-2.5 rounded-lg font-black text-[10px] md:text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-primary/20 transition-all shadow-glow">
              <span className="material-symbols-outlined text-sm">videocam</span> LIVE
            </button>
            {/* Date picker for report export */}
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="bg-surface-dark border border-border-dark text-white px-2 py-2 rounded-lg font-bold text-xs focus:ring-1 focus:ring-primary outline-none"
              style={{ minWidth: 120 }}
              max={new Date().toISOString().slice(0, 10)}
              title="Select date for report"
            />
            <button onClick={handleExportAuditLogs} className="flex-1 md:flex-none bg-surface-dark border border-border-dark text-white px-5 py-2.5 rounded-lg font-black text-[10px] md:text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-border-dark transition-all">
              <span className="material-symbols-outlined text-sm">file_download</span> EXPORT
            </button>
          </div>
        </header>

        <div className="px-6 md:px-10 pb-10 space-y-6 md:space-y-8">
          {/* Real-time Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 w-full">
            <StatCard 
              label="Total Scans" 
              value={totalScans.toString()} 
              trend="+Live" 
              color="bg-primary" 
              icon="analytics"
            />
            <StatCard 
              label="Safety Score" 
              value={`${safetyScore}%`} 
              trend={safetyScore >= 90 ? "Optimal" : "Check"} 
              color={safetyScore >= 90 ? "bg-green-500" : "bg-red-500"} 
              icon="verified"
            />
            <StatCard 
              label="Helmet Fail" 
              value={helmetViolations.toString()} 
              trend={helmetViolations > 0 ? "Active" : "None"} 
              color="bg-red-500" 
              icon="warning"
            />
            <StatCard 
              label="Glove Fail" 
              value={gloveViolations.toString()} 
              trend={gloveViolations > 0 ? "Active" : "None"} 
              color="bg-orange-500" 
              icon="pan_tool"
            />
            <StatCard 
              label="Vest Fail" 
              value={vestViolations.toString()} 
              trend={vestViolations > 0 ? "Active" : "None"} 
              color="bg-red-500" 
              icon="security"
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-surface-dark border border-border-dark rounded-2xl p-6 md:p-8 shadow-xl">
              <h3 className="text-white font-black text-lg mb-6">Operational Health</h3>
              <SafetyBarChart safe={safeScansCount} unsafe={unsafeScansCount} />
            </div>
            <div className="bg-surface-dark border border-border-dark rounded-2xl p-6 md:p-8 shadow-xl">
              <h3 className="text-white font-black text-lg mb-6">PPE Breach Types</h3>
              <PPEBarChart helmet={helmetViolations} vest={vestViolations} gloves={gloveViolations} />
            </div>
          </div>

          {/* Audit Log */}
          <section className="bg-surface-dark border border-border-dark rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-6 py-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border-dark">
              <h3 className="text-white font-black text-lg tracking-tighter">Site Telemetry Log</h3>
              <div className="relative w-full sm:w-64">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">search</span>
                <input type="text" placeholder="Search logs..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="bg-black/30 border border-border-dark rounded-lg py-2 pl-10 pr-4 text-xs focus:ring-1 focus:ring-primary w-full text-white" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[600px]">
                <thead className="bg-[#0f1c23] text-slate-500">
                  <tr>
                    <th className="px-6 py-4 text-[9px] font-black uppercase tracking-widest">Date / Time</th>
                    <th className="px-6 py-4 text-[9px] font-black uppercase tracking-widest">Audit ID</th>
                    <th className="px-6 py-4 text-[9px] font-black uppercase tracking-widest text-center">Status</th>
                    <th className="px-6 py-4 text-[9px] font-black uppercase tracking-widest text-center">PPE</th>
                    <th className="px-6 py-4 text-[9px] font-black uppercase tracking-widest text-right w-32">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-dark/30">
                  {filteredHistory.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-20 text-center text-slate-500 italic text-sm">No detection telemetry available.</td></tr>
                  ) : (
                    filteredHistory.map(item => (
                      <LogTableRow
                        key={item.id}
                        time={new Date(item.timestamp).toLocaleString([], {year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'})}
                        id={`WK-${item.id.slice(-4)}`}
                        compliant={item.summary.violationsCount === 0}
                        items={[item.summary.helmetCompliant ? 'helmet' : '', item.summary.glovesCompliant ? 'glove' : '', item.summary.vestCompliant ? 'vest' : ''].filter(Boolean)}
                        onView={() => handleView(item)}
                      />
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && scanToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-surface-dark border border-border-dark rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="size-10 bg-red-500/20 rounded-full flex items-center justify-center">
                <span className="material-symbols-outlined text-red-500">delete</span>
              </div>
              <h3 className="text-white font-black text-lg">Confirm Deletion</h3>
            </div>
            <p className="text-slate-300 text-sm mb-6">
              Are you sure you want to delete this scan? This action cannot be undone and will permanently remove the scan data from both the database and your history.
            </p>
            <p className="text-slate-500 text-xs mb-4">
              Scan ID: {scanToDelete.id}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setScanToDelete(null);
                }}
                className="px-4 py-2 text-slate-400 hover:text-white text-sm font-bold uppercase tracking-widest border border-border-dark rounded-lg hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await scanToDelete.onDelete();
                    setShowDeleteConfirm(false);
                    setScanToDelete(null);
                  } catch (error) {
                    console.error('Failed to delete scan:', error);
                    alert('Failed to delete scan. Please try again.');
                    setShowDeleteConfirm(false);
                    setScanToDelete(null);
                  }
                }}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-bold uppercase tracking-widest rounded-lg transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Modal */}
      {selectedImage && (
        <div className="fixed inset-0 bg-black flex items-center justify-center z-50">
          <button
            onClick={handleCloseModal}
            className="absolute top-4 right-4 text-white bg-gray-700 bg-opacity-80 rounded-full p-2 hover:bg-gray-600 z-10"
            aria-label="Close summary"
            style={{ fontSize: 22 }}
          >
            ✕
          </button>
          <div className="flex flex-col md:flex-row items-center justify-center gap-8" style={{ minWidth: 700, minHeight: 420, maxWidth: 1000, maxHeight: 600 }}>
            {/* Image on black, no border/card */}
            <div className="relative flex items-center justify-center" style={{ width: 380, height: 420, background: 'black' }}>
              <img
                ref={imageRef}
                src={selectedImage}
                alt="Scanned"
                className="max-w-full max-h-full"
                style={{ width: 350, height: 400, objectFit: 'contain', background: 'none', borderRadius: 0, border: 'none', boxShadow: 'none' }}
              />
              <canvas
                ref={canvasRef}
                className="absolute top-0 left-0 pointer-events-none"
                style={{ width: 350, height: 400 }}
              />
            </div>
            {/* Summary Card - Only PPE & Hazard Summary */}
            <div className="flex flex-col justify-start items-start bg-[#181f27] rounded-2xl shadow-xl p-8" style={{ width: 340, minHeight: 400, maxHeight: 420 }}>
              <h3 className="text-2xl font-bold text-white mb-6 w-full text-center tracking-tight">PPE & Hazard Summary</h3>
              <div className="w-full space-y-2 mb-4">
                {['Helmet', 'Glove', 'Vest'].map((label, index) => {
                  const item = detectionData?.find((data: any) => data.label.toLowerCase() === label.toLowerCase());
                  const isMissing = !item || item.missing;
                  return (
                    <div key={index} className="flex justify-between items-center w-full">
                      <span className="text-base text-white font-semibold">{label === 'Glove' ? 'Gloves' : label}:</span>
                      <span className={`font-bold text-base ${isMissing ? 'text-red-500' : 'text-green-500'}`}>{isMissing ? 'Missing' : 'Present'}</span>
                    </div>
                  );
                })}
                <div className="flex justify-between items-center w-full">
                  <span className="text-base text-white font-semibold">Hazards Detected:</span>
                  <span className="font-bold text-base text-green-400">0</span>
                </div>
                <div className="flex justify-between items-center w-full">
                  <span className="text-base text-white font-semibold">Elderly/Child Detected:</span>
                  <span className="font-bold text-base text-yellow-400">{detectionData ? detectionData.filter((item: any) => item.label.toLowerCase().includes('elderly') || item.label.toLowerCase().includes('child') || item.label.toLowerCase().includes('vulnerable')).length : 0}</span>
                </div>
              </div>
              {/* Red alert for missing PPE */}
              {detectionData && detectionData.some((item: any) => item.missing) && (
                <div className="mt-4 p-3 bg-red-600 text-white text-center rounded-lg w-full text-base font-bold shadow-lg">
                  Missing PPE: {['Helmet', 'Glove', 'Vest'].filter(label => {
                    const item = detectionData?.find((data: any) => data.label.toLowerCase() === label.toLowerCase());
                    return !item || item.missing;
                  }).join(', ')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const StatCard = ({ label, value, trend, color, icon }: any) => (
  <div className="bg-surface-dark border border-border-dark rounded-xl px-6 py-4 flex flex-col items-center gap-3 min-w-[180px] max-w-full w-full leading-normal">
    {/* Title and status badge on one line */}
    <div className="flex flex-nowrap items-center w-full justify-center gap-2 mb-1 min-w-0">
      <p className="text-[8px] text-slate-500 font-black uppercase tracking-widest truncate">{label}</p>
      {trend && (
        <span className={
          `px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest whitespace-nowrap ` +
          (trend === 'Optimal' || trend === '+Live' || trend === 'LIVE' ? 'bg-green-500/10 text-green-500 border border-green-500/30' :
           trend === 'Check' || trend === 'CHECK' ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/30' :
           trend === 'Active' || trend === 'ACTIVE' ? 'bg-primary/10 text-primary border border-primary/30' :
           trend === 'None' ? 'bg-slate-700/20 text-slate-400 border border-slate-500/20' :
           'bg-slate-700/20 text-slate-400 border border-slate-500/20')
        }>
          {trend}
        </span>
      )}
    </div>
    {/* Value and icon side by side */}
    <div className="flex items-center justify-center gap-2 my-1">
      <span className="text-xl md:text-2xl font-black text-white">{value}</span>
      <span
        className={`material-symbols-outlined ${
          label === 'Total Scans'
            ? 'text-primary'
            : label === 'Safety Score'
            ? 'text-green-400'
            : label === 'Helmet Fail'
            ? 'text-yellow-400'
            : label === 'Glove Fail'
            ? 'text-orange-400'
            : label === 'Vest Fail'
            ? 'text-red-400'
            : 'text-white'
        } text-2xl md:text-3xl`}
        style={{ fontSize: '1.5rem' }}
      >
        {icon}
      </span>
    </div>
    {/* Progress bar */}
    <div className="w-full h-1 bg-black/40 rounded-full mt-2 overflow-hidden">
      <div className={`h-full ${color}`} style={{ width: '100%' }}></div>
    </div>
  </div>
);

const SidebarNavItem = ({ to, icon, label, active = false }: any) => (
  <Link to={to} className={`flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${active ? 'bg-primary/10 text-white shadow-neon border border-primary/20' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}>
    <span className={`material-symbols-outlined text-xl ${active ? 'text-primary' : ''}`}>{icon}</span>
    <span className="text-sm font-bold tracking-tight">{label}</span>
  </Link>
);

const LogTableRow = ({ time, id, compliant, items, onView, onDelete }: any) => {
  return (
    <tr className="hover:bg-white/[0.02] transition-colors border-b border-border-dark/10">
      <td className="px-6 py-4 text-[9px] font-mono text-slate-500">{time}</td>
      <td className="px-6 py-4 text-xs font-black text-white">{id}</td>
      <td className="px-6 py-4 text-center">
        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-tighter ${compliant ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
          {compliant ? 'OK' : 'FAIL'}
        </span>
      </td>
      <td className="px-6 py-4 text-center">
        <div className="flex justify-center gap-1">
          {items.map((it: string, i: number) => (
            <span key={i} className="material-symbols-outlined text-xs text-primary">
              {it === 'helmet' ? 'engineering' : (it === 'glove' ? 'pan_tool' : 'apparel')}
            </span>
          ))}
          {items.length === 0 && <span className="text-[8px] text-slate-600">None</span>}
        </div>
      </td>
      <td className="px-6 py-4 text-right">
        <div className="flex justify-end gap-2">
          <button onClick={onView} className="text-primary hover:underline text-[9px] font-black uppercase">Open</button>
        </div>
      </td>
    </tr>
  );
};

export default DashboardScreen;
