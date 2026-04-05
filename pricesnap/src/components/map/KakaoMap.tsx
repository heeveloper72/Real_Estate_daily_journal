'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import Script from 'next/script'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Property, PriceHistory } from '@/types'
import { formatPrice } from '@/lib/utils'

declare global {
  interface Window {
    kakao: {
      maps: {
        load: (cb: () => void) => void
        Map: new (container: HTMLElement, opts: object) => KakaoMap
        LatLng: new (lat: number, lng: number) => KakaoLatLng
        LatLngBounds: new () => KakaoLatLngBounds
        Marker: new (opts: object) => KakaoMarker
        CustomOverlay: new (opts: object) => KakaoOverlay
        MarkerClusterer: new (opts: object) => KakaoClusterer
        event: {
          addListener: (target: object, type: string, handler: () => void) => void
        }
      }
    }
  }
}

interface KakaoMap { getLevel(): number; getBounds(): KakaoLatLngBounds; setCenter(latlng: KakaoLatLng): void }
interface KakaoLatLng { getLat(): number; getLng(): number }
interface KakaoLatLngBounds { getSouthWest(): KakaoLatLng; getNorthEast(): KakaoLatLng }
interface KakaoMarker { setMap(map: KakaoMap | null): void; getPosition(): KakaoLatLng }
interface KakaoOverlay { setMap(map: KakaoMap | null): void }
interface KakaoClusterer { addMarkers(markers: KakaoMarker[]): void; clear(): void }

interface Props {
  initialProperties: Property[]
}

export default function KakaoMap({ initialProperties }: Props) {
  const router = useRouter()
  const mapRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<KakaoMap | null>(null)
  const clustererRef = useRef<KakaoClusterer | null>(null)
  const overlayRef = useRef<KakaoOverlay | null>(null)
  const [properties, setProperties] = useState<Property[]>(initialProperties)
  const fetchPropertiesInBounds = useCallback(async (map: KakaoMap) => {
    const supabase = createClient()
    const bounds = map.getBounds()
    const sw = bounds.getSouthWest()
    const ne = bounds.getNorthEast()

    const { data } = await supabase
      .from('properties')
      .select('*')
      .gte('lat', sw.getLat())
      .lte('lat', ne.getLat())
      .gte('lng', sw.getLng())
      .lte('lng', ne.getLng())
      .limit(200)

    if (data) setProperties(data as Property[])
  }, [])

  const renderMarkers = useCallback((map: KakaoMap, props: Property[]) => {
    if (!window.kakao?.maps) return

    // 기존 오버레이 닫기
    if (overlayRef.current) {
      overlayRef.current.setMap(null)
      overlayRef.current = null
    }

    // 클러스터러 초기화
    if (clustererRef.current) {
      clustererRef.current.clear()
    } else {
      clustererRef.current = new window.kakao.maps.MarkerClusterer({
        map,
        averageCenter: true,
        minLevel: 4,
        disableClickZoom: false,
        styles: [{
          width: '53px', height: '52px',
          background: 'rgba(15,23,42,0.8)',
          borderRadius: '50%',
          color: '#fff',
          textAlign: 'center',
          fontWeight: 'bold',
          lineHeight: '54px',
          fontSize: '14px',
        }],
      })
    }

    const markers = props
      .filter(p => p.lat && p.lng)
      .map(property => {
        const position = new window.kakao.maps.LatLng(property.lat!, property.lng!)
        const marker = new window.kakao.maps.Marker({ position })

        window.kakao.maps.event.addListener(marker, 'click', () => {
          // 기존 오버레이 닫기
          if (overlayRef.current) overlayRef.current.setMap(null)

          const content = `
            <div style="
              background: white; padding: 12px 14px; border-radius: 8px;
              box-shadow: 0 4px 12px rgba(0,0,0,0.15); min-width: 180px;
              border: 1px solid #e2e8f0; position: relative;
            ">
              <button onclick="this.closest('[data-overlay]').remove()" style="
                position: absolute; top: 6px; right: 8px; background: none;
                border: none; cursor: pointer; font-size: 16px; color: #94a3b8;
              ">×</button>
              <div style="font-weight: 600; font-size: 14px; margin-bottom: 4px; padding-right: 20px;">
                ${property.name}
              </div>
              <div style="font-size: 12px; color: #64748b; margin-bottom: 8px;">
                ${property.address}
              </div>
              <button
                onclick="window.location.href='/property/${property.id}'"
                style="
                  width: 100%; background: #0f172a; color: white;
                  border: none; padding: 6px 12px; border-radius: 6px;
                  font-size: 13px; cursor: pointer;
                "
              >
                상세보기 →
              </button>
            </div>
          `

          const overlay = new window.kakao.maps.CustomOverlay({
            content,
            position: marker.getPosition(),
            xAnchor: 0.5,
            yAnchor: 1.4,
          })
          overlay.setMap(map)
          overlayRef.current = overlay
        })

        return marker
      })

    clustererRef.current?.addMarkers(markers)
  }, [])

  useEffect(() => {
    if (mapInstanceRef.current) {
      renderMarkers(mapInstanceRef.current, properties)
    }
  }, [properties, renderMarkers])

  function initMap() {
    if (!mapRef.current || !window.kakao?.maps) return

    window.kakao.maps.load(() => {
      const map = new window.kakao.maps.Map(mapRef.current!, {
        center: new window.kakao.maps.LatLng(37.5665, 126.9780), // 서울 시청
        level: 8,
      })
      mapInstanceRef.current = map

      // 마커 초기 렌더링
      renderMarkers(map, initialProperties)

      // 지도 이동/줌 후 데이터 갱신
      window.kakao.maps.event.addListener(map, 'idle', () => {
        fetchPropertiesInBounds(map)
      })
    })
  }

  return (
    <>
      <Script
        src={`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${process.env.NEXT_PUBLIC_KAKAO_MAP_KEY}&autoload=false&libraries=clusterer`}
        strategy="afterInteractive"
        onLoad={initMap}
      />
      <div ref={mapRef} className="w-full h-full" />
    </>
  )
}
