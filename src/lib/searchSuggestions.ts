import { includesText } from '@/lib/choseong'
import { SearchMode, splitSearchWords } from '@/lib/sheetSearch'

export type SuggestionType = 'tag' | 'artist' | 'title'

export interface SearchSuggestion {
  type: SuggestionType
  name: string
  count: number // 이 이름이 달린 공개 콜표 수
}

// 검색 방식별로 보여줄 종류와 종류마다의 최대 개수 (휴대폰에서 목록을 다 가리지 않을 만큼)
const PLAN: Record<SearchMode, { types: SuggestionType[]; limit: number }> = {
  all: { types: ['tag', 'artist', 'title'], limit: 3 },
  tag: { types: ['tag'], limit: 10 },
  title: { types: ['artist', 'title'], limit: 5 },
}

interface SheetNames {
  artistName: string | null
  songTitle: string | null
  tags: { tag: { name: string } }[]
}

function getNames(sheet: SheetNames, type: SuggestionType): string[] {
  if (type === 'tag') return sheet.tags.map(item => item.tag.name)
  return [(type === 'artist' ? sheet.artistName : sheet.songTitle) ?? '']
}

export function buildSuggestions(sheets: SheetNames[], query: string, mode: SearchMode): SearchSuggestion[] {
  const words = splitSearchWords(query)
  if (words.length === 0) return []

  return PLAN[mode].types.flatMap(type => {
    // 앞뒤 공백이나 대소문자만 다른 이름은 하나로 센다
    const found = new Map<string, SearchSuggestion>()
    for (const raw of sheets.flatMap(sheet => getNames(sheet, type))) {
      const name = raw.trim().replace(/\s+/g, ' ')
      if (!name || !words.every(word => includesText(name, word))) continue
      const key = name.toLocaleLowerCase('ko-KR')
      const existing = found.get(key)
      if (existing) existing.count += 1
      else found.set(key, { type, name, count: 1 })
    }
    return [...found.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'))
      .slice(0, PLAN[mode].limit)
  })
}
