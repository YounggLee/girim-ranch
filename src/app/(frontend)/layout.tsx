import type { Metadata, Viewport } from 'next'
import React from 'react'

export const metadata: Metadata = {
  title: '기림목장 밀크샵: 최고 등급 목장 우유 카페와 체험 예약',
  description: '세종 조치원 도도리파크, 최고 등급 원유로 만드는 목장 우유 카페. 버터 1인 15,000원, 아이스크림 1인 10,000원, 화덕피자 1판 25,000원 만들기 체험을 회차별로 예약합니다.',
  icons: { icon: '/favicon.svg' },
  openGraph: { type: 'website', title: '기림목장 밀크샵', description: '목장 우유 카페에서 버터·아이스크림·화덕피자 만들기 체험을 예약하세요.', images: ['/assets/img/ill-hero.jpg'] },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#fffdf8' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Dodum&family=Noto+Sans+KR:wght@400;500;700&display=swap" />
        <link rel="stylesheet" href="/assets/site.css" />
      </head>
      <body>{children}</body>
    </html>
  )
}
