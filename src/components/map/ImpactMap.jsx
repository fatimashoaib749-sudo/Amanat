import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_STYLES, PAKISTAN_VIEW } from '../../config/map.js'
import { formatAvax } from '../../lib/format.js'

// MapLibre finds its worker relative to its own file, which bundlers can’t see.
// Point it at the worker Vite ships as a separate asset.
setWorkerUrl(workerUrl)

const theme = () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light')
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

/**
 * Campaigns and organisations on a map of Pakistan. Points are district or
 * city level only; no beneficiary location is ever plotted.
 * points: [{ id, kind: 'campaign'|'organisation', lng, lat, title, subtitle, domain?, completed?, href, amount? }]
 */
export default function ImpactMap({ points, focus, onNavigate, reduceMotion }) {
  const box = useRef(null)
  const map = useRef(null)
  const latest = useRef(points)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    latest.current = points
  }, [points])

  // Create the map once, and rebuild its layers whenever the style (theme) loads.
  useEffect(() => {
    const m = new MapLibreMap({
      container: box.current,
      style: MAP_STYLES[theme()],
      ...PAKISTAN_VIEW,
      attributionControl: { compact: true },
      cooperativeGestures: true,
    })
    map.current = m
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')

    const addLayers = () => {
      const color = (d) => cssVar(`--viz-${d}`) || '#888'
      m.addSource('points', { type: 'geojson', data: toGeo(latest.current, color), cluster: true, clusterRadius: 36, clusterMaxZoom: 7 })
      m.addLayer({ id: 'clusters', type: 'circle', source: 'points', filter: ['has', 'point_count'],
        paint: { 'circle-color': cssVar('--thread'), 'circle-radius': ['step', ['get', 'point_count'], 16, 4, 20], 'circle-stroke-width': 3, 'circle-stroke-color': cssVar('--paper-raised') } })
      m.addLayer({ id: 'cluster-count', type: 'symbol', source: 'points', filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13 }, paint: { 'text-color': '#1a1407' } })
      m.addLayer({ id: 'orgs', type: 'circle', source: 'points', filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'kind'], 'organisation']],
        paint: { 'circle-radius': 7, 'circle-color': cssVar('--paper-raised'), 'circle-stroke-width': 3, 'circle-stroke-color': cssVar('--amanat') } })
      m.addLayer({ id: 'campaigns', type: 'circle', source: 'points', filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'kind'], 'campaign']],
        paint: {
          'circle-radius': 9,
          'circle-color': ['case', ['get', 'completed'], cssVar('--paper-raised'), ['get', 'color']],
          'circle-stroke-width': ['case', ['get', 'completed'], 3.5, 2],
          'circle-stroke-color': ['case', ['get', 'completed'], ['get', 'color'], cssVar('--paper-raised')],
        } })
    }
    m.on('style.load', addLayers)
    m.on('error', (e) => { if (e?.error?.status || /fetch|network/i.test(String(e?.error?.message))) setFailed(true) })

    for (const layer of ['campaigns', 'orgs']) {
      m.on('click', layer, (e) => showPopup(m, e.features[0].properties, e.features[0].geometry.coordinates, onNavigate))
      m.on('mouseenter', layer, () => { m.getCanvas().style.cursor = 'pointer' })
      m.on('mouseleave', layer, () => { m.getCanvas().style.cursor = '' })
    }
    m.on('click', 'clusters', async (e) => {
      const f = e.features[0]
      const zoom = await m.getSource('points').getClusterExpansionZoom(f.properties.cluster_id)
      m.easeTo({ center: f.geometry.coordinates, zoom, duration: reduceMotion ? 0 : 500 })
    })

    // Follow the site's theme toggle.
    const obs = new MutationObserver(() => m.setStyle(MAP_STYLES[theme()]))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    return () => { obs.disconnect(); m.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Update data when filters change.
  useEffect(() => {
    const m = map.current
    const src = m?.getSource('points')
    if (src) src.setData(toGeo(points, (d) => cssVar(`--viz-${d}`) || '#888'))
  }, [points])

  // Fly to a point chosen from the list.
  useEffect(() => {
    const m = map.current
    if (!m || !focus) return
    m.flyTo({ center: [focus.lng, focus.lat], zoom: 8, duration: reduceMotion ? 0 : 900 })
    showPopup(m, { ...focus, completed: !!focus.completed }, [focus.lng, focus.lat], onNavigate)
  }, [focus, onNavigate, reduceMotion])

  return (
    <div className="relative h-full min-h-[24rem] overflow-hidden rounded-lg border border-line">
      <div ref={box} style={{ position: 'absolute', inset: 0 }} role="region" aria-label="Map of campaigns and organisations. The list has the same information." />
      {failed && (
        <div role="alert" className="absolute inset-x-4 top-4 rounded-md border border-alert bg-paper-raised p-3 text-sm text-ink shadow-2">
          The map tiles couldn’t load. The list still shows every location.
        </div>
      )}
    </div>
  )
}

function toGeo(points, color) {
  return {
    type: 'FeatureCollection',
    features: points.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { ...p, color: p.domain ? color(p.domain) : '', completed: !!p.completed },
    })),
  }
}

let popup
function showPopup(m, p, coords, onNavigate) {
  popup?.remove()
  const el = document.createElement('div')
  el.className = 'amanat-popup'
  el.innerHTML = `
    <p class="kind">${p.kind === 'organisation' ? 'Organisation' : p.completed ? 'Completed campaign' : 'Active campaign'}</p>
    <p class="title">${esc(p.title)}</p>
    <p class="sub">${esc(p.subtitle)}</p>
    ${p.amount ? `<p class="sub">${esc(formatAvax(Number(p.amount)))} raised</p>` : ''}
    <a href="${esc(p.href)}">Open ${p.kind === 'organisation' ? 'profile' : 'campaign'} →</a>`
  el.querySelector('a').addEventListener('click', (e) => { e.preventDefault(); onNavigate(p.href) })
  popup = new Popup({ offset: 14, maxWidth: '260px' }).setLngLat(coords).setDOMContent(el).addTo(m)
}
