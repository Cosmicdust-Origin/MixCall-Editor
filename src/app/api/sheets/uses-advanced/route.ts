import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getUserIdFromRequest } from '@/lib/supabaseServer'
import { documentUsesAdvanced } from '@/lib/editorMode'
import type { Block } from '@/types'

// 내 콜표 중에 고급 기능을 쓴 것이 있는지. 에디터를 처음 열 때 모드를 고르는 데 쓴다.
// 가사 전체를 브라우저로 보내지 않으려고 서버에서 판단한다
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req)
  if (!userId) return NextResponse.json({ error: '인증 필요' }, { status: 401 })

  const sheets = await prisma.callSheet.findMany({ where: { userId }, select: { blocks: true } })
  const usesAdvanced = sheets.some(({ blocks }) => (
    Array.isArray(blocks) && documentUsesAdvanced({ blocks: blocks as unknown as Block[] })
  ))
  return NextResponse.json({ usesAdvanced })
}
