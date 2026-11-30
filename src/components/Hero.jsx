import { useMemo, useRef } from 'react'
import { useIdioma } from '../context/Idioma.jsx'
import useHeroWords from '../hooks/useHeroWords.js'
import useHeroCinema from '../hooks/useHeroCinema.js'
import { TEXTOS, NOMES } from '../data/hero.js'
import { Bandeira } from './Bandeiras.jsx'

export default function Hero() {
  const { idioma, setIdioma } = useIdioma()
  const t = TEXTOS[idioma] || TEXTOS['pt-BR']
  useHeroWords([idioma])
  const ref = useRef(null)
  useHeroCinema(ref)

  /* Título: uma palavra por vez, com a linha de quebra indicada por "|" */
  const linhas = useMemo(() => {
    let k = 0
    return t.title.split('|').map((linha) =>
      linha.trim().split(/\s+/).map((palavra) => {
        const item = { palavra, dim: t.dim.test(palavra), delay: 0.25 + k * 0.12 }
        k++
        return item
      })
    )
  }, [t])

  return (
    <section ref={ref} className="hero-ed" id="inicio" aria-label="Apresentação">
      <nav className="hero-lang" aria-label="Idioma">
        <span className="hl-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" />
          </svg>
        </span>
        {Object.keys(TEXTOS).map((codigo) => {
          const Icone = Bandeira[codigo]
          return (
            <button
              key={codigo}
              type="button"
              aria-label={NOMES[codigo]}
              title={NOMES[codigo]}
              aria-pressed={idioma === codigo}
              onClick={() => setIdioma(codigo)}
            >
              <Icone />
            </button>
          )
        })}
      </nav>

      <div className="hero-beam" aria-hidden="true" />
      <img className="hero-mark" src="/images/logo-branco.webp" alt="" aria-hidden="true" />
      <div className="hero-mark hero-sheen" aria-hidden="true" />
      <div className="hero-grain" aria-hidden="true" />

      <div className="hero-grid wrap">
        <figure className="hero-photo">
          <img src="/images/foto-pedro.webp" alt="Pedro, fundador do Drope Studio" />
          <span className="glint" aria-hidden="true" />
        </figure>

        <div className="hero-copy">
          <h1 className="hero-title">
            {linhas.map((linha, i) => (
              <span className="ln" key={i}>
                {linha.map((item, j) => (
                  <span key={j}>
                    <span
                      className={'w' + (item.dim ? ' dim' : '')}
                      style={{ '--d': item.delay + 's' }}
                    >
                      {item.palavra}
                    </span>
                    {j < linha.length - 1 ? ' ' : null}
                  </span>
                ))}
              </span>
            ))}
          </h1>
        </div>
      </div>
      <div className="hero-frame">
        <aside className="hero-side">
          <p className="hero-note">{t.note}</p>
          <p className="hero-link">{t.link}</p>
          <div className="actions">
            <a className="btn solid pill" href="#contato">
              <span>{t.btn1}</span> <span className="arr" aria-hidden="true">↗</span>
            </a>
            <a className="btn" href="#projetos">{t.btn2}</a>
          </div>
        </aside>
      </div>
      {/* abertura: a estrela da Drope gira no centro e a câmera "mergulha" nela até revelar a capa */}
      <div className="hero-intro" aria-hidden="true">
        <div className="hero-intro-fundo" />
        {/* estrela pequena desenhada no tamanho real (nítida); a grande assume no mergulho */}
        <svg className="hero-intro-mini" viewBox="0 0 100 100">
          <path d="M48.73 0.00 L38.99 5.62 L48.05 21.18 L23.93 7.31 L18.31 17.07 L33.93 26.04 L6.09 26.07 L6.09 37.31 L24.11 37.28 L0.00 51.24 L5.62 60.98 L21.18 51.92 L7.31 76.04 L17.07 81.66 L26.04 66.01 L26.07 93.88 L37.31 93.88 L37.28 75.86 L51.24 99.97 L60.98 94.35 L51.92 78.79 L76.04 92.66 L81.66 82.90 L66.04 73.93 L93.88 73.91 L93.88 62.66 L75.86 62.69 L99.97 48.73 L94.35 38.99 L78.79 48.05 L92.66 23.93 L82.90 18.31 L73.93 33.93 L73.91 6.09 L62.66 6.09 L62.69 24.11 Z" />
        </svg>
        <svg className="hero-intro-estrela" viewBox="0 0 100 100">
          <path d="M48.73 0.00 L38.99 5.62 L48.05 21.18 L23.93 7.31 L18.31 17.07 L33.93 26.04 L6.09 26.07 L6.09 37.31 L24.11 37.28 L0.00 51.24 L5.62 60.98 L21.18 51.92 L7.31 76.04 L17.07 81.66 L26.04 66.01 L26.07 93.88 L37.31 93.88 L37.28 75.86 L51.24 99.97 L60.98 94.35 L51.92 78.79 L76.04 92.66 L81.66 82.90 L66.04 73.93 L93.88 73.91 L93.88 62.66 L75.86 62.69 L99.97 48.73 L94.35 38.99 L78.79 48.05 L92.66 23.93 L82.90 18.31 L73.93 33.93 L73.91 6.09 L62.66 6.09 L62.69 24.11 Z" />
        </svg>
      </div>
    </section>
  )
}
