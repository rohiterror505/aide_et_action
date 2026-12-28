import React, { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  AEA_DISTRICTS,
  AeaDistrict,
  AeaDistrictId,
  getDistrictById,
} from '../data/aeaTargets';
import { School } from '../types/school';
import { getStageById, StageId } from '../data/stages';
import {
  BLOOM_LEVEL_DEFS,
  getSchoolBloomBands,
  getSchoolCompetencyBands,
  getSchoolStageSubjectResult,
} from '../utils/stageAnalytics';
import { avg, round1 } from '../utils/analytics';
import { ReportMode } from './Sidebar';

interface AeaMadhyaPradeshMapProps {
  selectedDistrictId: AeaDistrictId | null;
  onSelectDistrict: (id: AeaDistrictId | null) => void;
  selectedBlockId: string | null;
  onSelectBlock: (id: string | null) => void;
  onBackToIndia: () => void;
  mode: ReportMode;
  schools: School[];
  stageId: StageId;
}

const DISTRICT_OFFSET: Record<AeaDistrictId, number> = {
  dindori: -3.2,
  mandla: -1.4,
  balaghat: -2.6,
};

const BLOCK_OFFSET: Record<string, number> = {
  samnapur: -1.8,
  bajag: -4.1,
  bichiya: -1.1,
  mawai: -2.3,
  baihar: -2.1,
  birsa: -3.4,
};

const clampPct = (v: number) => Math.max(12, Math.min(98, round1(v)));

export const AeaMadhyaPradeshMap: React.FC<AeaMadhyaPradeshMapProps> = ({
  selectedDistrictId,
  onSelectDistrict,
  selectedBlockId,
  onSelectBlock,
  onBackToIndia,
  mode,
  schools,
  stageId,
}) => {
  const [hoveredDistrict, setHoveredDistrict] = useState<AeaDistrict | null>(null);
  const stage = useMemo(() => getStageById(stageId), [stageId]);
  const activeDistrict = selectedDistrictId ? getDistrictById(selectedDistrictId) : null;
  const activeBlock =
    activeDistrict && selectedBlockId
      ? activeDistrict.blocks.find((b) => b.id === selectedBlockId) ?? null
      : null;

  // Scope schools to MP if present, otherwise use provided filtered pool
  const mpPool = useMemo(() => {
    const mp = schools.filter((s) => s.stateId === 'mp');
    return mp.length ? mp : schools;
  }, [schools]);

  // Offset represents drill-down variance for district/block level management view
  const scopeOffset = activeBlock
    ? BLOCK_OFFSET[activeBlock.id] ?? 0
    : activeDistrict
    ? DISTRICT_OFFSET[activeDistrict.id] ?? 0
    : 0;

  const scopeTitle = activeBlock
    ? `${activeBlock.name} Block`
    : activeDistrict
    ? `${activeDistrict.name} District`
    : 'MP Target Cluster (3 Districts · 6 Blocks)';

  // Mode 1: Marks-Wise Drill-Down Analytics
  const marksMetrics = useMemo(() => {
    const subjects = stage.subjects.map((subj) => {
      const baseAvg = avg(mpPool.map((s) => getSchoolStageSubjectResult(s, stage, subj, 'All').avgScore));
      const baseRisk = avg(mpPool.map((s) => getSchoolStageSubjectResult(s, stage, subj, 'All').below40Pct));
      return {
        label: subj.label.length > 7 ? subj.label.slice(0, 6) + '.' : subj.label,
        fullLabel: subj.label,
        score: clampPct(baseAvg + scopeOffset),
        risk: clampPct(baseRisk - scopeOffset * 0.65),
        color: subj.color,
      };
    });
    const overallAvg = round1(avg(subjects.map((s) => s.score)));
    const riskPct = round1(avg(subjects.map((s) => s.risk)));
    const excPct = clampPct(overallAvg > 60 ? (overallAvg - 44) * 0.85 : 14);
    const categories = [
      { label: 'OBC', score: clampPct(overallAvg - 1.2), color: '#38bdf8' },
      { label: 'SC', score: clampPct(overallAvg - 4.6), color: '#f472b6' },
      { label: 'ST', score: clampPct(overallAvg - 6.2), color: '#facc15' },
      { label: 'Gen', score: clampPct(overallAvg + 3.5), color: '#2dd4bf' },
    ];
    return { subjects, overallAvg, riskPct, excPct, categories };
  }, [mpPool, stage, scopeOffset]);

  // Mode 2: Competency-Wise Drill-Down Analytics
  const competencyMetrics = useMemo(() => {
    const subj = stage.subjects[0];
    const items = subj.competencies.slice(0, 5).map((comp) => {
      const baseScore = avg(
        mpPool.map((s) => getSchoolCompetencyBands(s, stage, subj, comp.code, 'All').score)
      );
      const baseRisk = avg(
        mpPool.map((s) => getSchoolCompetencyBands(s, stage, subj, comp.code, 'All').below40Pct)
      );
      return {
        code: comp.code,
        title: comp.title,
        score: clampPct(baseScore + scopeOffset),
        risk: clampPct(baseRisk - scopeOffset * 0.6),
        color: subj.color,
      };
    });
    const avgMastery = round1(avg(items.map((i) => i.score)));
    const avgRisk = round1(avg(items.map((i) => i.risk)));
    return { subjectLabel: subj.label, subjectColor: subj.color, items, avgMastery, avgRisk };
  }, [mpPool, stage, scopeOffset]);

  // Mode 3: Bloom's Levels Drill-Down Analytics
  const bloomMetrics = useMemo(() => {
    const subj = stage.subjects[0];
    const colors = ['#38bdf8', '#60a5fa', '#facc15', '#2dd4bf', '#f472b6', '#e879f9'];
    const items = BLOOM_LEVEL_DEFS.map((b, idx) => {
      const base = avg(mpPool.map((s) => getSchoolBloomBands(s, stage, subj, b.key, 'All').score));
      return {
        label: b.label.slice(0, 5),
        fullLabel: b.label,
        tier: b.tier,
        score: clampPct(base + scopeOffset),
        color: colors[idx % colors.length],
      };
    });
    const lotsAvg = round1(avg(items.filter((i) => i.tier === 'LOTS').map((i) => i.score)));
    const hotsAvg = round1(avg(items.filter((i) => i.tier === 'HOTS').map((i) => i.score)));
    return { subjectLabel: subj.label, items, lotsAvg, hotsAvg };
  }, [mpPool, stage, scopeOffset]);

  const modeBadgeLabel =
    mode === 'marks' ? 'Marks-Wise' : mode === 'competency' ? 'Competency-Wise' : 'Bloom’s Levels';

  return (
    <div className="aea-zoom-in grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
      {/* Compact MP District & Block Map (NO dotted lines, all districts & blocks marked) */}
      <div className="lg:col-span-6 relative rounded-xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 via-white to-pink-50/45 overflow-hidden flex flex-col min-h-[300px]">
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-sky-100 bg-white/85 flex-wrap">
          <div className="flex items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={onBackToIndia}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
            >
              <ArrowLeft className="w-3 h-3" />
              India
            </button>
            <span className="text-slate-300">/</span>
            <button
              type="button"
              onClick={() => {
                onSelectDistrict(null);
                onSelectBlock(null);
              }}
              className={`px-2 py-0.5 rounded-full font-bold ${
                !activeDistrict ? 'bg-sky-400 text-white' : 'text-slate-600 hover:bg-sky-50'
              }`}
            >
              MP
            </button>
            {activeDistrict && (
              <>
                <span className="text-slate-300">/</span>
                <button
                  type="button"
                  onClick={() => onSelectBlock(null)}
                  className="px-2 py-0.5 rounded-full text-white font-bold"
                  style={{ backgroundColor: activeDistrict.color }}
                >
                  {activeDistrict.name}
                </button>
              </>
            )}
            {activeBlock && (
              <>
                <span className="text-slate-300">/</span>
                <span className="font-bold text-slate-800">{activeBlock.name}</span>
              </>
            )}
          </div>
          <span className="text-[10px] font-bold text-slate-500">Click district or block</span>
        </div>

        <div className="relative flex-1 flex items-center justify-center p-2">
          <svg
            viewBox="0 0 560 430"
            className="w-full max-w-[430px] h-auto max-h-[285px] select-none"
            role="img"
            aria-label="Madhya Pradesh target districts: Dindori, Mandla, Balaghat and 6 blocks"
            onMouseLeave={() => setHoveredDistrict(null)}
          >
            <defs>
              <filter id="aeaSoftShadow" x="-12%" y="-12%" width="124%" height="124%">
                <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#0f172a" floodOpacity="0.09" />
              </filter>
            </defs>

            <g filter="url(#aeaSoftShadow)">
              {AEA_DISTRICTS.map((district) => {
                const isSelected = selectedDistrictId === district.id;
                const isDimmed = selectedDistrictId !== null && !isSelected;
                return (
                  <g
                    key={district.id}
                    className="cursor-pointer transition-opacity duration-200"
                    style={{ opacity: isDimmed ? 0.32 : 1 }}
                    onClick={() => {
                      onSelectDistrict(district.id);
                      onSelectBlock(null);
                    }}
                    onMouseEnter={() => setHoveredDistrict(district)}
                  >
                    <path
                      d={district.districtPath}
                      fill={isSelected ? district.softBg : '#ffffff'}
                      stroke={district.color}
                      strokeWidth={isSelected ? 3 : 2}
                    />

                    {district.blocks.map((block) => {
                      const isBlockActive = selectedBlockId === block.id;
                      return (
                        <g
                          key={block.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDistrict(district.id);
                            onSelectBlock(isBlockActive ? null : block.id);
                          }}
                          className="cursor-pointer"
                        >
                          <path
                            d={block.svgPath}
                            fill={district.color}
                            fillOpacity={isBlockActive ? 1 : isSelected ? 0.88 : 0.78}
                            stroke={isBlockActive ? '#0f172a' : '#ffffff'}
                            strokeWidth={isBlockActive ? 2.5 : 1.5}
                            className="transition-all duration-150 hover:brightness-110"
                          />
                          <text
                            x={block.labelX}
                            y={block.labelY}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="800"
                            fill="#ffffff"
                            className="pointer-events-none"
                            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}
                          >
                            {block.name.toUpperCase()}
                          </text>
                        </g>
                      );
                    })}

                    <g transform={`translate(${district.labelX}, ${district.labelY + 18})`}>
                      <rect
                        x="-42"
                        y="-10"
                        width="84"
                        height="18"
                        rx="9"
                        fill={isSelected ? district.colorDark : 'rgba(255,255,255,0.96)'}
                        stroke={district.color}
                        strokeWidth="1.4"
                      />
                      <text
                        y="3"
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
            </g>
          </svg>

          {hoveredDistrict && !activeDistrict && (
            <div className="pointer-events-none absolute bottom-2 right-2 bg-slate-900/90 text-white rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold">
              {hoveredDistrict.name}: {hoveredDistrict.blocks.map((b) => b.name).join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Mode-Specific Management Assessment Analysis for Selected MP / District / Block */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600">
              {modeBadgeLabel} · {stage.shortLabel}
            </span>
            <h3 className="text-[15px] font-extrabold text-slate-900 leading-tight">
              {scopeTitle}
            </h3>
          </div>
          {activeDistrict && (
            <div className="flex items-center gap-1 flex-wrap justify-end">
              {activeDistrict.blocks.map((b) => {
                const isB = activeBlock?.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBlock(isB ? null : b.id)}
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border transition-all ${
                      isB ? 'text-white border-transparent' : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                    style={isB ? { backgroundColor: activeDistrict.color } : undefined}
                  >
                    {b.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* MARKS-WISE DRILL-DOWN PANEL */}
        {mode === 'marks' && (
          <div className="space-y-2.5 flex-1">
            <div className="grid grid-cols-3 gap-2">
              <MiniKpi label="Avg Score" value={`${marksMetrics.overallAvg}%`} accent="#38bdf8" />
              <MiniKpi label="<40% At-Risk" value={`${marksMetrics.riskPct}%`} accent="#f472b6" />
              <MiniKpi label="81–100% Exc." value={`${marksMetrics.excPct}%`} accent="#2dd4bf" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-7 rounded-lg bg-slate-50/70 border border-slate-100 p-2">
                <div className="text-[10px] font-bold text-slate-600 mb-1">By Subject (%)</div>
                <div className="h-[115px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={marksMetrics.subjects} margin={{ top: 4, right: 4, left: -26, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 9.5, fontWeight: 600 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                      <Tooltip formatter={(v: number) => [`${v}%`, 'Avg']} />
                      <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={20}>
                        {marksMetrics.subjects.map((s) => (
                          <Cell key={s.fullLabel} fill={s.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="sm:col-span-5 rounded-lg bg-slate-50/70 border border-slate-100 p-2">
                <div className="text-[10px] font-bold text-slate-600 mb-1">By Category (%)</div>
                <div className="h-[115px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={marksMetrics.categories} margin={{ top: 4, right: 4, left: -26, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 9.5, fontWeight: 600 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                      <Tooltip formatter={(v: number) => [`${v}%`, 'Avg']} />
                      <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={18}>
                        {marksMetrics.categories.map((c) => (
                          <Cell key={c.label} fill={c.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* COMPETENCY-WISE DRILL-DOWN PANEL */}
        {mode === 'competency' && (
          <div className="space-y-2.5 flex-1">
            <div className="grid grid-cols-2 gap-2">
              <MiniKpi
                label={`${competencyMetrics.subjectLabel} Mastery`}
                value={`${competencyMetrics.avgMastery}%`}
                accent={competencyMetrics.subjectColor}
              />
              <MiniKpi label="Lagging (<40%)" value={`${competencyMetrics.avgRisk}%`} accent="#f472b6" />
            </div>

            <div className="rounded-lg bg-slate-50/70 border border-slate-100 p-2">
              <div className="text-[10px] font-bold text-slate-600 mb-1">
                Competency Mastery ({competencyMetrics.subjectLabel})
              </div>
              <div className="h-[125px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={competencyMetrics.items}
                    layout="vertical"
                    margin={{ top: 2, right: 24, left: -6, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 9 }} />
                    <YAxis type="category" dataKey="code" width={46} tick={{ fontSize: 10, fontWeight: 700 }} />
                    <Tooltip formatter={(v: number) => [`${v}%`, 'Mastery']} />
                    <Bar dataKey="score" fill={competencyMetrics.subjectColor} radius={[0, 4, 4, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* BLOOM'S LEVELS DRILL-DOWN PANEL */}
        {mode === 'blooms' && (
          <div className="space-y-2.5 flex-1">
            <div className="grid grid-cols-2 gap-2">
              <MiniKpi label="LOTS Avg (Rem · Und)" value={`${bloomMetrics.lotsAvg}%`} accent="#38bdf8" />
              <MiniKpi label="HOTS Avg (App–Cre)" value={`${bloomMetrics.hotsAvg}%`} accent="#f472b6" />
            </div>

            <div className="rounded-lg bg-slate-50/70 border border-slate-100 p-2">
              <div className="text-[10px] font-bold text-slate-600 mb-1">
                Bloom’s Taxonomy ({bloomMetrics.subjectLabel})
              </div>
              <div className="h-[125px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bloomMetrics.items} margin={{ top: 4, right: 4, left: -26, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 9.5, fontWeight: 600 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                    <Tooltip formatter={(v: number) => [`${v}%`, 'Score']} />
                    <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={22}>
                      {bloomMetrics.items.map((item) => (
                        <Cell key={item.fullLabel} fill={item.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        <div className="text-[9.5px] text-slate-400">
          Modeled district/block breakdown anchored to {stage.shortLabel} assessment data.
        </div>
      </div>
    </div>
  );
};

const MiniKpi: React.FC<{ label: string; value: string; accent: string }> = ({
  label,
  value,
  accent,
}) => (
  <div className="rounded-lg border border-slate-200/80 bg-slate-50/60 px-2.5 py-2 border-l-4" style={{ borderLeftColor: accent }}>
    <div className="text-[9.5px] font-bold uppercase tracking-wide text-slate-500 truncate">
      {label}
    </div>
    <div className="text-base font-extrabold text-slate-900 mt-0.5 leading-none">{value}</div>
  </div>
);
