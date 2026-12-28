'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import Icon from '@/components/Icon'

// 내가 쓴 콜표에만 보이는 편집 버튼. 실제 권한은 저장할 때 서버가 다시 확인한다
export default function SheetEditLink({ sheetId, ownerId, iconOnly = false }: {
  sheetId: string
  ownerId: string
  iconOnly?: boolean // 목록 카드처럼 좁은 자리
}) {
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!cancelled) setUserId(session?.user.id ?? null)
    })
    return () => { cancelled = true }
  }, [])

  if (userId !== ownerId) return null

  return (
    <Link
      href={`/editor?id=${sheetId}`}
      aria-label={iconOnly ? '편집' : undefined}
      className={`inline-flex items-center justify-center gap-1 border border-gray-200 text-gray-500 hover:text-gray-700 hover:border-gray-300 transition-colors text-xs ${
        iconOnly ? 'touch-icon [@media(pointer:fine)]:min-h-[28px] [@media(pointer:fine)]:min-w-[34px] px-2 py-1 rounded' : 'px-3 py-1.5 rounded-lg'
      }`}
    >
      <Icon name="pencil" />
      {!iconOnly && '편집'}
    </Link>
  )
}
