/*
 * Map tiles. OpenFreeMap: free, no account or API key, OpenStreetMap data.
 * Swap these URLs to change provider; nothing else depends on them.
 * Only tile requests go to this service; no user data is sent.
 */
export const MAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

/** Initial view: all of Pakistan. */
export const PAKISTAN_VIEW = { center: [69.4, 30.0], zoom: 4.4 }
