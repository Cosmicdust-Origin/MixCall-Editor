// 페이지의 고정 참고영상 플레이어와 구간 ▶ 버튼을 잇는 작은 외부 스토어

export const PLAYER_SEEK_EVENT = 'mixcall:player-seek'

let playerVideoKey: string | null = null
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach(cb => cb())
}

export function subscribePlayer(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

export function getPlayerVideoKey(): string | null {
  return playerVideoKey
}

// 플레이어가 구간 영상으로 쓰는 영상 키 등록 (null = 없음). 해제 함수를 돌려준다
export function registerPlayer(videoKey: string | null): () => void {
  playerVideoKey = videoKey
  notify()
  return () => {
    playerVideoKey = null
    notify()
  }
}

export function requestSeek(videoKey: string, time: number): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(PLAYER_SEEK_EVENT, { detail: { videoKey, time } }))
}
