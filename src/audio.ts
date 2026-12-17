/** Soft wooden-click tone with controllable pitch. */

export class MetronomeAudio {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.55
      this.master.connect(this.ctx.destination)
    }
    return this.ctx
  }

  async resume(): Promise<void> {
    const ctx = this.ensureContext()
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }
  }

  /**
   * Play a short tick.
   * @param frequencyHz fundamental of the click body
   * @param accent slightly louder for the left extreme of the swing
   */
  tick(frequencyHz: number, accent = false): void {
    const ctx = this.ensureContext()
    if (!this.master) return

    const now = ctx.currentTime
    const dur = 0.085

    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(frequencyHz, now)
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, frequencyHz * 0.55),
      now + dur,
    )

    const noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate)
    const data = noiseBuf.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
    }
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuf

    const bodyGain = ctx.createGain()
    const noiseGain = ctx.createGain()
    const peak = accent ? 0.9 : 0.62

    bodyGain.gain.setValueAtTime(0.0001, now)
    bodyGain.gain.exponentialRampToValueAtTime(peak, now + 0.004)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + dur)

    noiseGain.gain.setValueAtTime(0.0001, now)
    noiseGain.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.14, now + 0.002)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03)

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequencyHz * 1.6
    filter.Q.value = 1.2

    osc.connect(bodyGain)
    bodyGain.connect(this.master)
    noise.connect(noiseGain)
    noiseGain.connect(filter)
    filter.connect(this.master)

    osc.start(now)
    osc.stop(now + dur + 0.02)
    noise.start(now)
    noise.stop(now + 0.04)
  }

  dispose(): void {
    void this.ctx?.close()
    this.ctx = null
    this.master = null
  }
}

/** Map weight position 0 (bottom/fast) … 1 (top/slow) to BPM. */
export function bpmFromWeight(t: number): number {
  const clamped = Math.min(1, Math.max(0, t))
  // Classic metronome scale: high weight = slow
  return Math.round(40 + (208 - 40) * (1 - clamped))
}

/** Map weight position 0…1 to click pitch in Hz. Higher weight = higher pitch. */
export function pitchFromWeight(t: number): number {
  const clamped = Math.min(1, Math.max(0, t))
  // Musical range roughly G3 → E5
  return 196 * Math.pow(2, clamped * 1.75)
}

export function formatPitch(hz: number): string {
  const noteNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  const midi = Math.round(69 + 12 * Math.log2(hz / 440))
  const name = noteNames[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 1
  return `${name}${octave}`
}
