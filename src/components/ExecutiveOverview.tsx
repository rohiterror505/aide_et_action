import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Users,
  BookOpen,
  Award,
  Brain,
  ArrowRight,
  Layers,
  GraduationCap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { ActiveView, School, Zone } from '../types/school';
import {
  AEA_DISTRICTS,
  AEA_PROGRAM_SUMMARY,
  AeaDistrictId,
  getAeaScopeLabel,
  getAeaScopeOffset,
} from '../data/aeaTargets';
import { LEARNING_STAGES, StageId, getStageById } from '../data/stages';
import { avg, round1 } from '../utils/analytics';
import {
  BLOOM_LEVEL_DEFS,
  getSchoolBloomScore,
  getSchoolCompetencyScore,
  getSchoolStageSubjectResult,
} from '../utils/stageAnalytics';
import { MpCompactMapCard } from './MpCompactMapCard';

interface ExecutiveOverviewProps {
  schools: School[];
  scopedSchools: School[];
  scopeLabel: string;
  groupAvgAcademic: number;
  groupAvgCoCurricular: number;
  selectedZone: Zone | 'All';
  pinnedIds: string[];
  onTogglePin: (id: string) => void;
  onNavigate: (view: ActiveView, zone?: Zone | 'All') => void;
  mpDistrictId?: AeaDistrictId | null;
  mpBlockId?: string | null;
  onChangeMpScope?: (districtId: AeaDistrictId | null, blockId: string | null) => void;
  stageId?: StageId;
  onChangeStage?: (id: StageId) => void;
}

const clampPct = (v: number) => Math.max(0, Math.min(100, round1(v)));

export const ExecutiveOverview: React.FC<ExecutiveOverviewProps> = ({
  schools,
  onNavigate,
  mpDistrictId = null,
  mpBlockId = null,
  onChangeMpScope,
  stageId: controlledStageId,
  onChangeStage,
}) => {
  const [localStageId, setLocalStageId] = useState<StageId>('middle');
  const [localDistrictId, setLocalDistrictId] = useState<AeaDistrictId | null>(null);
  const [localBlockId, setLocalBlockId] = useState<string | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<string | 'All'>('All');

  const stageId = controlledStageId ?? localStageId;
  const setStageId = (id: StageId) => {
    if (onChangeStage) onChangeStage(id);
    else setLocalStageId(id);
  };
  React.useEffect(() => {
    setSelectedGrade('All');
  }, [stageId]);

  const activeDistrictId = onChangeMpScope ? mpDistrictId : localDistrictId;
  const activeBlockId = onChangeMpScope ? mpBlockId : localBlockId;
  const handleSelectMpScope = (d: AeaDistrictId | null, b: string | null) => {
    if (onChangeMpScope) onChangeMpScope(d, b);
    else {
      setLocalDistrictId(d);
      setLocalBlockId(b);
    }
  };

  const stage = useMemo(() => getStageById(stageId), [stageId]);
  const scopeOffset = getAeaScopeOffset(activeDistrictId, activeBlockId);
  const activeScopeLabel = getAeaScopeLabel(activeDistrictId, activeBlockId);

  // Subject averages for current stage + selected MP District/Block/Class
  const subjectBars = useMemo(
    () =>
      stage.subjects.map((subj) => {
        const base = avg(
          schools.map((s) => getSchoolStageSubjectResult(s, stage, subj, selectedGrade).avgScore)
        );
        const risk = avg(
          schools.map((s) => getSchoolStageSubjectResult(s, stage, subj, selectedGrade).below40Pct)
        );
        return {
          name: subj.label,
          score: clampPct(base + scopeOffset),
          risk: clampPct(risk - scopeOffset * 0.65),
          color: subj.color,
        };
      }),
    [schools, stage, scopeOffset, selectedGrade]
  );

  // Live schools filtered to the active District / Block
  const activeSchools = useMemo(() => {
    let list = schools;
    if (activeDistrictId) {
      const distName = activeDistrictId.toLowerCase();
      list = list.filter((s) => s.city.toLowerCase().includes(distName));
    }
    if (activeBlockId) {
      const blockMatch = activeBlockId === 'bichiya' ? 'bichhiya' : activeBlockId.toLowerCase();
      list = list.filter((s) => s.city.toLowerCase().includes(blockMatch));
    }
    return list.length ? list : schools;
  }, [schools, activeDistrictId, activeBlockId]);

  // Live Management KPIs (dynamically updated by District, Block, Stage & Class filters)
  const liveKpis = useMemo(() => {
    const overallAvg = round1(avg(subjectBars.map((s) => s.score)));
    const avgRisk = round1(avg(subjectBars.map((s) => s.risk)));
    const sorted = [...subjectBars].sort((a, b) => a.score - b.score);
    const weakestSubj = sorted[0]?.name ?? '-';

    const baseSubj = stage.subjects[0];
    const lotsAvg = clampPct(
      avg(
        BLOOM_LEVEL_DEFS.filter((b) => b.tier === 'LOTS').map((b) =>
          avg(activeSchools.map((s) => getSchoolBloomScore(s, stage, baseSubj, b.key, selectedGrade)))
        )
      ) + scopeOffset
    );
    const hotsAvg = clampPct(
      avg(
        BLOOM_LEVEL_DEFS.filter((b) => b.tier === 'HOTS').map((b) =>
          avg(activeSchools.map((s) => getSchoolBloomScore(s, stage, baseSubj, b.key, selectedGrade)))
        )
      ) + scopeOffset
    );

    const urgentCount = activeSchools.filter(
      (s) => getSchoolStageSubjectResult(s, stage, baseSubj, selectedGrade).below40Pct >= 20
    ).length;

    return { overallAvg, avgRisk, weakestSubj, lotsAvg, hotsAvg, urgentCount };
  }, [subjectBars, activeSchools, stage, selectedGrade, scopeOffset]);

  // District + Block summary rows for quick management comparison
  const districtRows = useMemo(() => {
    const baseSubj = stage.subjects[0];
    const baseMarks = avg(
      stage.subjects.map((subj) =>
        avg(schools.map((s) => getSchoolStageSubjectResult(s, stage, subj, selectedGrade).avgScore))
      )
    );
    const baseRisk = avg(
      stage.subjects.map((subj) =>
        avg(schools.map((s) => getSchoolStageSubjectResult(s, stage, subj, selectedGrade).below40Pct))
      )
    );
    const baseComp = avg(
      baseSubj.competencies.map((c) =>
        avg(schools.map((s) => getSchoolCompetencyScore(s, stage, baseSubj, c.code, selectedGrade)))
      )
    );
    const lotsBase = avg(
      BLOOM_LEVEL_DEFS.filter((b) => b.tier === 'LOTS').map((b) =>
        avg(schools.map((s) => getSchoolBloomScore(s, stage, baseSubj, b.key, selectedGrade)))
      )
    );
    const hotsBase = avg(
      BLOOM_LEVEL_DEFS.filter((b) => b.tier === 'HOTS').map((b) =>
        avg(schools.map((s) => getSchoolBloomScore(s, stage, baseSubj, b.key, selectedGrade)))
      )
    );

    return AEA_DISTRICTS.map((d) => {
      const dOff = getAeaScopeOffset(d.id, null);
      return {
        district: d,
        marksAvg: clampPct(baseMarks + dOff),
        riskPct: clampPct(baseRisk - dOff * 0.65),
        compAvg: clampPct(baseComp + dOff),
        lotsAvg: clampPct(lotsBase + dOff),
        hotsAvg: clampPct(hotsBase + dOff),
      };
    });
  }, [schools, stage, selectedGrade]);

  return (
    <div className="space-y-4">
      {/* Header + 4 NGO Stage Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold text-[#114b9e] tracking-tight">
            Aide et Action — Madhya Pradesh Dashboard
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            {activeScopeLabel} · <b className="text-slate-800">{stage.label} ({stage.gradeRange})</b>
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
            className="px-2.5 py-1.5 rounded-lg border border-sky-300 bg-sky-50 text-xs font-bold text-[#114b9e] focus:outline-none focus:border-[#114b9e]"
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
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#114b9e]"
          >
            <option value="All">All Classes ({stage.gradeRange})</option>
            {stage.grades.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Live Management Assessment KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <KpiCard
          icon={<MapPin className="w-4 h-4 text-sky-600" />}
          iconBg="bg-sky-50"
          label="Active Schools"
          value={String(activeSchools.length)}
          sub={activeDistrictId ? activeScopeLabel : '3 Districts · 6 Blocks'}
        />
        <KpiCard
          icon={<Layers className="w-4 h-4 text-teal-600" />}
          iconBg="bg-teal-50"
          label="Gram Panchayats"
          value={String(AEA_PROGRAM_SUMMARY.gpCount)}
          sub="Across 6 target blocks"
        />
        <KpiCard
          icon={<BookOpen className="w-4 h-4 text-indigo-600" />}
          iconBg="bg-indigo-50"
          label="Overall Marks Avg"
          value={`${liveKpis.overallAvg}%`}
          sub={`Lowest: ${liveKpis.weakestSubj}`}
        />
        <KpiCard
          icon={<Award className="w-4 h-4 text-rose-600" />}
          iconBg="bg-rose-50"
          label="At-Risk (<40%)"
          value={`${liveKpis.avgRisk}%`}
          sub={`${liveKpis.urgentCount} schools need urgent support`}
        />
        <KpiCard
          icon={<Brain className="w-4 h-4 text-pink-600" />}
          iconBg="bg-pink-50"
          label="HOTS Mastery"
          value={`${liveKpis.hotsAvg}%`}
          sub={`LOTS Avg: ${liveKpis.lotsAvg}%`}
        />
      </div>

      {/* Hero Row: 3D India → MP Map + Live Stage Snapshot & Quick Actions */}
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
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600">
                {activeScopeLabel} · {stage.shortLabel} ({stage.gradeRange})
              </div>
              <h2 className="text-[15px] font-extrabold text-slate-900">
                Subject Averages ({stage.subjects.length} Subjects)
              </h2>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onNavigate('marks')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-bold"
              >
                <BookOpen className="w-3 h-3" /> Marks
              </button>
              <button
                type="button"
                onClick={() => onNavigate('competency')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-500 hover:bg-pink-600 text-white text-[11px] font-bold"
              >
                <Award className="w-3 h-3" /> Competency
              </button>
              <button
                type="button"
                onClick={() => onNavigate('blooms')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-[11px] font-bold"
              >
                <Brain className="w-3 h-3" /> Bloom’s
              </button>
            </div>
          </div>

          <div className="h-[250px] w-full rounded-xl bg-slate-50/60 border border-slate-100 p-2.5">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectBars} margin={{ top: 8, right: 10, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10.5, fontWeight: 600 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9.5 }} />
                <Tooltip
                  cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                  formatter={(v: number) => [`${v}%`, activeScopeLabel]}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]} barSize={36}>
                  {subjectBars.map((s) => (
                    <Cell key={s.name} fill={s.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-center text-xs">
            {subjectBars.map((s) => (
              <div
                key={s.name}
                className="rounded-lg border border-slate-100 bg-slate-50/70 px-2 py-2 border-l-4"
                style={{ borderLeftColor: s.color }}
              >
                <div className="text-[10px] font-bold text-slate-500 truncate">{s.name}</div>
                <div className="text-sm font-extrabold text-slate-900">
                  {s.score}% <span className="block text-[9.5px] text-rose-500 font-bold">{s.risk}% &lt;40%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* District-Level Management Comparison Table */}
      <div className="card-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/60">
          <h3 className="text-sm font-extrabold text-[#114b9e]">
            District Comparison — {stage.label} ({stage.gradeRange})
          </h3>
          <span className="text-[10.5px] font-semibold text-slate-400">
            Click a district to filter map &amp; charts
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-white border-b border-slate-100 text-slate-500 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="text-left px-4 py-2.5">District</th>
                <th className="text-left px-4 py-2.5">Target Blocks</th>
                <th className="text-right px-4 py-2.5">Marks Avg</th>
                <th className="text-right px-4 py-2.5">&lt;40% Risk</th>
                <th className="text-right px-4 py-2.5">LOTS</th>
                <th className="text-right px-4 py-2.5">HOTS</th>
                <th className="text-right px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {districtRows.map((row) => {
                const isActive = activeDistrictId === row.district.id;
                return (
                  <tr
                    key={row.district.id}
                    onClick={() => handleSelectMpScope(row.district.id, null)}
                    className={`cursor-pointer transition-colors ${
                      isActive ? 'bg-sky-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-4 py-2.5 font-extrabold text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: row.district.color }}
                        />
                        {row.district.name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {row.district.blocks.map((b) => b.name).join(' & ')}
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-sky-700">
                      {row.marksAvg}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-rose-600">
                      {row.riskPct}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-700">
                      {row.lotsAvg}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-pink-600">
                      {row.hotsAvg}%
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 inline" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sub: string;
}> = ({ icon, iconBg, label, value, sub }) => (
  <div className="card-surface p-3.5 flex items-start gap-3">
    <div className={`w-9 h-9 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
      {icon}
    </div>
    <div className="min-w-0">
      <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 truncate">
        {label}
      </div>
      <div className="text-lg font-extrabold text-slate-900 leading-tight mt-0.5">{value}</div>
      <div className="text-[10.5px] text-slate-400 truncate">{sub}</div>
    </div>
  </div>
);
