export type Language = 'jp' | 'ko';

// ─── 블록 공통 ───────────────────────────────────────────────
export interface BaseBlock {
  id: string;
  referenceUrl?: string; // 블록별 참고영상 링크 (YouTube, TikTok or X)
  note?: string;         // 블록에 종속된 짧은 설명
}

// ─── 가사 블록 ────────────────────────────────────────────────
export interface LyricLine {
  id: string;
  jp?: string;   // 일본어 가사
  hira?: string; // 히라가나 (수동입력)
  ko?: string;   // 한국어 발음
  mix?: string;  // 가사와 겹치는 믹스/콜 (선택)
}

export interface LyricBlock extends BaseBlock {
  type: 'lyric';
  lines: LyricLine[];
}

// ─── 믹스 블록 ────────────────────────────────────────────────
export interface MixAlternative {
  id: string;
  text: string;
}

export interface MixBlock extends BaseBlock {
  type: 'mix';
  mixPresetId?: string;
  text: string;
  alternatives?: MixAlternative[]; // "또는" 선택지 목록
}

// ─── 간주 블록 ────────────────────────────────────────────────
export interface InterludeBlock extends BaseBlock {
  type: 'interlude';
  label: string;
  text?: string;
  mixPresetId?: string;
  alternatives?: MixAlternative[];
  mixName?: string;
  tokens?: string[];
  time?: number;  // 구간 시작 시각(초). 참고영상 점프용
  comment?: string;  // 구간 한 줄 설명 (부제목)
}

// ─── 퍼포먼스 블록 ───────────────────────────────────────────
export type PerformanceType =
  | '오타게'
  | '후리코피'
  | '모슁'
  | '원진'
  | '투스텝'
  | 'DnB'
  | '기타';

export interface PerformanceBlock extends BaseBlock {
  type: 'performance';
  performanceType: PerformanceType;
  customLabel?: string; // performanceType이 '기타'일 때 직접 입력
  memo?: string;        // 이전 데이터 호환용. 새 편집은 BaseBlock.note 사용
}

// ─── 유니언 ──────────────────────────────────────────────────
export type Block = LyricBlock | MixBlock | InterludeBlock | PerformanceBlock;

// ─── 믹스 프리셋 ──────────────────────────────────────────────
export type MixCategory = 'basic' | 'call' | 'namacall' | 'mid' | 'lang' | 'variant';

export interface MixPreset {
  id: string;
  name: string;
  category: MixCategory;
  tokens: string[];
  text: string;
  isOfficial: boolean;
}

// ─── 콜표 전체 참고영상 ────────────────────────────────────────
export interface ReferenceVideo {
  url: string;
  label?: string; // 선택: "1절 믹스", "공식 MV" 등 메모
}
