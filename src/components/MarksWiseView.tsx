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
} from 'recharts';
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Search,
  CheckSquare,
  Square,
  AlertTriangle,
  BookOpen,
  ArrowUpNarrowWide,
  ArrowDownWideNarrow,
  MapPin,
} from 'lucide-react';
import { Board, School, Zone } from '../types/school';
import { ZONE_COLORS } from '../data/benchmarks';
import { getStageById, LEARNING_STAGES, StageId, StageSubjectMeta } from '../data/stages';
import { AEA_DISTRICTS, AeaDistrictId, getAeaScopeLabel, getAeaScopeOffset } from '../data/aeaTargets';
import { avg, round1, ZONES } from '../utils/analytics';
import {
  getSchoolStageSubjectResult,
  getSubjectBreakdownStats,
} from '../utils/stageAnalytics';
import { FourBandButterflySection, GrowthRatioSection } from './MarksWisePanels';
import { FourBandBar } from './FourBandBar';
import { ViewTabs } from './ViewTabs';
import { MpCompactMapCard } from './MpCompactMapCard';
import { ExamQuestionPanel } from './ExamQuestionPanel';
import { ClubbedDistrictCharts } from './ClubbedDistrictCharts';

type MarksSubTab = 'subjects' | 'growth' | 'exam';

interface MarksWiseViewProps {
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

export const MarksWiseView: React.FC<MarksWiseViewProps> = ({
  allSchools,
  zoneFilter,
  onChangeZone,
  pinnedIds,
  onTogglePin,
  stageId: controlledStageId,
  onChangeStage,
  mpDistrictId = null,
  mpBlockId = null,
  onChangeMpScope,
}) => {
  const [subTab, setSubTab] = useState<MarksSubTab>('subjects');
  const [localStageId, setLocalStageId] = useState<StageId>('stage1');
  const stageId = controlledStageId ?? localStageId;
  const setStageId = (id: StageId) => {
    if (onChangeStage) onChangeStage(id);
    else setLocalStageId(id);
  };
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
  const [drillSubjectId, setDrillSubjectId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [boardFilter, setBoardFilter] = useState<Board | 'All'>('All');
  const [sortBy, setSortBy] = useState<'risk' | 'lowAvg' | 'highAvg'>('risk');

  React.useEffect(() => {
    setSelectedGrade('All');
    setDrillSubjectId(null);
    setSearchQuery('');
  }, [stageId]);

  const stage = useMemo(() => getStageById(stageId), [stageId]);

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

  const drillSubject: StageSubjectMeta | null = useMemo(() => {
    if (!drillSubjectId) return null;
    return stage.subjects.find((s) => s.id === drillSubjectId) ?? null;
  }, [stage, drillSubjectId]);

  // Keep sub-tab switch bar clean now that 5 stages live in the sidebar
  const stageBadge = (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#114b9e] bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-lg">
      {stage.label} ({stage.gradeRange})
    </span>
  );

  // Summary cards for ALL common subjects in the active Stage & MP District/Block
  // Uses exact school-level data directly (NO double-counted scopeOffset!)
  const subjectCards = useMemo(() => {
    return stage.subjects.map((subj) => {
      const scopedResults = scopedSchools.map((s) =>
        getSchoolStageSubjectResult(s, stage, subj, selectedGrade)
      );
      const netResults = allSchools.map((s) =>
        getSchoolStageSubjectResult(s, stage, subj, selectedGrade)
      );
      const stats = getSubjectBreakdownStats(scopedResults);
      const netAvg = round1(
        netResults.reduce((sum, r) => sum + r.avgScore * r.assessed, 0) /
          Math.max(1, netResults.reduce((sum, r) => sum + r.assessed, 0))
      );
      return { subj, stats, netAvg, results: scopedResults };
    });
  }, [stage, scopedSchools, allSchools, selectedGrade]);

  // Active Drill-Down data: Class comparison + Ranked Problem Schools
  const drillData = useMemo(() => {
    if (!drillSubject) return null;
    const gradeBreakdown = stage.grades.map((g) => {
      const res = scopedSchools.map((s) =>
        getSchoolStageSubjectResult(s, stage, drillSubject, g)
      );
      const st = getSubjectBreakdownStats(res);
      return { grade: g, avgScore: st.overallAvg, below40Pct: st.below40Pct };
    });

    const activeResults = scopedSchools
      .map((s) => getSchoolStageSubjectResult(s, stage, drillSubject, selectedGrade))
      .filter((r) => boardFilter === 'All' || r.school.board === boardFilter)
      .filter((r) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          r.school.name.toLowerCase().includes(q) ||
          r.school.city.toLowerCase().includes(q) ||
          r.school.stateName.toLowerCase().includes(q) ||
          r.school.code.toLowerCase().includes(q)
        );
      });

    activeResults.sort((a, b) => {
      if (sortBy === 'risk') return b.below40Pct - a.below40Pct;
      if (sortBy === 'lowAvg') return a.avgScore - b.avgScore;
      return b.avgScore - a.avgScore;
    });

    const summaryStats = getSubjectBreakdownStats(activeResults);

    return { gradeBreakdown, activeResults, summaryStats };
  }, [drillSubject, stage, scopedSchools, selectedGrade, boardFilter, searchQuery, sortBy]);

  const handleExportDrillCsv = () => {
    if (!drillSubject || !drillData) return;
    const headers = [
      'Code',
      'School',
      'City',
      'State',
      'Zone',
      'Board',
      'Stage',
      'Class',
      'Subject',
      'Assessed',
      'Avg %',
      '<40% Need Imp %',
      '41-60% Adequate %',
      '61-80% Good %',
      '81-100% Excellent %',
    ];
    const rows = drillData.activeResults.map((r) => [
      r.school.code,
      `"${r.school.name}"`,
      r.school.city,
      r.school.stateName,
      r.school.zone,
      r.school.board,
      stage.shortLabel,
      selectedGrade === 'All' ? stage.gradeRange : selectedGrade,
      drillSubject.label,
      r.assessed,
      r.avgScore,
      r.below40Pct,
      r.band41_60Pct,
      r.band61_80Pct,
      r.band81_100Pct,
    ]);
    const csv = [headers.join(','), ...rows.map((x) => x.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `align-marks-${stage.id}-${drillSubject.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scopeTitle = scopeLabel;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#114b9e] tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#f97316]" />
            Marks-Wise Performance — Common Subjects
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Gender · Category (OBC / SC / ST / General) · Board
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            value={stageId}
            onChange={(e) => setStageId(e.target.value as StageId)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#114b9e]"
          >
            {LEARNING_STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.shortLabel} ({st.gradeRange})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Balanced Hero Row: Large 3D Map (Left 7 cols) + Live Stage Subjects & KPIs (Right 5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-6">
          <MpCompactMapCard
            selectedDistrictId={activeDistrictId}
            selectedBlockId={activeBlockId}
            onSelectScope={handleSelectMpScope}
            stageLabel={stage.shortLabel}
          />
        </div>

        <div className="xl:col-span-6 card-surface p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600">
              {scopeLabel} · {stage.label} ({stage.gradeRange})
            </div>
            <div className="shrink-0">
              <ViewTabs<MarksSubTab>
                activeTab={subTab}
                onChange={(t) => {
                  setSubTab(t);
                  if (t !== 'subjects') setDrillSubjectId(null);
                }}
                tabs={[
                  { id: 'subjects', label: 'Subjects' },
                  { id: 'growth', label: 'Growth YoY (%)' },
                  { id: 'exam', label: 'Term & Exam' },
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full sm:w-[60%]">
            {subjectCards.map(({ subj, stats }) => (
              <button
                key={subj.id}
                onClick={() => setDrillSubjectId(subj.id)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-left transition-all hover:shadow-sm hover:bg-white border-l-4 flex items-center justify-between gap-2"
                style={{ borderLeftColor: subj.color }}
              >
                <div className="leading-tight">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wide" style={{ color: subj.textColor }}>
                    {subj.label}
                  </div>
                  <div className={`text-[10px] font-bold mt-0.5 ${stats.below40Pct > 16 ? 'text-rose-600' : 'text-amber-700'}`}>
                    {stats.below40Pct}% &lt;40%
                  </div>
                </div>
                <div className="text-[20px] font-extrabold text-slate-900 leading-none">
                  {stats.overallAvg}%
                </div>
              </button>
            ))}
          </div>

          {/* Student Frequency in Specified Marks Range */}
          <div className="rounded-xl bg-slate-50/60 border border-slate-100 p-2.5 flex-1 flex flex-col justify-between gap-1">
            <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
              <h2 className="text-[12px] font-extrabold text-slate-800 leading-tight">
                Student Frequency in Specified Marks Range
              </h2>
              <div className="flex items-center gap-3 text-[10px] font-bold">
                <span className="inline-flex items-center gap-1 text-sky-600">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0ea5e9]" /> Literacy
                </span>
                <span className="inline-flex items-center gap-1 text-pink-600">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#ec4899]" /> Numeracy
                </span>
              </div>
            </div>
            <div className="h-[255px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(() => {
                    const bandsFor = (results: ReturnType<typeof getSchoolStageSubjectResult>[]) => {
                      const safe = Math.max(1, results.reduce((sum, r) => sum + r.assessed, 0));
                      return {
                        b40: round1(results.reduce((s, r) => s + r.below40Pct * r.assessed, 0) / safe),
                        b60: round1(results.reduce((s, r) => s + r.band41_60Pct * r.assessed, 0) / safe),
                        b80: round1(results.reduce((s, r) => s + r.band61_80Pct * r.assessed, 0) / safe),
                        b100: round1(results.reduce((s, r) => s + r.band81_100Pct * r.assessed, 0) / safe),
                      };
                    };
                    const lit = subjectCards[0] ? bandsFor(subjectCards[0].results) : { b40: 0, b60: 0, b80: 0, b100: 0 };
                    const num = subjectCards[1] ? bandsFor(subjectCards[1].results) : lit;
                    return [
                      { band: '0–40%', desc: 'Need Improvement', color: '#ff3b00', Literacy: lit.b40, Numeracy: num.b40 },
                      { band: '41–60%', desc: 'Average', color: '#facc15', Literacy: lit.b60, Numeracy: num.b60 },
                      { band: '61–80%', desc: 'Good', color: '#0d8bff', Literacy: lit.b80, Numeracy: num.b80 },
                      { band: '81–100%', desc: 'Excellent', color: '#5cb85c', Literacy: lit.b100, Numeracy: num.b100 },
                    ];
                  })()}
                  barGap={10}
                  margin={{ top: 18, right: 12, left: 6, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="band"
                    tick={{ fontSize: 10.5, fontWeight: 700, fill: '#334155' }}
                    label={{
                      value: 'Marks Range (%) →',
                      position: 'insideBottom',
                      offset: -12,
                      fill: '#334155',
                      fontSize: 10.5,
                      fontWeight: 700,
                    }}
                  />
                  <YAxis
                    domain={[0, 60]}
                    unit="%"
                    tick={{ fontSize: 9.5 }}
                    label={{
                      value: 'Student Frequency (%) →',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 2,
                      style: { textAnchor: 'middle', fill: '#334155', fontSize: 10.5, fontWeight: 700 },
                    }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                    formatter={(v: number, name: string) => [`${v}%`, name]}
                    labelFormatter={(label: string) => {
                      const descMap: Record<string, string> = {
                        '0–40%': 'Need Improvement',
                        '41–60%': 'Average',
                        '61–80%': 'Good',
                        '81–100%': 'Excellent',
                      };
                      return `${label} — ${descMap[label] ?? ''}`;
                    }}
                  />
                  <Bar dataKey="Literacy" fill="#0ea5e9" radius={[4, 4, 0, 0]} barSize={26}>
                    <LabelList dataKey="Literacy" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 9, fontWeight: 700, fill: '#0369a1' }} />
                  </Bar>
                  <Bar dataKey="Numeracy" fill="#ec4899" radius={[4, 4, 0, 0]} barSize={26}>
                    <LabelList dataKey="Numeracy" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 9, fontWeight: 700, fill: '#be185d' }} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            {/* Color Legend matching exact requested style */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-1.5 text-[10.5px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: '#ff3b00' }} />
                Need Improvement (0-40%)
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: '#facc15' }} />
                Average (41-60%)
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: '#0d8bff' }} />
                Good (61-80%)
              </span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ backgroundColor: '#5cb85c' }} />
                Excellent (81-100%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================
          VIEW A: CLUBBED 3-DISTRICT · 6-BLOCK CHARTS (Literacy · Numeracy · Gender · Category)
          ================================================================ */}
      {subTab === 'subjects' && !drillSubject && (
        <ClubbedDistrictCharts
          allSchools={allSchools}
          stage={stage}
          selectedGrade={selectedGrade}
          activeDistrictId={activeDistrictId}
          activeBlockId={activeBlockId}
          onSelectMpScope={handleSelectMpScope}
          onDrillSubject={setDrillSubjectId}
        />
      )}

      {subTab === 'growth' && (
        <GrowthRatioSection
          schools={scopedSchools}
          pinnedIds={pinnedIds}
          onTogglePin={onTogglePin}
        />
      )}

      {subTab === 'exam' && (
        <ExamQuestionPanel
          stage={stage}
          scopeLabel={scopeLabel}
          scopeOffset={scopeOffset}
        />
      )}

      {/* ================================================================
          VIEW B: DRILL-DOWN (Stage → Subject → Class → Problem Schools)
          ================================================================ */}
      {subTab === 'subjects' && drillSubject && drillData && (
        <div className="space-y-4">
          {/* Breadcrumb Bar */}
          <div className="card-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold flex-wrap">
              <button
                onClick={() => setDrillSubjectId(null)}
                className="inline-flex items-center gap-1 text-[#114b9e] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> All Subjects
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span style={{ color: drillSubject.textColor }}>
                {stage.shortLabel} · {drillSubject.label}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-800">
                {selectedGrade === 'All' ? `All Classes (${stage.gradeRange})` : selectedGrade}
              </span>
              <span className="text-slate-400 font-normal ml-1">· {scopeTitle}</span>
            </div>

            <button
              onClick={handleExportDrillCsv}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>

          {/* Single Stage Summary Card (no individual class pills) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="card-surface p-3.5 text-left border border-[#114b9e] ring-1 ring-[#114b9e]/30 bg-blue-50/40">
              <div className="text-[10.5px] font-bold uppercase text-slate-500">
                All Classes ({stage.gradeRange})
              </div>
              <div className="text-[22px] font-extrabold text-slate-900 mt-0.5">
                {drillData.summaryStats.overallAvg}%
              </div>
              <div className="text-[11px] font-semibold text-rose-600">
                {drillData.summaryStats.below40Pct}% below 40%
              </div>
            </div>
          </div>

          {/* 4-Band Butterfly School Comparison Scale (with checkboxes to compare schools) */}
          <FourBandButterflySection
            schools={scopedSchools}
            stage={stage}
            selectedGrade="All"
            pinnedIds={pinnedIds}
            onTogglePin={onTogglePin}
            initialSubjectId={drillSubject.id}
          />
        </div>
      )}
    </div>
  );
};
