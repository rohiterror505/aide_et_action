export interface AeaBlock {
  id: string;
  name: string;
  alternateName?: string;
  districtId: AeaDistrictId;
  summary: string;
  focusAreas: string[];
  svgPath: string;
  labelX: number;
  labelY: number;
}

export type AeaDistrictId = 'balaghat' | 'mandla' | 'dindori';

export interface AeaDistrict {
  id: AeaDistrictId;
  name: string;
  stateId: 'mp';
  stateName: string;
  color: string;
  colorDark: string;
  softBg: string;
  borderColor: string;
  /** Pin position on the full @svg-maps/india viewBox (612 x 696) */
  indiaX: number;
  indiaY: number;
  /** Center position inside the MP target district schematic SVG (viewBox 0 0 560 440) */
  centerX: number;
  centerY: number;
  /** Full district silhouette path (viewBox 0 0 560 440) */
  districtPath: string;
  /** Label offset inside the cluster map */
  labelX: number;
  labelY: number;
  /** Target blocks */
  blocks: AeaBlock[];
  /** Contextual info drawn from the Aide et Action project slide */
  tagline: string;
  geographyNote: string;
  socialContext: string;
}

export const AEA_PROGRAM_SUMMARY = {
  organization: 'Aide et Action',
  tagline: 'Changing the world through Education',
  state: 'Madhya Pradesh',
  stateId: 'mp',
  districtCount: 3,
  blockCount: 6,
  gpCount: 60,
  oosGirlsLabel: '2.7K',
  oosGirlsDetail: 'Out-of-school girls aged 6 to 14 in Bridge Learning Centres',
  familiesLabel: '12.4K',
  familiesDetail: 'Families, caregivers, and local leaders engaged through mobilisation',
  stPopulationRange: '22% to 65%',
  stPopulationNote:
    'Selected districts have high Scheduled Tribe populations; concentrations align with highest out-of-school children.',
  femaleLiteracyRange: '52% to 69%',
  femaleLiteracyNote:
    'Female literacy rates are low with significant gendered education gaps among tribal communities.',
  presenceHighlights: [
    'Over a decade of experience in Madhya Pradesh, with a focus on tribal areas.',
    'Deep understanding of tribal education challenges and barriers faced by the community.',
    'Strong engagement with key stakeholders, including government line departments.',
    'Proven, demonstrable model addressing Out-of-School Children (OOSC).',
  ],
} as const;

/**
 * Coordinates & paths crafted faithfully after the Aide et Action
 * "Proposed Project Map" (Dindori northeast in green, Mandla central-east in blue,
 * Balaghat southwest in orange), showing the 3 target districts and 6 highlighted blocks.
 */
export const AEA_DISTRICTS: AeaDistrict[] = [
  {
    id: 'dindori',
    name: 'Dindori',
    stateId: 'mp',
    stateName: 'Madhya Pradesh',
    color: '#2dd4bf',
    colorDark: '#0f766e',
    softBg: '#f0fdfa',
    borderColor: '#99f6e4',
    indiaX: 289,
    indiaY: 329,
    centerX: 356,
    centerY: 128,
    labelX: 318,
    labelY: 90,
    tagline: 'Upper Narmada Tribal Belt · High ST Share',
    geographyNote: 'Easternmost target district bordering Chhattisgarh.',
    socialContext:
      'High Scheduled Tribe concentration aligned with elevated out-of-school girls aged 6–14 and gendered literacy gaps.',
    districtPath:
      'M308,42 L348,28 L372,48 L368,78 L398,94 L424,90 L446,118 L434,158 L412,178 L382,190 L348,186 L328,162 L298,150 L282,118 L286,78 Z',
    blocks: [
      {
        id: 'samnapur',
        name: 'Samnapur',
        districtId: 'dindori',
        summary: 'Eastern tribal block targeted for Bridge Learning Centres and community mobilisation.',
        focusAreas: ['Bridge Learning Centres', 'Community Mobilisation', 'Adolescent Girls Retention'],
        svgPath:
          'M354,84 L384,88 L394,120 L392,158 L372,170 L356,158 L352,126 Z',
        labelX: 373,
        labelY: 128,
      },
      {
        id: 'bajag',
        name: 'Bajag',
        alternateName: 'Bajal',
        districtId: 'dindori',
        summary: 'Remote southern-east Dindori block prioritised for OOSC identification and mainstreaming.',
        focusAreas: ['OOSC Identification', 'Bridge Courses', 'SMC & Caregiver Engagement'],
        svgPath:
          'M374,160 L402,156 L418,176 L396,192 L372,188 L366,172 Z',
        labelX: 392,
        labelY: 176,
      },
    ],
  },
  {
    id: 'mandla',
    name: 'Mandla',
    stateId: 'mp',
    stateName: 'Madhya Pradesh',
    color: '#38bdf8',
    colorDark: '#0284c7',
    softBg: '#f0f9ff',
    borderColor: '#7dd3fc',
    indiaX: 277,
    indiaY: 339,
    centerX: 256,
    centerY: 204,
    labelX: 244,
    labelY: 158,
    tagline: 'Central Satpura Corridor · Tribal Heartland',
    geographyNote: 'Central district bridging Dindori in the northeast and Balaghat to the south.',
    socialContext:
      'Focuses on out-of-school girls in forest-fringe Gram Panchayats with strong government line-department convergence.',
    districtPath:
      'M178,128 L218,108 L266,112 L298,136 L326,156 L346,184 L352,226 L322,248 L272,248 L226,258 L194,254 L172,232 L182,196 L168,164 Z',
    blocks: [
      {
        id: 'bichiya',
        name: 'Bichiya',
        districtId: 'mandla',
        summary: 'Southeastern Mandla block adjoining Kanha landscape with deep tribal outreach needs.',
        focusAreas: ['Bridge Learning Centres', 'Foundational Literacy', 'Girls Mainstreaming'],
        svgPath:
          'M228,198 L280,192 L296,214 L286,248 L244,256 L216,240 L218,214 Z',
        labelX: 256,
        labelY: 226,
      },
      {
        id: 'mawai',
        name: 'Mawai',
        districtId: 'mandla',
        summary: 'Eastern Mandla block directly bordering Dindori and Balaghat target blocks.',
        focusAreas: ['Household Mobilisation', 'Safe Transition Support', 'Local Leader Network'],
        svgPath:
          'M296,184 L344,180 L352,222 L322,246 L290,238 L286,208 Z',
        labelX: 320,
        labelY: 214,
      },
    ],
  },
  {
    id: 'balaghat',
    name: 'Balaghat',
    stateId: 'mp',
    stateName: 'Madhya Pradesh',
    color: '#f472b6',
    colorDark: '#be185d',
    softBg: '#fdf2f8',
    borderColor: '#f9a8d4',
    indiaX: 268,
    indiaY: 353,
    centerX: 214,
    centerY: 318,
    labelX: 162,
    labelY: 300,
    tagline: 'Southern Maikal Range · Priority OOSC Zone',
    geographyNote: 'Southern target district contiguous with Mandla’s Bichiya and Mawai blocks.',
    socialContext:
      'High tribal presence along the eastern upland belt requiring sustained Bridge Learning Centres and caregiver mobilisation.',
    districtPath:
      'M138,274 L196,258 L248,258 L286,250 L316,264 L310,304 L286,338 L266,386 L246,412 L222,402 L212,374 L168,368 L130,362 L98,342 L114,306 Z',
    blocks: [
      {
        id: 'baihar',
        name: 'Baihar',
        districtId: 'balaghat',
        summary: 'Upland northeastern block contiguous with Mandla district, prioritised for tribal girls.',
        focusAreas: ['Bridge Learning Centres', 'Parent & Caregiver Groups', 'Line Dept. Coordination'],
        svgPath:
          'M246,260 L292,254 L314,270 L298,298 L256,304 L236,286 Z',
        labelX: 274,
        labelY: 280,
      },
      {
        id: 'birsa',
        name: 'Birsa',
        districtId: 'balaghat',
        summary: 'Border upland block in eastern Balaghat serving underserved tribal Gram Panchayats.',
        focusAreas: ['OOSC Outreach', 'Gender Gap Reduction', 'Community Ownership'],
        svgPath:
          'M244,302 L296,298 L292,340 L264,376 L236,368 L228,332 Z',
        labelX: 263,
        labelY: 336,
      },
    ],
  },
];

/** Exact India SVG pin position for Madhya Pradesh centroid (viewBox 0 0 612 696) */
export const MP_HUB_PIN = { x: 242, y: 318 };

export function getDistrictById(id: AeaDistrictId): AeaDistrict {
  return AEA_DISTRICTS.find((d) => d.id === id) ?? AEA_DISTRICTS[0];
}

/** Deterministic assessment variance offset for MP district/block drill-down */
export const AEA_DISTRICT_OFFSETS: Record<AeaDistrictId, number> = {
  dindori: -3.2,
  mandla: -1.4,
  balaghat: -2.6,
};

export const AEA_BLOCK_OFFSETS: Record<string, number> = {
  samnapur: -1.8,
  bajag: -4.1,
  bichiya: -1.1,
  mawai: -2.3,
  baihar: -2.1,
  birsa: -3.4,
};

export function getAeaScopeOffset(
  districtId: AeaDistrictId | null,
  blockId: string | null
): number {
  if (blockId && blockId in AEA_BLOCK_OFFSETS) return AEA_BLOCK_OFFSETS[blockId];
  if (districtId) return AEA_DISTRICT_OFFSETS[districtId] ?? 0;
  return 0;
}

export function getAeaScopeLabel(
  districtId: AeaDistrictId | null,
  blockId: string | null
): string {
  if (!districtId) return 'MP · All 3 Districts (6 Blocks)';
  const d = getDistrictById(districtId);
  if (blockId) {
    const b = d.blocks.find((x) => x.id === blockId);
    if (b) return `${d.name} · ${b.name} Block`;
  }
  return `${d.name} District (${d.blocks.map((b) => b.name).join(' & ')})`;
}
