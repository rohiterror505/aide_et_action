export type StageId = 'stage1' | 'stage2';

export interface CompetencyDef {
  code: string;
  title: string;
  offset: number; // relative difficulty offset vs subject mean
}

export interface StageSubjectMeta {
  id: string;
  label: string;
  color: string;
  softBg: string;
  textColor: string;
  // Maps to school.subjectStats key when grade 6-8 exists
  statsKey?: string;
  competencies: CompetencyDef[];
}

export interface LearningStage {
  id: StageId;
  label: string;
  shortLabel: string;
  grades: string[];
  gradeRange: string;
  subjects: StageSubjectMeta[];
}

export const SUBJECT_COLORS: Record<string, { color: string; softBg: string; textColor: string }> = {
  Literacy: { color: '#0ea5e9', softBg: '#e0f2fe', textColor: '#0369a1' },
  Numeracy: { color: '#ec4899', softBg: '#fce7f3', textColor: '#be185d' },
};

function makeSubj(
  id: string,
  label: string,
  statsKey: string | undefined,
  competencies: CompetencyDef[]
): StageSubjectMeta {
  const palette = SUBJECT_COLORS[label] ?? {
    color: '#0ea5e9',
    softBg: '#e0f2fe',
    textColor: '#0369a1',
  };
  return { id, label, statsKey, ...palette, competencies };
}

export const LEARNING_STAGES: LearningStage[] = [
  {
    id: 'stage1',
    label: 'Stage 1',
    shortLabel: 'Stage 1',
    grades: ['Class 1', 'Class 2', 'Class 3'],
    gradeRange: 'Class 1–3',
    subjects: [
      makeSubj('literacy', 'Literacy', 'English', [
        { code: 'C-1.1', title: 'Listens attentively and identifies key sounds and familiar words', offset: 6 },
        { code: 'C-1.2', title: 'Recognises letters, blends sounds, and reads simple words aloud', offset: 2 },
        { code: 'C-1.3', title: 'Reads short sentences and answers direct comprehension questions', offset: -2 },
        { code: 'C-1.4', title: 'Writes simple words and short phrases with correct spacing', offset: -5 },
      ]),
      makeSubj('numeracy', 'Numeracy', 'Mathematics', [
        { code: 'C-2.1', title: 'Counts objects accurately up to 100 and compares quantities', offset: 5 },
        { code: 'C-2.2', title: 'Performs simple addition and subtraction with concrete contexts', offset: 1 },
        { code: 'C-2.3', title: 'Recognises basic 2D/3D shapes and repeating visual patterns', offset: 3 },
        { code: 'C-2.4', title: 'Applies numbers to everyday time, length, and money tasks', offset: -6 },
      ]),
    ],
  },
  {
    id: 'stage2',
    label: 'Stage 2',
    shortLabel: 'Stage 2',
    grades: ['Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8'],
    gradeRange: 'Class 4–8',
    subjects: [
      makeSubj('literacy', 'Literacy', 'English', [
        { code: 'C-1.1', title: 'Reads age-appropriate passages and identifies main ideas', offset: 5 },
        { code: 'C-1.2', title: 'Infers meaning of unfamiliar words using context clues', offset: 1 },
        { code: 'C-1.3', title: 'Applies grammar, punctuation, and vocabulary in writing', offset: -2 },
        { code: 'C-1.4', title: 'Evaluates tone, facts, and writes structured paragraphs', offset: -5 },
      ]),
      makeSubj('numeracy', 'Numeracy', 'Mathematics', [
        { code: 'C-2.1', title: 'Operates fluently on whole numbers, fractions, and decimals', offset: 2 },
        { code: 'C-2.2', title: 'Solves ratio, proportion, and percentage word problems', offset: -5 },
        { code: 'C-2.3', title: 'Applies perimeter, area, angle, and geometry concepts', offset: 0 },
        { code: 'C-2.4', title: 'Interprets tables, bar graphs, and number patterns', offset: 3 },
      ]),
    ],
  },
];

export function getStageById(id: StageId): LearningStage {
  return LEARNING_STAGES.find((s) => s.id === id) ?? LEARNING_STAGES[0]; // default Stage 1
}
