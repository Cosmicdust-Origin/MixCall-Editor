import { hasChoseong, includesText } from '@/lib/choseong'

// 콜표 검색 규칙. 띄어 쓴 단어마다 따로 찾고, 모든 단어가 어딘가에 일부라도 들어 있어야 한다
export type SearchMode = 'all' | 'tag' | 'title' // title은 곡명과 아티스트

export function parseSearchMode(value: string | undefined): SearchMode {
  return value === 'tag' || value === 'title' ? value : 'all'
}

export function splitSearchWords(query: string | undefined): string[] {
  // '#하코멜'처럼 쳐도 찾도록 앞의 #은 뗀다 (#만 치면 그대로 둔다)
  const words = (query ?? '').split(/\s+/).filter(Boolean)
  return [...new Set(words.map(word => word.replace(/^[#＃]+(?=.)/, '')))]
}

// 초성이 든 단어만 뽑는다. DB는 초성을 모르므로 이 단어들은 matchesSearch로 거른다
export function getChoseongQuery(query: string | undefined): string {
  return splitSearchWords(query).filter(hasChoseong).join(' ')
}

// DB 검색용 조건 (초성이 없는 단어마다 하나씩, AND로 묶어 쓴다)
export function buildSearchConditions(query: string | undefined, mode: SearchMode) {
  return splitSearchWords(query).filter(word => !hasChoseong(word)).map(word => {
    const contains = { contains: word, mode: 'insensitive' as const }
    return {
      OR: [
        ...(mode !== 'tag' ? [{ artistName: contains }, { songTitle: contains }] : []),
        ...(mode !== 'title' ? [{ tags: { some: { tag: { name: contains } } } }] : []),
      ],
    }
  })
}

// 이미 받아 둔 목록을 거를 때 쓰는 같은 규칙
export function matchesSearch(
  sheet: { artistName: string | null; songTitle: string | null; tags: string[] },
  query: string | undefined,
  mode: SearchMode,
): boolean {
  const targets = [
    ...(mode !== 'tag' ? [sheet.artistName ?? '', sheet.songTitle ?? ''] : []),
    ...(mode !== 'title' ? sheet.tags : []),
  ]
  return splitSearchWords(query).every(word => targets.some(text => includesText(text, word)))
}
