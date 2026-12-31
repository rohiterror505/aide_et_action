import React from 'react';
import { AEA_DISTRICTS, AeaDistrictId } from '../data/aeaTargets';

interface DistrictCurlyFooterProps {
  activeDistrictId: AeaDistrictId | null;
  onSelectDistrict: (districtId: AeaDistrictId) => void;
  paddingClass?: string;
}

export const DistrictCurlyFooter: React.FC<DistrictCurlyFooterProps> = ({
  activeDistrictId,
  onSelectDistrict,
  paddingClass = 'pl-[42px] pr-[64px]',
}) => {
  return (
    <div>
    <div className={`grid grid-cols-3 gap-2 text-center mt-0.5 ${paddingClass}`}>
      {AEA_DISTRICTS.map((d) => {
        const isDimmed = activeDistrictId && activeDistrictId !== d.id;
        return (
          <button
            key={d.id}
            type="button"
            onClick={() => onSelectDistrict(d.id)}
            className={`group flex flex-col items-center transition-opacity ${
              isDimmed ? 'opacity-40 hover:opacity-100' : 'opacity-100'
            }`}
          >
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
    <div className="text-center text-[9.5px] font-bold text-slate-500 pt-0.5 leading-none">
      Blocks / Districts →
    </div>
    </div>
  );
};
