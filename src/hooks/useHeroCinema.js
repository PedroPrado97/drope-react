import { useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/* Capa cinematográfica (sem tarja preta).
   Tudo aqui anima só transform e opacity, que a placa de vídeo faz sem redesenhar a tela.
   Nada de animar filter (blur/brightness/drop-shadow) em elementos grandes: era isso que travava.
   · abertura: um feixe de luz atravessa a cena, o logo chega num movimento de câmera e recebe
     um brilho ao assentar, o Pedro sai da silhueta para a luz, depois título e botões;
   · a abertura só começa quando o logo e a foto já estão decodificados (evita engasgo no meio);
   · ambiente: a luz verde "respira";
   · profundidade: logo, foto e luz em camadas com o mouse (computador) e com a rolagem.
   Com movimento reduzido, nada disso roda e a capa aparece pronta. */

/* espera a imagem estar pronta para desenhar, com um limite para não segurar a capa */
const pronta = (img, limite = 1500) => {
  if (!img) return Promise.resolve()
  const decodificar = img.decode ? img.decode().catch(() => {}) : Promise.resolve()
  return Promise.race([decodificar, new Promise((r) => setTimeout(r, limite))])
}

export default function useHeroCinema(ref) {
  useLayoutEffect(() => {
    const sec = ref.current
    if (!sec) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    sec.classList.add('cine')
    let vivo = true
    const ctx = gsap.context(() => {
      const logo = sec.querySelector('img.hero-mark')
      const marcas = gsap.utils.toArray('.hero-mark', sec)
      const sheen = sec.querySelector('.hero-sheen')
      const foto = sec.querySelector('.hero-photo img')
      const sombra = sec.querySelector('.hero-sombra')
      const luz = sec.querySelector('.hero-beam')
      const flare = sec.querySelector('.hero-flare')
      const palavras = gsap.utils.toArray('.hero-title .w', sec)
      const lado = sec.querySelector('.hero-side')

      /* o CSS centraliza logo e luz com translateX(-50%); o GSAP assume esses transforms */
      gsap.set(marcas, { x: 0, xPercent: -50 })
      gsap.set(luz, { x: 0, xPercent: -50, rotation: -12 })

      /* estado inicial (antes do primeiro quadro): cena escura */
      gsap.set(luz, { opacity: 0, scaleY: 0.5 })
      gsap.set(marcas, { opacity: 0, scale: 1.22, yPercent: 6 })
      gsap.set(foto, { opacity: 0, scale: 1.1, yPercent: 5 })
      gsap.set(sombra, { opacity: 1 })
      gsap.set(flare, { opacity: 0, xPercent: -160 })
      gsap.set(palavras, { opacity: 0, yPercent: 70 })
      gsap.set(lado, { opacity: 0, y: 24 })

      const intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
      intro
        /* feixe de luz atravessando a cena, como um reflexo de lente */
        .to(flare, { opacity: 1, duration: 0.5, ease: 'power1.out' }, 0)
        .to(flare, { xPercent: 160, duration: 1.8, ease: 'power2.inOut' }, 0)
        .to(flare, { opacity: 0, duration: 0.6, ease: 'power1.in' }, 1.2)
        /* luz verde de fundo acende */
        .to(luz, { opacity: 0.9, scaleY: 1, duration: 2.2, ease: 'power2.out' }, 0.25)
        /* logo: movimento de câmera, de mais perto até o tamanho final */
        .to(marcas, { opacity: 0.96, scale: 1, yPercent: 0, duration: 2.6, ease: 'power3.out' }, 0.2)
        /* brilho passa pelo logo quando ele assenta */
        .add(() => sheen && sheen.classList.add('passa'), 1.6)
        /* Pedro: silhueta escura que vai sendo iluminada */
        .to(foto, { opacity: 1, scale: 1, yPercent: 0, duration: 2.4, ease: 'power3.out' }, 0.45)
        .to(sombra, { opacity: 0, duration: 2.2, ease: 'power2.inOut' }, 0.9)
        /* título palavra por palavra, depois texto e botões */
        .to(palavras, { opacity: 1, yPercent: 0, duration: 1, stagger: 0.08, ease: 'power3.out', clearProps: 'opacity,transform' }, 1.5)
        .to(lado, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', clearProps: 'opacity,transform' }, 2.1)
        .add(() => sec.classList.add('cine-pronto'), 2.8)

      /* começa só com as imagens prontas */
      Promise.all([pronta(logo), pronta(foto)]).then(() => {
        if (!vivo) return
        requestAnimationFrame(() => intro.play())
      })

      /* ---------- luz respirando ---------- */
      gsap.to(luz, { opacity: 0.6, x: '+=40', duration: 4.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 3 })

      /* ---------- profundidade na rolagem (camadas em velocidades diferentes) ---------- */
      gsap.timeline({
        scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: 0.6 },
      })
        .to(marcas, { y: () => window.innerHeight * 0.28, ease: 'none' }, 0)
        .to([foto, sombra], { y: () => window.innerHeight * 0.12, ease: 'none' }, 0)
        .to(luz, { y: () => window.innerHeight * 0.2, ease: 'none' }, 0)

      /* ---------- profundidade com o mouse (só computador) ---------- */
      const mm = gsap.matchMedia()
      mm.add('(hover: hover) and (pointer: fine) and (min-width: 901px)', () => {
        const mover = (e) => {
          const x = e.clientX / window.innerWidth - 0.5
          const y = e.clientY / window.innerHeight - 0.5
          gsap.to(marcas, { x: x * -28, duration: 1.4, ease: 'power3.out', overwrite: 'auto' })
          gsap.to([foto, sombra], { x: x * 18, duration: 1.6, ease: 'power3.out', overwrite: 'auto' })
        }
        sec.addEventListener('pointermove', mover)
        return () => sec.removeEventListener('pointermove', mover)
      })
      return () => mm.revert()
    }, sec)

    return () => {
      vivo = false
      ctx.revert()
      sec.classList.remove('cine', 'cine-pronto')
    }
  }, [ref])
}
