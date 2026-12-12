import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import SheetListView from '@/components/SheetListView'
import { getTagPath } from '@/lib/tagLinks'
import { findTagByCode } from '@/lib/tagLookup'

export const revalidate = 0

const SITE_URL = 'https://mix-call-editor.vercel.app'

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const tag = await findTagByCode((await params).code)
  if (!tag) return {}

  const title = `#${tag.name} 콜/믹스 표 | 믹스콜 에디터`
  const description = `#${tag.name} 태그가 달린 콜/믹스 표 모음`
  const image = `${SITE_URL}/api/og?title=${encodeURIComponent(`#${tag.name}`)}&subtitle=${encodeURIComponent('📋 콜/믹스 표 모음')}`

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${getTagPath(tag)}`,
      siteName: '믹스콜 에디터',
      images: [{ url: image, width: 1200, height: 630 }],
      locale: 'ko_KR',
      type: 'website',
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}

// 태그 공유용 짧은 주소
export default async function TagPage({ params, searchParams }: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ page?: string | string[] }>
}) {
  const tag = await findTagByCode((await params).code)
  if (!tag) notFound()

  return <SheetListView tags={[tag.name]} pageParam={(await searchParams).page} tagPath={getTagPath(tag)} />
}
