import React, { useMemo } from 'react';
import { X, Users } from 'lucide-react';
import { ButterflyRow } from './MarksWisePanels';

interface StudentEntry {
  rollNo: number;
  name: string;
  pct: number;
}

const FIRST_NAMES = [
  'Aadhya', 'Aarav', 'Aarohi', 'Aarush', 'Aditya', 'Ananya', 'Aanya', 'Arjun',
  'Ayaan', 'Diya', 'Ishita', 'Kabir', 'Krishna', 'Meera', 'Myra', 'Pari',
  'Reyansh', 'Riya', 'Rohan', 'Saanvi', 'Shaurya', 'Siya', 'Vihaan', 'Vivaan',
];

const LAST_NAMES = [
  'Desai', 'Gupta', 'Joshi', 'Kumar', 'Mehta', 'Patel', 'Reddy', 'Sharma',
  'Singh', 'Verma', 'Yadav', 'Mishra', 'Tiwari', 'Dubey', 'Chouhan', 'Markam',
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function roundHalf(v: number): number {
  return Math.round(v * 2) / 2;
}

export const StudentDrillTable: React.FC<{
  row: ButterflyRow;
  subjectLabel?: string;
  onClose?: () => void;
}> = ({ row, subjectLabel, onClose }) => {
  const bands = useMemo(() => {
    const rng = createRng(hashSeed(`${row.school.id}-${subjectLabel ?? 'all'}`));
    const total = 40;

    let nNeed = Math.round((row.below40Pct / 100) * total);
    let nAvg = Math.round((row.adequatePct / 100) * total);
    let nGood = Math.round((row.goodPct / 100) * total);
    let nExc = Math.max(0, total - nNeed - nAvg - nGood);

    // Ensure clean visible distribution sums to exactly 40
    const diff = total - (nNeed + nAvg + nGood + nExc);
    nAvg = Math.max(0, nAvg + diff);

    const usedRoll = new Set<number>();
    const nextRoll = () => {
      let r = 1 + Math.floor(rng() * 40);
      while (usedRoll.has(r)) r = (r % 40) + 1;
      usedRoll.add(r);
      return r;
    };

    const makeGroup = (count: number, min: number, max: number): StudentEntry[] => {
      const list: StudentEntry[] = [];
      for (let i = 0; i < count; i++) {
        const first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
        const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
        const pct = roundHalf(min + rng() * (max - min));
        list.push({ rollNo: nextRoll(), name: `${first} ${last}`, pct });
      }
      return list.sort((a, b) => a.rollNo - b.rollNo);
    };

    return {
      need: makeGroup(nNeed, 22.5, 39.5),
      avg: makeGroup(nAvg, 40.0, 59.5),
      good: makeGroup(nGood, 60.0, 79.5),
      exc: makeGroup(nExc, 80.0, 97.5),
      total,
    };
  }, [row.school.id, row.below40Pct, row.adequatePct, row.goodPct, row.excellentPct, subjectLabel]);

  const maxRows = Math.max(
    bands.need.length,
    bands.avg.length,
    bands.good.length,
    bands.exc.length,
    1
  );

  const renderCells = (item: StudentEntry | undefined, borderRight = true) => (
    <>
      <td className="py-1.5 px-2 text-center text-slate-700 font-medium border-r border-slate-100">
        {item ? item.rollNo : ''}
      </td>
      <td className="py-1.5 px-2.5 text-center text-slate-800 whitespace-nowrap border-r border-slate-100">
        {item ? item.name : ''}
      </td>
      <td
        className={`py-1.5 px-2 text-center font-semibold text-slate-800 ${
          borderRight ? 'border-r border-slate-200' : ''
        }`}
      >
        {item ? `${item.pct}%` : ''}
      </td>
    </>
  );

  return (
    <div className="card-surface overflow-hidden border border-slate-200">
      {/* Header Bar */}
      <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#114b9e] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-slate-900 truncate">
              {row.school.name} — Student List ({bands.total} Students)
            </h3>
            <p className="text-[10.5px] text-slate-500">
              {subjectLabel ? `${subjectLabel} · ` : ''}Avg: <b>{row.avgScore}%</b> · Need Improvement: <b className="text-rose-600">{bands.need.length}</b> · Average: <b className="text-amber-600">{bands.avg.length}</b> · Good: <b className="text-sky-600">{bands.good.length}</b> · Excellent: <b className="text-emerald-600">{bands.exc.length}</b>
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700"
          >
            <X className="w-3.5 h-3.5" /> Close
          </button>
        )}
      </div>

      {/* 4-Band Side-by-Side Student Table matching reference screenshot */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11px] min-w-[920px]">
          <thead>
            <tr>
              <th
                colSpan={3}
                className="py-2 px-2 text-center font-extrabold text-purple-600 bg-purple-50/40 border-b-2 border-purple-400 border-r border-slate-200"
              >
                Need Improvement (0-40%)
              </th>
              <th
                colSpan={3}
                className="py-2 px-2 text-center font-extrabold text-emerald-600 bg-emerald-50/40 border-b-2 border-emerald-400 border-r border-slate-200"
              >
                Average (41-60%)
              </th>
              <th
                colSpan={3}
                className="py-2 px-2 text-center font-extrabold text-rose-500 bg-rose-50/40 border-b-2 border-rose-400 border-r border-slate-200"
              >
                Good (61-80%)
              </th>
              <th
                colSpan={3}
                className="py-2 px-2 text-center font-extrabold text-violet-600 bg-violet-50/40 border-b-2 border-violet-400"
              >
                Excellent (81-100%)
              </th>
            </tr>
            <tr className="bg-[#dce8fb] text-slate-800 border-b border-slate-200">
              <th className="py-1.5 px-2 font-bold border-r border-slate-200/70">Roll No</th>
              <th className="py-1.5 px-2.5 font-bold border-r border-slate-200/70">Name</th>
              <th className="py-1.5 px-2 font-bold border-r border-slate-300">%</th>
              <th className="py-1.5 px-2 font-bold border-r border-slate-200/70">Roll No</th>
              <th className="py-1.5 px-2.5 font-bold border-r border-slate-200/70">Name</th>
              <th className="py-1.5 px-2 font-bold border-r border-slate-300">%</th>
              <th className="py-1.5 px-2 font-bold border-r border-slate-200/70">Roll No</th>
              <th className="py-1.5 px-2.5 font-bold border-r border-slate-200/70">Name</th>
              <th className="py-1.5 px-2 font-bold border-r border-slate-300">%</th>
              <th className="py-1.5 px-2 font-bold border-r border-slate-200/70">Roll No</th>
              <th className="py-1.5 px-2.5 font-bold border-r border-slate-200/70">Name</th>
              <th className="py-1.5 px-2 font-bold">%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {Array.from({ length: maxRows }).map((_, idx) => (
              <tr key={idx} className="hover:bg-sky-50/40 transition-colors">
                {renderCells(bands.need[idx], true)}
                {renderCells(bands.avg[idx], true)}
                {renderCells(bands.good[idx], true)}
                {renderCells(bands.exc[idx], false)}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 border-t-2 border-slate-200 font-extrabold text-slate-800 text-[11px]">
              <td colSpan={3} className="py-2 px-2 text-center border-r border-slate-200">
                Total: {bands.need.length}
              </td>
              <td colSpan={3} className="py-2 px-2 text-center border-r border-slate-200">
                Total: {bands.avg.length}
              </td>
              <td colSpan={3} className="py-2 px-2 text-center border-r border-slate-200">
                Total: {bands.good.length}
              </td>
              <td colSpan={3} className="py-2 px-2 text-center">
                Total: {bands.exc.length}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
