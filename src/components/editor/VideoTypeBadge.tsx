import Icon, { type IconName } from '@/components/Icon'

type VideoType = 'youtube' | 'tiktok' | 'twitter' | 'other'

const BADGE: Record<VideoType, { icon: IconName; label: string; iconOnly?: boolean; style: string }> = {
  youtube: { icon: 'youtube', label: 'YT', style: 'bg-red-50 text-red-600 border-red-200' },
  tiktok: { icon: 'tiktok', label: 'TikTok', style: 'bg-gray-900 text-white border-gray-900' },
  twitter: { icon: 'x', label: 'X', iconOnly: true, style: 'bg-white text-gray-900 border-gray-300' },
  other: { icon: 'link', label: '링크', iconOnly: true, style: 'bg-gray-50 text-gray-500 border-gray-200' },
}

// 참고영상 링크의 종류 배지. 아직 종류를 모르면(null) 일반 링크로 보여준다
export default function VideoTypeBadge({ type }: { type: VideoType | null }) {
  const { icon, label, iconOnly, style } = BADGE[type ?? 'other']
  return (
    <span className={`inline-flex items-center gap-1 min-h-[22px] text-xs px-1.5 py-0.5 rounded border shrink-0 ${style}`}>
      <Icon name={icon} inherit />
      <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
    </span>
  )
}
