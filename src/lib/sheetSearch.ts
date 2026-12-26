// 콜표 검색 규칙. 띄어 쓴 단어마다 따로 찾고, 모든 단어가 어딘가에 일부라도 들어 있어야 한다
export type SearchMode = 'all' | 'tag' | 'title' // title은 곡명과 아티스트

export function parseSearchMode(value: string | undefined): SearchMode {
  return value === 'tag' || value === 'title' ? value : 'all'
}

export function splitSearchWords(query: string | undefined): string[] {
  return [...new Set((query ?? '').split(/\s+/).filter(Boolean))]
}

// DB 검색용 조건 (단어마다 하나씩, AND로 묶어 쓴다)
export function buildSearchConditions(query: string | undefined, mode: SearchMode) {
  return splitSearchWords(query).map(word => {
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
  ].map(text => text.toLocaleLowerCase('ko-KR'))
  return splitSearchWords(query)
    .map(word => word.toLocaleLowerCase('ko-KR'))
    .every(word => targets.some(text => text.includes(word)))
}
