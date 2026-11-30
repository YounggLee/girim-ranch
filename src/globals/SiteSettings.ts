import type { GlobalConfig } from 'payload'

export const SiteSettings: GlobalConfig = {
  slug: 'siteSettings',
  label: '사이트 설정',
  admin: { group: '설정' },
  fields: [
    { name: 'noticeVisible', label: '공지 배너 보이기', type: 'checkbox', defaultValue: false },
    { name: 'noticeText', label: '공지 배너 문구', type: 'text' },
    { name: 'weekendInfo', label: '주말 체험 안내', type: 'textarea', admin: { description: '주말 시간표와 전화 예약 안내. 빈 줄로 문단을 나눕니다.' } },
    { name: 'phone', label: '전화번호', type: 'text' },
    { name: 'address', label: '주소', type: 'text' },
    { name: 'directions', label: '오는 길', type: 'textarea', admin: { description: '한 줄에 하나씩: 주차, 버스, 본관과 별관 위치' } },
    { name: 'ownerEmail', label: '새 신청 알림 받을 이메일', type: 'email' },
  ],
}
