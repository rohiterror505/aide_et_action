import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
  ReferenceLine,
} from 'recharts';
import {
  Award,
  Download,
  Search,
  CheckSquare,
  Square,
  AlertTriangle,
  ArrowUpNarrowWide,
  ArrowDownWideNarrow,
  MapPin,
} from 'lucide-react';
import { School, Zone } from '../types/school';
import { ZONE_COLORS } from '../data/benchmarks';
import { getStageById, StageId } from '../data/stages';
import { AEA_DISTRICTS, AeaDistrictId, getAeaScopeLabel, getAeaScopeOffset } from '../data/aeaTargets';
import { avg, round1, ZONES } from '../utils/analytics';
import {
  getSchoolCompetencyBands,
  getSchoolCompetencyScore,
  getZoneCompetencyBreakdown,
} from '../utils/stageAnalytics';
import { ButterflyHalf, ButterflyRow, UrgentSupportBanner } from './MarksWisePanels';
import { FourBandBar } from './FourBandBar';
import { MpCompactMapCard } from './MpCompactMapCard';
import { DistrictCurlyFooter } from './DistrictCurlyFooter';

interface CompetencyWiseViewProps {
  allSchools: School[];
  zoneFilter: Zone | 'All';
  onChangeZone: (z: Zone | 'All') => void;
  pinnedIds: string[];
  onTogglePin: (id: string) => void;
  stageId?: StageId;
  onChangeStage?: (id: StageId) => void;
  onOpenMap?: () => void;
  mpDistrictId?: AeaDistrictId | null;
  mpBlockId?: string | null;
  onChangeMpScope?: (districtId: AeaDistrictId | null, blockId: string | null) => void;
}

type DrillMode = 'zones' | 'schools' | 'butterfly';

export const CompetencyWiseView: React.FC<CompetencyWiseViewProps> = ({
  allSchools,
  zoneFilter,
  onChangeZone,
  pinnedIds,
  onTogglePin,
  stageId: controlledStageId,
  mpDistrictId = null,
  mpBlockId = null,
  onChangeMpScope,
}) => {
  const stageId = controlledStageId ?? 'stage1';
  const [localDistrictId, setLocalDistrictId] = useState<AeaDistrictId | null>(null);
  const [localBlockId, setLocalBlockId] = useState<string | null>(null);
  const activeDistrictId = onChangeMpScope ? mpDistrictId : localDistrictId;
  const activeBlockId = onChangeMpScope ? mpBlockId : localBlockId;
  const handleSelectMpScope = (d: AeaDistrictId | null, b: string | null) => {
    if (onChangeMpScope) onChangeMpScope(d, b);
    else {
      setLocalDistrictId(d);
      setLocalBlockId(b);
    }
  };
  const scopeOffset = getAeaScopeOffset(activeDistrictId, activeBlockId);
  const scopeLabel = getAeaScopeLabel(activeDistrictId, activeBlockId);
  const clampPct = (v: number) => Math.max(0, Math.min(100, round1(v)));
  const [selectedGrade, setSelectedGrade] = useState<string | 'All'>('All');
  const [subjectId, setSubjectId] = useState<string>('science');
  const [selectedCodeBySubject, setSelectedCodeBySubject] = useState<Record<string, string>>({});
  const [drillMode, setDrillMode] = useState<DrillMode>('butterfly');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  React.useEffect(() => {
    setSelectedGrade('All');
    const nextStage = getStageById(stageId);
    if (!nextStage.subjects.some((s) => s.id === subjectId)) {
      setSubjectId(nextStage.subjects[0].id);
    }
    setSearchQuery('');
  }, [stageId]);

  const stage = useMemo(() => getStageById(stageId), [stageId]);

  const activeSubject = useMemo(() => {
    return stage.subjects.find((s) => s.id === subjectId) ?? stage.subjects[0];
  }, [stage, subjectId]);

  const scopedSchools = useMemo(() => {
    let list = allSchools;
    if (activeDistrictId) {
      const distName = activeDistrictId.toLowerCase();
      list = list.filter((s) => s.city.toLowerCase().includes(distName));
    }
    if (activeBlockId) {
      const blockMatch = activeBlockId === 'bichiya' ? 'bichhiya' : activeBlockId.toLowerCase();
      list = list.filter((s) => s.city.toLowerCase().includes(blockMatch));
    }
    return list.length ? list : allSchools;
  }, [allSchools, activeDistrictId, activeBlockId]);

  const selectedCode = useMemo(() => {
    const key = `${stage.id}-${activeSubject.id}`;
    const stored = selectedCodeBySubject[key];
    if (stored && activeSubject.competencies.some((c) => c.code === stored)) {
      return stored;
    }
    return activeSubject.competencies[0]?.code ?? '';
  }, [stage.id, activeSubject, selectedCodeBySubject]);

  const setCode = (code: string) => {
    setSelectedCodeBySubject((prev) => ({
      ...prev,
      [`${stage.id}-${activeSubject.id}`]: code,
    }));
  };

  const selectedCompDef = useMemo(
    () => activeSubject.competencies.find((c) => c.code === selectedCode) ?? activeSubject.competencies[0],
    [activeSubject, selectedCode]
  );

  // Stages now live in the sidebar tree

  // Left chart: All competencies for the active Subject at a glance
  const atAGlanceData = useMemo(() => {
    return activeSubject.competencies.map((comp) => {
      const score = scopedSchools.length
        ? round1(avg(scopedSchools.map((s) => getSchoolCompetencyScore(s, stage, activeSubject, comp.code, selectedGrade))))
        : 0;
      return { code: comp.code, title: comp.title, score };
    });
  }, [activeSubject, scopedSchools, stage, selectedGrade]);

  // Right chart: Selected Competency (shows single Group Avg bar when all 160 selected, or Zone vs Group Avg)
  const compareAvgData = useMemo(() => {
    const scopeScore = scopedSchools.length
      ? round1(avg(scopedSchools.map((s) => getSchoolCompetencyScore(s, stage, activeSubject, selectedCode, selectedGrade))))
      : 0;
    const netScore = round1(
      avg(allSchools.map((s) => getSchoolCompetencyScore(s, stage, activeSubject, selectedCode, selectedGrade)))
    );
    if (!activeDistrictId) {
      return [{ name: 'MP Avg (60 GPs)', score: netScore, fill: activeSubject.color }];
    }
    return [
      { name: 'MP Avg (60 GPs)', score: netScore, fill: '#94a3b8' },
      { name: scopeLabel.split(' · ').slice(-1)[0].replace(' District', ''), score: clampPct(scopeScore), fill: activeSubject.color },
    ];
  }, [scopedSchools, allSchools, stage, activeSubject, selectedCode, selectedGrade, activeDistrictId, scopeOffset, scopeLabel]);

  // Distinct District comparison for the selected competency (Dindori vs Mandla vs Balaghat)
  const districtCompareData = useMemo(() => {
    return AEA_DISTRICTS.map((d) => {
      const ds = allSchools.filter((s) => s.city.toLowerCase().includes(d.id.toLowerCase()));
      const score = ds.length
        ? round1(avg(ds.map((s) => getSchoolCompetencyScore(s, stage, activeSubject, selectedCode, selectedGrade))))
        : 0;
      return { id: d.id, name: d.name, score, color: d.color };
    });
  }, [allSchools, stage, activeSubject, selectedCode, selectedGrade]);

  // Distinct 6-Block comparison for the selected competency
  const blockCompareData = useMemo(() => {
    const blocks: { districtId: AeaDistrictId; blockId: string; name: string; color: string; match: string }[] = [];
    for (const d of AEA_DISTRICTS) {
      for (const b of d.blocks) {
        blocks.push({
          districtId: d.id,
          blockId: b.id,
          name: b.name,
          color: d.color,
          match: b.id === 'bichiya' ? 'bichhiya' : b.id.toLowerCase(),
        });
      }
    }
    return blocks.map((b) => {
      const bs = allSchools.filter((s) => s.city.toLowerCase().includes(b.match));
      const score = bs.length
        ? round1(avg(bs.map((s) => getSchoolCompetencyScore(s, stage, activeSubject, selectedCode, selectedGrade))))
        : 0;
      const clamp = (v: number) => Math.max(0, Math.min(100, round1(v)));
      return {
        ...b,
        score,
        boys: clamp(score - 1.4),
        girls: clamp(score + 1.4),
        obc: clamp(score - 1.2),
        sc: clamp(score - 4.6),
        st: clamp(score - 6.2),
        general: clamp(score + 3.5),
      };
    });
  }, [allSchools, stage, activeSubject, selectedCode, selectedGrade]);

  const compBlockAvg = round1(avg(blockCompareData.map((b) => b.score)));

  // Side-by-side Literacy (Left) & Numeracy (Right) 6-block mastery arrays matching Marks-Wise
  const buildSubjCompBlocks = (subj: typeof activeSubject, code: string) => {
    const blocks: { districtId: AeaDistrictId; blockId: string; name: string; color: string; match: string }[] = [];
    for (const d of AEA_DISTRICTS) {
      for (const b of d.blocks) {
        blocks.push({
          districtId: d.id,
          blockId: b.id,
          name: b.name,
          color: d.color,
          match: b.id === 'bichiya' ? 'bichhiya' : b.id.toLowerCase(),
        });
      }
    }
    const points = blocks.map((b) => {
      const bs = allSchools.filter((s) => s.city.toLowerCase().includes(b.match));
      const score = bs.length
        ? round1(avg(bs.map((s) => getSchoolCompetencyScore(s, stage, subj, code, selectedGrade))))
        : 0;
      return { ...b, score };
    });
    const avgScore = round1(avg(points.map((p) => p.score)));
    return { subj, code, points, avgScore };
  };

  const literacySubj = stage.subjects[0];
  const numeracySubj = stage.subjects[1] ?? stage.subjects[0];
  const litCode =
    selectedCodeBySubject[literacySubj.id] &&
    literacySubj.competencies.some((c) => c.code === selectedCodeBySubject[literacySubj.id])
      ? selectedCodeBySubject[literacySubj.id]
      : literacySubj.competencies[0]?.code ?? '';
  const numCode =
    selectedCodeBySubject[numeracySubj.id] &&
    numeracySubj.competencies.some((c) => c.code === selectedCodeBySubject[numeracySubj.id])
      ? selectedCodeBySubject[numeracySubj.id]
      : numeracySubj.competencies[0]?.code ?? '';

  const literacyCompData = useMemo(
    () => buildSubjCompBlocks(literacySubj, litCode),
    [allSchools, stage, literacySubj, litCode, selectedGrade]
  );
  const numeracyCompData = useMemo(
    () => buildSubjCompBlocks(numeracySubj, numCode),
    [allSchools, stage, numeracySubj, numCode, selectedGrade]
  );

  // Bottom chart: By Zone drill-down for the selected competency
  const zoneBars = useMemo(
    () => getZoneCompetencyBreakdown(allSchools, stage, activeSubject, selectedCode, selectedGrade),
    [allSchools, stage, activeSubject, selectedCode, selectedGrade]
  );

  // Bottom table & 4-Band Butterfly rows for the selected competency
  const schoolRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedSchools
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.stateName.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q)
        );
      })
      .map((s) => {
        const b = getSchoolCompetencyBands(s, stage, activeSubject, selectedCode, selectedGrade);
        return {
          school: s,
          score: b.score,
          assessed: b.assessed,
          below40Count: b.below40Count,
          below40Pct: b.below40Pct,
          adequatePct: b.adequatePct,
          goodPct: b.goodPct,
          excellentPct: b.excellentPct,
          avgScore: b.score,
        } as ButterflyRow & { score: number };
      })
      .sort((a, b) => a.score - b.score);
  }, [scopedSchools, stage, activeSubject, selectedCode, selectedGrade, searchQuery]);

  const butterflyRanked = useMemo(() => {
    return [...schoolRows].sort((a, b) => {
      if (a.below40Pct !== b.below40Pct) {
        return sortOrder === 'asc' ? a.below40Pct - b.below40Pct : b.below40Pct - a.below40Pct;
      }
      return sortOrder === 'asc' ? b.excellentPct - a.excellentPct : a.excellentPct - b.excellentPct;
    });
  }, [schoolRows, sortOrder]);

  const butterflySplit = Math.ceil(butterflyRanked.length / 2);
  const butterflyLeft = butterflyRanked.slice(0, butterflySplit);
  const butterflyRight = butterflyRanked.slice(butterflySplit);

  const handleExportCsv = () => {
    const headers = ['Code', 'School', 'City', 'State', 'Zone', 'Board', 'Stage', 'Subject', 'Competency', 'Mastery %'];
    const rows = schoolRows.map((r) => [
      r.school.code,
      `"${r.school.name}"`,
      r.school.city,
      r.school.stateName,
      r.school.zone,
      r.school.board,
      stage.shortLabel,
      activeSubject.label,
      selectedCode,
      r.score,
    ]);
    const csv = [headers.join(','), ...rows.map((x) => x.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `align-competency-${stage.id}-${activeSubject.id}-${selectedCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#114b9e] tracking-tight flex items-center gap-2">
            <Award className="w-6 h-6 text-[#f97316]" />
            Competency-Wise Analysis — Stage &amp; Subject
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Competency mastery (<b>C-1.1, C-1.2…</b>) by stage &amp; subject
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <select
            value={activeDistrictId ?? 'All'}
            onChange={(e) => {
              const val = e.target.value;
              handleSelectMpScope(val === 'All' ? null : (val as AeaDistrictId), null);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#114b9e]"
          >
            <option value="All">All Districts (3)</option>
            {AEA_DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>

          <select
            value={activeBlockId ?? 'All'}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'All') {
                handleSelectMpScope(activeDistrictId, null);
              } else {
                const owner = AEA_DISTRICTS.find((d) => d.blocks.some((b) => b.id === val));
                handleSelectMpScope(owner?.id ?? activeDistrictId, val);
              }
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#114b9e]"
          >
            <option value="All">All Blocks ({activeDistrictId ? 2 : 6})</option>
            {(activeDistrictId
              ? AEA_DISTRICTS.filter((d) => d.id === activeDistrictId)
              : AEA_DISTRICTS
            ).flatMap((d) =>
              d.blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {!activeDistrictId ? `(${d.name})` : ''}
                </option>
              ))
            )}
          </select>

          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#114b9e]"
          >
            <option value="All">Holistic ({stage.gradeRange})</option>
            {stage.grades.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Balanced Hero Row: Large 3D Map + Linked Competency Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-6">
          <MpCompactMapCard
            selectedDistrictId={activeDistrictId}
            selectedBlockId={activeBlockId}
            onSelectScope={handleSelectMpScope}
            stageLabel={stage.shortLabel}
          />
        </div>
        <div className="xl:col-span-6 card-surface p-4 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600">
                {scopeLabel} · {stage.label} ({stage.gradeRange})
              </div>
              <h2 className="text-[15px] font-extrabold text-slate-900">
                {activeSubject.label} — Competency Mastery
              </h2>
            </div>

            <div className="inline-flex bg-slate-100 border border-slate-200 rounded-lg p-0.5 shadow-xs">
              {stage.subjects.map((s) => {
                const active = s.id === activeSubject.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubjectId(s.id)}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${
                      active ? 'text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                    style={active ? { backgroundColor: s.color } : undefined}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="h-[340px] w-full rounded-xl bg-slate-50/60 border border-slate-100 p-2.5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={activeSubject.competencies.map((comp) => ({
                  code: comp.code,
                  score: clampPct(
                    avg(
                      scopedSchools.map((s) =>
                        getSchoolCompetencyScore(s, stage, activeSubject, comp.code, selectedGrade)
                      )
                    )
                  ),
                }))}
                layout="vertical"
                margin={{ top: 4, right: 36, left: -4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="code" width={48} tick={{ fontSize: 10.5, fontWeight: 700 }} />
                <Tooltip formatter={(v: number) => [`${v}%`, scopeLabel]} />
                <Bar dataKey="score" fill={activeSubject.color} radius={[0, 5, 5, 0]} barSize={20}>
                  <LabelList dataKey="score" position="right" formatter={(v: number) => `${v}%`} style={{ fontSize: 10, fontWeight: 800, fill: '#334155' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ================================================================
          SIDE-BY-SIDE LITERACY & NUMERACY COMPETENCY COMPARISON
          ================================================================ */}
      <div className="space-y-4">
        <div className="space-y-4">
          {/* Side-by-Side Literacy (Left) & Numeracy (Right) 6-Block Comparison — Exact Marks-Wise Layout! */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            {[literacyCompData, numeracyCompData].map((series) => (
              <div key={series.subj.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div
                  className="px-3.5 py-2 flex items-center justify-between gap-2 text-white"
                  style={{ backgroundColor: series.subj.color }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wide">
                      {series.subj.label}
                    </span>
                    <span className="text-[10.5px] font-semibold bg-white/20 px-2 py-0.5 rounded-full">
                      Avg: {series.avgScore}%
                    </span>
                  </div>
                  <select
                    value={series.code}
                    onChange={(e) => {
                      setSubjectId(series.subj.id);
                      setSelectedCodeBySubject((prev) => ({
                        ...prev,
                        [series.subj.id]: e.target.value,
                      }));
                    }}
                    className="px-2 py-0.5 rounded-md bg-white text-slate-900 text-[11px] font-bold focus:outline-none"
                  >
                    {series.subj.competencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-3">
                  <div className="h-[210px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={series.points} margin={{ top: 18, right: 64, left: -20, bottom: 2 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10.5, fontWeight: 700, fill: '#334155' }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: '#64748b' }} />
                        <Tooltip
                          cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                          formatter={(val: number) => [`${val}%`, `${series.subj.label} · ${series.code}`]}
                        />
                        <ReferenceLine
                          y={series.avgScore}
                          stroke="#0f172a"
                          strokeDasharray="5 5"
                          strokeWidth={1.6}
                          label={{
                            value: `Avg ${series.avgScore}%`,
                            position: 'right',
                            fill: '#0f172a',
                            fontSize: 10,
                            fontWeight: 700,
                          }}
                        />
                        <Bar
                          dataKey="score"
                          radius={[6, 6, 0, 0]}
                          barSize={36}
                          className="cursor-pointer"
                          onClick={(d) => {
                            if (d && d.districtId && d.blockId) {
                              handleSelectMpScope(d.districtId as AeaDistrictId, String(d.blockId));
                            }
                          }}
                        >
                          {series.points.map((entry) => (
                            <Cell
                              key={entry.blockId}
                              fill={entry.color}
                              fillOpacity={!activeBlockId || activeBlockId === entry.blockId ? 0.95 : 0.35}
                            />
                          ))}
                          <LabelList dataKey="score" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 10, fontWeight: 700, fill: '#334155' }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <DistrictCurlyFooter
                    activeDistrictId={activeDistrictId}
                    onSelectDistrict={(dId) => handleSelectMpScope(dId, null)}
                    paddingClass="pl-[40px] pr-[64px]"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="text-[11.5px] text-slate-600 flex items-center gap-2 flex-wrap">
              <span className="px-1.5 py-0.5 rounded text-white text-[10.5px] font-bold" style={{ backgroundColor: activeSubject.color }}>
                {selectedCompDef?.code}
              </span>
              <span>{selectedCompDef?.title}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto flex-wrap">
              <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 shadow-xs">
                {stage.subjects.map((s) => {
                  const active = s.id === activeSubject.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSubjectId(s.id)}
                      className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all ${
                        active ? 'text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                      style={active ? { backgroundColor: s.color } : undefined}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>

              <select
                value={selectedCode}
                onChange={(e) => setCode(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#114b9e] shadow-xs"
              >
                {activeSubject.competencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Matching Marks-Wise Row: By Gender & By Category (3 Districts · 6 Blocks + Curly Brackets + Avg Value) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                  By Gender — {selectedCompDef?.code} (6 Blocks)
                </h3>
                <div className="flex items-center gap-3 text-[10.5px] font-bold">
                  <span className="inline-flex items-center gap-1 text-sky-600">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-sky-400" /> Boys
                  </span>
                  <span className="inline-flex items-center gap-1 text-pink-600">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-pink-400" /> Girls
                  </span>
                </div>
              </div>
              <div className="h-[205px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={blockCompareData} margin={{ top: 14, right: 64, left: -18, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: '#334155' }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 9.5, fill: '#64748b' }} />
                    <Tooltip
                      cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                      formatter={(v: number, name: string) => [`${v}%`, name]}
                    />
                    <ReferenceLine
                      y={compBlockAvg}
                      stroke="#0f172a"
                      strokeDasharray="5 5"
                      strokeWidth={1.5}
                      label={{
                        value: `Avg ${compBlockAvg}%`,
                        position: 'right',
                        fill: '#0f172a',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    />
                    <Bar dataKey="boys" name="Boys" fill="#38bdf8" radius={[4, 4, 0, 0]} barSize={16} />
                    <Bar dataKey="girls" name="Girls" fill="#f472b6" radius={[4, 4, 0, 0]} barSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <DistrictCurlyFooter
                activeDistrictId={activeDistrictId}
                onSelectDistrict={(dId) => handleSelectMpScope(dId, null)}
                paddingClass="pl-[42px] pr-[64px]"
              />
            </div>

            <div className="border border-slate-200 rounded-xl p-3.5 bg-white">
              <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                  By Category — {selectedCompDef?.code} (6 Blocks × 4)
                </h3>
                <div className="flex items-center gap-2.5 text-[10px] font-bold">
                  <span className="inline-flex items-center gap-1 text-sky-700">
                    <span className="w-2 h-2 rounded-[2px] bg-[#38bdf8]" /> OBC
                  </span>
                  <span className="inline-flex items-center gap-1 text-pink-700">
                    <span className="w-2 h-2 rounded-[2px] bg-[#f472b6]" /> SC
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <span className="w-2 h-2 rounded-[2px] bg-[#eab308]" /> ST
                  </span>
                  <span className="inline-flex items-center gap-1 text-teal-700">
                    <span className="w-2 h-2 rounded-[2px] bg-[#2dd4bf]" /> Gen
                  </span>
                </div>
              </div>
              <div className="h-[205px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={blockCompareData} margin={{ top: 14, right: 64, left: -18, bottom: 2 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700, fill: '#334155' }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 9.5, fill: '#64748b' }} />
                    <Tooltip
                      cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                      formatter={(v: number, name: string) => [`${v}%`, name]}
                    />
                    <ReferenceLine
                      y={compBlockAvg}
                      stroke="#0f172a"
                      strokeDasharray="5 5"
                      strokeWidth={1.5}
                      label={{
                        value: `Avg ${compBlockAvg}%`,
                        position: 'right',
                        fill: '#0f172a',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    />
                    <Bar dataKey="obc" name="OBC" fill="#38bdf8" radius={[3, 3, 0, 0]} barSize={10} />
                    <Bar dataKey="sc" name="SC" fill="#f472b6" radius={[3, 3, 0, 0]} barSize={10} />
                    <Bar dataKey="st" name="ST" fill="#eab308" radius={[3, 3, 0, 0]} barSize={10} />
                    <Bar dataKey="general" name="General" fill="#2dd4bf" radius={[3, 3, 0, 0]} barSize={10} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <DistrictCurlyFooter
                activeDistrictId={activeDistrictId}
                onSelectDistrict={(dId) => handleSelectMpScope(dId, null)}
                paddingClass="pl-[42px] pr-[64px]"
              />
            </div>
          </div>

          {/* Bottom Full-Width Drill-Down Card: By Zone | Problem Schools */}
          <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="text-xs font-bold text-slate-800">
                {selectedCompDef?.code} —{' '}
                {drillMode === 'butterfly'
                  ? `4-Band School Scale (${butterflyRanked.length} schools)`
                  : drillMode === 'zones'
                  ? 'Zone-Wise Comparison'
                  : `Schools Ranked Lowest First (${schoolRows.length})`}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex bg-slate-100 border border-slate-200 rounded-lg p-0.5">
                  <button
                    onClick={() => setDrillMode('butterfly')}
                    className={`px-3 py-1 rounded-md text-xs font-bold ${
                      drillMode === 'butterfly' ? 'bg-white text-[#114b9e] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    4-Band Scale
                  </button>
                  <button
                    onClick={() => setDrillMode('zones')}
                    className={`px-3 py-1 rounded-md text-xs font-bold ${
                      drillMode === 'zones' ? 'bg-white text-[#114b9e] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    By Zone
                  </button>
                  <button
                    onClick={() => setDrillMode('schools')}
                    className={`px-3 py-1 rounded-md text-xs font-bold ${
                      drillMode === 'schools' ? 'bg-white text-[#114b9e] shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Problem Schools
                  </button>
                </div>

                {drillMode === 'butterfly' && (
                  <div className="inline-flex bg-slate-100 border border-slate-200 rounded-lg p-0.5">
                    <button
                      onClick={() => setSortOrder('asc')}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold ${
                        sortOrder === 'asc' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      <ArrowUpNarrowWide className="w-3 h-3" /> Best First
                    </button>
                    <button
                      onClick={() => setSortOrder('desc')}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold ${
                        sortOrder === 'desc' ? 'bg-white text-rose-600 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      <ArrowDownWideNarrow className="w-3 h-3" /> Worst First
                    </button>
                  </div>
                )}

                {drillMode !== 'zones' && (
                  <>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search city..."
                        className="pl-8 pr-3 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#114b9e] focus:outline-none w-[145px]"
                      />
                    </div>
                    <button
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
                    >
                      <Download className="w-3.5 h-3.5" /> CSV
                    </button>
                  </>
                )}
              </div>
            </div>

            {drillMode === 'butterfly' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-x-4 gap-y-1.5 flex-wrap text-[11px] font-bold text-slate-700">
                  <span className="inline-flex items-center gap-1.5"><span className="w-3 h-2.5 rounded-[2px] border border-slate-700 bg-[#ef4444]" /> 0–40% Need Improvement</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-3 h-2.5 rounded-[2px] border border-slate-700 bg-[#f59e0b]" /> 41–60% Adequate</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-3 h-2.5 rounded-[2px] border border-slate-700 bg-[#3b82f6]" /> 61–80% Good</span>
                  <span className="inline-flex items-center gap-1.5"><span className="w-3 h-2.5 rounded-[2px] border border-slate-700 bg-[#10b981]" /> 81–100% Excellent</span>
                </div>
                <UrgentSupportBanner
                  rows={butterflyRanked}
                  pinnedIds={pinnedIds}
                  onTogglePin={onTogglePin}
                  onHover={setHoveredRowId}
                />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <ButterflyHalf
                    title={
                      sortOrder === 'asc'
                        ? `Ranks #1 – #${butterflyLeft.length} (Lowest <40% → Best)`
                        : `Ranks #1 – #${butterflyLeft.length} (Highest <40% → Priority)`
                    }
                    rows={butterflyLeft}
                    startRank={1}
                    hoveredRowId={hoveredRowId}
                    onHover={setHoveredRowId}
                    pinnedIds={pinnedIds}
                    onTogglePin={onTogglePin}
                  />
                  {butterflyRight.length > 0 && (
                    <ButterflyHalf
                      title={
                        sortOrder === 'asc'
                          ? `Ranks #${butterflySplit + 1} – #${butterflyRanked.length} (Higher <40% → Watch)`
                          : `Ranks #${butterflySplit + 1} – #${butterflyRanked.length} (Lower <40% → Strongest)`
                      }
                      rows={butterflyRight}
                      startRank={butterflySplit + 1}
                      hoveredRowId={hoveredRowId}
                      onHover={setHoveredRowId}
                      pinnedIds={pinnedIds}
                      onTogglePin={onTogglePin}
                    />
                  )}
                </div>
              </div>
            ) : drillMode === 'zones' ? (
              <div className="h-[210px] min-h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={zoneBars} margin={{ top: 20, right: 20, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="zone" tickFormatter={(v) => `${v} Zone`} tick={{ fontSize: 12, fontWeight: 700, fill: '#334155' }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10.5, fill: '#64748b' }} />
                    <Tooltip formatter={(val: number, name: string) => [`${val}%`, name]} />
                    <Bar
                      dataKey="score"
                      name={`${selectedCode} Avg %`}
                      radius={[6, 6, 0, 0]}
                      barSize={58}
                      className="cursor-pointer"
                      onClick={(d) => {
                        if (d && d.zone) {
                          onChangeZone(d.zone as Zone);
                          setDrillMode('schools');
                        }
                      }}
                    >
                      {zoneBars.map((entry) => (
                        <Cell
                          key={entry.zone}
                          fill={activeSubject.color}
                          fillOpacity={zoneFilter === 'All' || zoneFilter === entry.zone ? 0.95 : 0.35}
                        />
                      ))}
                      <LabelList dataKey="score" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 11.5, fontWeight: 800, fill: '#0f172a' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="overflow-auto max-h-[310px] rounded-lg border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#dce8fb] text-[#114b9e] z-10">
                    <tr>
                      <th className="py-2 px-2 w-8 text-center">Pin</th>
                      <th className="py-2 px-2 w-10 font-bold">#</th>
                      <th className="py-2 px-3 font-bold">School</th>
                      <th className="py-2 px-2 font-bold">Zone</th>
                      <th className="py-2 px-3 font-bold text-center">{selectedCode} Mastery</th>
                      <th className="py-2 px-3 font-bold min-w-[180px]">4-Band Split (Click for %)</th>
                      <th className="py-2 px-3 font-bold min-w-[140px]">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schoolRows.map((r, i) => {
                      const pinned = pinnedIds.includes(r.school.id);
                      const status =
                        r.score < 40
                          ? { label: 'Critical (<40%)', cls: 'bg-rose-100 text-rose-700' }
                          : r.score < 60
                          ? { label: 'Adequate (41–60%)', cls: 'bg-amber-100 text-amber-800' }
                          : r.score < 80
                          ? { label: 'Good (61–80%)', cls: 'bg-blue-100 text-blue-800' }
                          : { label: 'Strong (81%+)', cls: 'bg-emerald-100 text-emerald-800' };
                      return (
                        <tr key={r.school.id} className="hover:bg-blue-50/40">
                          <td className="py-2 px-2 text-center">
                            <button onClick={() => onTogglePin(r.school.id)} className="text-slate-400 hover:text-[#114b9e]">
                              {pinned ? <CheckSquare className="w-4 h-4 text-[#f97316]" /> : <Square className="w-4 h-4" />}
                            </button>
                          </td>
                          <td className="py-2 px-2 font-bold text-slate-500">{i + 1}</td>
                          <td className="py-2 px-3">
                            <div className="font-bold text-slate-800">{r.school.city}</div>
                            <div className="text-[10px] text-slate-500">{r.school.stateName} · {r.school.board}</div>
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                              style={{ backgroundColor: ZONE_COLORS[r.school.zone] }}
                            >
                              {r.school.zone}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center font-extrabold text-slate-900">{r.score}%</td>
                          <td className="py-2 px-3">
                            <FourBandBar
                              below40Pct={r.below40Pct}
                              adequatePct={r.adequatePct}
                              goodPct={r.goodPct}
                              excellentPct={r.excellentPct}
                              height={12}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${status.cls}`}>
                              {r.score < 40 && <AlertTriangle className="w-3 h-3" />}
                              {status.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
