import React from 'react';
import { ParsedPresentation } from '../lib/types';
import { motion } from 'framer-motion';
import { Eye, ChevronLeft, ChevronRight } from 'lucide-react';

interface TemplatePreviewProps {
  template: ParsedPresentation | null;
}

const TemplatePreview: React.FC<TemplatePreviewProps> = ({ template }) => {
  const [currentSlideIndex, setCurrentSlideIndex] = React.useState(0);

  if (!template) return null;

  const slide = template.slides[currentSlideIndex];
  if (!slide) return null;

  const scale = 0.4; // Scale for preview
  const width = (template.width / 12700) * scale;
  const height = (template.height / 12700) * scale;

  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center justify-between w-full mb-4 px-2">
        <div className="flex items-center gap-2 text-slate-400 text-sm font-medium">
          <Eye size={16} />
          <span>Pratinjau Layout</span>
        </div>
        
        {template.slides.length > 1 && (
          <div className="flex items-center gap-2 bg-white/5 rounded-lg px-2 py-1 border border-white/10">
            <button 
              onClick={() => setCurrentSlideIndex(Math.max(0, currentSlideIndex - 1))}
              disabled={currentSlideIndex === 0}
              className="p-1 hover:text-white disabled:text-slate-700 transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-[10px] text-slate-400 font-mono">
              {currentSlideIndex + 1} / {template.slides.length}
            </span>
            <button 
              onClick={() => setCurrentSlideIndex(Math.min(template.slides.length - 1, currentSlideIndex + 1))}
              disabled={currentSlideIndex === template.slides.length - 1}
              className="p-1 hover:text-white disabled:text-slate-700 transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
      
      <motion.div 
        key={currentSlideIndex}
        initial={{ opacity: 0, x: 10 }}
        animate={{ opacity: 1, x: 0 }}
        className="relative bg-white shadow-2xl rounded-sm overflow-hidden border border-white/20"
        style={{ width: `${width}px`, height: `${height}px` }}
      >
        {/* Render Background color */}
        {slide.background?.type === 'solid' && (
          <div 
            className="absolute inset-0" 
            style={{ backgroundColor: `#${slide.background.color}` }} 
          />
        )}

        {/* Render Background images */}
        {slide.images.map((img, idx) => {
          const x = (img.x / 12700) * scale;
          const y = (img.y / 12700) * scale;
          const w = (img.width / 12700) * scale;
          const h = (img.height / 12700) * scale;
          
          const blob = new Blob([img.data as any], { type: img.contentType });
          const url = URL.createObjectURL(blob);
          
          return (
            <img 
              key={idx} 
              src={url} 
              style={{
                position: 'absolute',
                left: `${x}px`,
                top: `${y}px`,
                width: `${w}px`,
                height: `${h}px`,
                pointerEvents: 'none'
              }}
              alt="slide-img"
            />
          );
        })}

        {/* Render Textboxes */}
        {slide.shapes.map((shape) => {
          if (!shape.textBody) return null;
          
          const x = (shape.x / 12700) * scale;
          const y = (shape.y / 12700) * scale;
          const w = (shape.width / 12700) * scale;
          const h = (shape.height / 12700) * scale;

          const vAlignMap = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };

          return (
            <div 
              key={shape.id}
              className={`absolute overflow-hidden flex flex-col`}
              style={{
                left: `${x}px`,
                top: `${y}px`,
                width: `${w}px`,
                height: `${h}px`,
                justifyContent: vAlignMap[shape.textBody.verticalAlign || 'top']
              }}
            >
              {shape.textBody.paragraphs.map((p, pIdx) => (
                <div 
                  key={pIdx} 
                  style={{ textAlign: p.alignment as any }}
                  className="w-full text-[6px] leading-[1.2] whitespace-pre-wrap break-words"
                >
                  {p.runs.map((r, rIdx) => {
                    const isMarker = r.text.includes('{{');
                    return (
                      <span 
                        key={rIdx}
                        style={{
                          fontWeight: r.bold ? 'bold' : 'normal',
                          fontStyle: r.italic ? 'italic' : 'normal',
                          color: `#${r.color}`,
                          fontSize: r.fontSize ? `${r.fontSize * scale}px` : 'inherit'
                        }}
                        className={isMarker ? 'bg-primary-500/20 text-primary-900 border-b border-primary-500/30 font-bold' : ''}
                      >
                        {r.text}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          );
        })}

        {/* Render Tables */}
        {slide.tables.map((table) => {
          const tableX = (table.x / 12700) * scale;
          const tableY = (table.y / 12700) * scale;

          return (
            <div 
              key={table.id}
              className="absolute pointer-events-none"
              style={{ left: `${tableX}px`, top: `${tableY}px` }}
            >
              <table style={{ borderCollapse: 'collapse' }}>
                <tbody>
                  {table.rows.map((row, rIdx) => (
                    <tr key={rIdx} style={{ height: `${(row.height / 12700) * scale}px` }}>
                      {row.cells.map((cell, cIdx) => {
                        if (cell.isSpanned) return null;
                        
                        const cellW = (table.gridCols[cIdx] / 12700) * scale;
                        const vAlignMap = { top: 'start', middle: 'center', bottom: 'end' };

                        return (
                          <td 
                            key={cIdx}
                            rowSpan={cell.rowSpan}
                            colSpan={cell.colSpan}
                            style={{
                              width: `${cellW}px`,
                              backgroundColor: cell.fillColor ? `#${cell.fillColor}` : 'transparent',
                              border: '0.1px solid rgba(0,0,0,0.1)',
                              padding: '1px',
                              verticalAlign: vAlignMap[cell.textBody?.verticalAlign || 'top'] as any
                            }}
                          >
                            {cell.textBody?.paragraphs.map((p, pIdx) => (
                              <div 
                                key={pIdx}
                                style={{ textAlign: p.alignment as any }}
                                className="text-[3px] leading-tight"
                              >
                                {p.runs.map((r, rIdx) => (
                                  <span key={rIdx} style={{ color: `#${r.color}`, fontWeight: r.bold ? 'bold' : 'normal' }}>
                                    {r.text}
                                  </span>
                                ))}
                              </div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </motion.div>
      <p className="mt-4 text-[10px] text-slate-500 font-mono">
        Dimensi: {Math.round(template.width / 12700)} x {Math.round(template.height / 12700)} pt
      </p>
    </div>
  );
};

export default TemplatePreview;
