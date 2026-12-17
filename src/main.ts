import './style.css'
import {
  MetronomeAudio,
  bpmFromWeight,
  pitchFromWeight,
} from './audio'

const PIVOT_X = 180
const PIVOT_Y = 330
const ROD_TOP_Y = 22
const WEIGHT_MIN_Y = 48
const WEIGHT_MAX_Y = 275
const MAX_SWING_DEG = 30

type State = {
  weightT: number
  running: boolean
  side: 1 | -1
  swingDeg: number
}

const state: State = {
  weightT: 0.45,
  running: false,
  side: 1,
  swingDeg: 0,
}

const audio = new MetronomeAudio()
let rafId = 0
let lastTickAt = 0
let phase = 0
let notePlayedThisSwing = false
let dragging = false
let pointerMoved = false

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <div class="stage">
    <div class="metronome" id="metronome" role="button" tabindex="0"
      aria-pressed="false" aria-label="Metronome, tap to start or stop">
      <svg viewBox="0 0 360 350" aria-hidden="true">
        <g class="pendulum" id="pendulum">
          <line id="rod" x1="${PIVOT_X}" y1="${PIVOT_Y}" x2="${PIVOT_X}" y2="${ROD_TOP_Y}"
            stroke="#1a1a1a" stroke-width="3.5" stroke-linecap="round"/>

          <g class="weight" id="weight" tabindex="0" role="slider"
            aria-label="Tempo"
            aria-valuemin="40" aria-valuemax="208" aria-valuenow="100"
            aria-orientation="vertical">
            <circle class="weight-body" cx="${PIVOT_X}" cy="200" r="20"/>
            <circle class="weight-hole" cx="${PIVOT_X}" cy="200" r="4.5"
              fill="#f4f2ee"/>
          </g>
        </g>

        <circle cx="${PIVOT_X}" cy="${PIVOT_Y}" r="11" fill="#1a1a1a"/>
        <circle cx="${PIVOT_X}" cy="${PIVOT_Y}" r="4" fill="#f4f2ee"/>
      </svg>
    </div>
    <p class="bpm"><span id="bpmValue">100</span><span class="unit">BPM</span></p>
  </div>
`

const metronomeEl = document.querySelector<HTMLElement>('#metronome')!
const pendulumEl = document.querySelector<SVGGElement>('#pendulum')!
const weightEl = document.querySelector<SVGGElement>('#weight')!
const weightBody = document.querySelector<SVGCircleElement>('.weight-body')!
const weightHole = document.querySelector<SVGCircleElement>('.weight-hole')!
const bpmValue = document.querySelector<HTMLElement>('#bpmValue')!

function weightYFromT(t: number): number {
  // t=1 at top (slow), t=0 at bottom (fast) — along the upright rod
  return WEIGHT_MAX_Y + (WEIGHT_MIN_Y - WEIGHT_MAX_Y) * t
}

function tFromWeightY(y: number): number {
  const clamped = Math.min(WEIGHT_MAX_Y, Math.max(WEIGHT_MIN_Y, y))
  return (WEIGHT_MAX_Y - clamped) / (WEIGHT_MAX_Y - WEIGHT_MIN_Y)
}

function placeWeight(t: number): void {
  state.weightT = Math.min(1, Math.max(0, t))
  const y = weightYFromT(state.weightT)
  weightBody.setAttribute('cy', String(y))
  weightHole.setAttribute('cy', String(y))

  const bpm = bpmFromWeight(state.weightT)
  bpmValue.textContent = String(bpm)
  weightEl.setAttribute('aria-valuenow', String(bpm))
  weightEl.setAttribute('aria-valuetext', `${bpm} beats per minute`)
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

function onWeightPointerDown(e: PointerEvent): void {
  e.preventDefault()
  e.stopPropagation()
  dragging = true
  pointerMoved = false
  weightEl.classList.add('dragging')
  weightEl.setPointerCapture(e.pointerId)
  placeWeight(tFromWeightY(clientToSvgY(e.clientY)))
}

function onWeightPointerMove(e: PointerEvent): void {
  if (!dragging) return
  pointerMoved = true
  placeWeight(tFromWeightY(clientToSvgY(e.clientY)))
}

function onWeightPointerUp(e: PointerEvent): void {
  if (!dragging) return
  dragging = false
  weightEl.classList.remove('dragging')
  try {
    weightEl.releasePointerCapture(e.pointerId)
  } catch {
    /* already released */
  }
  // Prevent the release after a drag from also toggling start/stop
  if (pointerMoved) {
    e.stopPropagation()
  }
  pointerMoved = false
}

weightEl.addEventListener('pointerdown', onWeightPointerDown)
weightEl.addEventListener('pointermove', onWeightPointerMove)
weightEl.addEventListener('pointerup', onWeightPointerUp)
weightEl.addEventListener('pointercancel', onWeightPointerUp)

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
  notePlayedThisSwing = false
  lastTickAt = performance.now()
  metronomeEl.setAttribute('aria-pressed', 'true')
  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(loop)
}

function stop(): void {
  state.running = false
  metronomeEl.setAttribute('aria-pressed', 'false')
  cancelAnimationFrame(rafId)
  const startDeg = state.swingDeg
  const t0 = performance.now()
  const settle = (now: number) => {
    const u = Math.min(1, (now - t0) / 360)
    const eased = 1 - Math.pow(1 - u, 3)
    setSwing(startDeg * (1 - eased))
    if (u < 1 && !state.running) {
      rafId = requestAnimationFrame(settle)
    }
  }
  rafId = requestAnimationFrame(settle)
}

function toggle(): void {
  if (state.running) stop()
  else void start()
}

metronomeEl.addEventListener('pointerup', (e: PointerEvent) => {
  if (dragging || pointerMoved) {
    pointerMoved = false
    return
  }
  if (e.button !== 0 && e.pointerType === 'mouse') return
  toggle()
})

metronomeEl.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    toggle()
  }
})

function loop(now: number): void {
  if (!state.running) return

  const bpm = bpmFromWeight(state.weightT)
  // One beat = extreme → 12 o'clock → opposite extreme
  const beatMs = 60_000 / bpm
  const elapsed = now - lastTickAt
  const u = Math.min(1, elapsed / beatMs)
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * u)
  // u=0 extreme, u=0.5 upright (12 o'clock), u=1 opposite extreme
  const angle = state.side * MAX_SWING_DEG * (1 - 2 * eased)
  setSwing(angle)

  if (!notePlayedThisSwing && u >= 0.5) {
    notePlayedThisSwing = true
    phase += 1
    flashWeight()
    audio.tick(pitchFromWeight(state.weightT), phase % 2 === 0)
  }

  if (u >= 1) {
    lastTickAt = now
    state.side = (state.side * -1) as 1 | -1
    notePlayedThisSwing = false
  }

  rafId = requestAnimationFrame(loop)
}

let flashTimer = 0

function flashWeight(): void {
  weightEl.classList.remove('sounding')
  // Force restart so rapid beats still retrigger the color
  void weightEl.getBoundingClientRect()
  weightEl.classList.add('sounding')
  window.clearTimeout(flashTimer)
  flashTimer = window.setTimeout(() => {
    weightEl.classList.remove('sounding')
  }, 220)
}

placeWeight(state.weightT)
setSwing(0)

window.addEventListener('beforeunload', () => {
  audio.dispose()
})
