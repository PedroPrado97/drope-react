import { useLayoutEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/* Capa cinematográfica (sem tarja preta).
   Tudo aqui anima só transform e opacity, que a placa de vídeo faz sem redesenhar a tela
   (animar filter em elementos grandes era o que travava).
   · abertura: tela escura, a estrela da Drope surge girando no centro, a câmera "mergulha" nela
     (a estrela cresce até encher a tela de verde) e ela se desfaz revelando a capa; a foto se
     ajusta num recuo de câmera, o logo sobe para o lugar, a luz acende, depois título e botões;
   · a abertura só começa com o logo e a foto decodificados, a página carregada e o aparelho
     desenhando liso (evita a estrela congelar no meio no celular);
   · ambiente: a luz verde "respira" e um brilho passa pelo logo de tempos em tempos;
   · profundidade: logo, foto e luz em camadas com o mouse (computador) e com a rolagem.
   Com movimento reduzido, nada disso roda e a capa aparece pronta. */

/* espera a imagem estar pronta para desenhar, com um limite para não segurar a capa */
const pronta = (img, limite = 1500) => {
  if (!img) return Promise.resolve()
  const decodificar = img.decode ? img.decode().catch(() => {}) : Promise.resolve()
  return Promise.race([decodificar, new Promise((r) => setTimeout(r, limite))])
}

/* espera o evento load da página (imagens, CSS, scripts), com limite */
const carregou = (limite) => document.readyState === 'complete'
  ? Promise.resolve()
  : Promise.race([new Promise((r) => window.addEventListener('load', r, { once: true })), new Promise((r) => setTimeout(r, limite))])

/* espera o aparelho desenhar alguns quadros seguidos sem engasgar (fim do trabalho pesado
   do carregamento), com limite; assim a abertura não congela no meio */
const estavel = (limite) => new Promise((resolve) => {
  const ini = performance.now()
  let ultimo = ini, bons = 0
  const quadro = (t) => {
    bons = t - ultimo < 34 ? bons + 1 : 0
    ultimo = t
    if (bons >= 4 || t - ini > limite) resolve()
    else requestAnimationFrame(quadro)
  }
  requestAnimationFrame(quadro)
})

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
      const foto = sec.querySelector('.hero-photo img')
      const luz = sec.querySelector('.hero-beam')
      const palavras = gsap.utils.toArray('.hero-title .w', sec)
      const lado = sec.querySelector('.hero-side')
      const intro = sec.querySelector('.hero-intro')
      const fundo = sec.querySelector('.hero-intro-fundo')
      const estrela = sec.querySelector('.hero-intro-estrela')
      const mini = sec.querySelector('.hero-intro-mini')

      /* o CSS centraliza logo, luz e estrela com translate(-50%); o GSAP assume esses transforms */
      gsap.set(marcas, { x: 0, xPercent: -50 })
      gsap.set(luz, { x: 0, xPercent: -50, rotation: -12 })
      gsap.set([estrela, mini], { x: 0, y: 0, xPercent: -50, yPercent: -50, transformOrigin: '50% 50%' })

      /* duas estrelas: a pequena é desenhada no tamanho real (nítida) para a parte em que gira no
         centro; a grande (enorme, para ficar nítida ao encher a tela) assume no começo do mergulho */
      const pequena = mini.getBoundingClientRect().width / estrela.getBoundingClientRect().width

      /* estado inicial (antes do primeiro quadro) */
      gsap.set(mini, { scale: 0.3, rotation: -160, opacity: 0 })
      gsap.set(estrela, { scale: pequena * 0.82, rotation: 18, opacity: 0 })
      gsap.set(luz, { opacity: 0, scaleY: 0.5 })
      gsap.set(marcas, { opacity: 0, yPercent: 26, scale: 1.04 })
      gsap.set(foto, { scale: 1.14 })
      gsap.set(palavras, { opacity: 0, yPercent: 70 })
      gsap.set(lado, { opacity: 0, y: 24 })

      const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
      tl
        /* 1) a estrela surge girando e se encaixa no centro */
        .to(mini, { scale: 1, rotation: 0, opacity: 1, duration: 0.9 }, 0)
        /* 2) respira para trás e a câmera mergulha nela até a tela ficar verde */
        .to(mini, { scale: 0.82, rotation: 18, duration: 0.25, ease: 'power2.inOut' }, 0.85)
        .set(mini, { opacity: 0 }, 1.1)
        .set(estrela, { opacity: 1 }, 1.1)
        .to(estrela, { scale: 2.4, rotation: 70, duration: 0.75, ease: 'expo.in' }, 1.1)
        .set(fundo, { opacity: 0 }, 1.82)
        /* 3) o verde se desfaz e revela a capa */
        .to(estrela, { opacity: 0, duration: 0.7, ease: 'power2.out' }, 1.85)
        .set(intro, { display: 'none' }, 2.6)
        /* a foto se ajusta num recuo de câmera */
        .to(foto, { scale: 1, duration: 2.4, ease: 'expo.out' }, 1.8)
        /* a luz verde acende */
        .to(luz, { opacity: 0.9, scaleY: 1, duration: 2, ease: 'power2.out' }, 1.85)
        /* o logo sobe para o lugar */
        .to(marcas, { opacity: 0.96, yPercent: 0, scale: 1, duration: 1.6 }, 2)
        /* título palavra por palavra, depois texto e botões */
        .to(palavras, { opacity: 1, yPercent: 0, duration: 1, stagger: 0.08, ease: 'power3.out', clearProps: 'opacity,transform' }, 2.3)
        .to(lado, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', clearProps: 'opacity,transform' }, 2.7)
        .add(() => sec.classList.add('cine-pronto'), 3.3)

      /* começa só com as imagens prontas */
      Promise.all([pronta(logo), pronta(foto), carregou(2500)])
        .then(() => estavel(1200))
        .then(() => { if (vivo) tl.play() })

      /* ---------- luz respirando ---------- */
      gsap.to(luz, { opacity: 0.6, x: '+=40', duration: 4.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 4.2 })

      /* ---------- profundidade na rolagem (camadas em velocidades diferentes) ---------- */
      gsap.timeline({
        scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: 0.6 },
      })
        .to(marcas, { y: () => window.innerHeight * 0.28, ease: 'none' }, 0)
        .to(foto, { y: () => window.innerHeight * 0.12, ease: 'none' }, 0)
        .to(luz, { y: () => window.innerHeight * 0.2, ease: 'none' }, 0)

      /* ---------- profundidade com o mouse (só computador) ---------- */
      const mm = gsap.matchMedia()
      mm.add('(hover: hover) and (pointer: fine) and (min-width: 901px)', () => {
        const mover = (e) => {
          const x = e.clientX / window.innerWidth - 0.5
          const y = e.clientY / window.innerHeight - 0.5
          gsap.to(marcas, { x: x * -28, duration: 1.4, ease: 'power3.out', overwrite: 'auto' })
          gsap.to(foto, { x: x * 18, duration: 1.6, ease: 'power3.out', overwrite: 'auto' })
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
