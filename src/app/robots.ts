import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // X 링크 미리보기(제목·썸네일)용 봇만 허용하고 나머지 크롤러는 막는다
      { userAgent: 'Twitterbot', allow: '/' },
      { userAgent: '*', disallow: '/' },
    ],
  }
}
