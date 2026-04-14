import React, { useRef } from 'react';
import { Type, CheckCircle2, AlertCircle } from 'lucide-react';

export interface FontFiles {
  regular?: Uint8Array;
  bold?: Uint8Array;
}

interface FontUploaderProps {
  onFontUpload: (type: 'regular' | 'bold', data: Uint8Array) => void;
  fonts: { regular: boolean; bold: boolean };
}

const FontUploader: React.FC<FontUploaderProps> = ({ onFontUpload, fonts }) => {
  const regRef = useRef<HTMLInputElement>(null);
  const boldRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, type: 'regular' | 'bold') => {
    const file = e.target.files?.[0];
    if (file) {
      const arrayBuffer = await file.arrayBuffer();
      onFontUpload(type, new Uint8Array(arrayBuffer));
    }
  };

  return (
    <div className="glass p-6 w-full">
      <div className="flex items-center gap-2 mb-4 text-primary-300 font-semibold">
        <Type size={20} />
        Pengaturan Font Kustom (Opsional)
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Regular Font */}
        <div 
          onClick={() => regRef.current?.click()}
          className={`cursor-pointer p-4 rounded-xl border-2 transition-all flex items-center justify-between ${
            fonts.regular ? 'bg-green-500/10 border-green-500/30' : 'bg-white/5 border-dashed border-white/10 hover:border-white/20'
          }`}
        >
          <div className="flex flex-col">
            <span className="text-sm font-medium">Font Reguler (.ttf)</span>
            <span className="text-xs text-slate-500">{fonts.regular ? 'Dikompresi' : 'Gunakan Calibri/Arial'}</span>
          </div>
          {fonts.regular ? <CheckCircle2 size={16} className="text-green-500" /> : <AlertCircle size={16} className="text-slate-600" />}
          <input type="file" ref={regRef} className="hidden" accept=".ttf,.otf" onChange={(e) => handleFileChange(e, 'regular')} />
        </div>

        {/* Bold Font */}
        <div 
          onClick={() => boldRef.current?.click()}
          className={`cursor-pointer p-4 rounded-xl border-2 transition-all flex items-center justify-between ${
            fonts.bold ? 'bg-green-500/10 border-green-500/30' : 'bg-white/5 border-dashed border-white/10 hover:border-white/20'
          }`}
        >
          <div className="flex flex-col">
            <span className="text-sm font-medium">Font Tebal (.ttf)</span>
            <span className="text-xs text-slate-500">{fonts.bold ? 'Dikompresi' : 'Gunakan Calibri Bold'}</span>
          </div>
          {fonts.bold ? <CheckCircle2 size={16} className="text-green-500" /> : <AlertCircle size={16} className="text-slate-600" />}
          <input type="file" ref={boldRef} className="hidden" accept=".ttf,.otf" onChange={(e) => handleFileChange(e, 'bold')} />
        </div>
      </div>
      
      <p className="mt-4 text-[10px] text-slate-500 leading-relaxed italic">
        *Untuk hasil "sama persis", sangat disarankan meng-upload file font asli (.ttf) yang digunakan dalam desain PowerPoint Anda.
      </p>
    </div>
  );
};

export default FontUploader;
