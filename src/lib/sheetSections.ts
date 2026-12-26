import { Block, InterludeBlock, LyricLine } from '@/types'
import { trimBlankLyricLines } from '@/lib/lyricLines'

// 보기 전환 버튼 (공개 콜표와 에디터 미리보기가 함께 쓴다)
export const SHEET_VIEW_OPTIONS = [
  { view: 'full', label: '전체' },
  { view: 'mix', label: '믹스만' },
  { view: 'lyrics', label: '가사만' },
  { view: 'sections', label: '구간만' },
  { view: 'side', label: '나란히' },
] as const

export type SheetView = (typeof SHEET_VIEW_OPTIONS)[number]['view']

export function parseSheetView(value: string | string[] | undefined | null): SheetView {
  const v = Array.isArray(value) ? value[0] : value
  return SHEET_VIEW_OPTIONS.find(option => option.view === v)?.view ?? 'full'
}

export type SummaryItem =
  | { kind: 'mix'; text: string; alternatives: string[] }
  | { kind: 'lineMix'; text: string }
  | { kind: 'performance'; label: string }

export interface SheetSection {
  section: InterludeBlock | null // null = 첫 구간 라벨 이전 블록들
  items: SummaryItem[]
}

// 공백, 탭, 전각 공백, 점자 공백, 한글 채움 문자
const LEADING_BLANKS = /^[\s　⠀ㅤ]+/
const BLANKS = /[\s　⠀ㅤ]+/g

function toMixItem(text: string | undefined, alternatives: { text: string }[] | undefined): SummaryItem | null {
  const main = text?.trim() ?? ''
  const alts = (alternatives ?? []).map(a => a.text?.trim() ?? '').filter(Boolean)
  if (!main && alts.length === 0) return null
  return { kind: 'mix', text: main, alternatives: alts }
}

// 블록을 구간 라벨(interlude) 단위로 묶고, 요약 보기에 쓸 믹스/퍼포먼스만 추린다
export function groupSheetSections(blocks: Block[]): SheetSection[] {
  const groups: SheetSection[] = []
  let current: SheetSection = { section: null, items: [] }

  const push = (item: SummaryItem | null) => {
    if (item) current.items.push(item)
  }

  for (const block of blocks) {
    if (block.type === 'interlude') {
      groups.push(current)
      current = { section: block, items: [] }
      push(toMixItem(block.text, block.alternatives))
    } else if (block.type === 'mix') {
      push(toMixItem(block.text, block.alternatives))
    } else if (block.type === 'lyric') {
      for (const line of block.lines) {
        if (!line.mix?.trim()) continue
        current.items.push({ kind: 'lineMix', text: line.mix.replace(LEADING_BLANKS, '') })
      }
    } else if (block.type === 'performance') {
      current.items.push({
        kind: 'performance',
        label: block.performanceType === '기타' && block.customLabel ? block.customLabel : block.performanceType,
      })
    }
  }
  groups.push(current)

  return groups.filter(group => group.section !== null || group.items.length > 0)
}

export interface LyricSection {
  section: InterludeBlock | null // null = 첫 구간 라벨 이전 가사
  lyrics: { id: string; lines: LyricLine[] }[]
}

// 가사만 보기용: 믹스를 뺀 가사를 구간별로 묶고, 가사가 없는 구간은 버린다
export function groupLyricSections(blocks: Block[]): LyricSection[] {
  const groups: LyricSection[] = [{ section: null, lyrics: [] }]

  for (const block of blocks) {
    if (block.type === 'interlude') {
      groups.push({ section: block, lyrics: [] })
    } else if (block.type === 'lyric') {
      // 믹스만 적힌 줄은 빈 줄로 남기지 않고 통째로 뺀다
      const lines = trimBlankLyricLines(
        block.lines
          .filter(line => line.jp || line.ko || !line.mix)
          .map(line => ({ ...line, mix: undefined })),
      )
      const hasText = lines.some(line => `${line.jp ?? ''}${line.ko ?? ''}`.replace(BLANKS, '') !== '')
      if (hasText) groups[groups.length - 1].lyrics.push({ id: block.id, lines })
    }
  }

  return groups.filter(group => group.lyrics.length > 0)
}
