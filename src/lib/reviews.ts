// The few experience reviews worth showing (research 2026-11-30). Quotes are copied exactly; photos are the
// bloggers' own (faces blurred or not shown). Ask each writer before a real launch.
export type Review = { title: string; quote?: string; url: string; image?: string; author?: string; program?: string; source?: string }
export const REVIEWS: Review[] = [
  {
    title: '기림목장 밀크샵 화덕피자 만들기',
    quote: '중간에 치즈가 어떻게 만들어지는지도 아이 눈높이에 맞춰 설명해주시는데, 단순 체험이 아니라 배우는 시간까지 있어서 더 좋았던 부분',
    url: 'https://blog.naver.com/minnie115/224273192080',
    image: '/assets/img/reviews/minnie115-224273192080.jpg',
    author: '소소y',
    program: '화덕피자 만들기',
    source: '네이버 블로그',
  },
  {
    title: '세종 나들이 당일치기, 도도리파크 기림목장밀크샵',
    quote: '사장님의 친절한 설명과 안내에 따라 편하게 체험할 수 있었어요',
    url: 'https://blog.naver.com/everydaywithyoony/224248973041',
    image: '/assets/img/reviews/everydaywithyoony-224248973041.jpg',
    author: 'jiny',
    program: '화덕피자 만들기',
    source: '네이버 블로그',
  },
  {
    title: '철판 아이스크림 만들기',
    quote: '도도리파크 놀러왔다가 체험있대서 철판 아이스크림 만들었어요. 우유가 신선해서 넘 맛있어요.',
    url: 'https://m.place.naver.com/attraction/2087876332/review/visitor',
    image: '/assets/img/ill-icecream.jpg',
    program: '아이스크림 만들기',
    source: '네이버 플레이스 방문자 리뷰',
  },
]
