'use client'
import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    kakao?: any
  }
}

/** Drawn only when NEXT_PUBLIC_KAKAO_MAP_KEY is set; the address and the outside map link stand on their own without it. */
export function KakaoMap({ appKey, address, fallback }: { appKey: string; address: string; fallback: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const draw = () =>
      window.kakao.maps.load(() => {
        const { maps } = window.kakao
        new maps.services.Geocoder().addressSearch(address, (result: any[], status: string) => {
          if (status !== maps.services.Status.OK || !ref.current) return setFailed(true)
          const pos = new maps.LatLng(result[0].y, result[0].x)
          const map = new maps.Map(ref.current, { center: pos, level: 4 })
          new maps.Marker({ map, position: pos })
        })
      })
    if (window.kakao?.maps) return draw()
    const s = document.createElement('script')
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(appKey)}&libraries=services&autoload=false`
    s.onload = draw
    s.onerror = () => setFailed(true)
    document.head.append(s)
  }, [appKey, address])

  if (failed) return <>{fallback}</>
  return <div ref={ref} className="visit-map" role="img" aria-label={`${address} 지도`} />
}
