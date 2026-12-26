import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserIdFromRequest } from '@/lib/supabaseServer'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const sheetId = searchParams.get('sheetId')
  const userId = await getUserIdFromRequest(req)

  if (!userId) return NextResponse.json({ bookmarked: false })

  if (sheetId) {
    const existing = await prisma.bookmark.findUnique({
      where: { sheetId_userId: { sheetId, userId } },
    })
    return NextResponse.json({ bookmarked: !!existing })
  }

  const bookmarks = await prisma.bookmark.findMany({
    where: { userId },
    // 마이페이지 목록에 쓰는 값만 고른다
    select: {
      id: true,
      sheetId: true,
      sheet: {
        select: {
          artistName: true,
          songTitle: true,
          updatedAt: true,
          user: { select: { nickname: true } },
          _count: { select: { likes: true } },
          tags: { select: { tag: { select: { name: true } } } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(bookmarks)
}

export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const { sheetId } = await req.json()

  const sheet = await prisma.callSheet.findUnique({ where: { id: sheetId }, select: { isPublic: true, userId: true } })
  if (!sheet) return NextResponse.json({ error: '없음' }, { status: 404 })
  if (!sheet.isPublic && sheet.userId !== userId) {
    return NextResponse.json({ error: '권한 없음' }, { status: 403 })
  }

  const existing = await prisma.bookmark.findUnique({
    where: { sheetId_userId: { sheetId, userId } },
  })

  if (existing) {
    await prisma.bookmark.delete({ where: { sheetId_userId: { sheetId, userId } } })
    return NextResponse.json({ bookmarked: false })
  }

  await prisma.bookmark.create({ data: { sheetId, userId } })
  return NextResponse.json({ bookmarked: true })
}
