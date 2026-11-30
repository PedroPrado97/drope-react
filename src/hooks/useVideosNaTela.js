import { useEffect } from 'react'

/* Vídeos do site só baixam e tocam quando estão perto da tela, e pausam quando saem.
   Antes os 5 vídeos começavam a baixar e tocar juntos no carregamento, disputando a internet
   e o processador do celular bem na hora da abertura (que travava). Até tocar, aparece o poster. */
export default function useVideosNaTela() {
  useEffect(() => {
    const videos = [...document.querySelectorAll('video')]
    if (!videos.length || !('IntersectionObserver' in window)) {
      videos.forEach((v) => v.play && v.play().catch(() => {}))
      return
    }
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const io = new IntersectionObserver((entradas) => {
      entradas.forEach(({ target: v, isIntersecting }) => {
        if (isIntersecting && !reduzir) {
          v.preload = 'auto'
          const p = v.play()
          if (p && p.catch) p.catch(() => {})
        } else if (!v.paused) {
          v.pause()
        }
      })
    }, { rootMargin: '25% 0px' })
    videos.forEach((v) => io.observe(v))
    return () => io.disconnect()
  }, [])
}
