import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserIdFromRequest } from '@/lib/supabaseServer'
import { cleanTagName } from '@/lib/tagName'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const sheet = await prisma.callSheet.findUnique({ where: { id } })
  if (!sheet || !sheet.isPublic) return NextResponse.json({ error: '없음' }, { status: 404 })

  const { name: rawName } = await req.json()
  const name = cleanTagName(rawName ?? '')
  if (!name) return NextResponse.json({ error: '태그명 필요' }, { status: 400 })

  const tag = await prisma.tag.upsert({
    where: { name },
    update: {},
    create: { name },
  })

  await prisma.callSheetTag.upsert({
    where: { callSheetId_tagId: { callSheetId: id, tagId: tag.id } },
    update: {},
    create: { callSheetId: id, tagId: tag.id },
  })

  const currentTags = await prisma.callSheetTag.findMany({
    where: { callSheetId: id },
    include: { tag: true },
  })
  return NextResponse.json(currentTags.map(t => t.tag.name))
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const sheet = await prisma.callSheet.findUnique({ where: { id } })
  if (!sheet || sheet.userId !== userId)
    return NextResponse.json({ error: '권한 없음' }, { status: 403 })

  const { name } = await req.json()
  const tag = await prisma.tag.findUnique({ where: { name } })
  if (!tag) return NextResponse.json({ error: '없음' }, { status: 404 })

  await prisma.callSheetTag.delete({
    where: { callSheetId_tagId: { callSheetId: id, tagId: tag.id } },
  })

  const currentTags = await prisma.callSheetTag.findMany({
    where: { callSheetId: id },
    include: { tag: true },
  })
  return NextResponse.json(currentTags.map(t => t.tag.name))
}
