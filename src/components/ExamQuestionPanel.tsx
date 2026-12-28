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

export type TermKey = 'Term 1' | 'Term 2' | 'Annual';

const TERM_EXAMS: Record<TermKey, { id: string; label: string; shift: number }[]> = {
  'Term 1': [
    { id: 'baseline', label: 'Baseline Diagnostic', shift: -5.5 },
    { id: 'ut1', label: 'Unit Test 1', shift: -2.0 },
    { id: 'midterm', label: 'Mid-Term Exam', shift: 1.5 },
  ],
  'Term 2': [
    { id: 'ut2', label: 'Unit Test 2', shift: 3.0 },
    { id: 'prefinal', label: 'Pre-Final Assessment', shift: 5.2 },
  ],
  Annual: [
    { id: 'endline', label: 'Endline Assessment', shift: 7.4 },
    { id: 'annual', label: 'Annual Exam', shift: 8.8 },
  ],
};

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

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, round1(v)));

export const ExamQuestionPanel: React.FC<ExamQuestionPanelProps> = ({
  stage,
  scopeLabel,
  scopeOffset,
}) => {
  const [term, setTerm] = useState<TermKey>('Term 1');
  const [examId, setExamId] = useState<string>('baseline');
  const [subjectId, setSubjectId] = useState<string>(stage.subjects[0]?.id ?? '');
  const [selectedQNo, setSelectedQNo] = useState<string>('Q1');

  const exams = TERM_EXAMS[term];
  const activeExam = exams.find((e) => e.id === examId) ?? exams[0];
  const activeSubject = stage.subjects.find((s) => s.id === subjectId) ?? stage.subjects[0];

  const handleTermChange = (nextTerm: TermKey) => {
    setTerm(nextTerm);
    setExamId(TERM_EXAMS[nextTerm][0].id);
    setSelectedQNo('Q1');
  };

  const questions: ExamQuestionItem[] = useMemo(() => {
    const comps = activeSubject.competencies;
    const baseRates = [95, 92, 88, 84, 80, 76, 72, 68, 63, 58];
    const baseScores = [76, 71, 67, 62, 57, 52, 48, 44, 39, 34];

    return baseRates.map((rate, i) => {
      const comp = comps[i % comps.length];
      const bloom = BLOOM_LEVEL_DEFS[i % BLOOM_LEVEL_DEFS.length];
      const cgNum = (i % 3) + 1;
      const attemptRate = clamp(rate + activeExam.shift * 0.7 + scopeOffset * 0.9, 42, 99);
      const avgScore = clamp(baseScores[i] + activeExam.shift + scopeOffset * 1.1, 18, 94);
      return {
        qNo: `Q${i + 1}`,
        subjectLabel: activeSubject.label,
        attemptRate,
        avgScore,
        competencyCode: comp.code,
        curricularGoal: `CG-${cgNum}`,
        learningOutcome: comp.title,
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
              Select Term &amp; Exam, then click any question bar for Attempt Rate, LO, Competency, CG &amp; Bloom’s
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={term}
            onChange={(e) => handleTermChange(e.target.value as TermKey)}
            className="px-2.5 py-1.5 rounded-lg border border-sky-300 bg-sky-50 text-xs font-bold text-[#114b9e] focus:outline-none"
          >
            {(Object.keys(TERM_EXAMS) as TermKey[]).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={activeExam.id}
            onChange={(e) => setExamId(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-none"
          >
            {exams.map((ex) => (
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

      {/* Side-by-Side: Attempt Rate Graph + Selected Question Blueprint */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-800">
              Attempt Rate (%) — {term} · {activeExam.label}
            </span>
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

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={questions} margin={{ top: 18, right: 10, left: -20, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="qNo" tick={{ fontSize: 11, fontWeight: 700, fill: '#334155' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(56, 189, 248, 0.08)' }}
                  formatter={(v: number, name: string) => [
                    `${v}%`,
                    name === 'attemptRate' ? 'Attempt Rate' : 'Avg Score',
                  ]}
                />
                <Bar
                  dataKey="attemptRate"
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
                      fill={getRateColor(q.attemptRate)}
                      fillOpacity={q.qNo === activeQ.qNo ? 1 : 0.45}
                    />
                  ))}
                  <LabelList
                    dataKey="attemptRate"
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
              <div className="text-[10px] font-bold uppercase text-slate-400">Avg Score</div>
              <div className="text-xl font-extrabold text-slate-900">{activeQ.avgScore}%</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-white border border-slate-100 p-2">
              <div className="text-[9.5px] font-bold text-slate-400 flex items-center gap-1">
                <Award className="w-3 h-3 text-teal-500" /> Competency
              </div>
              <div className="font-extrabold text-slate-900 mt-0.5">{activeQ.competencyCode}</div>
            </div>
            <div className="rounded-lg bg-white border border-slate-100 p-2">
              <div className="text-[9.5px] font-bold text-slate-400 flex items-center gap-1">
                <Target className="w-3 h-3 text-amber-500" /> Curric. Goal
              </div>
              <div className="font-extrabold text-slate-900 mt-0.5">{activeQ.curricularGoal}</div>
            </div>
            <div className="rounded-lg bg-white border border-slate-100 p-2">
              <div className="text-[9.5px] font-bold text-slate-400 flex items-center gap-1">
                <Brain className="w-3 h-3 text-pink-500" /> Bloom’s
              </div>
              <div className="font-extrabold text-slate-900 mt-0.5">{activeQ.bloomLabel}</div>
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
