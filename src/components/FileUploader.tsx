import React, { useRef, useState } from 'react';
import { FileText, Table as TableIcon, CheckCircle2, X } from 'lucide-react';
import { motion } from 'framer-motion';

interface FileUploaderProps {
  onPptxUpload: (file: File) => void;
  onExcelUpload: (file: File) => void;
  pptxFile: File | null;
  excelFile: File | null;
  onPptxRemove?: () => void;
}

const FileUploader: React.FC<FileUploaderProps> = ({ 
  onPptxUpload, 
  onExcelUpload, 
  pptxFile, 
  excelFile,
  onPptxRemove
}) => {
  const pptxInputRef = useRef<HTMLInputElement>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);

  const [isPptxDragging, setIsPptxDragging] = useState(false);
  const [isExcelDragging, setIsExcelDragging] = useState(false);

  const handlePptxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) onPptxUpload(e.target.files[0]);
  };

  const handleExcelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) onExcelUpload(e.target.files[0]);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
      {/* PPTX Upload */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`glass p-8 flex flex-col items-center justify-center transition-all duration-300 border-2 border-dashed ${
          isPptxDragging ? 'border-primary-500 bg-primary-500/10' : 'border-white/10 hover:border-white/20'
        }`}
        onDragOver={(e) => { e.preventDefault(); setIsPptxDragging(true); }}
        onDragLeave={() => setIsPptxDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsPptxDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file && (file.name.endsWith('.pptx'))) onPptxUpload(file);
        }}
        onClick={() => pptxInputRef.current?.click()}
      >
        <input 
          type="file" 
          ref={pptxInputRef} 
          className="hidden" 
          accept=".pptx" 
          onChange={handlePptxChange} 
        />
        
        <div className="w-16 h-16 rounded-full bg-orange-500/20 flex items-center justify-center mb-4 text-orange-500">
          {pptxFile ? <CheckCircle2 size={32} /> : <FileText size={32} />}
        </div>
        
        <h3 className="text-xl font-semibold mb-2">
          {pptxFile ? pptxFile.name : 'Template PowerPoint'}
        </h3>
        <p className="text-slate-400 text-center text-sm">
          {pptxFile ? 'Template siap diproses' : 'Drag & drop file .pptx atau klik untuk upload'}
        </p>

        {pptxFile && onPptxRemove && (
          <button 
            className="mt-4 p-2 rounded-full hover:bg-white/10 text-white/40 hover:text-white"
            onClick={(e) => {
              e.stopPropagation();
              onPptxRemove();
            }}
          >
            <X size={16} />
          </button>
        )}
      </motion.div>

      {/* Excel Upload */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className={`glass p-8 flex flex-col items-center justify-center transition-all duration-300 border-2 border-dashed ${
          isExcelDragging ? 'border-primary-500 bg-primary-500/10' : 'border-white/10 hover:border-white/20'
        }`}
        onDragOver={(e) => { e.preventDefault(); setIsExcelDragging(true); }}
        onDragLeave={() => setIsExcelDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsExcelDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) onExcelUpload(file);
        }}
        onClick={() => excelInputRef.current?.click()}
      >
        <input 
          type="file" 
          ref={excelInputRef} 
          className="hidden" 
          accept=".xlsx, .xls" 
          onChange={handleExcelChange} 
        />
        
        <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mb-4 text-green-500">
          {excelFile ? <CheckCircle2 size={32} /> : <TableIcon size={32} />}
        </div>
        
        <h3 className="text-xl font-semibold mb-2">
          {excelFile ? excelFile.name : 'Data Excel'}
        </h3>
        <p className="text-slate-400 text-center text-sm">
          {excelFile ? 'Data siap diproses' : 'Drag & drop file .xlsx/.xls atau klik untuk upload'}
        </p>
      </motion.div>
    </div>
  );
};

export default FileUploader;
