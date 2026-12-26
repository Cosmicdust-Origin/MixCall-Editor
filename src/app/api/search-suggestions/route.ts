import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { buildSuggestions } from '@/lib/searchSuggestions'
import { parseSearchMode, splitSearchWords } from '@/lib/sheetSearch'

// GET /api/search-suggestions?q=검색어&mode=all|tag|title — 메인 검색창의 추천 단어
export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('q') ?? ''
  const mode = parseSearchMode(req.nextUrl.searchParams.get('mode') ?? undefined)
  if (splitSearchWords(query).length === 0) return NextResponse.json([])

  // 초성과 일부 일치를 함께 보려고 공개 콜표의 이름만 읽어 서버에서 고른다
  const sheets = await prisma.callSheet.findMany({
    where: { isPublic: true },
    select: { artistName: true, songTitle: true, tags: { select: { tag: { select: { name: true } } } } },
  })
  return NextResponse.json(buildSuggestions(sheets, query, mode))
}
