import React, { useEffect, useRef, useState } from 'react';
import IndiaMapData from '@svg-maps/india';
import { ArrowLeft, Globe2, Map, RotateCcw } from 'lucide-react';
import {
  AEA_DISTRICTS,
  AeaDistrict,
  AeaDistrictId,
  getAeaScopeLabel,
  getDistrictById,
} from '../data/aeaTargets';
import { AideEtActionLogo } from './AideEtActionLogo';

interface MpCompactMapCardProps {
  selectedDistrictId: AeaDistrictId | null;
  selectedBlockId: string | null;
  onSelectScope: (districtId: AeaDistrictId | null, blockId: string | null) => void;
  stageLabel: string;
}

export const MpCompactMapCard: React.FC<MpCompactMapCardProps> = ({
  selectedDistrictId,
  selectedBlockId,
  onSelectScope,
  stageLabel,
}) => {
  // Toggle between 3D India Map and 3D Pop-Out MP Districts & Blocks
  const [viewMode, setViewMode] = useState<'india' | 'mp'>(
    selectedDistrictId ? 'mp' : 'india'
  );
  const [hoveredDistrict, setHoveredDistrict] = useState<AeaDistrict | null>(null);
  const [hoveredStateName, setHoveredStateName] = useState<string | null>(null);
  const [isMpHovered, setIsMpHovered] = useState(false);
  const mpPathRef = useRef<SVGPathElement | null>(null);
  const [mpCenter, setMpCenter] = useState({ x: 245, y: 318 });

  // Always keep map view synced when top District/Block dropdowns change!
  useEffect(() => {
    if (selectedDistrictId || selectedBlockId) {
      setViewMode('mp');
    } else {
      setViewMode('india');
    }
  }, [selectedDistrictId, selectedBlockId]);

  useEffect(() => {
    if (viewMode === 'india' && mpPathRef.current) {
      const box = mpPathRef.current.getBBox();
      setMpCenter({
        x: Math.round(box.x + box.width * 0.48),
        y: Math.round(box.y + box.height * 0.66),
      });
    }
  }, [viewMode]);

  const activeDistrict = selectedDistrictId ? getDistrictById(selectedDistrictId) : null;
  const scopeLabel = getAeaScopeLabel(selectedDistrictId, selectedBlockId);

  const handleDistrictClick = (districtId: AeaDistrictId) => {
    if (selectedDistrictId === districtId && !selectedBlockId) {
      onSelectScope(null, null);
    } else {
      onSelectScope(districtId, null);
      setViewMode('mp');
    }
  };

  const handleBlockClick = (districtId: AeaDistrictId, blockId: string) => {
    const nextBlock = selectedBlockId === blockId ? null : blockId;
    onSelectScope(districtId, nextBlock);
    setViewMode('mp');
  };

  const handleGoIndia = () => {
    setViewMode('india');
    if (selectedDistrictId || selectedBlockId) {
      onSelectScope(null, null);
    }
  };

  return (
    <div className="card-surface p-3 flex flex-col justify-between h-full border-sky-200/90 bg-gradient-to-br from-sky-50/75 via-white to-pink-50/50 overflow-hidden">
      {/* Minimalistic Header + 3-District Color Coding */}
      <div className="space-y-2 relative z-10">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[13.5px] font-extrabold text-slate-900 truncate">
              {scopeLabel}
            </div>
            {/* Clean 3-District Color Coding Legend */}
            <div className="flex items-center gap-3 mt-1 flex-wrap">
              {AEA_DISTRICTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleDistrictClick(d.id)}
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold transition-opacity ${
                    selectedDistrictId && selectedDistrictId !== d.id
                      ? 'opacity-40 hover:opacity-100'
                      : 'text-slate-700'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: d.color }}
                  />
                  {d.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <div className="inline-flex bg-white border border-sky-200 rounded-lg p-0.5 shadow-xs">
              <button
                type="button"
                onClick={handleGoIndia}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-all ${
                  viewMode === 'india'
                    ? 'bg-sky-400 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-sky-50'
                }`}
              >
                <Globe2 className="w-3 h-3" /> India
              </button>
              <button
                type="button"
                onClick={() => setViewMode('mp')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold transition-all ${
                  viewMode === 'mp'
                    ? 'bg-pink-400 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-pink-50'
                }`}
              >
                <Map className="w-3 h-3" /> MP Blocks
              </button>
            </div>

            {(selectedDistrictId || selectedBlockId) && (
              <button
                type="button"
                onClick={() => onSelectScope(null, null)}
                className="p-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
                title="Reset to All MP"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Block Pills shown only when a district is selected */}
        {activeDistrict && (
          <div className="flex items-center gap-1 flex-wrap pt-0.5">
            <button
              type="button"
              onClick={() => onSelectScope(null, null)}
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="w-2.5 h-2.5" /> All Districts
            </button>
            {activeDistrict.blocks.map((b) => {
              const isBlockActive = selectedBlockId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleBlockClick(activeDistrict.id, b.id)}
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border transition-all ${
                    isBlockActive
                      ? 'text-white border-transparent shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                  style={isBlockActive ? { backgroundColor: activeDistrict.colorDark } : undefined}
                >
                  {b.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3D Perspective Stage — Generous Hero Size */}
      <div className="aea-3d-stage relative flex-1 flex items-center justify-center min-h-[360px] lg:min-h-[385px] py-2">
        {/* Soft 3D Floor Shadow Glow */}
        <div
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-[74%] h-10 rounded-full blur-2xl opacity-50"
          style={{
            background:
              viewMode === 'india'
                ? 'radial-gradient(ellipse, rgba(56,189,248,0.58) 0%, rgba(244,114,182,0.22) 60%, transparent 100%)'
                : 'radial-gradient(ellipse, rgba(244,114,182,0.48) 0%, rgba(45,212,191,0.38) 55%, transparent 100%)',
          }}
        />

        {viewMode === 'india' ? (
          /* ================= 3D INDIA MAP (MP POPPED OUT WITH DISTRICTS) ================= */
          <div className="aea-3d-india relative w-full flex items-center justify-center">
            <svg
              viewBox={IndiaMapData.viewBox}
              className="w-full max-w-[390px] h-auto max-h-[375px] select-none overflow-visible"
              role="img"
              aria-label="3D India Map highlighting Madhya Pradesh target districts"
            >
              <defs>
                <linearGradient id="mp3dTop" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="50%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="indiaStateBase" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#f1f5f9" />
                  <stop offset="100%" stopColor="#e2eaf2" />
                </linearGradient>
                <filter id="mpLiftShadow" x="-30%" y="-30%" width="160%" height="160%">
                  <feDropShadow dx="0" dy="10" stdDeviation="9" floodColor="#0369a1" floodOpacity="0.38" />
                </filter>
                <filter id="mpYellowGlow" x="-35%" y="-35%" width="170%" height="170%">
                  <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#facc15" floodOpacity="0.88" />
                  <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#0369a1" floodOpacity="0.35" />
                </filter>
                <filter id="pillShadow" x="-25%" y="-25%" width="150%" height="160%">
                  <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.14" />
                </filter>
              </defs>

              {/* Base extruded shadow layer for all India */}
              <g transform="translate(0, 8)" opacity="0.18">
                {IndiaMapData.locations.map((loc) => (
                  <path key={`sh-${loc.id}`} d={loc.path} fill="#1e293b" />
                ))}
              </g>

              {/* Subtle distinct pastel tints for every other state */}
              {IndiaMapData.locations
                .filter((l) => l.id !== 'mp')
                .map((loc, idx) => {
                  const statePalette = [
                    '#e3efe8', // soft sage
                    '#ebe7f6', // pale lavender
                    '#e1effa', // ice blue
                    '#f7ebe1', // whisper peach
                    '#f5e6ec', // soft blush
                    '#f6f1dc', // pale butter
                    '#e0f2f1', // aqua mist
                    '#e5e9f7', // periwinkle mist
                  ];
                  return (
                    <path
                      key={loc.id}
                      d={loc.path}
                      fill={statePalette[idx % statePalette.length]}
                      stroke="#ffffff"
                      strokeWidth="1.05"
                      className="aea-state-in transition-all duration-200 hover:brightness-95 cursor-pointer"
                      onMouseEnter={() => setHoveredStateName(loc.name)}
                      onMouseLeave={() => setHoveredStateName(null)}
                      onClick={() => setViewMode('mp')}
                    />
                  );
                })}

              {/* SLIGHTLY POPPED-OUT 3D MADHYA PRADESH LAYER (Levitates + MP label + Golden yellow outline on hover) */}
              {IndiaMapData.locations
                .filter((l) => l.id === 'mp')
                .map((mp) => (
                  <g
                    key={mp.id}
                    className={`cursor-pointer ${
                      isMpHovered ? 'aea-mp-levitate-hover' : 'aea-mp-levitate'
                    }`}
                    onClick={() => setViewMode('mp')}
                    onMouseEnter={() => {
                      setIsMpHovered(true);
                      setHoveredStateName('Madhya Pradesh · 3 Districts · 6 Blocks');
                    }}
                    onMouseLeave={() => {
                      setIsMpHovered(false);
                      setHoveredStateName(null);
                    }}
                  >
                    {/* Crisp 3D side extrusion wall */}
                    <path
                      d={mp.path}
                      transform="translate(0, 7)"
                      fill={isMpHovered ? '#ca8a04' : '#1d4ed8'}
                      className="transition-colors duration-250"
                    />
                    <path
                      d={mp.path}
                      transform="translate(0, 3.5)"
                      fill={isMpHovered ? '#eab308' : '#0284c7'}
                      className="transition-colors duration-250"
                    />
                    {/* Glossy top face with golden-yellow glow outline on hover */}
                    <path
                      ref={mpPathRef}
                      d={mp.path}
                      fill="url(#mp3dTop)"
                      stroke={isMpHovered ? '#facc15' : '#ffffff'}
                      strokeWidth={isMpHovered ? 4.4 : 2.2}
                      filter={isMpHovered ? 'url(#mpYellowGlow)' : 'url(#mpLiftShadow)'}
                      className="transition-all duration-250"
                    />
                    {/* Crisp Madhya Pradesh label mathematically dead-center inside MP */}
                    <text
                      x={mpCenter.x}
                      y={mpCenter.y - 4}
                      textAnchor="middle"
                      fontSize="16"
                      fontWeight="800"
                      letterSpacing="0.3"
                      fill="#ffffff"
                      className="pointer-events-none select-none"
                      style={{ textShadow: '0 1px 4px rgba(15,23,42,0.5)' }}
                    >
                      <tspan x={mpCenter.x} dy="0">Madhya</tspan>
                      <tspan x={mpCenter.x} dy="18">Pradesh</tspan>
                    </text>
                  </g>
                ))}

              {/* All 3 Target District Markers with double pulsing beacon rings */}
              {AEA_DISTRICTS.map((d, i) => (
                <g
                  key={d.id}
                  transform={`translate(${d.indiaX}, ${isMpHovered ? d.indiaY - 12 : d.indiaY - 8})`}
                  className="cursor-pointer transition-transform duration-300"
                  onMouseEnter={() => setIsMpHovered(true)}
                  onMouseLeave={() => setIsMpHovered(false)}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDistrictClick(d.id);
                  }}
                >
                  <circle r="13" fill={d.color} fillOpacity="0.34" className="aea-pulse-ring" />
                  <circle
                    r="13"
                    fill={d.color}
                    fillOpacity="0.24"
                    className="aea-pulse-ring-delay"
                    style={{ animationDelay: `${i * 0.35 + 0.5}s` }}
                  />
                  <circle r="5.8" fill={d.color} stroke="#ffffff" strokeWidth="2" />
                </g>
              ))}
            </svg>

            {/* Aide et Action Logo Reveal Card positioned in empty bottom-left ocean space (ZERO overlap!) */}
            <div
              className={`pointer-events-none absolute bottom-3 left-3 z-20 transition-all duration-300 ease-out origin-bottom-left ${
                isMpHovered
                  ? 'opacity-100 scale-100 translate-y-0'
                  : 'opacity-0 scale-90 translate-y-2'
              }`}
            >
              <div className="aea-logo-halo rounded-2xl bg-white/95 backdrop-blur-md border-2 border-amber-300 px-3.5 py-2 flex flex-col gap-0.5">
                <AideEtActionLogo className="h-11" />
              </div>
            </div>

            {/* Interactive State Name Pill on Hover */}
            {hoveredStateName && (
              <div className="pointer-events-none absolute bottom-2 right-2 z-20 bg-slate-900/90 text-white rounded-full px-3 py-1 text-[10.5px] font-bold shadow-md animate-fade-in">
                {hoveredStateName}
              </div>
            )}
          </div>
        ) : (
          /* ================= 3D POP-OUT MP DISTRICTS & 6 BLOCKS ================= */
          <div key="mp-3d" className="aea-3d-pop-in relative w-full flex items-center justify-center">
            <svg
              viewBox="90 22 370 398"
              className="w-full max-w-[465px] h-auto max-h-[370px] select-none overflow-visible"
              role="img"
              aria-label="3D Madhya Pradesh map with Dindori, Mandla, Balaghat districts and 6 blocks"
              onMouseLeave={() => setHoveredDistrict(null)}
            >
              <defs>
                <linearGradient id="glossTop" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                </linearGradient>
              </defs>

              {AEA_DISTRICTS.map((district) => {
                const isSelected = selectedDistrictId === district.id;
                const isDimmed = selectedDistrictId !== null && !isSelected;
                return (
                  <g
                    key={district.id}
                    className="cursor-pointer transition-opacity duration-200"
                    style={{ opacity: isDimmed ? 0.3 : 1 }}
                    onClick={() => handleDistrictClick(district.id)}
                    onMouseEnter={() => setHoveredDistrict(district)}
                  >
                    {/* 3D Extruded District Base Thickness */}
                    <path
                      d={district.districtPath}
                      transform="translate(0, 12)"
                      fill={district.colorDark}
                      fillOpacity="0.45"
                    />
                    <path
                      d={district.districtPath}
                      transform="translate(0, 6)"
                      fill={district.color}
                      fillOpacity="0.32"
                    />

                    {/* District Top Surface */}
                    <path
                      d={district.districtPath}
                      fill={isSelected ? district.softBg : '#ffffff'}
                      stroke={district.color}
                      strokeWidth={isSelected ? 3.2 : 2.2}
                    />

                    {/* 3D Elevated Glossy Target Blocks */}
                    {district.blocks.map((block) => {
                      const isBlockActive = selectedBlockId === block.id;
                      return (
                        <g
                          key={block.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleBlockClick(district.id, block.id);
                          }}
                          className={`cursor-pointer aea-3d-block ${
                            isBlockActive ? 'aea-3d-block-active' : ''
                          }`}
                        >
                          {/* 3D Side Wall */}
                          <path
                            d={block.svgPath}
                            transform="translate(0, 8)"
                            fill={district.colorDark}
                          />
                          {/* Block Top Face */}
                          <path
                            d={block.svgPath}
                            fill={district.color}
                            stroke={isBlockActive ? '#0f172a' : '#ffffff'}
                            strokeWidth={isBlockActive ? 2.6 : 1.7}
                          />
                          {/* Specular Shine Overlay */}
                          <path
                            d={block.svgPath}
                            fill="url(#glossTop)"
                            className="pointer-events-none"
                          />
                          {/* Crisp Block Label */}
                          <text
                            x={block.labelX}
                            y={block.labelY}
                            textAnchor="middle"
                            fontSize="9.8"
                            fontWeight="800"
                            fill="#ffffff"
                            className="pointer-events-none"
                            style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}
                          >
                            {block.name.toUpperCase()}
                          </text>
                        </g>
                      );
                    })}

                    {/* District Floating Label Pill */}
                    <g transform={`translate(${district.labelX}, ${district.labelY + 14})`}>
                      <rect
                        x="-42"
                        y="-10"
                        width="84"
                        height="19"
                        rx="9.5"
                        fill={isSelected ? district.colorDark : '#ffffff'}
                        stroke={district.color}
                        strokeWidth="1.8"
                      />
                      <text
                        y="3.5"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill={isSelected ? '#ffffff' : '#0f172a'}
                      >
                        {district.name.toUpperCase()}
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>

            {hoveredDistrict && !selectedDistrictId && (
              <div className="pointer-events-none absolute bottom-1 right-1 bg-slate-900/90 text-white rounded-lg px-2 py-1 text-[10px] font-bold">
                {hoveredDistrict.name}: {hoveredDistrict.blocks.map((b) => b.name).join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Crisp Footer Bar */}
      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-sky-100">
        <span>
          {viewMode === 'india'
            ? 'Click MP to pop out 3D districts & blocks'
            : 'Click any raised block to filter charts'}
        </span>
        <span className="font-bold text-sky-600">60 GPs · 3D Live Sync</span>
      </div>
    </div>
  );
};
