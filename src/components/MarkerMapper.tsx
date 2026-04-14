import React from 'react';
import { MarkerMapping } from '../lib/types';
import { motion } from 'framer-motion';
import { Hash, ArrowRight } from 'lucide-react';

interface MarkerMapperProps {
  markers: string[];
  columns: string[];
  mapping: MarkerMapping;
  onMappingChange: (marker: string, column: string) => void;
}

const MarkerMapper: React.FC<MarkerMapperProps> = ({ 
  markers, 
  columns, 
  mapping, 
  onMappingChange 
}) => {
  return (
    <div className="glass overflow-hidden w-full">
      <div className="bg-white/5 px-6 py-4 border-b border-white/10">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Hash size={20} className="text-primary-400" />
          Hubungkan Marker PowerPoint dengan Kolom Excel
        </h3>
      </div>
      
      <div className="p-6">
        <div className="grid grid-cols-1 gap-4">
          {markers.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              Tidak ada marker {"{{...}}"} terdeteksi dalam PowerPoint.
            </div>
          ) : (
            markers.map((marker, index) => (
              <motion.div 
                key={marker}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3 rounded-lg bg-white/5 border border-white/5"
              >
                <div className="flex-1 min-w-[200px]">
                  <span className="text-xs uppercase tracking-wider text-slate-500 font-bold">Marker PPTX</span>
                  <div className="text-primary-300 font-mono text-lg">{"{{"}{marker}{"}}"}</div>
                </div>
                
                <div className="text-white/20 hidden sm:block">
                  <ArrowRight />
                </div>
                
                <div className="flex-1 w-full sm:w-auto">
                  <span className="text-xs uppercase tracking-wider text-slate-500 font-bold">Kolom Excel</span>
                  <select 
                    value={mapping[marker] || ''}
                    onChange={(e) => onMappingChange(marker, e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all appearance-none cursor-pointer"
                  >
                    <option value="">Pilih Kolom...</option>
                    {columns.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </div>
                
                <div className="h-full flex items-center pt-5 sm:pt-0">
                  {mapping[marker] ? (
                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
                  ) : (
                    <div className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,44,44,0.6)]" />
                  )}
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default MarkerMapper;
