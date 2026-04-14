import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileBox, 
  Layers, 
  Settings, 
  CheckCircle2, 
  AlertCircle,
  Cpu
} from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

import FileUploader from './components/FileUploader';
import MarkerMapper from './components/MarkerMapper';
import TemplatePreview from './components/TemplatePreview';
import GeneratorControls from './components/GeneratorControls';
import FontUploader, { FontFiles } from './components/FontUploader';

import { parsePptx } from './lib/pptx-parser';
import { parseExcel } from './lib/excel-parser';
import { autoMapMarkers } from './lib/marker-utils';
import { generateCertificatePdf, CustomFontSet } from './lib/pdf-generator';
import { 
  ParsedPresentation, 
  ParsedExcelData, 
  MarkerMapping 
} from './lib/types';

type Step = 'upload' | 'mapping' | 'generate';

export default function App() {
  const [step, setStep] = useState<Step>('upload');
  
  // File states
  const [pptxFile, setPptxFile] = useState<File | null>(null);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [customFonts, setCustomFonts] = useState<FontFiles>({});
  
  // Parsed states
  const [template, setTemplate] = useState<ParsedPresentation | null>(null);
  const [excelData, setExcelData] = useState<ParsedExcelData | null>(null);
  const [mapping, setMapping] = useState<MarkerMapping>({});
  
  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Derived states
  const detectedMarkers = useMemo(() => {
    if (!template) return [];
    const markers: string[] = [];
    template.slides.forEach(slide => {
      // From shapes
      slide.shapes.forEach(shape => {
        shape.textBody?.paragraphs.forEach(p => {
          p.runs.forEach(r => markers.push(...r.markers));
        });
      });
      // From tables
      slide.tables.forEach(table => {
        table.rows.forEach(row => {
          row.cells.forEach(cell => {
            cell.textBody?.paragraphs.forEach(p => {
              p.runs.forEach(r => markers.push(...r.markers));
            });
          });
        });
      });
    });
    return [...new Set(markers)];
  }, [template]);

  const excelColumns = useMemo(() => excelData?.headers || [], [excelData]);

  const handlePptxUpload = async (file: File) => {
    try {
      setIsLoading(true);
      setError(null);
      const parsed = await parsePptx(file);
      setTemplate(parsed);
      setPptxFile(file);
      
      if (excelData) {
        const auto = autoMapMarkers(detectedMarkers, excelData.headers);
        setMapping(prev => ({ ...prev, ...auto }));
      }
    } catch (err) {
      setError('Gagal membaca file PPTX. Pastikan format benar.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExcelUpload = async (file: File) => {
    try {
      setIsLoading(true);
      setError(null);
      const parsed = await parseExcel(file);
      setExcelData(parsed);
      setExcelFile(file);
      
      if (detectedMarkers.length > 0) {
        const auto = autoMapMarkers(detectedMarkers, parsed.headers);
        setMapping(prev => ({ ...prev, ...auto }));
      }
    } catch (err) {
      setError('Gagal membaca file Excel. Pastikan format benar.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFontUpload = (type: 'regular' | 'bold', data: Uint8Array) => {
    setCustomFonts(prev => ({ ...prev, [type]: data }));
  };

  const handleMappingChange = (marker: string, column: string) => {
    setMapping(prev => ({ ...prev, [marker]: column }));
  };

  const startGeneration = async () => {
    if (!template || !excelData) return;
    
    setIsGenerating(true);
    setProgress(0);
    
    const zip = new JSZip();
    const folder = zip.folder("Sertifikat");
    
    try {
      const fontSet: CustomFontSet = {
        regular: customFonts.regular,
        bold: customFonts.bold
      };

      for (let i = 0; i < excelData.rows.length; i++) {
        const row = excelData.rows[i];
        const pdfBytes = await generateCertificatePdf(template, row, mapping, fontSet);
        
        const nameColumn = mapping['nama'] || mapping['Name'] || excelData.headers[0];
        const fileName = `${row[nameColumn] || `Sertifikat_${i+1}`}.pdf`.replace(/[/\\?%*:|"<>]/g, '-');
        
        folder?.file(fileName, pdfBytes);
        setProgress(i + 1);
        
        if (i % 5 === 0) await new Promise(r => setTimeout(r, 10));
      }
      
      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, "Batch_Sertifikat.zip");
    } catch (err) {
      console.error(err);
      setError('Terjadi kesalahan saat generate PDF.');
    } finally {
      setIsGenerating(false);
    }
  };

  const isMappingComplete = detectedMarkers.every(m => mapping[m]);

  return (
    <div className="min-h-screen bg-[#0a0a0c] selection:bg-primary-500/30">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary-600/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-600/10 blur-[120px] rounded-full" />
      </div>

      <header className="relative z-10 pt-12 pb-8 px-6 text-center">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-primary-400 text-sm font-medium mb-6"
        >
          <Cpu size={16} />
          <span>Professional Certificate Batch Generator</span>
        </motion.div>
        
        <h1 className="text-5xl md:text-6xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white via-white to-white/40 mb-4 tracking-tight">
          Sertifikat Generator
        </h1>
        <p className="text-slate-400 text-lg max-w-2xl mx-auto">
          Support Multi-Slide & Presisi Layout 100% Identik dengan PowerPoint.
        </p>
      </header>

      <div className="relative z-10 max-w-5xl mx-auto px-6 mb-12">
        <div className="flex flex-col md:flex-row justify-between gap-8 md:gap-0 relative">
          <div className="absolute top-1/2 left-0 right-0 h-[1px] bg-white/5 hidden md:block" />
          
          <StepItem 
            active={step === 'upload'} 
            done={!!(pptxFile && excelFile)} 
            icon={<FileBox size={20} />} 
            label="Upload File" 
            onClick={() => setStep('upload')}
          />
          <StepItem 
            active={step === 'mapping'} 
            done={isMappingComplete && detectedMarkers.length > 0} 
            icon={<Layers size={20} />} 
            label="Mapping Data" 
            onClick={() => {
              if (pptxFile && excelFile) setStep('mapping');
            }}
            disabled={!pptxFile || !excelFile}
          />
          <StepItem 
            active={step === 'generate'} 
            done={false} 
            icon={<Settings size={20} />} 
            label="Generate & Download" 
            onClick={() => {
              if (isMappingComplete) setStep('generate');
            }}
            disabled={!isMappingComplete}
          />
        </div>
      </div>

      <main className="relative z-10 max-w-5xl mx-auto px-6 pb-24">
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-3"
          >
            <AlertCircle size={20} />
            {error}
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          {step === 'upload' && (
            <motion.div 
              key="upload"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex flex-col gap-8"
            >
              <FileUploader 
                onPptxUpload={handlePptxUpload}
                onExcelUpload={handleExcelUpload}
                pptxFile={pptxFile}
                excelFile={excelFile}
              />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <FontUploader 
                  onFontUpload={handleFontUpload}
                  fonts={{ regular: !!customFonts.regular, bold: !!customFonts.bold }}
                />
                
                {pptxFile && excelFile && (
                  <div className="flex flex-col justify-center items-center gap-4 bg-primary-600/5 rounded-2xl border border-primary-500/10 p-6">
                    <p className="text-sm text-slate-400 text-center">
                      Semua file siap! Silakan lanjutkan ke tahap mapping data untuk menghubungkan template dengan kolom Excel.
                    </p>
                    <button 
                      onClick={() => setStep('mapping')}
                      className="w-full py-4 bg-primary-600 hover:bg-primary-500 text-white rounded-xl font-bold transition-all shadow-[0_0_20px_rgba(139,92,246,0.3)] shimmer"
                    >
                      Lanjutkan ke Mapping
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {step === 'mapping' && (
            <motion.div 
              key="mapping"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-8"
            >
              <div className="lg:col-span-2 space-y-8">
                <MarkerMapper 
                  markers={detectedMarkers}
                  columns={excelColumns}
                  mapping={mapping}
                  onMappingChange={handleMappingChange}
                />
                
                <div className="flex justify-end gap-4">
                  <button 
                    onClick={() => setStep('upload')}
                    className="px-6 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 transition-all font-medium"
                  >
                    Kembali
                  </button>
                  <button 
                    onClick={() => setStep('generate')}
                    disabled={!isMappingComplete}
                    className="px-8 py-2 rounded-lg bg-primary-600 hover:bg-primary-500 disabled:bg-white/5 disabled:text-slate-600 text-white font-bold transition-all"
                  >
                    Lanjut ke Download
                  </button>
                </div>
              </div>
              
              <div className="lg:col-span-1">
                <TemplatePreview template={template} />
              </div>
            </motion.div>
          )}

          {step === 'generate' && (
            <motion.div 
              key="generate"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <GeneratorControls 
                onGenerate={startGeneration}
                isGenerating={isGenerating}
                progress={progress}
                total={excelData?.rows.length || 0}
                ready={isMappingComplete}
              />
              
              {!isGenerating && (
                <div className="flex justify-center mt-8">
                  <button 
                    onClick={() => setStep('mapping')}
                    className="text-slate-500 hover:text-slate-300 transition-all underline underline-offset-4 decoration-white/10"
                  >
                    Ubah Mapping Data
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {isLoading && (
        <div className="fixed inset-0 z-[100] bg-[#0a0a0c]/80 backdrop-blur-sm flex items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
            <p className="text-slate-300 font-medium">Menganalisa desain PowerPoint...</p>
          </div>
        </div>
      )}
    </div>
  );
}

function StepItem({ 
  active, 
  done, 
  icon, 
  label, 
  onClick, 
  disabled = false 
}: { 
  active: boolean, 
  done: boolean, 
  icon: React.ReactNode, 
  label: string,
  onClick: () => void,
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative z-10 flex flex-col items-center gap-3 transition-all duration-500 ${
        disabled ? 'cursor-not-allowed grayscale opacity-40' : 'cursor-pointer'
      }`}
    >
      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border transition-all duration-500 ${
        active 
          ? 'bg-primary-600 border-primary-400 text-white shadow-[0_0_25px_rgba(139,92,246,0.4)] scale-110' 
          : done 
            ? 'bg-green-600/20 border-green-500/50 text-green-400' 
            : 'bg-white/5 border-white/10 text-slate-500'
      }`}>
        {done && !active ? <CheckCircle2 size={24} /> : icon}
      </div>
      <span className={`text-sm font-bold tracking-tight transition-all duration-500 ${
        active ? 'text-white' : 'text-slate-500'
      }`}>
        {label}
      </span>
      
      {active && (
        <motion.div 
          layoutId="step-glow"
          className="absolute -inset-4 bg-primary-600/10 blur-xl rounded-full -z-10"
        />
      )}
    </button>
  );
}
