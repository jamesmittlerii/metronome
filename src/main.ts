import './style.css'
import {
  MetronomeAudio,
  bpmFromWeight,
  pitchFromWeight,
  formatPitch,
} from './audio'

const WEIGHT_MIN_Y = 118
const WEIGHT_MAX_Y = 268
const PIVOT_X = 160
const PIVOT_Y = 86
const MAX_SWING_DEG = 28

type State = {
  weightT: number
  running: boolean
  muted: boolean
  side: 1 | -1
  swingDeg: number
}

const state: State = {
  weightT: 0.45,
  running: false,
  muted: false,
  side: 1,
  swingDeg: 0,
}

const audio = new MetronomeAudio()
let rafId = 0
let lastTickAt = 0
let phase = 0
let dragging = false

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <div class="stage">
    <header class="brand">
      <h1>Metronome</h1>
      <p>Slide the brass weight to set tempo. Pitch follows the weight’s height.</p>
    </header>

    <div class="metronome" id="metronome" aria-label="Mechanical metronome">
      <svg viewBox="0 0 320 440" role="img" aria-labelledby="metroTitle">
        <title id="metroTitle">Mechanical metronome</title>
        <defs>
          <linearGradient id="woodFace" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#7a4a28"/>
            <stop offset="35%" stop-color="#5a3420"/>
            <stop offset="70%" stop-color="#3e2314"/>
            <stop offset="100%" stop-color="#2a1810"/>
          </linearGradient>
          <linearGradient id="woodSide" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#1a100a"/>
            <stop offset="50%" stop-color="#4a2c18"/>
            <stop offset="100%" stop-color="#1a100a"/>
          </linearGradient>
          <linearGradient id="brassGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f0d78c"/>
            <stop offset="45%" stop-color="#c9a46a"/>
            <stop offset="100%" stop-color="#8a6a2e"/>
          </linearGradient>
          <linearGradient id="feltGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2d6b50"/>
            <stop offset="100%" stop-color="#16382a"/>
          </linearGradient>
          <linearGradient id="dialGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f4ead8"/>
            <stop offset="100%" stop-color="#dccdb3"/>
          </linearGradient>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <!-- Base pyramid body -->
        <path d="M78 390 L160 52 L242 390 Z" fill="url(#woodFace)" stroke="#1a100a" stroke-width="2"/>
        <path d="M78 390 L160 52 L92 398 Z" fill="url(#woodSide)" opacity="0.55"/>
        <path d="M242 390 L160 52 L228 398 Z" fill="#1a100a" opacity="0.28"/>

        <!-- Inner recess -->
        <path d="M108 360 L160 92 L212 360 Z" fill="#1a100a" opacity="0.55"/>
        <path d="M118 348 L160 112 L202 348 Z" fill="#0d0907" opacity="0.7"/>

        <!-- Scale marks aligned to bpmFromWeight (40 top → 208 bottom) -->
        <g id="scale" fill="#c9a46a" opacity="0.55" font-family="IBM Plex Sans, sans-serif" font-size="9">
          <text x="132" y="122" text-anchor="end">40</text>
          <text x="128" y="140" text-anchor="end">60</text>
          <text x="126" y="165" text-anchor="end">88</text>
          <text x="126" y="193" text-anchor="end">120</text>
          <text x="128" y="236" text-anchor="end">168</text>
          <text x="128" y="272" text-anchor="end">208</text>
          <line x1="138" y1="118" x2="148" y2="118" stroke="#c9a46a" stroke-width="1"/>
          <line x1="136" y1="136" x2="148" y2="136" stroke="#c9a46a" stroke-width="1"/>
          <line x1="134" y1="161" x2="148" y2="161" stroke="#c9a46a" stroke-width="1"/>
          <line x1="134" y1="189" x2="148" y2="189" stroke="#c9a46a" stroke-width="1"/>
          <line x1="136" y1="232" x2="148" y2="232" stroke="#c9a46a" stroke-width="1"/>
          <line x1="136" y1="268" x2="148" y2="268" stroke="#c9a46a" stroke-width="1"/>
        </g>

        <!-- Felt pad / strike plate -->
        <ellipse cx="160" cy="372" rx="38" ry="10" fill="url(#feltGrad)" opacity="0.9"/>

        <!-- Pendulum group -->
        <g class="pendulum" id="pendulum">
          <line x1="${PIVOT_X}" y1="${PIVOT_Y}" x2="${PIVOT_X}" y2="340"
            stroke="url(#brassGrad)" stroke-width="5" stroke-linecap="round"/>
          <line x1="${PIVOT_X}" y1="${PIVOT_Y}" x2="${PIVOT_X}" y2="340"
            stroke="#f0d78c" stroke-width="1.2" stroke-linecap="round" opacity="0.35"/>

          <!-- Draggable weight -->
          <g class="weight" id="weight" tabindex="0" role="slider"
            aria-label="Tempo and pitch weight"
            aria-valuemin="40" aria-valuemax="208" aria-valuenow="100"
            aria-orientation="vertical">
            <rect class="weight-body" x="142" y="200" width="36" height="28" rx="4"
              fill="url(#brassGrad)" filter="url(#softShadow)"/>
            <rect class="weight-shine" x="146" y="204" width="28" height="8" rx="2" fill="#f0d78c" opacity="0.35"/>
            <circle class="weight-ring" cx="160" cy="214" r="5.5" fill="#2a1810"
              stroke="#f0d78c" stroke-width="1.5"/>
            <circle class="weight-dot" cx="160" cy="214" r="2" fill="#c9a46a"/>
          </g>

          <!-- Tip bob -->
          <circle cx="160" cy="344" r="9" fill="url(#brassGrad)" filter="url(#softShadow)"/>
          <circle cx="160" cy="342" r="3" fill="#f0d78c" opacity="0.45"/>
        </g>

        <!-- Pivot hardware -->
        <circle cx="${PIVOT_X}" cy="${PIVOT_Y}" r="11" fill="url(#brassGrad)" stroke="#8a6a2e" stroke-width="1.5"/>
        <circle cx="${PIVOT_X}" cy="${PIVOT_Y}" r="4" fill="#2a1810"/>

        <!-- Top cap -->
        <path d="M148 52 L160 34 L172 52 Z" fill="url(#brassGrad)" stroke="#8a6a2e" stroke-width="1"/>

        <!-- Base plinth -->
        <rect x="58" y="388" width="204" height="28" rx="4" fill="url(#woodFace)" stroke="#1a100a" stroke-width="1.5"/>
        <rect x="68" y="396" width="184" height="8" rx="2" fill="#1a100a" opacity="0.35"/>

        <!-- Tempo dial badge -->
        <g transform="translate(160 410)">
          <ellipse rx="42" ry="14" fill="url(#dialGrad)" stroke="#8a6a2e" stroke-width="1"/>
          <text id="dialBpm" text-anchor="middle" y="4" font-family="Bodoni Moda, serif"
            font-size="12" fill="#2a1810" font-weight="700">100</text>
        </g>
      </svg>
    </div>

    <div class="readout">
      <div class="stat">
        <span class="label">Tempo</span>
        <span class="value"><span id="bpmValue">100</span><span class="unit">BPM</span></span>
      </div>
      <div class="stat">
        <span class="label">Pitch</span>
        <span class="value"><span id="pitchValue">A4</span><span class="unit" id="hzValue">440 Hz</span></span>
      </div>
    </div>

    <div class="controls">
      <button type="button" class="btn primary" id="toggleBtn" aria-pressed="false">Start</button>
      <button type="button" class="btn" id="muteBtn" aria-pressed="false">Mute</button>
    </div>

    <p class="hint">Drag the weight, or use ↑ / ↓ when it is focused. Higher = slower, brighter tone.</p>
  </div>
`

const metronomeEl = document.querySelector<HTMLElement>('#metronome')!
const pendulumEl = document.querySelector<SVGGElement>('#pendulum')!
const weightEl = document.querySelector<SVGGElement>('#weight')!
const weightBody = document.querySelector<SVGRectElement>('.weight-body')!
const weightShine = document.querySelector<SVGRectElement>('.weight-shine')!
const weightRing = document.querySelector<SVGCircleElement>('.weight-ring')!
const weightDot = document.querySelector<SVGCircleElement>('.weight-dot')!
const bpmValue = document.querySelector<HTMLElement>('#bpmValue')!
const pitchValue = document.querySelector<HTMLElement>('#pitchValue')!
const hzValue = document.querySelector<HTMLElement>('#hzValue')!
const dialBpm = document.querySelector<SVGTextElement>('#dialBpm')!
const toggleBtn = document.querySelector<HTMLButtonElement>('#toggleBtn')!
const muteBtn = document.querySelector<HTMLButtonElement>('#muteBtn')!

function weightYFromT(t: number): number {
  return WEIGHT_MAX_Y + (WEIGHT_MIN_Y - WEIGHT_MAX_Y) * t
}

function tFromWeightY(y: number): number {
  const clamped = Math.min(WEIGHT_MAX_Y, Math.max(WEIGHT_MIN_Y, y))
  return (WEIGHT_MAX_Y - clamped) / (WEIGHT_MAX_Y - WEIGHT_MIN_Y)
}

function placeWeight(t: number): void {
  state.weightT = Math.min(1, Math.max(0, t))
  const y = weightYFromT(state.weightT)
  weightBody.setAttribute('y', String(y - 14))
  weightShine.setAttribute('y', String(y - 10))
  weightRing.setAttribute('cy', String(y))
  weightDot.setAttribute('cy', String(y))

  const bpm = bpmFromWeight(state.weightT)
  const hz = pitchFromWeight(state.weightT)
  bpmValue.textContent = String(bpm)
  dialBpm.textContent = String(bpm)
  pitchValue.textContent = formatPitch(hz)
  hzValue.textContent = `${Math.round(hz)} Hz`
  weightEl.setAttribute('aria-valuenow', String(bpm))
  weightEl.setAttribute(
    'aria-valuetext',
    `${bpm} beats per minute, pitch ${formatPitch(hz)}`,
  )
}

function setSwing(deg: number): void {
  state.swingDeg = deg
  pendulumEl.setAttribute(
    'transform',
    `rotate(${deg.toFixed(3)} ${PIVOT_X} ${PIVOT_Y})`,
  )
}

function clientToSvgY(clientY: number): number {
  const svg = metronomeEl.querySelector('svg')!
  const pt = svg.createSVGPoint()
  pt.x = 0
  pt.y = clientY
  const ctm = svg.getScreenCTM()
  if (!ctm) return weightYFromT(state.weightT)
  return pt.matrixTransform(ctm.inverse()).y
}

function onPointerDown(e: PointerEvent): void {
  e.preventDefault()
  dragging = true
  weightEl.classList.add('dragging')
  weightEl.setPointerCapture(e.pointerId)
  placeWeight(tFromWeightY(clientToSvgY(e.clientY)))
}

function onPointerMove(e: PointerEvent): void {
  if (!dragging) return
  placeWeight(tFromWeightY(clientToSvgY(e.clientY)))
}

function onPointerUp(e: PointerEvent): void {
  if (!dragging) return
  dragging = false
  weightEl.classList.remove('dragging')
  try {
    weightEl.releasePointerCapture(e.pointerId)
  } catch {
    /* already released */
  }
}

weightEl.addEventListener('pointerdown', onPointerDown)
weightEl.addEventListener('pointermove', onPointerMove)
weightEl.addEventListener('pointerup', onPointerUp)
weightEl.addEventListener('pointercancel', onPointerUp)

weightEl.addEventListener('keydown', (e: KeyboardEvent) => {
  const step = e.shiftKey ? 0.08 : 0.03
  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
    e.preventDefault()
    placeWeight(state.weightT + step)
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
    e.preventDefault()
    placeWeight(state.weightT - step)
  } else if (e.key === 'Home') {
    e.preventDefault()
    placeWeight(1)
  } else if (e.key === 'End') {
    e.preventDefault()
    placeWeight(0)
  }
})

async function start(): Promise<void> {
  await audio.resume()
  state.running = true
  state.side = 1
  phase = 0
  lastTickAt = performance.now()
  toggleBtn.textContent = 'Stop'
  toggleBtn.classList.add('running')
  toggleBtn.setAttribute('aria-pressed', 'true')
  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(loop)
}

function stop(): void {
  state.running = false
  toggleBtn.textContent = 'Start'
  toggleBtn.classList.remove('running')
  toggleBtn.setAttribute('aria-pressed', 'false')
  cancelAnimationFrame(rafId)
  const startDeg = state.swingDeg
  const t0 = performance.now()
  const settle = (now: number) => {
    const u = Math.min(1, (now - t0) / 420)
    const eased = 1 - Math.pow(1 - u, 3)
    setSwing(startDeg * (1 - eased))
    if (u < 1 && !state.running) {
      rafId = requestAnimationFrame(settle)
    }
  }
  rafId = requestAnimationFrame(settle)
}

toggleBtn.addEventListener('click', () => {
  if (state.running) stop()
  else void start()
})

muteBtn.addEventListener('click', () => {
  state.muted = !state.muted
  muteBtn.textContent = state.muted ? 'Unmute' : 'Mute'
  muteBtn.setAttribute('aria-pressed', String(state.muted))
})

function loop(now: number): void {
  if (!state.running) return

  const bpm = bpmFromWeight(state.weightT)
  const beatMs = 60_000 / bpm
  // One full left-right cycle is two beats (tick each extreme)
  const halfPeriod = beatMs
  const elapsed = now - lastTickAt

  // Smooth pendulum: cosine ease between extremes
  const u = Math.min(1, elapsed / halfPeriod)
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * u)
  const angle = state.side * MAX_SWING_DEG * (1 - 2 * eased)
  setSwing(angle)

  if (u >= 1) {
    lastTickAt = now
    state.side = (state.side * -1) as 1 | -1
    phase += 1

    if (!state.muted) {
      const hz = pitchFromWeight(state.weightT)
      audio.tick(hz, phase % 2 === 0)
    }
    metronomeEl.classList.remove('tick-flash')
    void metronomeEl.offsetWidth
    metronomeEl.classList.add('tick-flash')
  }

  rafId = requestAnimationFrame(loop)
}

placeWeight(state.weightT)
setSwing(0)

window.addEventListener('beforeunload', () => {
  audio.dispose()
})
