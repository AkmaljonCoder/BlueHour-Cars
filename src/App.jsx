import { useEffect, useRef } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useMatch } from 'react-router'
import t from './content/en'
import { cars, findCar } from './content/cars'
import { useReducedMotion } from './env'
import { initSound, setSoundPage } from './sound'
import { useStore } from './store'
import StageHost from './components/StageHost'
import Home from './pages/Home'
import CarPage from './pages/CarPage'
import Company from './pages/Company'
import NotFound from './pages/NotFound'

export default function App() {
  const { pathname } = useLocation()
  const carMatch = useMatch('/cars/:slug')
  const carIndex = useStore((s) => s.carIndex)
  const main = useRef(null)
  const firstRender = useRef(true)

  const routeCar = carMatch && findCar(carMatch.params.slug)
  const view = pathname === '/' ? 'home' : routeCar ? 'car' : null

  const reduced = useReducedMotion()
  useEffect(initSound, [])
  useEffect(() => setSoundPage(view === 'car', reduced), [view, reduced])

  // Leaving the car page, even halfway through the animation, puts the car back together.
  const closeCar = useStore((s) => s.closeCar)
  useEffect(() => closeCar, [pathname, closeCar])

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <>
      <a className="skip" href="#main">{t.skip}</a>
      <StageHost view={view} car={routeCar || cars[carIndex]} />
      <header className="site-header">
        <Link className="brand" to="/">{t.brand}</Link>
        <nav aria-label={t.nav.label}>
          <NavLink to="/" end>{t.nav.showroom}</NavLink>
          <NavLink to="/company">{t.nav.company}</NavLink>
        </nav>
      </header>
      <main id="main" ref={main} tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cars/:slug" element={<CarPage />} />
          <Route path="/company" element={<Company />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
