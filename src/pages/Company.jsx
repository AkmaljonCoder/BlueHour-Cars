import t from '../content/en'
import useTitle from '../components/useTitle'

export default function Company() {
  useTitle(t.company.title)
  return (
    <section className="page">
      <h1>{t.company.title}</h1>
      {t.company.body.map((text) => <p key={text}>{text}</p>)}
    </section>
  )
}
