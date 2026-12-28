import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserIdFromRequest } from '@/lib/supabaseServer'
import { cleanTagName } from '@/lib/tagName'
import { editableSheetBy, lockSheet } from '@/lib/sheetAccess'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const { name: rawName } = await req.json()
  const name = cleanTagName(rawName ?? '')
  if (!name) return NextResponse.json({ error: '태그명 필요' }, { status: 400 })

  const currentTags = await prisma.$transaction(async tx => {
    await lockSheet(tx, id)
    const sheet = await tx.callSheet.findFirst({ where: { id, isPublic: true }, select: { id: true } })
    if (!sheet) return null
    const tag = await tx.tag.upsert({
      where: { name },
      update: {},
      create: { name },
    })

    const added = await tx.callSheetTag.createMany({
      data: [{ callSheetId: id, tagId: tag.id }],
      skipDuplicates: true,
    })
    if (added.count) await tx.callSheet.update({ where: { id }, data: { revision: { increment: 1 } } })
    return tx.callSheetTag.findMany({ where: { callSheetId: id }, include: { tag: true } })
  })

  if (!currentTags) return NextResponse.json({ error: '없음' }, { status: 404 })
  return NextResponse.json(currentTags.map(t => t.tag.name))
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const { name } = await req.json()

  const currentTags = await prisma.$transaction(async tx => {
    await lockSheet(tx, id)
    const sheet = await tx.callSheet.findFirst({ where: { id, ...editableSheetBy(userId) }, select: { id: true } })
    if (!sheet) return null
    const removed = await tx.callSheetTag.deleteMany({ where: { callSheetId: id, tag: { name } } })
    if (removed.count) await tx.callSheet.update({ where: { id }, data: { revision: { increment: 1 } } })
    return tx.callSheetTag.findMany({ where: { callSheetId: id }, include: { tag: true } })
  })
  if (!currentTags) return NextResponse.json({ error: '권한 없음' }, { status: 403 })
  return NextResponse.json(currentTags.map(t => t.tag.name))
}
