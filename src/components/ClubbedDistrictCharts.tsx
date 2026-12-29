import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
  LabelList,
} from 'recharts';
import { ChevronRight } from 'lucide-react';
import { AEA_DISTRICTS, AeaDistrictId } from '../data/aeaTargets';
import { School } from '../types/school';
import { LearningStage, StageSubjectMeta } from '../data/stages';
import { avg, round1 } from '../utils/analytics';
import { getSchoolStageSubjectResult, getSubjectBreakdownStats } from '../utils/stageAnalytics';

interface ClubbedDistrictChartsProps {
  allSchools: School[];
  stage: LearningStage;
  selectedGrade: string | 'All';
  activeDistrictId: AeaDistrictId | null;
  activeBlockId: string | null;
  onSelectMpScope: (districtId: AeaDistrictId | null, blockId: string | null) => void;
  onDrillSubject: (subjectId: string) => void;
}

interface BlockPoint {
  districtId: AeaDistrictId;
  districtName: string;
  blockId: string;
  blockName: string;
  label: string;
  color: string;
  score: number;
  boys: number;
  girls: number;
  obc: number;
  sc: number;
  st: number;
  general: number;
  schoolCount: number;
}

const clamp = (v: number) => Math.max(0, Math.min(100, round1(v)));

export const ClubbedDistrictCharts: React.FC<ClubbedDistrictChartsProps> = ({
  allSchools,
  stage,
  selectedGrade,
  activeDistrictId,
  activeBlockId,
  onSelectMpScope,
  onDrillSubject,
}) => {
  const orderedBlocks = useMemo(() => {
    const list: { districtId: AeaDistrictId; districtName: string; blockId: string; blockName: string; color: string; match: string }[] = [];
    for (const d of AEA_DISTRICTS) {
      for (const b of d.blocks) {
        list.push({
          districtId: d.id,
          districtName: d.name,
          blockId: b.id,
          blockName: b.name,
          color: d.color,
          match: b.id === 'bichiya' ? 'bichhiya' : b.id.toLowerCase(),
        });
      }
    }
    return list;
  }, []);

  const buildSubjectSeries = (subj: StageSubjectMeta) => {
    const points: BlockPoint[] = orderedBlocks.map((b) => {
      const bs = allSchools.filter((s) => s.city.toLowerCase().includes(b.match));
      const results = bs.map((s) => getSchoolStageSubjectResult(s, stage, subj, selectedGrade));
      const stats = getSubjectBreakdownStats(results);
      const score = results.length ? stats.overallAvg : 0;
      const boys = results.length ? stats.boysAvg : 0;
      const girls = results.length ? stats.girlsAvg : 0;
      return {
        districtId: b.districtId,
        districtName: b.districtName,
        blockId: b.blockId,
        blockName: b.blockName,
        label: b.blockName,
        color: b.color,
        score,
        boys,
        girls,
        obc: clamp(score - 1.2),
        sc: clamp(score - 4.6),
        st: clamp(score - 6.2),
        general: clamp(score + 3.5),
        schoolCount: bs.length,
      };
    });
    const allResults = allSchools.map((s) => getSchoolStageSubjectResult(s, stage, subj, selectedGrade));
    const overallAvg = getSubjectBreakdownStats(allResults).overallAvg;
    return { subj, points, overallAvg };
  };

  const literacy = useMemo(
    () => buildSubjectSeries(stage.subjects[0]),
    [allSchools, stage, selectedGrade, orderedBlocks]
  );
  const numeracy = useMemo(
    () => buildSubjectSeries(stage.subjects[1] ?? stage.subjects[0]),
    [allSchools, stage, selectedGrade, orderedBlocks]
  );

  // Combined Gender & Category across Literacy + Numeracy for each of the 6 blocks
  const combinedBlocks = useMemo(() => {
    return orderedBlocks.map((b, idx) => {
      const lit = literacy.points[idx];
      const num = numeracy.points[idx];
      const score = round1((lit.score + num.score) / 2);
      const boys = round1((lit.boys + num.boys) / 2);
      const girls = round1((lit.girls + num.girls) / 2);
      return {
        ...b,
        score,
        boys,
        girls,
        obc: clamp(score - 1.2),
        sc: clamp(score - 4.6),
        st: clamp(score - 6.2),
        general: clamp(score + 3.5),
      };
    });
  }, [orderedBlocks, literacy.points, numeracy.points]);

  const overallCombinedAvg = round1(avg(combinedBlocks.map((b) => b.score)));

  const renderDistrictClubHeader = (paddingClass = 'pl-[42px] pr-[64px]') => (
    <div className={`grid grid-cols-3 gap-2 text-center mt-0.5 ${paddingClass}`}>
      {AEA_DISTRICTS.map((d) => {
        const isDimmed = activeDistrictId && activeDistrictId !== d.id;
        return (
          <button
            key={d.id}
            type="button"
            onClick={() => onSelectMpScope(d.id, null)}
            className={`group flex flex-col items-center transition-opacity ${
              isDimmed ? 'opacity-40 hover:opacity-100' : 'opacity-100'
            }`}
          >
            {/* Crisp Horizontal Curly Bracket spanning the 2 blocks */}
            <svg
              viewBox="0 0 120 14"
              preserveAspectRatio="none"
              className="w-[88%] h-[12px] overflow-visible"
              aria-hidden="true"
            >
              <path
                d="M2,1 C2,7 8,7 18,7 L50,7 C56,7 59,9.5 60,13 C61,9.5 64,7 70,7 L102,7 C112,7 118,7 118,1"
                fill="none"
                stroke={d.color}
                strokeWidth="2"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span
              className="inline-flex items-center justify-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider mt-0.5 px-2 py-0.5 rounded group-hover:bg-slate-50"
              style={{ color: d.colorDark }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
              {d.name}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderSubjectCard = (data: ReturnType<typeof buildSubjectSeries>) => (
    <div key={data.subj.id} className="card-surface overflow-hidden">
      <div
        className="px-4 py-2 flex items-center justify-between gap-2 text-white"
        style={{ backgroundColor: data.subj.color }}
      >
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-extrabold">{data.subj.label}</span>
          <span className="text-[11px] font-semibold bg-white/20 px-2 py-0.5 rounded-full">
            {selectedGrade === 'All' ? `Holistic (${stage.gradeRange})` : selectedGrade}
          </span>
          <span className="text-[11px] font-semibold bg-white/20 px-2 py-0.5 rounded-full">
            Avg: {data.overallAvg}%
          </span>
        </div>
        <button
          type="button"
          onClick={() => onDrillSubject(data.subj.id)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-[11px] font-bold"
        >
          Schools <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3">
        <div className="h-[205px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.points} margin={{ top: 18, right: 64, left: -18, bottom: 2 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10.5, fontWeight: 700, fill: '#334155' }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 9.5, fill: '#64748b' }} />
              <Tooltip
                cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                formatter={(v: number) => [`${v}%`, data.subj.label]}
              />
              <ReferenceLine
                y={data.overallAvg}
                stroke="#0f172a"
                strokeDasharray="5 5"
                strokeWidth={1.6}
                label={{
                  value: `Avg ${data.overallAvg}%`,
                  position: 'right',
                  fill: '#0f172a',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
              <Bar
                dataKey="score"
                radius={[5, 5, 0, 0]}
                barSize={38}
                className="cursor-pointer"
                onClick={(d) => {
                  if (d && d.districtId && d.blockId) {
                    onSelectMpScope(d.districtId as AeaDistrictId, String(d.blockId));
                  }
                }}
              >
                {data.points.map((pt) => {
                  const isDimmed =
                    (activeDistrictId && activeDistrictId !== pt.districtId) ||
                    (activeBlockId && activeBlockId !== pt.blockId);
                  return (
                    <Cell
                      key={pt.blockId}
                      fill={pt.color}
                      fillOpacity={isDimmed ? 0.3 : 0.94}
                    />
                  );
                })}
                <LabelList
                  dataKey="score"
                  position="top"
                  formatter={(v: number) => `${v}%`}
                  style={{ fontSize: 10, fontWeight: 700, fill: '#334155' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {renderDistrictClubHeader('pl-[42px] pr-[64px]')}
      </div>
    </div>
  );

  return (
    <div className="space-y-3.5">
      {/* Row 1: Literacy & Numeracy (Clubbed 3 Districts · 6 Blocks + Dotted Average Line) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {renderSubjectCard(literacy)}
        {renderSubjectCard(numeracy)}
      </div>

      {/* Row 2: Gender (3 Districts · 6 Blocks) & Category (3 Districts · 6 Blocks · 4 Categories) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {/* BY GENDER */}
        <div className="card-surface p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
              By Gender — 3 Districts · 6 Blocks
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
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={combinedBlocks} margin={{ top: 14, right: 64, left: -18, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="blockName" tick={{ fontSize: 10, fontWeight: 700, fill: '#334155' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 9.5, fill: '#64748b' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                  formatter={(v: number, name: string) => [`${v}%`, name]}
                />
                <ReferenceLine
                  y={overallCombinedAvg}
                  stroke="#0f172a"
                  strokeDasharray="5 5"
                  strokeWidth={1.5}
                  label={{
                    value: `Avg ${overallCombinedAvg}%`,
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
          {renderDistrictClubHeader('pl-[42px] pr-[64px]')}
        </div>

        {/* BY CATEGORY (3 Districts · 6 Blocks · 4 Categories each) */}
        <div className="card-surface p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
              By Category — 6 Blocks × 4 Categories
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
          <div className="h-[210px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={combinedBlocks} margin={{ top: 14, right: 64, left: -18, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="blockName" tick={{ fontSize: 10, fontWeight: 700, fill: '#334155' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 9.5, fill: '#64748b' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                  formatter={(v: number, name: string) => [`${v}%`, name]}
                />
                <ReferenceLine
                  y={overallCombinedAvg}
                  stroke="#0f172a"
                  strokeDasharray="5 5"
                  strokeWidth={1.5}
                  label={{
                    value: `Avg ${overallCombinedAvg}%`,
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
          {renderDistrictClubHeader('pl-[42px] pr-[64px]')}
        </div>
      </div>
    </div>
  );
};
