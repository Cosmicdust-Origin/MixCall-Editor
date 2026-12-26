import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hasChoseong, includesText } from '@/lib/choseong'
import { cleanTagName } from '@/lib/tagName'

// GET /api/tags?q=검색어 — 태그 자동완성
export async function GET(req: NextRequest) {
  const q = cleanTagName(req.nextUrl.searchParams.get('q') ?? '')

  // DB는 초성을 모르므로 전체를 읽어 서버에서 거른다
  const byChoseong = hasChoseong(q)
  const tags = await prisma.tag.findMany({
    where: {
      callSheets: { some: {} }, // 달린 콜표가 없는 빈 태그는 추천하지 않는다
      ...(q && !byChoseong && { name: { contains: q, mode: 'insensitive' as const } }),
    },
    orderBy: { callSheets: { _count: 'desc' } },
    ...(!byChoseong && { take: 10 }),
    select: { id: true, name: true, _count: { select: { callSheets: true } } },
  })

  return NextResponse.json(byChoseong ? tags.filter(tag => includesText(tag.name, q)).slice(0, 10) : tags)
}