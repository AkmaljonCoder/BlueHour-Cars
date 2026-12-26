// To replace a sound, put the new file in public/audio and update its entry here.
// volume: 1 = as recorded.
// cue:    seconds after the movement starts before the clip begins, so that its loudest
//         moment lands on the parts lifting off or locking into place.
export default {
  explode: { src: '/audio/car-explosion.mp3', volume: 0.95, cue: 0.55 },
  reassemble: { src: '/audio/car-reassemble.mp3', volume: 0.7, cue: 0.6 },
  // The start and end of the ambient clip are trimmed and blended, so any file loops smoothly.
  ambient: { src: '/audio/car-ambient.mp3', volume: 4.5, trim: 0.5, blend: 2 },
}
