import { notFound } from 'next/navigation'
import React, { cache } from 'react'
import { lines, paragraphs, payloadClient, photoOf } from '@/lib/public'
import { getSettings } from '@/lib/site'
import { Header, SubFooter } from '../../_components/site'

export const dynamic = 'force-dynamic'

// metadata and the page share one read per request
const getKit = cache(async (slug: string) => {
  if (!/^[a-z0-9-]+$/.test(slug)) return null
  const payload = await payloadClient()
  const { docs } = await payload.find({ collection: 'kits', where: { slug: { equals: slug } }, limit: 1, depth: 1 })
  return docs[0] ?? null
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const kit = await getKit((await params).slug)
  return { title: kit ? `${kit.name} 안내 · 기림목장` : '기림목장' }
}

export default async function KitPage({ params }: { params: Promise<{ slug: string }> }) {
  const kit = await getKit((await params).slug)
  if (!kit) notFound()
  const settings = await getSettings(await payloadClient())
  const photo = photoOf(kit)
  return (
    <>
      <Header home={false} />
      <main id="top" className="sub">
        <section className="section" aria-labelledby="kit-h">
          <div className="wrap">
            <div className="sub-head">
              <p className="t-label">셀프 체험 키트 안내</p>
              <h1 id="kit-h">{kit.name}</h1>
            </div>
            <div className="reserve-grid">
              <div className="stack-6">
                <div className="kit-body">
                  {paragraphs(kit.body).map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
                {kit.videoUrl && (
                  <p>
                    <a className="btn btn--secondary" href={kit.videoUrl} rel="noopener noreferrer" target="_blank">
                      안내 영상 보기
                    </a>
                  </p>
                )}
                <div className="stack-4">
                  <h2>안전 수칙</h2>
                  <ol className="rules">
                    {lines(kit.safetyRules).map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ol>
                </div>
              </div>
              {photo?.url && (
                <figure className="pl-photo">
                  <img src={photo.url} width={photo.width ?? 1200} height={photo.height ?? 800} alt={photo.alt} decoding="async" />
                </figure>
              )}
            </div>
          </div>
        </section>
      </main>
      <SubFooter phone={settings.phone} />
    </>
  )
}
