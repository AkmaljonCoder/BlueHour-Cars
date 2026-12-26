import { Link } from 'react-router'
import t from '../content/en'
import useTitle from '../components/useTitle'

export default function NotFound() {
  useTitle(t.notFound.title)
  return (
    <section className="page">
      <h1>{t.notFound.title}</h1>
      <Link className="button" to="/">{t.car.back}</Link>
    </section>
  )
}
