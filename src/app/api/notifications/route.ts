import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserIdFromRequest } from '@/lib/supabaseServer'
import type { NotificationList } from '@/lib/useNotifications'

const LIST_SIZE = 20
const CONTENT_LIMIT = 100

// 비공개 콜표는 주인에게도 페이지가 404라서 알림에서 뺀다
const notificationWhere = (userId: string) => ({
  userId: { not: userId },
  sheet: { isPublic: true },
  OR: [{ sheet: { userId } }, { parent: { userId } }],
})

// 코드 포인트 단위로 잘라야 이모지가 반쪽이 나지 않는다
function preview(content: string): string {
  const chars = Array.from(content.trim())
  return chars.length > CONTENT_LIMIT ? `${chars.slice(0, CONTENT_LIMIT).join('').trimEnd()}…` : chars.join('')
}

export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const where = notificationWhere(userId)
  const [profile, comments] = await Promise.all([
    prisma.profile.findUnique({ where: { id: userId }, select: { notificationsSeenAt: true } }),
    prisma.comment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: LIST_SIZE,
      select: {
        id: true,
        sheetId: true,
        content: true,
        createdAt: true,
        user: { select: { nickname: true } },
        parent: { select: { userId: true } },
        sheet: { select: { artistName: true, songTitle: true } },
      },
    }),
  ])

  const seenAt = profile?.notificationsSeenAt ?? null
  const unreadCount = await prisma.comment.count({
    where: seenAt ? { ...where, createdAt: { gt: seenAt } } : where,
  })

  const body: NotificationList = {
    unreadCount,
    items: comments.map(c => ({
      id: c.id,
      kind: c.parent?.userId === userId ? 'reply' : 'comment',
      sheetId: c.sheetId,
      artistName: c.sheet.artistName,
      songTitle: c.sheet.songTitle,
      nickname: c.user.nickname,
      content: preview(c.content),
      createdAt: c.createdAt.toISOString(),
      unread: !seenAt || c.createdAt > seenAt,
    })),
  }
  return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const body = await req.json().catch(() => null)
  const requested = typeof body?.seenAt === 'string' ? new Date(body.seenAt) : null
  if (!requested || Number.isNaN(requested.getTime())) {
    return NextResponse.json({ error: '잘못된 시각' }, { status: 400 })
  }

  const seenAt = new Date(Math.min(requested.getTime(), Date.now()))
  // 다른 탭의 늦은 요청이 읽음 시각을 되돌리지 않게 앞으로만 옮긴다
  await prisma.profile.updateMany({
    where: {
      id: userId,
      OR: [{ notificationsSeenAt: null }, { notificationsSeenAt: { lt: seenAt } }],
    },
    data: { notificationsSeenAt: seenAt },
  })
  return NextResponse.json({ ok: true })
}
