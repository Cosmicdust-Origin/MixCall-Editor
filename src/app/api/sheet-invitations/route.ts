import { createHash, randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { lockSheet } from '@/lib/sheetAccess'
import { getUserIdFromRequest } from '@/lib/supabaseServer'

const error = (message: string, status: number) => NextResponse.json({ error: message }, { status })
const hash = (token: string) => createHash('sha256').update(token).digest('hex')
const validToken = (token: unknown): token is string => typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token)
const unavailable = '이미 사용했거나 만료된 초대 링크입니다.'

export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req)
  if (!userId) return error('인증 필요', 401)
  const sheetId = req.nextUrl.searchParams.get('sheetId')
  if (!sheetId) return error('콜표 ID가 필요합니다.', 400)
  const sheet = await prisma.callSheet.findFirst({
    where: { id: sheetId, userId },
    select: {
      inviteLink: { select: { expiresAt: true } },
      collaborators: {
        where: { acceptedAt: { not: null } },
        orderBy: { acceptedAt: 'desc' },
        select: { userId: true, user: { select: { nickname: true } } },
      },
    },
  })
  if (!sheet) return error('초대 관리 권한이 없습니다.', 403)
  const expiresAt = sheet.inviteLink?.expiresAt
  return NextResponse.json({ collaborators: sheet.collaborators, expiresAt: expiresAt && expiresAt > new Date() ? expiresAt : null })
}

export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req)
  if (!userId) return error('인증 필요', 401)
  const body = await req.json().catch(() => null)
  if (body?.action === 'inspect' || body?.action === 'accept') {
    if (!validToken(body.token)) return error(unavailable, 410)
    const tokenHash = hash(body.token)
    const invite = await prisma.sheetInviteLink.findUnique({
      where: { tokenHash },
      select: { sheetId: true, expiresAt: true, sheet: {
        select: { userId: true, artistName: true, songTitle: true, user: { select: { nickname: true } } },
      } },
    })
    if (!invite || invite.expiresAt <= new Date()) return error(unavailable, 410)
    if (invite.sheet.userId === userId) return error('본인이 만든 초대는 수락할 수 없습니다.', 400)
    if (body.action === 'inspect') {
      const { artistName, songTitle, user } = invite.sheet
      return NextResponse.json({ artistName, songTitle, nickname: user.nickname })
    }

    const accepted = await prisma.$transaction(async tx => {
      await lockSheet(tx, invite.sheetId)
      const claimed = await tx.sheetInviteLink.deleteMany({
        where: { sheetId: invite.sheetId, tokenHash, expiresAt: { gt: new Date() } },
      })
      if (!claimed.count) return false
      await tx.profile.upsert({ where: { id: userId }, create: { id: userId }, update: {} })
      const acceptedAt = new Date()
      await tx.sheetCollaborator.upsert({
        where: { sheetId_userId: { sheetId: invite.sheetId, userId } },
        create: { sheetId: invite.sheetId, userId, acceptedAt },
        update: { acceptedAt },
      })
      return true
    })
    return accepted ? NextResponse.json({ sheetId: invite.sheetId }) : error(unavailable, 410)
  }

  const sheetId = typeof body?.sheetId === 'string' ? body.sheetId.trim() : ''
  if (!sheetId || sheetId.length > 128) return error('콜표 ID를 확인해 주세요.', 400)
  const result = await prisma.$transaction(async tx => {
    await lockSheet(tx, sheetId)
    const sheet = await tx.callSheet.findFirst({ where: { id: sheetId, userId }, select: { id: true } })
    if (!sheet) return error('초대 관리 권한이 없습니다.', 403)
    if (body.action === 'create') {
      const token = randomBytes(32).toString('base64url')
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
      const tokenHash = hash(token)
      await tx.sheetInviteLink.upsert({ where: { sheetId }, create: { sheetId, tokenHash, expiresAt }, update: { tokenHash, expiresAt } })
      return NextResponse.json({ token, expiresAt })
    }
    if (body.action === 'cancel') {
      await tx.sheetInviteLink.deleteMany({ where: { sheetId } })
      return NextResponse.json({ ok: true })
    }
    if (body.action === 'revoke' && typeof body.userId === 'string') {
      await tx.sheetCollaborator.deleteMany({ where: { sheetId, userId: body.userId } })
      return NextResponse.json({ ok: true })
    }
    return error('초대 요청을 확인해 주세요.', 400)
  })
  return result
}
