import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { User, AnalysisResult } from '../types';
import { analyzeLocalPPEImage } from '../localDetectionService';

interface UploadScreenProps {
  user: User;
  onAnalysisComplete: (result: AnalysisResult) => void;
}

const UploadScreen: React.FC<UploadScreenProps> = ({ user, onAnalysisComplete }) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resizeImage = async (file: File): Promise<string> => {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('The selected file is not a readable image.'));
        img.src = objectUrl;
      });
      if (!img.naturalWidth || !img.naturalHeight) {
        throw new Error('The selected image has invalid dimensions.');
      }

      const scale = Math.min(1, 1024 / img.naturalWidth, 1024 / img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not prepare the image for analysis.');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.8);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const handleFile = async (file: File) => {
    if (isAnalyzing) return;
    if (!file.type.startsWith('image/')) {
      setError("Please upload an image file.");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setImagePreview(null);

    try {
      const resizedBase64 = await resizeImage(file);
      setImagePreview(resizedBase64);
      const { result } = await analyzeLocalPPEImage(resizedBase64);
      onAnalysisComplete(result);
    } catch (err: any) {
      console.error("Analysis Error:", err);
      setError(err instanceof Error ? err.message : 'Analysis failed. Please try another image.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const onDragLeave = () => setDragActive(false);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (!isAnalyzing && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background-dark">
      <AppHeader user={user} />
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col lg:flex-row gap-8">
        <div className="flex-1 flex flex-col gap-6">
          <div className="flex items-center gap-2 text-sm">
            <Link to="/dashboard" className="text-slate-500 hover:text-primary transition-colors">Dashboard</Link>
            <span className="text-slate-600">/</span>
            <span className="text-white font-medium">New Scan</span>
          </div>

          <div className="flex flex-col gap-2 mb-2">
            <h1 className="text-white text-4xl md:text-5xl font-bold tracking-tight text-glow flex items-center gap-3">
              Upload Site Imagery
              <span className="material-symbols-outlined text-primary animate-pulse text-3xl">bolt</span>
            </h1>
            <p className="text-slate-400 text-lg font-light max-w-xl">
              Local PPE detection powered by the SafeMonitor YOLO model. Uploaded imagery stays on this device.
            </p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-center gap-3 animate-pulse">
              <span className="material-symbols-outlined">error</span>
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          <div className="bg-surface-dark border border-border-dark rounded-xl p-1 shadow-xl">
            <div 
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onClick={() => !isAnalyzing && fileInputRef.current?.click()}
              className={`flex flex-col gap-6 p-6 md:p-8 rounded-lg border-2 border-dashed transition-colors group cursor-pointer bg-background-dark/50 relative overflow-hidden ${
                dragActive ? 'border-primary bg-primary/5' : 'border-border-dark hover:border-primary/50'
              } ${isAnalyzing ? 'opacity-50 cursor-wait' : ''}`}
            >
              <input 
                type="file" 
                className="hidden" 
                ref={fileInputRef} 
                onChange={(e) => {
                  if (e.target.files?.[0]) handleFile(e.target.files[0]);
                  e.currentTarget.value = '';
                }}
                accept="image/*"
              />
              
              <div className="flex flex-col items-center justify-center gap-4 py-12 relative z-10 text-center">
                {isAnalyzing ? (
                  <div className="flex flex-col items-center gap-4">
                    <div className="relative">
                      <div className="size-16 border-4 border-primary/20 rounded-full"></div>
                      <div className="size-16 border-4 border-primary border-t-transparent rounded-full animate-spin absolute inset-0"></div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="material-symbols-outlined text-primary text-xl animate-pulse">bolt</span>
                      </div>
                    </div>
                    <p className="text-white font-bold text-xl">Analyzing Site Safety...</p>
                    <p className="text-slate-400 text-sm italic">Local YOLO PPE detection</p>
                  </div>
                ) : (
                  <>
                    <div className="size-20 rounded-full bg-surface-dark border border-border-dark flex items-center justify-center mb-2 shadow-neon transition-shadow group-hover:shadow-neon-strong">
                      <span className="material-symbols-outlined text-4xl text-primary">add_a_photo</span>
                    </div>
                    <div className="space-y-1">
                      <p className="text-white text-xl font-bold">Drag site imagery here</p>
                      <p className="text-slate-400 text-sm">or click to browse local storage</p>
                    </div>
                    <p className="text-slate-500 text-[10px] uppercase tracking-widest mt-4">Automated optimization enabled</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {imagePreview && (
            <section className="bg-surface-dark border border-border-dark rounded-xl p-4" aria-label="Uploaded image preview">
              <h2 className="text-white font-bold text-sm mb-3">Selected image</h2>
              <img src={imagePreview} alt="Uploaded site preview" className="max-h-80 w-full rounded-lg object-contain bg-black" />
              {isAnalyzing && <p className="text-primary text-xs mt-3">Running local PPE detection...</p>}
            </section>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-surface-dark border border-border-dark rounded-xl p-5 flex items-start gap-4">
              <div className="p-2 bg-blue-500/10 rounded-lg text-primary">
                <span className="material-symbols-outlined">verified_user</span>
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-white mb-1">PPE Compliance</h3>
                <p className="text-xs text-slate-400">Hard hats, safety gloves, and high-visibility vests.</p>
              </div>
            </div>
            <div className="bg-surface-dark border border-border-dark rounded-xl p-5 flex items-start gap-4">
              <div className="p-2 bg-orange-500/10 rounded-lg text-orange-400">
                <span className="material-symbols-outlined">warning</span>
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-white mb-1">Hazard Mapping</h3>
                <p className="text-xs text-slate-400">Detect structural gaps, danger zones, and restricted personnel.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-96 flex flex-col gap-6">
          <div className="bg-surface-dark border border-border-dark rounded-xl p-6">
            <h3 className="text-lg font-bold text-white mb-4">Inspection Protocols</h3>
            <ul className="space-y-3 text-sm text-text-secondary">
              <li className="flex gap-2">
                <span className="text-primary font-bold">1.</span>
                Imagery is automatically optimized for low-latency analysis.
              </li>
              <li className="flex gap-2">
                <span className="text-primary font-bold">2.</span>
                The local YOLO service checks detected and explicitly missing PPE.
              </li>
              <li className="flex gap-2">
                <span className="text-primary font-bold">3.</span>
                Items without a confident detection are marked as not confirmed, not assumed missing.
              </li>
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
};

export default UploadScreen;
