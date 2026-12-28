import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserIdFromRequest } from '@/lib/supabaseServer'
import { cleanTagNames } from '@/lib/tagName'
import { editableSheetBy } from '@/lib/sheetAccess'

export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const sheets = await prisma.callSheet.findMany({
    where: editableSheetBy(userId),
    orderBy: { updatedAt: 'desc' },
    // 마이페이지 목록에 쓰는 값만 고른다. 가사는 에디터가 /api/sheets/[id]로 따로 받는다
    select: {
      id: true,
      userId: true,
      isPublic: true,
      artistName: true,
      songTitle: true,
      updatedAt: true,
      tags: { select: { tag: { select: { name: true } } } },
    },
  })
  return NextResponse.json(sheets)
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getUserIdFromRequest(req)
    if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

    await prisma.profile.upsert({
      where: { id: userId },
      update: {},
      create: { id: userId },
    })

    const body = await req.json()
    const tagNames = cleanTagNames(body.tags ?? [])

    const sheet = await prisma.callSheet.create({
      data: {
        userId,
        artistName: body.artistName || null,
        songTitle: body.songTitle || null,
        songLang: body.songLang || null,
        editorLanguage: body.editorLanguage || null,
        isPublic: body.isPublic ?? false,
        blocks: body.blocks,
        referenceVideos: body.referenceVideos ?? [],
        tags: {
          create: await Promise.all(tagNames.map(async name => {
            const tag = await prisma.tag.upsert({
              where: { name },
              update: {},
              create: { name },
            })
            return { tagId: tag.id }
          })),
        },
      },
      include: { tags: { include: { tag: true } } },
    })
    return NextResponse.json(sheet)
  } catch (e) {
    console.error('POST /api/sheets error:', e)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}
