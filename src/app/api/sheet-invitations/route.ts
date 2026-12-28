import { createHash, randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { lockSheets } from '@/lib/sheetAccess'
import { MAX_INVITE_SHEETS } from '@/lib/inviteLimits'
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
    const invites = await prisma.sheetInviteLink.findMany({
      where: { tokenHash, expiresAt: { gt: new Date() } },
      orderBy: [{ sheet: { artistName: 'asc' } }, { sheet: { songTitle: 'asc' } }],
      select: { sheetId: true, sheet: {
        select: { userId: true, artistName: true, songTitle: true, user: { select: { nickname: true } } },
      } },
    })
    if (!invites.length) return error(unavailable, 410)
    if (invites.some(invite => invite.sheet.userId === userId)) return error('본인이 만든 초대는 수락할 수 없습니다.', 400)
    if (body.action === 'inspect') {
      return NextResponse.json({
        sheets: invites.map(({ sheetId, sheet: { artistName, songTitle } }) => ({ id: sheetId, artistName, songTitle })),
        nickname: invites[0].sheet.user.nickname,
      })
    }

    const sheetIds = await prisma.$transaction(async tx => {
      await lockSheets(tx, invites.map(invite => invite.sheetId))
      // 잠그는 사이 취소됐거나 새 링크로 바뀐 콜표는 빠진다
      const where = { tokenHash, expiresAt: { gt: new Date() } }
      const claimed = (await tx.sheetInviteLink.findMany({ where, select: { sheetId: true } })).map(link => link.sheetId)
      if (!claimed.length) return []
      await tx.sheetInviteLink.deleteMany({ where: { tokenHash, sheetId: { in: claimed } } })
      await tx.profile.upsert({ where: { id: userId }, create: { id: userId }, update: {} })
      const acceptedAt = new Date()
      await tx.sheetCollaborator.updateMany({ where: { userId, sheetId: { in: claimed } }, data: { acceptedAt } })
      await tx.sheetCollaborator.createMany({ data: claimed.map(sheetId => ({ sheetId, userId, acceptedAt })), skipDuplicates: true })
      return claimed
    })
    return sheetIds.length ? NextResponse.json({ sheetIds }) : error(unavailable, 410)
  }

  // 링크 만들기와 취소는 여러 콜표를 한 번에 받는다
  const ids: unknown[] = Array.isArray(body?.sheetIds) ? body.sheetIds : [body?.sheetId]
  if (!ids.length || !ids.every((id): id is string => typeof id === 'string' && id.trim().length > 0 && id.length <= 128)) {
    return error('콜표 ID를 확인해 주세요.', 400)
  }
  const sheetIds = [...new Set(ids.map(id => id.trim()))]
  if (sheetIds.length > MAX_INVITE_SHEETS) return error(`한 번에 ${MAX_INVITE_SHEETS}곡까지 초대할 수 있어요.`, 400)
  const result = await prisma.$transaction(async tx => {
    await lockSheets(tx, sheetIds)
    const owned = await tx.callSheet.count({ where: { id: { in: sheetIds }, userId } })
    if (owned !== sheetIds.length) return error('초대 관리 권한이 없습니다.', 403)
    if (body.action === 'create') {
      const token = randomBytes(32).toString('base64url')
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
      const tokenHash = hash(token)
      await tx.sheetInviteLink.deleteMany({ where: { sheetId: { in: sheetIds } } })
      await tx.sheetInviteLink.createMany({ data: sheetIds.map(sheetId => ({ sheetId, tokenHash, expiresAt })) })
      return NextResponse.json({ token, expiresAt })
    }
    if (body.action === 'cancel') {
      await tx.sheetInviteLink.deleteMany({ where: { sheetId: { in: sheetIds } } })
      return NextResponse.json({ ok: true })
    }
    if (body.action === 'revoke' && typeof body.userId === 'string' && sheetIds.length === 1) {
      await tx.sheetCollaborator.deleteMany({ where: { sheetId: sheetIds[0], userId: body.userId } })
      return NextResponse.json({ ok: true })
    }
    return error('초대 요청을 확인해 주세요.', 400)
  })
  return result
}
