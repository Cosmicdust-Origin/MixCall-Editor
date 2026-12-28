'use client'

// 만든 초대 링크를 보여주고 복사한다
export default function InviteLinkField({ link, onMessage }: { link: string; onMessage: (message: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <input aria-label="공동 편집 초대 링크" readOnly value={link} onFocus={event => event.currentTarget.select()}
        className="min-w-36 flex-1 rounded-lg border border-gray-300 px-2 py-1 text-xs" />
      <button type="button" className="rounded-lg border border-gray-200 px-2 py-1 text-xs" onClick={async () => {
        try {
          await navigator.clipboard.writeText(link)
          onMessage('초대 링크를 복사했어요.')
        } catch {
          onMessage('입력칸의 링크를 선택해 복사해 주세요.')
        }
      }}>링크 복사</button>
    </div>
  )
}
