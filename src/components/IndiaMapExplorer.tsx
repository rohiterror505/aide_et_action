import React, { useMemo, useState } from 'react';
import IndiaMapData from '@svg-maps/india';
import {
  MapPin,
  Search,
  CheckSquare,
  Square,
  RotateCcw,
  Layers,
  GitCompareArrows,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from 'recharts';
import { School, Zone } from '../types/school';
import { STATE_TO_ZONE, ZONE_COLORS } from '../data/benchmarks';
import { getStageById, LEARNING_STAGES, StageId } from '../data/stages';
import { avg, round1, ZONES } from '../utils/analytics';
import {
  BLOOM_LEVEL_DEFS,
  BloomLevelKey,
  getSchoolBloomBands,
  getSchoolCompetencyBands,
  getSchoolStageSubjectResult,
} from '../utils/stageAnalytics';
import {
  AEA_DISTRICTS,
  AEA_PROGRAM_SUMMARY,
  AeaDistrictId,
  MP_HUB_PIN,
} from '../data/aeaTargets';
import { AideEtActionLogo } from './AideEtActionLogo';
import { AeaMadhyaPradeshMap } from './AeaMadhyaPradeshMap';
import { ReportMode } from './Sidebar';
import { FourBandBar } from './FourBandBar';
import { ViewTabs } from './ViewTabs';

type MapTab = 'map' | 'zones';
type MapMetric = 'avgScore' | 'below40Pct' | 'excellentPct' | 'yoyGrowth';
type DrillLevel = 'india' | 'mp';

interface IndiaMapExplorerProps {
  schools: School[];
  initialZone?: Zone | 'All';
  onChangeZone: (zone: Zone | 'All') => void;
  scopeLabel: string;
  pinnedIds: string[];
  onTogglePin: (id: string) => void;
  onOpenCompare: () => void;
  mode?: ReportMode;
  onChangeMode?: (mode: ReportMode) => void;
  stageId?: StageId;
  onChangeStage?: (id: StageId) => void;
  /** Render cleanly as an integrated hero map inside Marks-Wise / Competency / Bloom's */
  embedded?: boolean;
}

const METRIC_OPTIONS: { id: MapMetric; label: string; unit: string }[] = [
  { id: 'avgScore', label: 'Marks Avg', unit: '%' },
  { id: 'below40Pct', label: 'At-Risk (<40%)', unit: '%' },
  { id: 'excellentPct', label: 'Excellent (81–100%)', unit: '%' },
  { id: 'yoyGrowth', label: 'YoY Growth', unit: '%' },
];

const ZONE_HUBS: { zone: Zone; x: number; y: number; label: string }[] = [
  { zone: 'North', x: 205, y: 175, label: 'NORTH' },
  { zone: 'West', x: 132, y: 392, label: 'WEST' },
  { zone: 'East', x: 405, y: 315, label: 'EAST' },
  { zone: 'South', x: 225, y: 555, label: 'SOUTH' },
];

function getHeatColor(val: number, metric: MapMetric): string {
  if (metric === 'below40Pct') {
    if (val <= 10) return '#059669';
    if (val <= 16) return '#10b981';
    if (val <= 22) return '#f59e0b';
    return '#ef4444';
  }
  if (metric === 'yoyGrowth') {
    if (val >= 5) return '#0f3f8a';
    if (val >= 2) return '#3b82f6';
    if (val >= 0) return '#93c5fd';
    return '#ef4444';
  }
  if (val >= 78) return '#0f3f8a';
  if (val >= 66) return '#2563eb';
  if (val >= 55) return '#60a5fa';
  return '#bfdbfe';
}

export const IndiaMapExplorer: React.FC<IndiaMapExplorerProps> = ({
  schools,
  initialZone = 'All',
  onChangeZone,
  pinnedIds,
  onTogglePin,
  onOpenCompare,
  mode: controlledMode,
  onChangeMode,
  stageId: controlledStageId,
  onChangeStage,
  embedded = false,
}) => {
  const selectedZone = initialZone;
  const setSelectedZone = (z: Zone | 'All') => onChangeZone(z);
  const [activeTab, setActiveTab] = useState<MapTab>('map');
  const [drillLevel, setDrillLevel] = useState<DrillLevel>('india');
  const [selectedDistrictId, setSelectedDistrictId] = useState<AeaDistrictId | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [showSchoolsPanel, setShowSchoolsPanel] = useState(true);

  const [localMode, setLocalMode] = useState<ReportMode>('marks');
  const mode = controlledMode ?? localMode;
  const setMode = (m: ReportMode) => {
    if (onChangeMode) onChangeMode(m);
    else setLocalMode(m);
  };
  const [localStageId, setLocalStageId] = useState<StageId>('secondary');
  const stageId = controlledStageId ?? localStageId;
  const [selectedGrade, setSelectedGrade] = useState<string | 'All'>('All');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [competencyCode, setCompetencyCode] = useState<string>('');
  const [bloomLevel, setBloomLevel] = useState<BloomLevelKey>('apply');
  const [selectedStateId, setSelectedStateId] = useState<string | null>(null);
  const [colorMode, setColorMode] = useState<'zone' | 'heatmap'>('zone');
  const [metric, setMetric] = useState<MapMetric>('avgScore');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState<'avgScore' | 'below40Pct' | 'excellentPct'>('avgScore');
  const [hoveredState, setHoveredState] = useState<{ id: string; name: string; zone: Zone; x: number; y: number } | null>(null);

  const stage = useMemo(() => getStageById(stageId), [stageId]);

  React.useEffect(() => {
    setSelectedGrade('All');
    setSubjectFilter('All');
    setCompetencyCode('');
  }, [stageId]);

  const activeSubject = useMemo(
    () => (subjectFilter === 'All' ? stage.subjects[0] : stage.subjects.find((s) => s.id === subjectFilter) ?? stage.subjects[0]),
    [stage, subjectFilter]
  );

  const activeCompCode = useMemo(() => {
    if (competencyCode && activeSubject.competencies.some((c) => c.code === competencyCode)) {
      return competencyCode;
    }
    return activeSubject.competencies[0]?.code ?? '';
  }, [activeSubject, competencyCode]);

  const handleStageChange = (id: StageId) => {
    if (onChangeStage) onChangeStage(id);
    else setLocalStageId(id);
    setSelectedGrade('All');
    setSubjectFilter('All');
    setCompetencyCode('');
  };

  const openMpDrillDown = (districtId?: AeaDistrictId) => {
    setSelectedStateId('mp');
    setSelectedZone(STATE_TO_ZONE['mp'] ?? 'West');
    setDrillLevel('mp');
    setSelectedDistrictId(districtId ?? null);
    setSelectedBlockId(null);
  };

  const backToIndia = () => {
    setDrillLevel('india');
    setSelectedDistrictId(null);
    setSelectedBlockId(null);
  };

  // Compute exact metrics per school for Marks-Wise, Competency-Wise, or Bloom's Levels
  const schoolStatsMap = useMemo(() => {
    const activeSubjects = subjectFilter === 'All' ? stage.subjects : stage.subjects.filter((s) => s.id === subjectFilter);
    const map = new Map<
      string,
      { avgScore: number; below40Pct: number; band41_60Pct: number; band61_80Pct: number; excellentPct: number; boysAvg: number; girlsAvg: number; yoyGrowth: number }
    >();
    for (const s of schools) {
      if (mode === 'competency') {
        const compBands = getSchoolCompetencyBands(s, stage, activeSubject, activeCompCode, selectedGrade);
        map.set(s.id, {
          avgScore: compBands.score,
          below40Pct: compBands.below40Pct,
          band41_60Pct: compBands.adequatePct,
          band61_80Pct: compBands.goodPct,
          excellentPct: compBands.excellentPct,
          boysAvg: compBands.score,
          girlsAvg: compBands.score,
          yoyGrowth: s.yoyGrowth,
        });
        continue;
      }
      if (mode === 'blooms') {
        const bloomBands = getSchoolBloomBands(s, stage, activeSubject, bloomLevel, selectedGrade);
        map.set(s.id, {
          avgScore: bloomBands.score,
          below40Pct: bloomBands.below40Pct,
          band41_60Pct: bloomBands.adequatePct,
          band61_80Pct: bloomBands.goodPct,
          excellentPct: bloomBands.excellentPct,
          boysAvg: bloomBands.score,
          girlsAvg: bloomBands.score,
          yoyGrowth: s.yoyGrowth,
        });
        continue;
      }
      let assessed = 0;
      let wAvg = 0;
      let wB40 = 0;
      let wAdeq = 0;
      let wGood = 0;
      let wExc = 0;
      let wBoys = 0;
      let wGirls = 0;
      for (const subj of activeSubjects) {
        const r = getSchoolStageSubjectResult(s, stage, subj, selectedGrade);
        assessed += r.assessed;
        wAvg += r.avgScore * r.assessed;
        wB40 += r.below40Pct * r.assessed;
        wAdeq += r.band41_60Pct * r.assessed;
        wGood += r.band61_80Pct * r.assessed;
        wExc += r.band81_100Pct * r.assessed;
        wBoys += r.boysAvg * r.assessed;
        wGirls += r.girlsAvg * r.assessed;
      }
      const safe = Math.max(1, assessed);
      map.set(s.id, {
        avgScore: round1(wAvg / safe),
        below40Pct: round1(wB40 / safe),
        band41_60Pct: round1(wAdeq / safe),
        band61_80Pct: round1(wGood / safe),
        excellentPct: round1(wExc / safe),
        boysAvg: round1(wBoys / safe),
        girlsAvg: round1(wGirls / safe),
        yoyGrowth: s.yoyGrowth,
      });
    }
    return map;
  }, [schools, stage, selectedGrade, subjectFilter, mode, activeSubject, activeCompCode, bloomLevel]);

  const getMetricVal = (s: School) => schoolStatsMap.get(s.id)?.[metric] ?? 0;

  const stateAggMap = useMemo(() => {
    const map = new Map<string, { schools: School[]; avgMetric: number; avgScore: number; below40Pct: number; excellentPct: number; yoyGrowth: number }>();
    const grouped: Record<string, School[]> = {};
    for (const s of schools) {
      if (!grouped[s.stateId]) grouped[s.stateId] = [];
      grouped[s.stateId].push(s);
    }
    for (const [sid, list] of Object.entries(grouped)) {
      map.set(sid, {
        schools: list,
        avgMetric: round1(avg(list.map((x) => getMetricVal(x)))),
        avgScore: round1(avg(list.map((x) => schoolStatsMap.get(x.id)?.avgScore ?? 0))),
        below40Pct: round1(avg(list.map((x) => schoolStatsMap.get(x.id)?.below40Pct ?? 0))),
        excellentPct: round1(avg(list.map((x) => schoolStatsMap.get(x.id)?.excellentPct ?? 0))),
        yoyGrowth: round1(avg(list.map((x) => x.yoyGrowth))),
      });
    }
    return map;
  }, [schools, schoolStatsMap, metric]);

  const filteredSchools = useMemo(() => {
    let list = schools;
    if (selectedStateId) list = list.filter((s) => s.stateId === selectedStateId);
    else if (selectedZone !== 'All') list = list.filter((s) => s.zone === selectedZone);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) => s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q) || s.stateName.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => {
      const sa = schoolStatsMap.get(a.id)!;
      const sb = schoolStatsMap.get(b.id)!;
      if (sortKey === 'below40Pct') return sb.below40Pct - sa.below40Pct;
      if (sortKey === 'excellentPct') return sb.excellentPct - sa.excellentPct;
      return sb.avgScore - sa.avgScore;
    });
  }, [schools, selectedZone, selectedStateId, searchQuery, sortKey, schoolStatsMap]);

  const allAvg = useMemo(() => ({
    avgScore: round1(avg(schools.map((s) => schoolStatsMap.get(s.id)?.avgScore ?? 0))),
    below40Pct: round1(avg(schools.map((s) => schoolStatsMap.get(s.id)?.below40Pct ?? 0))),
    excellentPct: round1(avg(schools.map((s) => schoolStatsMap.get(s.id)?.excellentPct ?? 0))),
    yoyGrowth: round1(avg(schools.map((s) => s.yoyGrowth))),
  }), [schools, schoolStatsMap]);

  const activeAvg = useMemo(() => ({
    avgScore: filteredSchools.length ? round1(avg(filteredSchools.map((s) => schoolStatsMap.get(s.id)?.avgScore ?? 0))) : 0,
    below40Pct: filteredSchools.length ? round1(avg(filteredSchools.map((s) => schoolStatsMap.get(s.id)?.below40Pct ?? 0))) : 0,
    excellentPct: filteredSchools.length ? round1(avg(filteredSchools.map((s) => schoolStatsMap.get(s.id)?.excellentPct ?? 0))) : 0,
    yoyGrowth: filteredSchools.length ? round1(avg(filteredSchools.map((s) => s.yoyGrowth))) : 0,
  }), [filteredSchools, schoolStatsMap]);

  const zoneCompareChart = useMemo(
    () =>
      ZONES.map((z) => {
        const zs = schools.filter((s) => s.zone === z);
        return { zone: z, value: round1(avg(zs.map((s) => getMetricVal(s)))), count: zs.length, fill: ZONE_COLORS[z] };
      }),
    [schools, schoolStatsMap, metric]
  );

  const groupMetricAvg = round1(avg(schools.map((s) => getMetricVal(s))));
  const currentMetricMeta = METRIC_OPTIONS.find((m) => m.id === metric)!;
  const selectedStateName = useMemo(() => {
    if (!selectedStateId) return null;
    return IndiaMapData.locations.find((l) => l.id === selectedStateId)?.name ?? selectedStateId.toUpperCase();
  }, [selectedStateId]);

  const handleStateClick = (stateId: string) => {
    if (stateId === 'mp') {
      openMpDrillDown();
      return;
    }
    const zone = STATE_TO_ZONE[stateId] ?? 'North';
    if (selectedStateId === stateId) { setSelectedStateId(null); return; }
    setSelectedStateId(stateAggMap.has(stateId) ? stateId : null);
    setSelectedZone(zone);
  };

  const handleZoneClick = (zone: Zone | 'All') => {
    setSelectedStateId(null);
    setSelectedZone(zone);
  };

  const activeSubjectLabel = subjectFilter === 'All' ? `All ${stage.subjects.length} Subjects` : stage.subjects.find((s) => s.id === subjectFilter)?.label ?? '';
  const hoveredAgg = hoveredState ? stateAggMap.get(hoveredState.id) : undefined;

  return (
    <div className="space-y-4">
      {/* Personalized Aide et Action Header Banner (hidden when embedded inside report views) */}
      {!embedded && (
        <div className="card-surface px-4 py-3.5 sm:px-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-sky-200/80 bg-gradient-to-r from-sky-50/60 via-white to-pink-50/50">
          <div className="flex items-center gap-4 min-w-0">
            <div className="bg-white rounded-xl border border-sky-100 px-3 py-1.5 shadow-sm shrink-0 aea-badge-shimmer">
              <AideEtActionLogo className="h-9 sm:h-10" />
            </div>
            <div className="min-w-0 border-l border-slate-200 pl-4">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-[19px] sm:text-[22px] font-extrabold text-[#114b9e] tracking-tight leading-tight">
                  Interactive Program & School Map
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-gradient-to-r from-sky-400 to-blue-400 text-white shadow-xs">
                  <Sparkles className="w-3 h-3" />
                  Madhya Pradesh Focus
                </span>
              </div>
              <p className="text-[12.5px] text-slate-600 mt-0.5 truncate">
                Explore <b className="text-slate-900">India → Madhya Pradesh → 3 Districts → 6 Target Blocks</b>, plus live{' '}
                {mode === 'marks' ? 'Marks-Wise' : mode === 'competency' ? 'Competency-Wise' : 'Bloom’s'} analytics.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <ViewTabs<MapTab>
              activeTab={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'map', label: 'Interactive Map', badge: 'Focus' },
                { id: 'zones', label: 'Zone Chart' },
              ]}
            />

            {(selectedZone !== 'All' || selectedStateId || drillLevel === 'mp') && (
              <button
                onClick={() => {
                  setSelectedZone('All');
                  setSelectedStateId(null);
                  backToIndia();
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset View
              </button>
            )}
          </div>
        </div>
      )}

      {activeTab === 'map' && (
        <>
          {/* HERO FULL-WIDTH MAP STAGE — MAP IS THE MAIN FOCUS */}
          <div className="card-surface p-4 sm:p-5 border-slate-200/90 shadow-md">
            {/* Quick Drill-Down Navigation Bar */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={backToIndia}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    drillLevel === 'india'
                      ? 'bg-[#114b9e] text-white border-[#114b9e] shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300'
                  }`}
                >
                  India Overview
                </button>
                <button
                  type="button"
                  onClick={() => openMpDrillDown()}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all flex items-center gap-1.5 ${
                    drillLevel === 'mp' && !selectedDistrictId
                      ? 'bg-gradient-to-r from-sky-400 to-pink-400 text-white border-transparent shadow-sm'
                      : 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  MP · 3 Districts (6 Blocks)
                </button>
                {AEA_DISTRICTS.map((d) => {
                  const isActive = drillLevel === 'mp' && selectedDistrictId === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => openMpDrillDown(d.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all flex items-center gap-1.5 ${
                        isActive
                          ? 'text-white border-transparent shadow-sm scale-[1.03]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                      style={isActive ? { backgroundColor: d.color } : undefined}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: isActive ? '#ffffff' : d.color }}
                      />
                      {d.name}
                    </button>
                  );
                })}
              </div>

              {drillLevel === 'india' && (
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                    <button
                      onClick={() => setColorMode('zone')}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1 ${
                        colorMode === 'zone' ? 'bg-[#114b9e] text-white' : 'text-slate-600'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" /> Zone
                    </button>
                    <button
                      onClick={() => setColorMode('heatmap')}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                        colorMode === 'heatmap' ? 'bg-[#114b9e] text-white' : 'text-slate-600'
                      }`}
                    >
                      Heatmap
                    </button>
                  </div>
                  <select
                    value={metric}
                    onChange={(e) => {
                      setMetric(e.target.value as MapMetric);
                      if (colorMode === 'zone') setColorMode('heatmap');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
                  >
                    {METRIC_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        Metric: {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {drillLevel === 'india' ? (
              <div
                className={`aea-zoom-in relative rounded-2xl border border-slate-200/80 bg-gradient-to-br from-sky-50/55 via-white to-pink-50/45 overflow-hidden flex items-center justify-center p-2.5 sm:p-3 ${
                  embedded ? 'min-h-[320px] lg:min-h-[340px]' : 'min-h-[500px] lg:min-h-[560px]'
                }`}
              >
                {/* Floating Personalized Aide et Action Logo */}
                <div className="hidden md:flex absolute top-4 left-4 z-10">
                  <div className="aea-float aea-badge-shimmer rounded-2xl border border-amber-200/90 px-3.5 py-2 shadow-md">
                    <AideEtActionLogo className="h-9" />
                  </div>
                </div>

                {/* Floating Interactive Program Callout Card on Right */}
                <div className="hidden xl:flex flex-col gap-2.5 absolute right-5 top-1/2 -translate-y-1/2 z-10 w-[290px]">
                  <div className="rounded-2xl bg-white/95 backdrop-blur-md border-2 border-sky-200 shadow-xl p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 mb-1">
                          Active Target State
                        </span>
                        <h3 className="text-base font-extrabold text-slate-900">
                          Madhya Pradesh
                        </h3>
                      </div>
                      <span className="w-3 h-3 rounded-full bg-amber-400 animate-ping mt-1" />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-lg bg-pink-50 border border-pink-100 py-2">
                        <div className="text-sm font-extrabold text-pink-700">
                          {AEA_PROGRAM_SUMMARY.gpCount}
                        </div>
                        <div className="text-[9.5px] font-semibold text-slate-600">GPs</div>
                      </div>
                      <div className="rounded-lg bg-sky-50 border border-sky-100 py-2">
                        <div className="text-sm font-extrabold text-sky-700">
                          {AEA_PROGRAM_SUMMARY.oosGirlsLabel}
                        </div>
                        <div className="text-[9.5px] font-semibold text-slate-600">OOS Girls</div>
                      </div>
                      <div className="rounded-lg bg-teal-50 border border-teal-100 py-2">
                        <div className="text-sm font-extrabold text-teal-700">
                          {AEA_PROGRAM_SUMMARY.familiesLabel}
                        </div>
                        <div className="text-[9.5px] font-semibold text-slate-600">Families</div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {AEA_DISTRICTS.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => openMpDrillDown(d.id)}
                          className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left text-xs hover:brightness-95 transition-all"
                          style={{ backgroundColor: d.softBg, borderColor: d.borderColor }}
                        >
                          <span className="flex items-center gap-1.5 font-bold text-slate-800">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: d.color }}
                            />
                            {d.name}
                          </span>
                          <span className="text-[10.5px] text-slate-600">
                            {d.blocks.map((b) => b.name).join(' · ')}
                          </span>
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => openMpDrillDown()}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-400 hover:from-sky-500 hover:to-blue-500 text-white text-xs font-extrabold shadow-sm transition-all"
                    >
                      Zoom into MP Districts
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Zone Filter Bar bottom-left */}
                <div className="hidden sm:flex items-center gap-1.5 flex-wrap absolute bottom-4 left-4 z-10">
                  <button
                    onClick={() => handleZoneClick('All')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-xs ${
                      selectedZone === 'All' && !selectedStateId
                        ? 'bg-[#114b9e] text-white border-[#114b9e]'
                        : 'bg-white/95 text-slate-600 border-slate-200'
                    }`}
                  >
                    All (160)
                  </button>
                  {ZONES.map((z) => {
                    const count = schools.filter((s) => s.zone === z).length;
                    const active = selectedZone === z && !selectedStateId;
                    return (
                      <button
                        key={z}
                        onClick={() => handleZoneClick(z)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 border shadow-xs ${
                          active ? 'text-white border-transparent' : 'bg-white/95 text-slate-700 border-slate-200'
                        }`}
                        style={active ? { backgroundColor: ZONE_COLORS[z] } : undefined}
                      >
                        {!active && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: ZONE_COLORS[z] }} />}
                        {z} ({count})
                      </button>
                    );
                  })}
                </div>

                {/* LARGE HERO INDIA SVG MAP */}
                <svg
                  viewBox={IndiaMapData.viewBox}
                  className={`w-full h-auto select-none drop-shadow-md ${
                    embedded ? 'max-w-[330px] max-h-[325px]' : 'max-w-[540px] lg:max-w-[560px] max-h-[540px]'
                  }`}
                  onMouseLeave={() => setHoveredState(null)}
                >
                  {IndiaMapData.locations.map((loc) => {
                    const zone = STATE_TO_ZONE[loc.id] ?? 'North';
                    const agg = stateAggMap.get(loc.id);
                    const isMP = loc.id === 'mp';
                    const isSelected = selectedStateId === loc.id;
                    const fill = isMP
                      ? '#7dd3fc'
                      : colorMode === 'zone'
                      ? agg
                        ? ZONE_COLORS[zone]
                        : '#e0f2fe'
                      : agg
                      ? getHeatColor(agg.avgMetric, metric)
                      : '#f0f9ff';
                    const opacity = isMP
                      ? 0.96
                      : selectedStateId
                      ? isSelected
                        ? 1
                        : 0.35
                      : selectedZone !== 'All'
                      ? zone === selectedZone
                        ? agg
                          ? 0.9
                          : 0.55
                        : 0.25
                      : agg
                      ? 0.82
                      : 0.5;
                    return (
                      <path
                        key={loc.id}
                        d={loc.path}
                        fill={fill}
                        fillOpacity={opacity}
                        stroke={isMP ? '#0369a1' : isSelected ? '#0f172a' : '#ffffff'}
                        strokeWidth={isMP ? 2.1 : isSelected ? 2 : 0.9}
                        className={`india-state-path ${isMP ? 'aea-mp-glow' : ''}`}
                        onClick={() => handleStateClick(loc.id)}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.ownerSVGElement?.parentElement?.getBoundingClientRect();
                          if (!rect) return;
                          setHoveredState({
                            id: loc.id,
                            name: loc.name,
                            zone,
                            x: e.clientX - rect.left,
                            y: e.clientY - rect.top,
                          });
                        }}
                      />
                    );
                  })}

                  {/* Individual pulsing dots for the 3 MP target districts */}
                  {AEA_DISTRICTS.map((d) => (
                    <g
                      key={d.id}
                      transform={`translate(${d.indiaX}, ${d.indiaY})`}
                      className="cursor-pointer"
                      onClick={() => openMpDrillDown(d.id)}
                    >
                      <circle r="10" fill={d.color} fillOpacity="0.32" className="aea-pulse-ring" />
                      <circle r="4.8" fill={d.color} stroke="#ffffff" strokeWidth="1.5" />
                    </g>
                  ))}

                  {/* Primary Madhya Pradesh AEA Beacon Pill */}
                  <g
                    transform={`translate(${MP_HUB_PIN.x}, ${MP_HUB_PIN.y - 24})`}
                    className="cursor-pointer"
                    onClick={() => openMpDrillDown()}
                  >
                    <circle r="16" fill="#ec4899" fillOpacity="0.24" className="aea-pulse-ring" />
                    <circle r="16" fill="#38bdf8" fillOpacity="0.26" className="aea-pulse-ring-delay" />
                    <rect
                      x="-64"
                      y="-14"
                      width="128"
                      height="24"
                      rx="12"
                      fill="#ec4899"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                    <text
                      x="0"
                      y="2"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="800"
                      fill="#ffffff"
                    >
                      AEA · MP (3 Districts)
                    </text>
                  </g>

                  {/* Zone Hubs */}
                  {ZONE_HUBS.map((hub) => {
                    const count = schools.filter((s) => s.zone === hub.zone).length;
                    const isActive = selectedZone === hub.zone && !selectedStateId;
                    return (
                      <g
                        key={hub.zone}
                        transform={`translate(${hub.x}, ${hub.y})`}
                        className="cursor-pointer"
                        onClick={() => handleZoneClick(hub.zone)}
                      >
                        <rect
                          x={-40}
                          y={-13}
                          width={80}
                          height={24}
                          rx={12}
                          fill={isActive ? '#0f172a' : 'rgba(255,255,255,0.92)'}
                          stroke={ZONE_COLORS[hub.zone]}
                          strokeWidth={isActive ? 2 : 1.4}
                        />
                        <circle cx={-26} cy={-1} r={4} fill={ZONE_COLORS[hub.zone]} />
                        <text
                          x={-17}
                          y={3}
                          fontSize="9.2"
                          fontWeight="800"
                          fill={isActive ? '#ffffff' : '#0f172a'}
                        >
                          {hub.label} · {count}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Mobile/Tablet CTA below MP info */}
                <button
                  type="button"
                  onClick={() => openMpDrillDown()}
                  className="xl:hidden absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-gradient-to-r from-sky-400 to-blue-400 hover:from-sky-500 hover:to-blue-500 text-white text-xs font-extrabold shadow-lg"
                >
                  Open MP Districts
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                {/* Hover Tooltip */}
                {hoveredState && (
                  <div
                    className="pointer-events-none absolute z-20 bg-slate-900/95 text-white rounded-xl px-3.5 py-2.5 shadow-xl text-xs min-w-[190px]"
                    style={{
                      left: Math.min(hoveredState.x + 16, 460),
                      top: Math.max(hoveredState.y - 14, 14),
                    }}
                  >
                    <div className="font-bold flex items-center justify-between gap-2">
                      <span>{hoveredState.name}</span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[9px]"
                        style={{
                          backgroundColor:
                            hoveredState.id === 'mp' ? '#ec4899' : ZONE_COLORS[hoveredState.zone],
                        }}
                      >
                        {hoveredState.id === 'mp' ? 'AEA Target' : hoveredState.zone}
                      </span>
                    </div>
                    {hoveredState.id === 'mp' ? (
                      <div className="mt-1.5 space-y-1 text-[11px] text-sky-100">
                        <div>
                          <b>3 Districts:</b> Balaghat, Mandla, Dindori
                        </div>
                        <div>
                          <b>6 Blocks:</b> Baihar, Birsa, Bichiya, Mawai, Samnapur, Bajag
                        </div>
                        <div>
                          <b>Reachout:</b> 60 GPs · 2.7K girls · 12.4K families
                        </div>
                        <div className="text-pink-300 font-bold pt-0.5">
                          Click to drill down →
                        </div>
                      </div>
                    ) : hoveredAgg ? (
                      <div className="mt-1 space-y-0.5 text-[11px] text-slate-200">
                        <div className="flex justify-between">
                          <span>Schools:</span>
                          <b>{hoveredAgg.schools.length}</b>
                        </div>
                        <div className="flex justify-between">
                          <span>Marks Avg:</span>
                          <b className="text-blue-300">{hoveredAgg.avgScore}%</b>
                        </div>
                        <div className="flex justify-between">
                          <span>&lt;40% Risk:</span>
                          <b className="text-rose-300">{hoveredAgg.below40Pct}%</b>
                        </div>
                        <div className="flex justify-between">
                          <span>81–100% Exc:</span>
                          <b className="text-emerald-300">{hoveredAgg.excellentPct}%</b>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-300 mt-1">No campus here</div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <AeaMadhyaPradeshMap
                selectedDistrictId={selectedDistrictId}
                onSelectDistrict={setSelectedDistrictId}
                selectedBlockId={selectedBlockId}
                onSelectBlock={setSelectedBlockId}
                onBackToIndia={backToIndia}
                mode={mode}
                schools={schools}
                stageId={stageId}
              />
            )}
          </div>

          {/* BELOW THE FOLD — SCHOOL-LEVEL DRILL DOWN PANEL (hidden when embedded in report views) */}
          {!embedded && (
          <div className="card-surface overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSchoolsPanel((v) => !v)}
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 bg-slate-50/70 hover:bg-slate-50 border-b border-slate-100 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <MapPin className="w-4 h-4 text-[#f97316] shrink-0" />
                <div>
                  <h2 className="text-[15px] font-bold text-[#114b9e]">
                    {selectedStateName
                      ? `${selectedStateName} (${selectedZone})`
                      : selectedZone === 'All'
                      ? 'All 160 Schools — Performance Drill-Down'
                      : `${selectedZone} Zone Schools`}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {filteredSchools.length} schools · {stage.shortLabel} · {activeSubjectLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {pinnedIds.length >= 2 && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenCompare();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f97316] text-white text-xs font-semibold"
                  >
                    <GitCompareArrows className="w-3.5 h-3.5" /> Compare ({pinnedIds.length})
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600">
                  {showSchoolsPanel ? 'Hide' : 'Show'}
                  {showSchoolsPanel ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </span>
              </div>
            </button>

            {showSchoolsPanel && (
              <div className="p-4 sm:p-5 space-y-4 animate-fade-in">
                {/* School Analytics Filters */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 shadow-xs">
                    {(
                      [
                        { id: 'marks', label: 'Marks' },
                        { id: 'competency', label: 'Competency' },
                        { id: 'blooms', label: 'Bloom’s' },
                      ] as { id: ReportMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setMode(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11.5px] font-bold transition-colors ${
                          mode === opt.id
                            ? 'bg-[#114b9e] text-white'
                            : 'text-slate-600 hover:bg-blue-50 hover:text-[#114b9e]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <select
                    value={stageId}
                    onChange={(e) => handleStageChange(e.target.value as StageId)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  >
                    {LEARNING_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.shortLabel} ({st.gradeRange})
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  >
                    <option value="All">All Classes ({stage.gradeRange})</option>
                    {stage.grades.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>

                  <select
                    value={mode === 'marks' ? subjectFilter : activeSubject.id}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  >
                    {mode === 'marks' && <option value="All">All Common Subjects</option>}
                    {stage.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>

                  {mode === 'competency' && (
                    <select
                      value={activeCompCode}
                      onChange={(e) => setCompetencyCode(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    >
                      {activeSubject.competencies.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                  )}

                  {mode === 'blooms' && (
                    <select
                      value={bloomLevel}
                      onChange={(e) => setBloomLevel(e.target.value as BloomLevelKey)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                    >
                      {BLOOM_LEVEL_DEFS.map((b) => (
                        <option key={b.key} value={b.key}>
                          {b.label} ({b.tier})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* KPI Summary Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <RegionKpi
                    label="Marks Avg"
                    value={`${activeAvg.avgScore}%`}
                    diff={round1(activeAvg.avgScore - allAvg.avgScore)}
                  />
                  <RegionKpi
                    label="At-Risk <40%"
                    value={`${activeAvg.below40Pct}%`}
                    diff={round1(activeAvg.below40Pct - allAvg.below40Pct)}
                    invertColor
                  />
                  <RegionKpi
                    label="Exc (81–100%)"
                    value={`${activeAvg.excellentPct}%`}
                    diff={round1(activeAvg.excellentPct - allAvg.excellentPct)}
                  />
                  <RegionKpi
                    label="YoY Growth"
                    value={`${activeAvg.yoyGrowth >= 0 ? '+' : ''}${activeAvg.yoyGrowth}%`}
                    diff={round1(activeAvg.yoyGrowth - allAvg.yoyGrowth)}
                  />
                </div>

                {/* Search & Sort */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search schools by city, state, or name..."
                      className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#114b9e] focus:outline-none"
                    />
                  </div>
                  <select
                    value={sortKey}
                    onChange={(e) => setSortKey(e.target.value as typeof sortKey)}
                    className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-semibold text-slate-700"
                  >
                    <option value="avgScore">Sort: Highest Avg %</option>
                    <option value="below40Pct">Sort: Highest Risk (&lt;40%)</option>
                    <option value="excellentPct">Sort: Most Excellent (81–100%)</option>
                  </select>
                </div>

                {/* School Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {filteredSchools.map((s) => {
                    const st = schoolStatsMap.get(s.id)!;
                    const pinned = pinnedIds.includes(s.id);
                    const riskCls =
                      st.below40Pct >= 22
                        ? 'bg-rose-100 text-rose-700'
                        : st.below40Pct >= 14
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800';
                    return (
                      <div
                        key={s.id}
                        onClick={() => onTogglePin(s.id)}
                        className={`rounded-xl border p-3 cursor-pointer transition-all ${
                          pinned
                            ? 'border-[#f97316] bg-orange-50/35'
                            : 'border-slate-200 bg-white hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="mt-0.5 text-slate-400 shrink-0">
                            {pinned ? (
                              <CheckSquare className="w-4 h-4 text-[#f97316]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-bold text-[12.5px] text-slate-900 truncate">
                                {s.city}{' '}
                                <span className="font-normal text-slate-500">· {s.stateName}</span>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${riskCls}`}
                              >
                                &lt;40%: {st.below40Pct}%
                              </span>
                            </div>
                            <div className="my-1.5">
                              <FourBandBar
                                below40Pct={st.below40Pct}
                                adequatePct={st.band41_60Pct}
                                goodPct={st.band61_80Pct}
                                excellentPct={st.excellentPct}
                                height={10}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-600 flex-wrap gap-2">
                              <span>
                                Avg: <b className="text-[#114b9e]">{st.avgScore}%</b> · Boys{' '}
                                {st.boysAvg}% · Girls {st.girlsAvg}%
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {s.zone} · {s.board}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          )}
        </>
      )}

      {activeTab === 'zones' && (
        <div className="card-surface p-5 space-y-4">
          <div>
            <h2 className="text-[15px] font-bold text-[#114b9e]">
              Zone Benchmark — {currentMetricMeta.label} ({stage.shortLabel} · {activeSubjectLabel})
            </h2>
            <p className="text-xs text-slate-500">
              Comparing all 4 zones against Group Avg ({groupMetricAvg}
              {currentMetricMeta.unit})
            </p>
          </div>
          <div className="h-[340px] min-h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneCompareChart} margin={{ top: 18, right: 98, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="zone"
                  tickFormatter={(v) => `${v} Zone`}
                  tick={{ fontSize: 12, fontWeight: 600, fill: '#334155' }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val: number, name: string) => [
                    `${val}${currentMetricMeta.unit}`,
                    name,
                  ]}
                />
                <ReferenceLine
                  y={groupMetricAvg}
                  stroke="#f59e0b"
                  strokeDasharray="5 4"
                  strokeWidth={2}
                  label={{
                    value: `Avg: ${groupMetricAvg}%`,
                    position: 'right',
                    fill: '#b45309',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                />
                <Bar
                  dataKey="value"
                  name={currentMetricMeta.label}
                  radius={[8, 8, 0, 0]}
                  barSize={64}
                  className="cursor-pointer"
                  onClick={(d) => {
                    if (d && d.zone) {
                      handleZoneClick(d.zone as Zone);
                      setActiveTab('map');
                    }
                  }}
                >
                  {zoneCompareChart.map((entry) => (
                    <Cell
                      key={entry.zone}
                      fill={entry.fill}
                      fillOpacity={selectedZone === 'All' || selectedZone === entry.zone ? 0.92 : 0.3}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};

const RegionKpi: React.FC<{ label: string; value: string; diff: number; invertColor?: boolean }> = ({
  label,
  value,
  diff,
  invertColor,
}) => {
  const positive = invertColor ? diff <= 0 : diff >= 0;
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="flex items-baseline gap-1.5 mt-0.5">
        <span className="text-[15.5px] font-extrabold text-slate-900">{value}</span>
        {Math.abs(diff) > 0.05 && (
          <span className={`text-[10px] font-bold ${positive ? 'text-emerald-600' : 'text-rose-600'}`}>
            {diff > 0 ? '+' : ''}
            {diff}%
          </span>
        )}
      </div>
      <div className="text-[9.5px] text-slate-400">vs. Group avg</div>
    </div>
  );
};
