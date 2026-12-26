import { useEffect } from 'react'
import t from '../content/en'

export default function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${t.brand}` : t.brand
  }, [title])
}
