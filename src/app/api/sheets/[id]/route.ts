import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserIdFromRequest } from '@/lib/supabaseServer'
import { cleanTagNames } from '@/lib/tagName'
import { editableSheetBy, lockSheet } from '@/lib/sheetAccess'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await getUserIdFromRequest(req)
  const sheet = await prisma.callSheet.findUnique({
    where: { id },
    include: { tags: { include: { tag: true } } },
  })
  if (!sheet) return NextResponse.json({ error: '없음' }, { status: 404 })

  const membership = userId && userId !== sheet.userId ? await prisma.sheetCollaborator.findFirst({
    where: { sheetId: id, userId, acceptedAt: { not: null } },
    select: { userId: true },
  }) : null
  const role = userId === sheet.userId ? 'owner' : membership ? 'editor' : null
  if (!role && (!sheet.isPublic || req.nextUrl.searchParams.get('edit') === '1')) {
    return NextResponse.json({ error: '편집 권한이 없습니다.' }, { status: 403 })
  }

  return NextResponse.json({ ...sheet, role })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const body = await req.json().catch(() => null)
  if (!body || !Number.isSafeInteger(body.revision) || body.revision < 0) {
    return NextResponse.json({ error: '콜표를 다시 연 뒤 저장해 주세요.' }, { status: 400 })
  }
  const tagNames = body.tags ? cleanTagNames(body.tags) : undefined

  const result = await prisma.$transaction(async tx => {
    await lockSheet(tx, id)
    const sheet = await tx.callSheet.findFirst({ where: { id, ...editableSheetBy(userId) } })
    if (!sheet) return { status: 403, error: '편집 권한이 없습니다.' }
    if (sheet.revision !== body.revision) {
      return { status: 409, error: '다른 변경이 먼저 저장되었습니다. 현재 수정 내용은 이 화면에 남아 있습니다.' }
    }

    const tagLinks = []
    for (const name of [...(tagNames ?? [])].sort()) {
      const tag = await tx.tag.upsert({ where: { name }, update: {}, create: { name } })
      tagLinks.push({ tagId: tag.id })
    }
    const updated = await tx.callSheet.update({
      where: { id },
      data: {
        artistName: body.artistName ?? sheet.artistName,
        songTitle: body.songTitle ?? sheet.songTitle,
        songLang: body.songLang !== undefined ? body.songLang : sheet.songLang,
        editorLanguage: body.editorLanguage !== undefined ? body.editorLanguage : sheet.editorLanguage,
        isPublic: sheet.userId === userId ? body.isPublic ?? sheet.isPublic : sheet.isPublic,
        revision: { increment: 1 },
        blocks: body.blocks ?? sheet.blocks,
        referenceVideos: body.referenceVideos ?? sheet.referenceVideos,
        ...(tagNames !== undefined && { tags: { deleteMany: {}, create: tagLinks } }),
      },
      include: { tags: { include: { tag: true } } },
    })
    return { status: 200, updated }
  })
  return result.updated
    ? NextResponse.json(result.updated)
    : NextResponse.json({ error: result.error }, { status: result.status })
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const sheet = await prisma.callSheet.findUnique({ where: { id } })
  if (!sheet || sheet.userId !== userId) {
    return NextResponse.json({ error: '권한 없음' }, { status: 403 })
  }

  await prisma.callSheet.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
