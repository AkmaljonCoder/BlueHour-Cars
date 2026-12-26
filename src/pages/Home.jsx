import { Link } from 'react-router'
import t from '../content/en'
import news from '../content/news'
import { cars } from '../content/cars'
import { useStore } from '../store'
import useTitle from '../components/useTitle'

export default function Home() {
  useTitle()
  const car = cars[useStore((s) => s.carIndex)]
  const stepCar = useStore((s) => s.stepCar)

  return (
    <>
      <section className="hero">
        <div>
          <h1>{car.shortName}</h1>
          <p className="type">{car.type}</p>
        </div>
        <div className="hero-actions">
          {cars.length > 1 && (
            <>
              <button type="button" className="quiet" onClick={() => stepCar(-1)}>{t.home.previous}</button>
              <button type="button" className="quiet" onClick={() => stepCar(1)}>{t.home.next}</button>
            </>
          )}
          <Link className="button" to={`/cars/${car.slug}`}>{t.home.explore}</Link>
        </div>
      </section>
      {news.length > 0 && (
        <section className="sheet latest">
          <h2>{t.home.latest}</h2>
          <ul>
            {news.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.title}</a> <time dateTime={item.date}>{item.date}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
