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
   * Play a held note (fires at 12 o'clock).
   * @param frequencyHz fundamental pitch
   * @param accent slightly louder every other beat
   */
  tick(frequencyHz: number, accent = false): void {
    const ctx = this.ensureContext()
    if (!this.master) return

    const now = ctx.currentTime
    const attack = 0.012
    const hold = 0.18
    const release = 0.16
    const dur = attack + hold + release
    const peak = accent ? 0.72 : 0.52

    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(frequencyHz, now)

    const partial = ctx.createOscillator()
    partial.type = 'sine'
    partial.frequency.setValueAtTime(frequencyHz * 2, now)

    const bodyGain = ctx.createGain()
    const partialGain = ctx.createGain()

    bodyGain.gain.setValueAtTime(0.0001, now)
    bodyGain.gain.exponentialRampToValueAtTime(peak, now + attack)
    bodyGain.gain.setValueAtTime(peak, now + attack + hold)
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + dur)

    partialGain.gain.setValueAtTime(0.0001, now)
    partialGain.gain.exponentialRampToValueAtTime(peak * 0.22, now + attack)
    partialGain.gain.setValueAtTime(peak * 0.18, now + attack + hold)
    partialGain.gain.exponentialRampToValueAtTime(0.0001, now + dur)

    osc.connect(bodyGain)
    bodyGain.connect(this.master)
    partial.connect(partialGain)
    partialGain.connect(this.master)

    osc.start(now)
    osc.stop(now + dur + 0.02)
    partial.start(now)
    partial.stop(now + dur + 0.02)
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
