import { useEffect, useRef, useState } from 'react'

/* Faz o número "contar" até o valor quando ele chega (desliga com movimento reduzido) */
export default function useContagem(alvo, ms = 700) {
  const [v, setV] = useState(0)
  const de = useRef(0)
  useEffect(() => {
    if (alvo === undefined || alvo === null) return
    const fim = Number(alvo) || 0
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(fim); de.current = fim; return }
    const ini = de.current
    const t0 = performance.now()
    let raf
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / ms)
      const e = 1 - Math.pow(1 - p, 3)
      setV(Math.round(ini + (fim - ini) * e))
      if (p < 1) raf = requestAnimationFrame(passo)
      else de.current = fim
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [alvo, ms])
  return v
}
