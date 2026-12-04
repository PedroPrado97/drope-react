import { useEffect, useState } from 'react'

/* Modo escuro / claro do painel.
   Guarda a escolha no aparelho ('escuro', 'claro' ou 'auto' = segue o celular/computador).
   A troca é animada: o tema novo se abre num círculo a partir do botão clicado. */
const CHAVE = 'drope-tema'
const escuroDoSistema = () => window.matchMedia('(prefers-color-scheme: dark)').matches
export const lerModo = () => { try { return localStorage.getItem(CHAVE) || 'escuro' } catch { return 'escuro' } }
const resolver = (modo) => (modo === 'auto' ? (escuroDoSistema() ? 'escuro' : 'claro') : modo)

export function aplicarTema(modo = lerModo()) {
  document.documentElement.dataset.tema = resolver(modo)
  const cor = resolver(modo) === 'claro' ? '#F3F6F2' : '#07120E'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', cor)
}

export function trocarTema(modo, evento) {
  try { localStorage.setItem(CHAVE, modo) } catch { /* segue */ }
  window.dispatchEvent(new CustomEvent('drope-tema', { detail: modo }))
  const antes = document.documentElement.dataset.tema
  if (resolver(modo) === antes) return
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || calmo) {
    document.documentElement.classList.add('tema-trocando')
    aplicarTema(modo)
    setTimeout(() => document.documentElement.classList.remove('tema-trocando'), 500)
    return
  }
  const alvo = evento?.currentTarget?.getBoundingClientRect?.()
  const x = alvo ? alvo.left + alvo.width / 2 : evento?.clientX ?? innerWidth / 2
  const y = alvo ? alvo.top + alvo.height / 2 : evento?.clientY ?? innerHeight / 2
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const t = document.startViewTransition(() => aplicarTema(modo))
  t.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {})
}

export function useTema() {
  const [modo, setModo] = useState(lerModo)
  useEffect(() => {
    aplicarTema(modo)
    const mudou = (e) => setModo(e.detail)
    const sistema = window.matchMedia('(prefers-color-scheme: dark)')
    const seguirSistema = () => { if (lerModo() === 'auto') aplicarTema('auto') }
    window.addEventListener('drope-tema', mudou)
    sistema.addEventListener('change', seguirSistema)
    return () => { window.removeEventListener('drope-tema', mudou); sistema.removeEventListener('change', seguirSistema) }
  }, [])
  return [modo, (novo, evento) => trocarTema(novo, evento), resolver(modo)]
}
