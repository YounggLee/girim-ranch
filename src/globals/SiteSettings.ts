import type { GlobalConfig } from 'payload'

export const SiteSettings: GlobalConfig = {
  slug: 'siteSettings',
  label: '사이트 설정',
  admin: { group: '설정' },
  fields: [
    { name: 'noticeVisible', label: '공지 배너 보이기', type: 'checkbox', defaultValue: false },
    { name: 'noticeText', label: '공지 배너 문구', type: 'text' },
    { name: 'intro', label: '소개 글', type: 'textarea', admin: { description: '빈 줄로 문단을 나눕니다.' } },
    { name: 'phone', label: '전화번호', type: 'text' },
    { name: 'address', label: '주소', type: 'text' },
    { name: 'ownerEmail', label: '새 신청 알림 받을 이메일', type: 'email' },
    { name: 'groupThreshold', label: '단체 기준 인원', type: 'number', min: 2, admin: { description: '이 인원 이상은 단체로 신청받습니다. 비우면 기준이 없습니다.' } },
    { name: 'depositAccount', label: '단체 예약금 계좌 안내', type: 'textarea', admin: { description: '비우면 예약금을 받지 않습니다. 예: 농협 000-0000-0000 기림목장 / 1인 5,000원' } },
  ],
}
