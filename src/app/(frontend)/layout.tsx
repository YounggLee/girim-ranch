import type { Metadata, Viewport } from 'next'
import React from 'react'
import { KitScripts } from './_components/KitScripts'

export const metadata: Metadata = {
  title: '기림목장: 강사 체험 예약과 셀프 체험 안내',
  description: '기림목장 체험 프로그램과 가격을 보고, 강사가 오는 시간을 골라 예약을 신청합니다. 결제는 체험 당일 현장에서 합니다.',
  icons: { icon: '/favicon.svg' },
  openGraph: { type: 'website', title: '기림목장 체험 예약', description: '강사 체험은 홈페이지에서 신청하고, 셀프 체험은 현장에서 키트를 사서 합니다.', images: ['/share.jpg'] },
  twitter: { card: 'summary_large_image' },
  // canonical: set once the ranch's domain is decided (README, 배포)
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ddd6c6' }

// Cross-page links are plain <a>, so every page load runs the kit scripts again.
const PRE = `document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700);document.documentElement.classList.add('mo-js');setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500)`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-type="place" data-radius="soft" data-buttons="block" data-motion="" suppressHydrationWarning>
      <head>
        <meta name="site-kind" content="other" />
        <meta name="page-type" content="place" />
        <meta name="page-kind" content="place" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* the dealt pairing (Zilla Slab / Rethink Sans) for Latin and figures; Gowun Batang and Noto Sans KR carry the Hangul */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@400;500;600&family=Rethink+Sans:wght@400..600&family=Gowun+Batang&family=Noto+Sans+KR:wght@400;500&display=swap"
        />
        <link rel="stylesheet" href="/assets/system.css" />
        <link rel="stylesheet" href="/assets/ui/cards.css" />
        <link rel="stylesheet" href="/assets/motion/motion.css" />
        <link rel="stylesheet" href="/assets/layout/layout.css" />
        <link rel="stylesheet" href="/assets/icons/icon.css" />
        <link rel="stylesheet" href="/assets/moments/word-highlight/moment.css" />
        {/* palette, type and page CSS after the kit, as start.mjs asks */}
        <link rel="stylesheet" href="/assets/site.css" />
        <script dangerouslySetInnerHTML={{ __html: PRE }} />
      </head>
      <body suppressHydrationWarning>
        {children}
        <KitScripts />
      </body>
    </html>
  )
}
