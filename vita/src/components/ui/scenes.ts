export interface Scene {
  id: string
  sky: [string, string, string]
  ridges: [string, string, string]
  mist: string
  accent: string
  accent2: string
  forceDark?: boolean
  stars?: boolean
  glow?: { x: number; y: number; color: string }
}

export const SCENES: Record<string, Scene> = {
  welcome: { id: 'welcome', sky: ['#27344f', '#8a7a8c', '#f0c3a0'], ridges: ['#59607a', '#363e57', '#1b2136'], mist: '#ffe5cf', accent: '#a8f27f', accent2: '#ffe7b0', glow: { x: 0.5, y: 0.3, color: '#fff2d8' } },
  steps: { id: 'steps', sky: ['#1f4570', '#4b7ba3', '#a9c9dc'], ridges: ['#5f8aa3', '#3b6178', '#243f52'], mist: '#e3f1ff', accent: '#a6f07f', accent2: '#5fd0ff' },
  burn: { id: 'burn', sky: ['#ec9a82', '#f3bba1', '#f7d9bf'], ridges: ['#a8788a', '#7d5776', '#4d3a5c'], mist: '#fff0e4', accent: '#ff6a3d', accent2: '#ffb347', glow: { x: 0.5, y: 0.34, color: '#fff0c4' } },
  food: { id: 'food', sky: ['#1d5766', '#3f8a8c', '#8fc4b5'], ridges: ['#4c8a8a', '#2f6670', '#1d4452'], mist: '#e1fff2', accent: '#5fe3a1', accent2: '#b6ff8a' },
  water: { id: 'water', sky: ['#34559c', '#6f8fd0', '#b4cdf2'], ridges: ['#6580b3', '#46629a', '#2d4577'], mist: '#eaf4ff', accent: '#5cc8ff', accent2: '#9be7ff' },
  supps: { id: 'supps', sky: ['#7d7bd0', '#b3a7de', '#e0d2ea'], ridges: ['#9288b8', '#6c6597', '#463f73'], mist: '#fbf2ff', accent: '#a58bff', accent2: '#e0b7ff' },
  sleep: { id: 'sleep', sky: ['#0a0c28', '#241e5c', '#4a3b87'], ridges: ['#3d3478', '#2a2360', '#17143f'], mist: '#a8a0e8', accent: '#a493ff', accent2: '#d9b8ff', forceDark: true, stars: true, glow: { x: 0.5, y: 0.2, color: '#c8c0ff' } },
  activity: { id: 'activity', sky: ['#9bb0cc', '#c5cfd4', '#d9dbc9'], ridges: ['#7b9a82', '#55765f', '#34503f'], mist: '#ffffff', accent: '#7ee081', accent2: '#e8f56b' },
  body: { id: 'body', sky: ['#3a6a9a', '#7fa1bf', '#e8c6a0'], ridges: ['#738aa6', '#506683', '#33445f'], mist: '#fff3e2', accent: '#6fd0ff', accent2: '#ff9bb0' },
  profile: { id: 'profile', sky: ['#cfae86', '#e6d0b0', '#f1e6cf'], ridges: ['#97a58b', '#6c8070', '#455a52'], mist: '#fffaf0', accent: '#ffd24a', accent2: '#ffb347' },
}

export function sceneFor(path: string): Scene {
  if (path.startsWith('/burn')) return SCENES.burn
  if (path.startsWith('/food')) return SCENES.food
  if (path.startsWith('/water')) return SCENES.water
  if (path.startsWith('/supplements')) return SCENES.supps
  if (path.startsWith('/sleep')) return SCENES.sleep
  if (path.startsWith('/activity')) return SCENES.activity
  if (path.startsWith('/body')) return SCENES.body
  if (path.startsWith('/profile') || path.startsWith('/settings') || path.startsWith('/achievements') || path.startsWith('/about')) return SCENES.profile
  if (path.startsWith('/welcome')) return SCENES.welcome
  return SCENES.steps
}
