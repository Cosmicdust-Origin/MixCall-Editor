// 태그 공유용 짧은 주소 (/t/코드). 서버/클라이언트 공용

// 영문 주소를 지정한 태그: 주소(영문 소문자·숫자·하이픈) → 태그 이름
// 이미 공유된 주소가 깨지므로, 한 번 배포한 항목은 지우거나 바꾸지 않는다
export const TAG_ALIASES: Record<string, string> = {
  inity: '아이니티',
}

const CODE_LENGTH = 6

// 지정 주소가 없는 태그는 id 끝 6자리(cuid의 무작위 부분)를 주소로 쓴다
export const TAG_CODE_PATTERN = new RegExp(`^[a-z0-9]{${CODE_LENGTH}}$`)

export function getTagPath(tag: { id: string; name: string }): string {
  const alias = Object.keys(TAG_ALIASES).find(key => TAG_ALIASES[key] === tag.name)
  return `/t/${alias ?? tag.id.slice(-CODE_LENGTH)}`
}
