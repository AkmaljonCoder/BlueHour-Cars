import t from '../content/en'
import { useStore } from '../store'

export default function CarControls() {
  const { status, open, phase, paused, rotating, sound, toggleSound, toggleOpen, togglePaused, toggleRotating, resetCamera } = useStore()
  if (status !== 'ready') return null
  const canPause = paused || rotating || phase !== 'closed'
  return (
    <div className="controls" role="group" aria-label={t.car.controls.label}>
      <button type="button" className="quiet" aria-pressed={rotating} onClick={toggleRotating}>{t.car.controls.rotate}</button>
      <button type="button" className="quiet" disabled={!canPause} onClick={togglePaused}>
        {paused ? t.car.controls.resume : t.car.controls.pause}
      </button>
      <button type="button" className="quiet" onClick={resetCamera}>{t.car.controls.reset}</button>
      <button type="button" className="quiet" role="switch" aria-checked={sound} aria-label={t.car.controls.sound} onClick={toggleSound}>
        {t.car.controls.sound} {sound ? t.car.controls.on : t.car.controls.off}
      </button>
      <button type="button" className="main" onClick={toggleOpen}>
        {open ? t.car.controls.reassemble : t.car.controls.explode}
      </button>
    </div>
  )
}
