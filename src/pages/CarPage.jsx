import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import t from '../content/en'
import { cars, findCar } from '../content/cars'
import { useStore } from '../store'
import CarControls from '../components/CarControls'
import useTitle from '../components/useTitle'

export default function CarPage() {
  const { slug } = useParams()
  const car = findCar(slug)
  const showCar = useStore((s) => s.showCar)
  const { status, open, phase, selected, select } = useStore()
  const part = phase === 'open' && car?.parts[selected]
  useTitle(car ? car.name : t.notFound.title)

  // Going back to the showroom should show the car just visited.
  useEffect(() => {
    if (car) showCar(cars.indexOf(car))
  }, [car, showCar])

  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && useStore.getState().selected && select(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select])

  const showPart = (id) => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    select(id)
  }

  if (!car) {
    return (
      <section className="page">
        <h1>{t.car.notFound}</h1>
        <Link className="button" to="/">{t.car.back}</Link>
      </section>
    )
  }

  return (
    <>
      <section className="hero hero-car" data-open={open} data-part={Boolean(part)}>
        <div className="car-title">
          <h1>{car.name}</h1>
          <p className="type">{car.type}</p>
        </div>
        <div className="part-card" aria-live="polite">
          {part && (
            <>
              <h2>{part.label}</h2>
              <p>{part.description}</p>
              <button type="button" className="quiet" onClick={() => select(null)}>{t.car.closePart}</button>
            </>
          )}
        </div>
        <CarControls />
      </section>
      <div className="sheet">
        <section aria-labelledby="specs">
          <h2 id="specs">{t.car.specs}</h2>
          <p className="note">{t.car.sample}</p>
          <dl className="specs">
            <div><dt>{t.car.paint}</dt><dd>{car.paint.name}</dd></div>
            {car.specs.map((spec) => (
              <div key={spec.label}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="parts">
          <h2 id="parts">{t.car.parts}</h2>
          {status === 'ready' && <p className="note">{t.car.partsHint}</p>}
          <dl className="parts">
            {Object.entries(car.parts).map(([id, part]) => (
              <div key={id}>
                <dt>{status === 'ready' ? <button type="button" className="text" onClick={() => showPart(id)}>{part.label}</button> : part.label}</dt>
                <dd>{part.description}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  )
}
