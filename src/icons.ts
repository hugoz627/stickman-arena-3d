const paths: Record<string, string> = {
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0110 0v3m-5 4v3"/>',
  bolt: '<path d="M14 2 3 14h8l-1 8 11-13h-8z"/>',
  swords: '<path d="m3 3 4 1 13 15-1 1L4 7ZM14 19l5-5M16 8l3-4 3-1-1 4-3 3M9 14l-6 6 1 1 6-6m-6-2 7 7"/>',
  group:
    '<circle cx="12" cy="7" r="3"/><path d="M6 21v-3a6 6 0 0112 0v3M5 6a3 3 0 000 6m14-6a3 3 0 010 6M1 20v-2q0-3 3-4m19 6v-2q0-3-3-4"/>',
  fire: '<path d="M12 22C2 21 1 12 8 7v5q6-5 4-10c12 8 11 19 0 20Zm0 0q-5-2 1-9 5 7-1 9Z"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zm13 0 6 6m-6 0 6-6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9 9q0-3 3-3t3 3c0 3-3 2-3 5m0 3v.2"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
  grid: '<path d="M3 9h7V3H3Zm11 0h7V3h-7ZM3 21h7v-7H3Zm11 0h7v-7h-7Z"/>',
  arena: '<path d="M2 5q10 3 20 0M4 10h16M8 6 6 21m10-15 2 15M12 6v4M4 21h5m6 0h5"/>',
  close: '<path d="m5 5 14 14m-14 0L19 5"/>',
  play: '<path fill="currentColor" d="m6 3 14 9-14 9z"/>',
  restart: '<path d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>',
  user: '<circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 1 1 16 0"/>',
  shield: '<path d="m12 2 9 4-1 9-8 7-8-7-1-9Z"/>',
}
export const icon = (key: string) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  paths[key] +
  '</svg>'
