import React from 'react';
import { Download, Loader2, FileCheck } from 'lucide-react';
import { motion } from 'framer-motion';

interface GeneratorControlsProps {
  onGenerate: () => void;
  isGenerating: boolean;
  progress: number;
  total: number;
  ready: boolean;
}

const GeneratorControls: React.FC<GeneratorControlsProps> = ({ 
  onGenerate, 
  isGenerating, 
  progress, 
  total,
  ready
}) => {
  const percentage = total > 0 ? Math.round((progress / total) * 100) : 0;

  return (
    <div className="glass p-8 w-full">
      <div className="flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-full bg-primary-500/20 flex items-center justify-center mb-6 text-primary-400">
          <FileCheck size={32} />
        </div>
        
        <h3 className="text-2xl font-bold mb-2">Generate PDF Batch</h3>
        <p className="text-slate-400 mb-8 max-w-md">
          Semua sudah siap. Klik tombol di bawah untuk mulai memproses {total} data sertifikat menjadi file PDF.
        </p>

        {isGenerating ? (
          <div className="w-full max-w-md">
            <div className="flex justify-between text-sm mb-2 text-slate-400 underline-offset-4">
              <span>Memproses...</span>
              <span>{progress} / {total} ({percentage}%)</span>
            </div>
            <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden border border-white/10">
              <motion.div 
                className="h-full bg-primary-500 shadow-[0_0_15px_rgba(139,92,246,0.5)]"
                initial={{ width: 0 }}
                animate={{ width: `${percentage}%` }}
                transition={{ ease: "easeInOut" }}
              />
            </div>
            <div className="mt-4 flex items-center justify-center gap-2 text-primary-300 animate-pulse">
              <Loader2 className="animate-spin" size={18} />
              <span className="text-sm font-medium">Mohon tunggu, jangan tutup halaman ini.</span>
            </div>
          </div>
        ) : (
          <button
            onClick={onGenerate}
            disabled={!ready}
            className={`group relative px-8 py-4 rounded-xl font-bold text-lg flex items-center gap-3 transition-all duration-300 shimmer ${
              ready 
                ? 'bg-primary-600 hover:bg-primary-500 text-white shadow-[0_0_20px_rgba(139,92,246,0.4)]' 
                : 'bg-white/5 text-slate-500 cursor-not-allowed border border-white/5'
            }`}
          >
            <Download size={24} className={ready ? 'animate-bounce' : ''} />
            Download Semua PDF (.zip)
          </button>
        )}
      </div>
    </div>
  );
};

export default GeneratorControls;
