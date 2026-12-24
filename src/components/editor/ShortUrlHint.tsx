import type { ShortUrlStatus } from '@/lib/useShortVideoUrl'

const MESSAGE: Record<Exclude<ShortUrlStatus, 'idle'>, string> = {
  resolving: '짧은 주소를 원래 주소로 바꾸는 중…',
  not_found: '영상을 찾지 못했어요. 주소가 맞는지, 삭제된 영상이 아닌지 확인해 주세요. 그대로 두면 링크로만 표시돼요.',
  photo: '사진 게시물이라 재생할 수 없어요. 링크로만 표시돼요.',
  network: '짧은 주소를 바꾸지 못했어요. 잠시 후 다시 넣거나 긴 주소(tiktok.com/@…/video/…)를 넣어주세요.',
}

// 틱톡 짧은 주소를 바꾸는 동안의 상태 안내
export default function ShortUrlHint({ status }: { status: ShortUrlStatus }) {
  if (status === 'idle') return null
  return (
    <p role="status" className={`text-xs mt-1 ${status === 'resolving' ? 'text-gray-500' : 'text-amber-700'}`}>
      {MESSAGE[status]}
    </p>
  )
}
