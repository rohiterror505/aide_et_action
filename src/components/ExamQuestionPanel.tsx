import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  LabelList,
} from 'recharts';
import { FileQuestion, Target, BookOpen, Brain, Award } from 'lucide-react';
import { LearningStage } from '../data/stages';
import { BLOOM_LEVEL_DEFS } from '../utils/stageAnalytics';
import { round1 } from '../utils/analytics';

const DIAGNOSTIC_EXAMS: { id: string; label: string; shift: number }[] = [
  { id: 'baseline', label: 'Baseline Diagnostic', shift: -5.5 },
  { id: 'midline', label: 'Midline Diagnostic', shift: 1.5 },
  { id: 'annual', label: 'Annual Diagnostic', shift: 8.2 },
];

interface ExamQuestionItem {
  qNo: string;
  subjectLabel: string;
  attemptRate: number;
  avgScore: number;
  competencyCode: string;
  curricularGoal: string;
  learningOutcome: string;
  bloomLabel: string;
  bloomTier: 'LOTS' | 'HOTS';
}

interface ExamQuestionPanelProps {
  stage: LearningStage;
  scopeLabel: string;
  scopeOffset: number;
}

// Official NCF-FS 2022 / NCF-SE 2023 aligned CG -> Competency (C-X.Y strictly matches CG-X)
const UNIQUE_BLUEPRINTS: Record<
  'literacy' | 'numeracy',
  { cg: string; comp: string; bloomIdx: number; lo: string }[]
> = {
  literacy: [
    // CG-9: Oral Language & Communication (NCF-FS 2022)
    { cg: 'CG-9', comp: 'C-9.1', bloomIdx: 0, lo: 'Listens to and appreciates simple songs, rhymes, and poems' },
    { cg: 'CG-9', comp: 'C-9.2', bloomIdx: 5, lo: 'Creates simple songs and rhymes using familiar everyday words' },
    { cg: 'CG-9', comp: 'C-9.3', bloomIdx: 2, lo: 'Converses fluently and holds a meaningful conversation in context' },
    { cg: 'CG-9', comp: 'C-9.4', bloomIdx: 1, lo: 'Understands and gives clear oral instructions for a simple task' },
    { cg: 'CG-9', comp: 'C-9.5', bloomIdx: 3, lo: 'Comprehends and narrates short stories with clear characters and plot' },
    // CG-10: Fluency in Reading & Writing (NCF-FS 2022)
    { cg: 'CG-10', comp: 'C-10.1', bloomIdx: 0, lo: 'Develops phonological awareness by blending and segmenting phonemes' },
    { cg: 'CG-10', comp: 'C-10.2', bloomIdx: 1, lo: 'Understands print awareness, directionality, and basic punctuation' },
    { cg: 'CG-10', comp: 'C-10.3', bloomIdx: 0, lo: 'Recognizes all letters of the alphabet by both form and sound' },
    { cg: 'CG-10', comp: 'C-10.4', bloomIdx: 3, lo: 'Reads short stories and passages with accuracy and comprehension' },
    { cg: 'CG-10', comp: 'C-10.5', bloomIdx: 4, lo: 'Writes simple sentences and checks clarity, spacing, and meaning' },
  ],
  numeracy: [
    // CG-8: Mathematical Understanding & Numeracy (NCF-FS 2022)
    { cg: 'CG-8', comp: 'C-8.1', bloomIdx: 1, lo: 'Sorts objects into groups and sub-groups using multiple properties' },
    { cg: 'CG-8', comp: 'C-8.2', bloomIdx: 3, lo: 'Identifies and extends simple patterns in shapes and numbers' },
    { cg: 'CG-8', comp: 'C-8.3', bloomIdx: 0, lo: 'Counts objects accurately up to 99 with one-to-one correspondence' },
    { cg: 'CG-8', comp: 'C-8.4', bloomIdx: 2, lo: 'Performs simple addition and subtraction in everyday contexts' },
    { cg: 'CG-8', comp: 'C-8.5', bloomIdx: 4, lo: 'Measures and compares length, weight, and volume using standard units' },
    // CG-1: Numbers, Place Value & Operations (NCF-SE 2023)
    { cg: 'CG-1', comp: 'C-1.1', bloomIdx: 0, lo: 'Represents whole numbers using the Indian place-value system and zero' },
    { cg: 'CG-1', comp: 'C-1.2', bloomIdx: 1, lo: 'Compares and orders whole numbers accurately using >, <, and =' },
    { cg: 'CG-1', comp: 'C-1.3', bloomIdx: 2, lo: 'Applies four basic arithmetic operations to daily-life word problems' },
    { cg: 'CG-1', comp: 'C-1.4', bloomIdx: 5, lo: 'Creates two-step arithmetic word problems from local market contexts' },
    // CG-2: Shapes & Spatial Understanding (NCF-SE 2023)
    { cg: 'CG-2', comp: 'C-2.1', bloomIdx: 3, lo: 'Sorts and describes 2D and 3D shapes by edges, corners, and surfaces' },
  ],
};

const CG_DESCRIPTORS: Record<string, string> = {
  'CG-1': 'Understands numbers, Indian place-value system, four basic operations, and number patterns (NCF-SE 2023).',
  'CG-2': 'Analyzes properties of 2D and 3D geometric shapes, spatial relationships, and symmetry (NCF-SE 2023).',
  'CG-8': 'Develops mathematical understanding to recognize the world through quantities, shapes, patterns, and measures (NCF-FS 2022).',
  'CG-9': 'Develops effective oral communication skills for day-to-day interactions in two languages (NCF-FS 2022).',
  'CG-10': 'Develops fluency in reading and writing with accuracy, expression, and comprehension in Language 1 (NCF-FS 2022).',
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, round1(v)));

export const ExamQuestionPanel: React.FC<ExamQuestionPanelProps> = ({
  stage,
  scopeLabel,
  scopeOffset,
}) => {
  const [examId, setExamId] = useState<string>('baseline');
  const [subjectId, setSubjectId] = useState<string>(stage.subjects[0]?.id ?? '');
  const [selectedQNo, setSelectedQNo] = useState<string>('Q1');
  const [metricMode, setMetricMode] = useState<'attemptRate' | 'avgScore'>('attemptRate');

  const activeExam = DIAGNOSTIC_EXAMS.find((e) => e.id === examId) ?? DIAGNOSTIC_EXAMS[0];
  const activeSubject = stage.subjects.find((s) => s.id === subjectId) ?? stage.subjects[0];

  const questions: ExamQuestionItem[] = useMemo(() => {
    const isNum = activeSubject.id.toLowerCase().includes('num') || activeSubject.label.toLowerCase().includes('num');
    const bpList = isNum ? UNIQUE_BLUEPRINTS.numeracy : UNIQUE_BLUEPRINTS.literacy;
    const baseRates = isNum
      ? [91, 86, 82, 77, 73, 68, 64, 59, 54, 49]
      : [96, 93, 89, 85, 81, 77, 73, 69, 64, 59];
    const baseScores = isNum
      ? [72, 66, 61, 56, 51, 46, 42, 37, 33, 29]
      : [79, 74, 70, 65, 60, 55, 50, 46, 41, 36];

    return baseRates.map((rate, i) => {
      const bp = bpList[i];
      const bloom = BLOOM_LEVEL_DEFS[bp.bloomIdx % BLOOM_LEVEL_DEFS.length];
      const attemptRate = clamp(rate + activeExam.shift * 0.7 + scopeOffset * 0.9, 42, 99);
      const avgScore = clamp(baseScores[i] + activeExam.shift + scopeOffset * 1.1, 18, 94);
      return {
        qNo: `Q${i + 1}`,
        subjectLabel: activeSubject.label,
        attemptRate,
        avgScore,
        competencyCode: bp.comp,
        curricularGoal: bp.cg,
        learningOutcome: bp.lo,
        bloomLabel: bloom.label,
        bloomTier: bloom.tier,
      };
    });
  }, [activeSubject, activeExam, scopeOffset]);

  const activeQ = questions.find((q) => q.qNo === selectedQNo) ?? questions[0];

  const getRateColor = (rate: number) => {
    if (rate >= 85) return '#38bdf8'; // shiny sky blue
    if (rate >= 70) return '#facc15'; // shiny gold
    return '#f472b6'; // shiny pink
  };

  return (
    <div className="card-surface p-4 space-y-3.5">
      {/* Compact Selector Bar: Term -> Exam Name -> Subject */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <FileQuestion className="w-4 h-4 text-sky-600 shrink-0" />
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Exam &amp; Question Blueprint — {scopeLabel}
            </h3>
            <p className="text-[11px] text-slate-500">
              Select Diagnostic &amp; Subject, then click any question bar for Attempt Rate, Curric. Goal, Competency, Bloom’s &amp; LO
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeExam.id}
            onChange={(e) => {
              setExamId(e.target.value);
              setSelectedQNo('Q1');
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#114b9e]"
          >
            {DIAGNOSTIC_EXAMS.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.label}
              </option>
            ))}
          </select>

          <select
            value={activeSubject.id}
            onChange={(e) => {
              setSubjectId(e.target.value);
              setSelectedQNo('Q1');
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none"
          >
            {stage.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Side-by-Side: Attempt Rate / Percent Correct Graph + Selected Question Blueprint */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
          <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
            <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => setMetricMode('attemptRate')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                  metricMode === 'attemptRate' ? 'bg-[#114b9e] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Attempt Rate (%)
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('avgScore')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                  metricMode === 'avgScore' ? 'bg-[#114b9e] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Percent Correct (%)
              </button>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold">
              <span className="inline-flex items-center gap-1 text-sky-600">
                <span className="w-2 h-2 rounded-full bg-sky-400" /> ≥85%
              </span>
              <span className="inline-flex items-center gap-1 text-amber-600">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> 70–84%
              </span>
              <span className="inline-flex items-center gap-1 text-pink-600">
                <span className="w-2 h-2 rounded-full bg-pink-400" /> &lt;70%
              </span>
            </div>
          </div>

          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={questions} margin={{ top: 18, right: 12, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="qNo"
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#334155' }}
                  label={{
                    value: 'No. of Questions →',
                    position: 'insideBottom',
                    offset: -12,
                    fill: '#334155',
                    fontSize: 10.5,
                    fontWeight: 700,
                  }}
                />
                <YAxis
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  label={{
                    value: metricMode === 'attemptRate' ? 'Attempt Rate (%) →' : 'Percent Correct (%) →',
                    angle: -90,
                    position: 'insideLeft',
                    offset: -2,
                    style: { textAnchor: 'middle', fill: '#334155', fontSize: 10.5, fontWeight: 700 },
                  }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                  formatter={(v: number, name: string) => [
                    `${v}%`,
                    name === 'attemptRate' ? 'Attempt Rate (%)' : 'Percent Correct (%)',
                  ]}
                />
                <Bar
                  dataKey={metricMode}
                  radius={[6, 6, 0, 0]}
                  barSize={26}
                  className="cursor-pointer"
                  onClick={(d) => {
                    if (d && d.qNo) setSelectedQNo(String(d.qNo));
                  }}
                >
                  {questions.map((q) => (
                    <Cell
                      key={q.qNo}
                      fill={getRateColor(q[metricMode])}
                      fillOpacity={q.qNo === activeQ.qNo ? 1 : 0.45}
                    />
                  ))}
                  <LabelList
                    dataKey={metricMode}
                    position="top"
                    formatter={(v: number) => `${v}%`}
                    style={{ fontSize: 10, fontWeight: 600, fill: '#334155' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Selected Question Blueprint Card */}
        <div className="xl:col-span-5 rounded-xl border border-sky-200/80 bg-gradient-to-br from-sky-50/60 via-white to-pink-50/40 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-slate-900 text-white text-xs font-extrabold">
              {activeQ.qNo} · {activeQ.subjectLabel}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                activeQ.bloomTier === 'HOTS'
                  ? 'bg-pink-100 text-pink-700'
                  : 'bg-sky-100 text-sky-700'
              }`}
            >
              {activeQ.bloomTier}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-400">Attempt Rate</div>
              <div className="text-xl font-extrabold text-sky-600">{activeQ.attemptRate}%</div>
            </div>
            <div className="rounded-lg bg-white border border-slate-200 p-2.5">
              <div className="text-[10px] font-bold uppercase text-slate-400">Percent Correct</div>
              <div className="text-xl font-extrabold text-slate-900">{activeQ.avgScore}%</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="group relative rounded-lg bg-white border border-slate-100 hover:border-amber-300 p-2 cursor-help transition-colors">
              <div className="text-[9.5px] font-bold text-slate-400 flex items-center gap-1">
                <Target className="w-3 h-3 text-amber-500" /> Curric. Goal
              </div>
              <div className="font-extrabold text-slate-900 mt-0.5">{activeQ.curricularGoal}</div>
              <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-0 mb-2 z-30 w-56 rounded-lg bg-slate-900 text-white p-2.5 shadow-xl text-[10.5px] leading-snug">
                <div className="font-extrabold text-amber-300 mb-0.5">{activeQ.curricularGoal}</div>
                {CG_DESCRIPTORS[activeQ.curricularGoal] ?? 'NCF Curricular Goal descriptor'}
              </div>
            </div>

            <div className="group relative rounded-lg bg-white border border-slate-100 hover:border-teal-300 p-2 cursor-help transition-colors">
              <div className="text-[9.5px] font-bold text-slate-400 flex items-center gap-1">
                <Award className="w-3 h-3 text-teal-500" /> Competency
              </div>
              <div className="font-extrabold text-slate-900 mt-0.5">{activeQ.competencyCode}</div>
              <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-56 rounded-lg bg-slate-900 text-white p-2.5 shadow-xl text-[10.5px] leading-snug">
                <div className="font-extrabold text-teal-300 mb-0.5">{activeQ.competencyCode} ({activeQ.curricularGoal})</div>
                {activeQ.learningOutcome}
              </div>
            </div>

            <div className="group relative rounded-lg bg-white border border-slate-100 hover:border-pink-300 p-2 cursor-help transition-colors">
              <div className="text-[9.5px] font-bold text-slate-400 flex items-center gap-1">
                <Brain className="w-3 h-3 text-pink-500" /> Bloom’s
              </div>
              <div className="font-extrabold text-slate-900 mt-0.5">{activeQ.bloomLabel}</div>
              <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full right-0 mb-2 z-30 w-56 rounded-lg bg-slate-900 text-white p-2.5 shadow-xl text-[10.5px] leading-snug">
                <div className="font-extrabold text-pink-300 mb-0.5">
                  {activeQ.bloomLabel} ({activeQ.bloomTier})
                </div>
                {BLOOM_LEVEL_DEFS.find((b) => b.label === activeQ.bloomLabel)?.desc ??
                  'Cognitive thinking level in Bloom’s Taxonomy.'}
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-white border border-slate-100 p-2.5 text-[11.5px] text-slate-700 leading-snug">
            <div className="text-[9.5px] font-extrabold uppercase text-slate-400 flex items-center gap-1 mb-0.5">
              <BookOpen className="w-3 h-3 text-sky-500" /> Learning Outcome
            </div>
            {activeQ.learningOutcome}
          </div>
        </div>
      </div>
    </div>
  );
};
