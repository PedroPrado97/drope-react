import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useIdioma } from '../context/Idioma.jsx'

gsap.registerPlugin(ScrollTrigger)

/* Prisma hexagonal (6 faces iguais). Gira sozinho ao chegar na seção, para com a frente
   (com a frase) voltada para o público e espera 3 s.
   Depois, ao rolar, a pequena imagem ao lado de "algo" se expande, suavemente e de forma
   reversível, até ocupar a tela toda. Sobre ela aparecem as dúvidas frequentes. */
/* Imagem que fica ao lado de "algo" e se expande até a tela inteira */
const CELULAR = '(max-width: 900px)'
const FOTO_EXPANSAO = '/media/bloco/drope-1.webp'

const LATERAIS = [
  '/media/bloco/la-frontera.webp',
  '/media/bloco/eu-amo-volei.webp',
  '/media/bloco/1-cafe.webp',
  '/media/bloco/ello.webp',
  '/media/bloco/cartao.webp',
]
const FAQ = [
  { p: "Quanto tempo leva um projeto de identidade visual?", r: "Depende da complexidade e do escopo. Após entender suas necessidades, apresentamos um cronograma com os prazos de cada etapa." },
  { p: "Como funciona o processo de criação?", r: "Nosso processo acontece em cinco movimentos: Perguntar, Entender, Organizar, Encontrar e Traduzir. Investigamos o negócio antes de transformar suas particularidades em uma identidade visual." },
  { p: "O que está incluso na identidade visual?", r: "Pode incluir logotipo e variações, símbolo, cores, tipografia, elementos gráficos e diretrizes de aplicação. O escopo é definido conforme cada projeto." },
  { p: "Preciso já ter um logotipo para começar?", r: "Não! Podemos construir sua marca do zero ou desenvolver uma identidade a partir do que você já possui." },
  { p: "Como funciona o investimento?", r: "O valor depende das necessidades e do escopo do projeto. Após uma conversa inicial, apresentamos uma proposta personalizada com valores e condições de pagamento." },
  { p: "Vocês fazem aplicações além do logotipo?", r: "Sim! Criamos aplicações para materiais gráficos, papelaria, embalagens, peças digitais e outros pontos de contato da marca." },
]

const lerp = (a, b, t) => a + (b - a) * t
const clamp = (v) => Math.min(1, Math.max(0, v))
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/* Cada face é centralizada pela margem e depois girada em torno do centro do prisma (eixo X).
   A distância até o eixo é h·√3/2, então as seis faces ficam coladas. */
const estiloCentro = (grau) => ({
  width: 'var(--s)',
  height: 'var(--h)',
  marginLeft: 'calc(var(--s) / -2)',
  marginTop: 'calc(var(--h) / -2)',
  transform: `rotateX(${grau}deg) translateZ(calc(var(--h) * 0.866))`,
})

/* Pergunta em acordeão: abre ao clicar no +; ao passar o mouse, o quadro se pinta em degradê verde */
function FaqItem({ pergunta, resposta, aberto, onAlternar }) {
  return (
    <li className={'fq-item' + (aberto ? ' aberto' : '')}>
      <button type="button" className="fq-btn" aria-expanded={aberto} onClick={onAlternar}>
        <span className="fq-q">{pergunta}</span>
        <span className="fq-mais" aria-hidden="true">{aberto ? '\u2212' : '+'}</span>
      </button>
      <div className="fq-resp"><div><p>{resposta}</p></div></div>
    </li>
  )
}

export default function BlocoMarca() {
  const { t } = useIdioma()
  const secRef = useRef(null)
  const faqRef = useRef(null)
  const [aberta, setAberta] = useState(-1)
  /* no celular as dúvidas são uma parte normal da página (logo abaixo do prisma), sem a camada
     fixa por cima da tela: assim nada pode ficar preso na frente do formulário */
  const [celular, setCelular] = useState(() => window.matchMedia(CELULAR).matches)
  useEffect(() => {
    const mq = window.matchMedia(CELULAR)
    const mudar = () => setCelular(mq.matches)
    mq.addEventListener('change', mudar)
    return () => mq.removeEventListener('change', mudar)
  }, [])

  useEffect(() => {
    const sec = secRef.current
    if (!sec) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    if (celular) {
      /* celular: só o giro do prisma, quando a seção aparece na tela */
      const cubo = sec.querySelector('.bm-cubo')
      const giro = gsap.fromTo(cubo, { rotationX: 0 }, { rotationX: -360 * 2, duration: 3.6, ease: 'power2.out', paused: true })
      const io = new IntersectionObserver(([e]) => {
        if (e.isIntersecting) giro.restart()
        else giro.pause(0)
      }, { threshold: 0.6 })
      io.observe(sec.querySelector('.bm-stage'))
      return () => { io.disconnect(); giro.kill(); gsap.set(cubo, { clearProps: 'transform' }) }
    }

    const ctx = gsap.context(() => {
      const cubo = sec.querySelector('.bm-cubo')
      const mini = sec.querySelector('.bm-mini')
      const expand = sec.querySelector('.bm-expand')
      const faqWrap = faqRef.current
      const itens = faqWrap ? faqWrap.querySelectorAll('.bm-faq-item') : []

      /* 1) a roleta gira sozinha ao chegar e para com a frente */
      let giroFeito = false
      const giro = gsap.timeline({
        paused: true,
        onStart: () => { giroFeito = false },
        onComplete: () => { giroFeito = true; aplicar() },
      })
      giro.fromTo(cubo, { rotationX: 0 }, { rotationX: -360 * 2, duration: 3.6, ease: 'power2.out' })

      /* 2) expansão da imagem pequena até a tela inteira, acompanhando a rolagem (vai e volta) */
      const estado = { p: 0 }
      const desenhar = (p) => {
        const r = mini.getBoundingClientRect()
        const W = window.innerWidth, H = window.innerHeight
        const e = easeInOut(p)
        /* quando a seção termina, a foto e o quadro de dúvidas (fixos na tela) sobem junto
           com a rolagem e revelam o formulário, em vez de ficarem presos por cima dele */
        const fimSecao = sec.getBoundingClientRect().bottom
        const saida = Math.min(0, fimSecao - H)
        gsap.set([expand, faqWrap], { y: saida })
        /* a seção já saiu da tela (ex.: arrasto rápido no celular): esconde de vez */
        if (fimSecao <= 0) { gsap.set([expand, faqWrap], { autoAlpha: 0 }); return }
        gsap.set(expand, {
          left: lerp(r.left, 0, e),
          top: lerp(r.top, 0, e),
          width: lerp(r.width, W, e),
          height: lerp(r.height, H, e),
          borderRadius: lerp(4, 0, e),
          autoAlpha: p > 0 ? 1 : 0,
        })
        gsap.set(faqWrap, { autoAlpha: clamp((p - 0.6) / 0.25) })
        /* a roleta vai sumindo enquanto a foto cresce a partir da miniatura (sem tela vazia) */
        gsap.set(cubo.parentNode, { autoAlpha: 1 - clamp(p / 0.4) })
        gsap.set(itens, { opacity: clamp((p - 0.8) / 0.2), y: (1 - clamp((p - 0.8) / 0.2)) * 18 })
      }
      desenhar(0)

      /* Tudo abaixo é decidido pela posição REAL da seção na tela, medida a cada rolagem.
         Antes eram marcos do ScrollTrigger calculados no carregamento; no celular a altura da
         página muda depois (imagens, vídeos, iPhone 3D), os marcos ficavam velhos e o quadro de
         dúvidas não recebia o aviso de sair, ficando preso na frente do formulário. */
      const progresso = () => {
        const r = sec.getBoundingClientRect()
        return clamp(-r.top / Math.max(r.height - window.innerHeight, 1))
      }
      const aplicar = () => {
        const alvo = giroFeito ? progresso() : 0
        gsap.to(estado, { p: alvo, duration: 0.35, ease: 'power2.out', overwrite: true, onUpdate: () => desenhar(estado.p) })
      }

      let chegou = false
      let pedido = 0
      const medir = () => {
        pedido = 0
        const r = sec.getBoundingClientRect()
        const H = window.innerHeight
        /* 3) a roleta começa a girar quando a seção chega ao topo; ao voltar para cima, reinicia */
        if (!chegou && r.top <= 1) { chegou = true; giro.restart() }
        if (chegou && r.top > 1) {
          chegou = false
          giro.pause(0)
          giroFeito = false
          gsap.killTweensOf(estado)
          estado.p = 0
          desenhar(0)
          return
        }
        /* longe da seção não há nada a fazer (o quadro já foi escondido ao sair) */
        if (r.top > H || r.bottom < -H) { desenhar(estado.p); return }
        aplicar()
        desenhar(estado.p)
      }
      const aoRolar = () => { if (!pedido) pedido = requestAnimationFrame(medir) }
      window.addEventListener('scroll', aoRolar, { passive: true })
      window.addEventListener('resize', aoRolar)
      medir()

      return () => {
        window.removeEventListener('scroll', aoRolar)
        window.removeEventListener('resize', aoRolar)
        if (pedido) cancelAnimationFrame(pedido)
        giro.kill()
      }
    }, sec)

    return () => ctx.revert()
  }, [celular])

  const lista = (
    <div className="bm-faq">
            <h3 className="bm-faq-titulo">{t('Dúvidas frequentes')}</h3>
            <ul className="fq-lista">
              {FAQ.map((item, i) => (
                <FaqItem
                  key={item.p}
                  pergunta={t(item.p)}
                  resposta={t(item.r)}
                  aberto={aberta === i}
                  onAlternar={() => setAberta(aberta === i ? -1 : i)}
                />
              ))}
            </ul>
          </div>
  )
  const duvidas = (
    <div className="bm-faq-wrap" ref={faqRef}>
      {lista}
    </div>
  )

  return (
    <section ref={secRef} className="bm" id="bloco" aria-label="Toda marca tem algo a dizer">
      <div className="bm-stage">
        <div className="bm-cena">
          <div className="bm-cubo">
            <div className="bm-face bm-frente" style={estiloCentro(0)}>
              <p>
                {t('Toda marca tem algo')}{' '}
                <span className="bm-mini"><img src={FOTO_EXPANSAO} alt="" /></span>{' '}
                {t('a dizer. Vamos descobrir o que é?')}
              </p>
            </div>
            {LATERAIS.map((src, i) => (
              <div
                key={src}
                className="bm-face bm-foto"
                style={{ ...estiloCentro((i + 1) * 60), backgroundImage: `url(${src})` }}
              />
            ))}
          </div>
        </div>

        <div className="bm-expand" aria-hidden="true" style={{ backgroundImage: `url(${FOTO_EXPANSAO})` }}>
          <div className="bm-expand-veu" />
        </div>

        {!celular && createPortal(duvidas, document.body)}
      </div>
      {celular && <div className="bm-faq-inline">{lista}</div>}
    </section>
  )
}
