import React, { useState } from 'react';

interface BeforeAfterSliderProps {
  before: string;
  after: string;
}

export default function BeforeAfterSlider({ before, after }: BeforeAfterSliderProps) {
  const [sliderPosition, setSliderPosition] = useState(50);

  return (
    <div className="relative w-full aspect-video rounded-xl overflow-hidden select-none group border border-slate-250 shadow-sm">
      {/* After Image */}
      <img 
        src={after} 
        className="absolute inset-0 w-full h-full object-cover" 
        alt="After repair" 
        referrerPolicy="no-referrer" 
      />
      
      {/* Before Image (clipped based on slider position) */}
      <div 
        className="absolute inset-y-0 left-0 overflow-hidden" 
        style={{ width: `${sliderPosition}%` }}
      >
        <img 
          src={before} 
          className="absolute inset-0 w-full h-full object-cover max-w-none" 
          style={{ width: '100%', height: '100%' }} 
          alt="Before repair" 
          referrerPolicy="no-referrer" 
        />
      </div>

      {/* Slider Divider Line */}
      <div 
        className="absolute inset-y-0 w-1 bg-white cursor-ew-resize flex items-center justify-center pointer-events-none"
        style={{ left: `${sliderPosition}%` }}
      >
        <div className="absolute w-8 h-8 bg-white border border-slate-300 rounded-full flex items-center justify-center shadow-md text-slate-700 text-xs font-bold font-mono">
          ↔
        </div>
      </div>

      {/* Drag Slider Control Input overlay */}
      <input 
        type="range" 
        min="0" 
        max="100" 
        value={sliderPosition} 
        onChange={(e) => setSliderPosition(Number(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-10"
      />
      
      {/* Labels */}
      <div className="absolute top-2.5 left-2.5 bg-black/75 px-2 py-0.5 rounded text-[10px] font-mono text-white font-semibold">BEFORE REPORT</div>
      <div className="absolute top-2.5 right-2.5 bg-emerald-600 px-2 py-0.5 rounded text-[10px] font-mono text-white font-semibold">AFTER REPAIR</div>
    </div>
  );
}
