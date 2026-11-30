// Naver blog posts about the milk shop and Dodori Park (research/10-blog-reviews.md in the hackathon folder).
// Only the title, a sentence the search snippet showed, and the link: the photos and text belong to their writers.
// No sentence with a price or time is quoted, since the posts carry outdated ones.
export type Review = { title: string; quote?: string; url: string; image?: string; author?: string; program?: string }
export const REVIEWS: Review[] = [
  { title: '기림목장 밀크샵 화덕피자 만들기', quote: '아이들이 직접 피자를 만드는 체험이라 시작부터 집중도 최고', url: 'https://blog.naver.com/minnie115/224273192080' },
  { title: '도도리파크 실내놀이터 야외놀이터 아이스크림 체험까지!', quote: '실내놀이, 야외놀이, 체험활동까지 한 곳에서 즐길 수 있어서', url: 'https://blog.naver.com/ggulbbang2226/224305639549' },
  { title: '세종 조치원 무료 실내놀이터 키즈카페 도도리파크 기림목장', quote: '신나게 놀다가 중간에 피자도 먹었는데 아이들이 정말 맛있게 잘 먹더라구요', url: 'https://blog.naver.com/nemo11-/224079869787' },
  { title: '세종 육아맘 추천! 도도리파크 & 기림목장 카페 솔직 후기', quote: '아이와 함께 반나절 나들이하기 딱 좋은 곳이었다', url: 'https://blog.naver.com/lithium-battery/224078410444' },
  { title: '세종 나들이 당일치기 도도리파크 기림목장밀크샵 한글놀이터', url: 'https://blog.naver.com/everydaywithyoony/224248973041' },
  { title: '세종 조치원 실내 아이랑 놀기 좋은 도도리파크!', url: 'https://blog.naver.com/shimmyagit/224325586903' },
]
