import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_STYLES, PAKISTAN_VIEW } from '../../config/map.js'
import { useCurrency } from '../../currency/currency.jsx'

setWorkerUrl(workerUrl)

const theme = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const hasCoords = (p) => Number.isFinite(Number(p?.lng)) && Number.isFinite(Number(p?.lat))
const safeHref = (value) => {
  const href = String(value ?? '')
  return href.startsWith('/') && !href.startsWith('//') ? href : ''
}

const LEGEND = [
  { label: 'Active campaign', fill: 'var(--viz-flood)', border: 'var(--paper-raised)' },
  { label: 'Completed campaign', fill: 'var(--paper-raised)', border: 'var(--viz-flood)' },
  { label: 'Organisation', fill: 'var(--paper-raised)', border: 'var(--amanat)' },
  { label: 'Several nearby', fill: 'var(--paper-raised)', border: 'var(--line-strong)' },
]

export default function ImpactMap({ points, focus, onNavigate, reduceMotion }) {
  const { formatMoney } = useCurrency()
  const moneyRef = useRef(formatMoney)
  const box = useRef(null)
  const map = useRef(null)
  const popup = useRef(null)
  const latest = useRef(points)
  const focusRef = useRef(focus)
  const navigateRef = useRef(onNavigate)
  const motionRef = useRef(reduceMotion)
  const [failed, setFailed] = useState(false)
  const [ring, setRing] = useState(false)

  useEffect(() => {
    moneyRef.current = formatMoney
  }, [formatMoney])

  useEffect(() => {
    latest.current = points
    const source = map.current?.getSource('points')
    if (source) source.setData(toGeo(points))
  }, [points])

  useEffect(() => {
    navigateRef.current = onNavigate
    motionRef.current = reduceMotion
  }, [onNavigate, reduceMotion])

  useEffect(() => {
    focusRef.current = focus
    const m = map.current
    if (!m) return
    applyFocus(m, focus)
    popup.current?.remove()
    popup.current = null
    if (!focus || !hasCoords(focus)) return
    const center = [Number(focus.lng), Number(focus.lat)]
    m.flyTo({ center, zoom: Math.max(m.getZoom(), 7), duration: motionRef.current ? 0 : 700, essential: true })
    showPopup(m, focus, center, popup, navigateRef.current, formatMoney)
  }, [focus, formatMoney])

  useEffect(() => {
    let activeTheme = theme()

    const m = new MapLibreMap({
      container: box.current,
      style: MAP_STYLES[activeTheme],
      ...PAKISTAN_VIEW,
      attributionControl: { compact: true },
      cooperativeGestures: true,
    })
    map.current = m
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')

    const canvas = m.getCanvas()
    canvas.setAttribute('tabindex', '0')
    canvas.setAttribute('aria-label', 'Map of campaigns and organisations in Pakistan')

    const build = () => {
      if (m.getSource('points')) return
      const paper = cssVar('--paper-raised') || '#fbf8f2'
      const brand = cssVar('--amanat') || '#0e5a4c'
      m.addSource('points', {
        type: 'geojson',
        data: toGeo(latest.current),
        cluster: true,
        clusterRadius: 32,
        clusterMaxZoom: 7,
      })
      m.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'points',
        filter: ['has', 'point_count'],
        paint: {
          'circle-radius': ['step', ['get', 'point_count'], 11, 5, 13, 20, 15],
          'circle-color': paper,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': cssVar('--line-strong') || '#bfb39c',
        },
      })
      m.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'points',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-allow-overlap': true },
        paint: { 'text-color': cssVar('--ink') || '#18201d' },
      })
      m.addLayer({
        id: 'organisations',
        type: 'circle',
        source: 'points',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'kind'], 'organisation']],
        paint: {
          'circle-radius': 5.5,
          'circle-color': paper,
          'circle-stroke-width': 2,
          'circle-stroke-color': brand,
        },
      })
      m.addLayer({
        id: 'campaigns',
        type: 'circle',
        source: 'points',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'kind'], 'campaign']],
        paint: {
          'circle-radius': 6.5,
          'circle-color': ['case', ['get', 'completed'], paper, ['get', 'color']],
          'circle-stroke-width': 2,
          'circle-stroke-color': ['case', ['get', 'completed'], ['get', 'color'], paper],
        },
      })
      m.addLayer({
        id: 'focus-ring',
        type: 'circle',
        source: 'points',
        filter: ['==', ['get', 'id'], ''],
        paint: {
          'circle-radius': 11,
          'circle-color': 'rgba(0,0,0,0)',
          'circle-stroke-width': 2,
          'circle-stroke-color': brand,
        },
      })
      applyFocus(m, focusRef.current)
    }

    m.on('style.load', build)
    if (m.isStyleLoaded()) build()
    m.on('error', (e) => {
      if (e?.error?.status || /fetch|network/i.test(String(e?.error?.message))) setFailed(true)
    })

    for (const layer of ['campaigns', 'organisations']) {
      m.on('click', layer, (e) => {
        const f = e.features?.[0]
        if (!f) return
        showPopup(m, f.properties, f.geometry.coordinates, popup, navigateRef.current, moneyRef.current)
      })
      m.on('mouseenter', layer, () => { m.getCanvas().style.cursor = 'pointer' })
      m.on('mouseleave', layer, () => { m.getCanvas().style.cursor = '' })
    }

    m.on('click', 'clusters', async (e) => {
      const f = e.features?.[0]
      if (!f?.properties?.cluster_id) return
      try {
        const zoom = await m.getSource('points').getClusterExpansionZoom(f.properties.cluster_id)
        m.easeTo({ center: f.geometry.coordinates, zoom, duration: motionRef.current ? 0 : 400 })
      } catch {
        return undefined
      }
    })

    const observer = new MutationObserver(() => {
      const next = theme()
      if (next === activeTheme) return
      activeTheme = next
      m.setStyle(MAP_STYLES[next])
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    return () => {
      observer.disconnect()
      popup.current?.remove()
      popup.current = null
      map.current = null
      m.remove()
    }
  }, [])

  return (
    <div
      className="relative h-full min-h-[24rem] overflow-hidden rounded-lg border border-line"
      onFocus={() => setRing(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setRing(false) }}
      style={ring ? { outline: '2px solid var(--amanat)', outlineOffset: '2px' } : undefined}
    >
      <div ref={box} className="absolute inset-0" role="region" aria-label="Map of campaigns and organisations. The list below has the same information." />
      {failed && (
        <div role="alert" className="absolute inset-x-3 top-3 rounded-md border border-alert bg-paper-raised p-3 text-sm text-ink shadow-2">
          Map tiles are unavailable. The list and region panel still show the same records.
        </div>
      )}
      <div role="group" aria-label="Map legend" className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-line bg-paper-raised/95 px-2.5 py-2 shadow-1">
        <ul className="flex flex-col gap-1.5 text-xs text-ink-2">
          {LEGEND.map((item) => (
            <li key={item.label} className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: item.fill, border: `2px solid ${item.border}` }} />
              {item.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function toGeo(points) {
  const fallback = cssVar('--thread') || '#b07714'
  return {
    type: 'FeatureCollection',
    features: points.filter(hasCoords).map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [Number(p.lng), Number(p.lat)] },
      properties: {
        ...p,
        id: String(p.id),
        color: p.domain ? cssVar(`--viz-${p.domain}`) || fallback : fallback,
        completed: !!p.completed,
      },
    })),
  }
}

function applyFocus(m, focus) {
  if (!m.getLayer('focus-ring')) return
  m.setFilter('focus-ring', focus && focus.id != null
    ? ['all', ['==', ['get', 'id'], String(focus.id)], ['==', ['get', 'kind'], focus.kind]]
    : ['==', ['get', 'id'], ''])
}

function showPopup(m, p, coords, popupRef, onNavigate, formatMoney) {
  popupRef.current?.remove()
  const el = document.createElement('div')
  el.className = 'amanat-popup'

  const kind = document.createElement('p')
  kind.className = 'kind'
  kind.textContent = p.kind === 'organisation' ? 'Organisation' : p.completed ? 'Completed campaign' : 'Active campaign'
  const title = document.createElement('p')
  title.className = 'title'
  title.textContent = p.title || 'Untitled'
  el.append(kind, title)

  if (p.subtitle) {
    const sub = document.createElement('p')
    sub.className = 'sub'
    sub.textContent = p.subtitle
    el.append(sub)
  }
  if (p.amount) {
    const amount = document.createElement('p')
    amount.className = 'sub'
    amount.style.marginTop = '6px'
    amount.textContent = `${formatMoney(Number(p.amount))} raised`
    el.append(amount)
  }

  const href = safeHref(p.href)
  if (href) {
    const link = document.createElement('a')
    link.href = href
    link.textContent = p.kind === 'organisation' ? 'Open organisation →' : 'Open campaign →'
    link.style.cssText = 'border-top:1px solid var(--line);margin-top:10px;padding-top:8px;text-decoration:none'
    link.addEventListener('click', (event) => {
      event.preventDefault()
      onNavigate?.(href)
    })
    el.append(link)
  }

  popupRef.current = new Popup({ offset: 12, maxWidth: '260px', closeOnClick: true })
    .setLngLat(coords)
    .setDOMContent(el)
    .addTo(m)
}
