import { cache } from 'react'
import { getDevProductionSnapshot } from '@/lib/devProductionSnapshot'
import { prisma } from '@/lib/prisma'
import { TAG_ALIASES, TAG_CODE_PATTERN } from '@/lib/tagLinks'

interface TagRef {
  id: string
  name: string
}

async function getSnapshotTags(): Promise<TagRef[] | null> {
  const snapshot = await getDevProductionSnapshot()
  return snapshot?.sheets.flatMap(sheet => sheet.tags.map(item => item.tag)) ?? null
}

// 이름으로 태그 찾기. 대소문자까지 같은 태그를 우선한다
export async function findTagByName(name: string): Promise<TagRef | null> {
  const lower = name.toLowerCase()
  const candidates =
    (await getSnapshotTags())?.filter(tag => tag.name.toLowerCase() === lower) ??
    await prisma.tag.findMany({
      where: { name: { equals: name, mode: 'insensitive' } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true },
    })
  return candidates.find(tag => tag.name === name) ?? candidates[0] ?? null
}

// 짧은 주소(/t/코드)의 코드로 태그 찾기. 메타데이터와 본문이 함께 쓰므로 요청 단위로 캐시한다
export const findTagByCode = cache(async (rawCode: string): Promise<TagRef | null> => {
  const code = rawCode.toLowerCase()
  if (Object.hasOwn(TAG_ALIASES, code)) return findTagByName(TAG_ALIASES[code])
  if (!TAG_CODE_PATTERN.test(code)) return null

  const snapshotTags = await getSnapshotTags()
  if (snapshotTags) return snapshotTags.find(tag => tag.id.endsWith(code)) ?? null
  return prisma.tag.findFirst({
    where: { id: { endsWith: code } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, name: true },
  })
})
