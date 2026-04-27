/**
 * Hyper-Twin AudioFX Subsystem
 * Uses the Web Audio API to synthesize "technical" UI sounds (no external files needed).
 */

class AudioFXManager {
  constructor() {
    this.ctx = null
    this.ringInterval = null
  }

  // Lazy init because browsers block AudioContext until user interaction
  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)()
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume()
    }
  }

  // Short, high-tech beep for chat messages
  playMessageBlip() {
    try {
      this.init()
      const osc = this.ctx.createOscillator()
      const gain = this.ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(1200, this.ctx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(1800, this.ctx.currentTime + 0.1)

      gain.gain.setValueAtTime(0, this.ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.15, this.ctx.currentTime + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15)

      osc.connect(gain)
      gain.connect(this.ctx.destination)

      osc.start()
      osc.stop(this.ctx.currentTime + 0.15)
    } catch (e) {
      console.warn('AudioFX blocked or failed:', e)
    }
  }

  // Soft sonar-like ping for when a player is nearby
  playProximityPing() {
    try {
      this.init()
      const osc = this.ctx.createOscillator()
      const gain = this.ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(800, this.ctx.currentTime)

      gain.gain.setValueAtTime(0, this.ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.2, this.ctx.currentTime + 0.05)
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.8)

      osc.connect(gain)
      gain.connect(this.ctx.destination)

      osc.start()
      osc.stop(this.ctx.currentTime + 0.8)
    } catch (e) {
      console.warn('AudioFX blocked or failed:', e)
    }
  }

  // Classic dual-tone digital ring
  _playRingBeep(freq1, freq2) {
    if (!this.ctx) return
    const dur = 1.0

    const osc1 = this.ctx.createOscillator()
    const osc2 = this.ctx.createOscillator()
    const gain = this.ctx.createGain()

    osc1.type = 'sine'
    osc2.type = 'sine'
    osc1.frequency.value = freq1
    osc2.frequency.value = freq2

    // Modulate gain for tremolo effect
    const lfo = this.ctx.createOscillator()
    lfo.type = 'square'
    lfo.frequency.value = 15 // 15Hz ringing tremble
    const lfoGain = this.ctx.createGain()
    lfoGain.gain.value = 0.5
    lfo.connect(lfoGain)
    
    // Envelope
    gain.gain.setValueAtTime(0, this.ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.1, this.ctx.currentTime + 0.05)
    gain.gain.setValueAtTime(0.1, this.ctx.currentTime + dur - 0.1)
    gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + dur)

    lfoGain.connect(gain.gain) // Apply LFO to envelope

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(this.ctx.destination)

    osc1.start()
    osc2.start()
    lfo.start()
    
    osc1.stop(this.ctx.currentTime + dur)
    osc2.stop(this.ctx.currentTime + dur)
    lfo.stop(this.ctx.currentTime + dur)
  }

  playRingtone(isIncoming = true) {
    this.stopRingtone()
    try {
      this.init()
      
      const play = () => {
        if (isIncoming) {
          // Classic European/Digital ring: 400Hz + 450Hz
          this._playRingBeep(400, 450)
        } else {
          // American ringback tone: 440Hz + 480Hz
          this._playRingBeep(440, 480)
        }
      }

      play() // Play first beep immediately
      this.ringInterval = setInterval(() => {
        if (this.ctx && this.ctx.state === 'running') {
          play()
        }
      }, 3000) // Ring every 3 seconds

    } catch (e) {
      console.warn('AudioFX ringtone blocked:', e)
    }
  }

  stopRingtone() {
    if (this.ringInterval) {
      clearInterval(this.ringInterval)
      this.ringInterval = null
    }
  }
}

export const AudioFX = new AudioFXManager()
