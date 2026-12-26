// Plays the car page's sounds in step with the exploded-view timeline.
// Nothing is created or played before the visitor's first click.
import sounds from './content/sounds'
import { useStore } from './store'
import { live } from './three/live'
import { CLOSE_SPEED, DURATION } from './three/motion'

const FADE = 0.09 // seconds; short enough to feel instant, long enough not to click
const DRIFT = 0.3 // seconds a clip may be out of step before it is corrected

let context = null
let master = null
let ambient = null
let effect = null // the one effect playing: { name, source, gain, startedAt, offset }
let request = 0 // changes whenever a newer effect replaces an older request
let onCarPage = false
let calm = false // reduced motion: no flight, so no flight sounds
let running = false
let sleepTimer = 0
let driftTimer = 0
const files = new Map()
const buffers = new Map()

const fetchFile = (name) => {
  if (!files.has(name)) {
    const { src } = sounds[name]
    files.set(name, fetch(src).then((r) => {
      if (!r.ok || (r.headers.get('content-type') || '').includes('text/html')) throw new Error(`${src} not found`)
      return r.arrayBuffer()
    }))
    files.get(name).catch(() => files.delete(name)) // try again next time
  }
  return files.get(name)
}

const load = (name) => {
  if (!buffers.has(name)) {
    const buffer = fetchFile(name)
      .then((data) => context.decodeAudioData(data.slice(0)))
      .then((decoded) => (name === 'ambient' ? seamless(decoded) : decoded))
    buffers.set(name, buffer)
    buffer.catch((error) => {
      buffers.delete(name)
      console.warn(`Sound unavailable: ${error.message}`)
    })
  }
  return buffers.get(name)
}

// Trims the quiet ends and blends the end into the beginning, so the loop has no gap.
function seamless(input) {
  const { trim, blend } = sounds.ambient
  const rate = input.sampleRate
  const from = Math.floor(trim * rate)
  const overlap = Math.floor(blend * rate)
  const length = input.length - 2 * from - overlap
  if (length <= overlap) return input
  const output = context.createBuffer(input.numberOfChannels, length, rate)
  for (let c = 0; c < input.numberOfChannels; c++) {
    const a = input.getChannelData(c)
    const b = output.getChannelData(c)
    for (let i = 0; i < length; i++) {
      b[i] = a[from + i]
      if (i < overlap) {
        const u = (i / overlap) * (Math.PI / 2)
        b[i] = a[from + i] * Math.sin(u) + a[from + length + i] * Math.cos(u)
      }
    }
  }
  return output
}

const ramp = (param, value, seconds) => {
  const now = context.currentTime
  param.cancelScheduledValues(now)
  param.setValueAtTime(param.value, now)
  param.linearRampToValueAtTime(value, now + seconds)
}

function stopEffect() {
  request++
  clearInterval(driftTimer)
  if (!effect) return
  const { source, gain } = effect
  effect = null
  ramp(gain.gain, 0, FADE)
  source.stop(context.currentTime + FADE + 0.02)
}

// Where the clip should be now, in seconds. Negative: it has not started yet.
const clipPosition = (name) => (name === 'explode' ? live.time : (DURATION - live.time) / CLOSE_SPEED) - sounds[name].cue

async function playEffect(name) {
  stopEffect()
  if (!context || !running || calm) return
  const mine = request
  const buffer = await load(name).catch(() => null)
  if (!buffer || mine !== request || !running) return
  const position = clipPosition(name)
  if (position >= buffer.duration) return

  const source = new AudioBufferSourceNode(context, { buffer })
  const gain = new GainNode(context, { gain: 0 })
  source.connect(gain).connect(master)
  const offset = Math.max(position, 0)
  const startedAt = context.currentTime + Math.max(-position, 0)
  gain.gain.setValueAtTime(0, startedAt)
  gain.gain.linearRampToValueAtTime(sounds[name].volume, startedAt + (offset ? FADE : 0.005))
  source.start(startedAt, offset)
  effect = { name, source, gain, startedAt, offset }
  source.onended = () => { if (effect?.source === source) effect = null }

  // On a slow device the animation can fall behind; bring the clip back in step.
  driftTimer = setInterval(() => {
    const { phase, paused } = useStore.getState()
    if (!effect || phase !== 'moving') return clearInterval(driftTimer)
    if (paused || !running) return
    const playing = effect.offset + context.currentTime - effect.startedAt
    if (Math.abs(playing - clipPosition(name)) > DRIFT) playEffect(name)
  }, 400)
}

async function startAmbient() {
  if (ambient) return
  ambient = 'loading'
  const buffer = await load('ambient').catch(() => null)
  if (!buffer) {
    ambient = null
    return
  }
  ambient = new AudioBufferSourceNode(context, { buffer, loop: true })
  const gain = new GainNode(context, { gain: 0 })
  ambient.connect(gain).connect(master)
  ambient.start()
  ramp(gain.gain, sounds.ambient.volume, 2.5)
}

// Pausing stops the audio clock itself, so every sound continues from exactly the same place.
function update() {
  if (!context) return
  const { sound, paused, phase, open } = useStore.getState()
  const next = sound && onCarPage && !paused && !document.hidden
  if (next === running) return
  running = next
  clearTimeout(sleepTimer)
  if (!running) {
    ramp(master.gain, 0, FADE)
    // Pausing keeps the clip for later. Leaving or muting ends it.
    if (!sound || !onCarPage) stopEffect()
    sleepTimer = setTimeout(() => context.suspend(), FADE * 1000 + 40)
    return
  }
  context.resume()
  ramp(master.gain, 1, FADE)
  startAmbient()
  if (phase === 'moving' && !effect) playEffect(open ? 'explode' : 'reassemble')
}

function onClick() {
  if (!context) {
    if (!useStore.getState().sound || !window.AudioContext) return
    context = new AudioContext()
    master = new GainNode(context, { gain: 0 })
    master.connect(context.destination)
  }
  // Also wakes audio that the browser or phone has interrupted.
  if (running && context.state !== 'running') context.resume()
  update()
}

export function setSoundPage(isCarPage, reducedMotion) {
  onCarPage = isCarPage
  calm = reducedMotion
  update()
  // Have the short clips ready, so the first one starts on time.
  if (isCarPage && useStore.getState().sound && !calm) {
    for (const name of ['explode', 'reassemble']) fetchFile(name).catch(() => {})
  }
}

export function initSound() {
  const unsubscribe = useStore.subscribe((state, previous) => {
    if (state.sound && !previous.sound) onClick() // the switch itself is the click
    else update()
    if (state.open !== previous.open && onCarPage) playEffect(state.open ? 'explode' : 'reassemble')
  })
  // Capture phase: audio is ready before the clicked button does its work.
  document.addEventListener('click', onClick, true)
  document.addEventListener('visibilitychange', update)
  return () => {
    unsubscribe()
    document.removeEventListener('click', onClick, true)
    document.removeEventListener('visibilitychange', update)
  }
}
