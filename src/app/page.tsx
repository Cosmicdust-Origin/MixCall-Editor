export const revalidate = 0

import { redirect } from 'next/navigation'
import SheetListView from '@/components/SheetListView'
import { getTagPath } from '@/lib/tagLinks'
import { findTagByName } from '@/lib/tagLookup'

export default async function HomePage({
  searchParams
}: {
  searchParams: Promise<{ q?: string | string[], tag?: string | string[], mode?: string | string[], page?: string | string[] }>
}) {
  const { q: qParam, tag, mode: modeParam, page } = await searchParams
  const q = Array.isArray(qParam) ? qParam[0] : qParam
  const mode = Array.isArray(modeParam) ? modeParam[0] : modeParam
  // tag 파라미터 정규화: 단일 string → string[], undefined → []
  const tags: string[] = tag ? (Array.isArray(tag) ? tag : [tag]) : []

  // 태그 하나만 보는 주소는 짧은 주소로 보낸다 (주소창에서 복사해도 깔끔하도록)
  if (tags.length === 1 && !q) {
    const found = await findTagByName(tags[0]).catch(() => null)
    const pageNumber = Array.isArray(page) ? page[0] : page
    if (found) redirect(getTagPath(found) + (pageNumber ? `?page=${encodeURIComponent(pageNumber)}` : ''))
  }

  return <SheetListView q={q} tags={tags} mode={mode} pageParam={page} />
}
