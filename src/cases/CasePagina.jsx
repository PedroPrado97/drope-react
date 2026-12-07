import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import './case.css'

const WHATSAPP = 'https://api.whatsapp.com/send/?phone=5577999709584&text&type=phone_number&app_absent=0'
const EMAIL = 'pedropradodesigner@gmail.com'

/* Versão antiga (estática) de cada case. Se o banco não responder ou recusar a leitura,
   a pessoa é levada para ela em vez de ver uma página vazia. */
const PAGINA_ANTIGA = {
  'brisa': '/brisa.html',
  'atelie-alencar': '/atelie-alencar.html',
  'rumo-livre-360': '/rumo.html',
  'rancho-pardo': '/rancho.html',
  'tiger-store': '/tiger.html',
  'jeff-tattoo': '/jeff.html',
  'italo-paiva-fotografia': '/italo.html',
  'eu-amo-volei': '/eu-amo-volei.html',
  'mentoria-atena': '/mentoria.html',
  'printcast': '/printcast.html',
  'raquel-ramos': '/raquel.html',
  'supremefit-suplementos': '/supremefit.html',
}

/* Página de um case cadastrado pelo painel (/admin).
   Mesmo desenho das páginas antigas: capa, "Sobre o projeto", galeria, ficha e contato. */
export default function CasePagina({ slug }) {
  const [p, setP] = useState(undefined)   // undefined = carregando, null = não achou
  const [aberta, setAberta] = useState(-1)

  useEffect(() => {
    const semBanco = () => {
      if (PAGINA_ANTIGA[slug]) window.location.replace(PAGINA_ANTIGA[slug])
      else setP(null)
    }
    supabase.from('projetos').select('*').eq('slug', slug).maybeSingle()
      .then(({ data, error }) => { if (data) setP(data); else semBanco(error) })
      .catch(semBanco)
  }, [slug])

  useEffect(() => {
    if (p) document.title = `${p.nome} | Drope Studio`
  }, [p])

  /* Conteúdo da página: fotos e blocos de texto, na ordem do painel.
     A primeira foto vai para o topo; sem fotos, usa a capa da vitrine. */
  const conteudo = p && Array.isArray(p.conteudo) ? p.conteudo.filter((c) => c && (c.tipo === 'texto' || c.url)) : []
  const iTopo = conteudo.findIndex((c) => c.tipo === 'foto')
  const topo = iTopo >= 0 ? conteudo[iTopo].url : p?.capa_url
  const resto = iTopo >= 0 ? conteudo.filter((_, i) => i !== iTopo) : conteudo
  const fotos = [topo, ...resto.filter((c) => c.tipo === 'foto').map((c) => c.url)].filter(Boolean)

  useEffect(() => {
    if (aberta < 0) return
    const tecla = (e) => {
      if (e.key === 'Escape') setAberta(-1)
      if (e.key === 'ArrowRight') setAberta((i) => (i + 1) % fotos.length)
      if (e.key === 'ArrowLeft') setAberta((i) => (i - 1 + fotos.length) % fotos.length)
    }
    window.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', tecla); document.body.style.overflow = '' }
  }, [aberta, fotos.length])

  if (p === undefined) return <div className="cs cs-carregando" aria-busy="true" />

  if (p === null) {
    return (
      <div className="cs">
        <header className="cs-head"><div className="cs-wrap cs-nav">
          <a className="cs-back" href="/#projetos">← Voltar ao Drope Studio</a>
        </div></header>
        <main className="cs-vazio cs-wrap">
          <h1>Esse case não foi encontrado.</h1>
          <p>Ele pode ter sido removido ou ainda não foi publicado.</p>
          <a className="cs-btn" href="/#projetos">Ver projetos</a>
        </main>
      </div>
    )
  }

  const ficha = [
    ['Serviço', p.servico],
    ['Ano', p.ano],
    ['Diretor Criativo', 'Pedro Prado'],
    ['Cidade', p.cidade],
    ['Agência', p.agencia || 'Drope Studio'],
    ['Cliente', p.cliente || p.nome],
  ].filter(([, v]) => v)

  return (
    <div className="cs">
      <header className="cs-head">
        <div className="cs-wrap cs-nav">
          <a className="cs-back" href="/#projetos">← Voltar ao Drope Studio</a>
          <a className="cs-btn" href="#contato">Fale conosco</a>
        </div>
      </header>

      <main>
        {topo && (
          <figure className="cs-capa">
            <img src={topo} alt={`${p.nome}, capa`} onClick={() => setAberta(0)} />
          </figure>
        )}

        <section className="cs-info">
          <div className="cs-wrap">
            <p className="cs-sub">{[p.segmento, p.servico].filter(Boolean).join(' · ')}</p>
            <h1>{p.nome}</h1>
            {p.descricao && (
              <>
                <p className="cs-tag">PT. BR</p>
                <p className="cs-texto">{p.descricao}</p>
              </>
            )}
            {p.descricao_en && (
              <div className="cs-lang">
                <p className="cs-tag">EN. UK</p>
                <p className="cs-texto" lang="en">{p.descricao_en}</p>
              </div>
            )}
          </div>
        </section>

        {resto.length > 0 && (
          <div className="cs-galeria">
            {resto.map((c, i) => {
              if (c.tipo === 'texto') {
                return (
                  <section className="cs-info" key={'t' + i}>
                    <div className="cs-wrap">
                      {c.titulo && <h2 className="cs-bloco-titulo">{c.titulo}</h2>}
                      {c.pt && <><p className="cs-tag">PT. BR</p><p className="cs-texto">{c.pt}</p></>}
                      {c.en && <div className="cs-lang"><p className="cs-tag">EN. UK</p><p className="cs-texto" lang="en">{c.en}</p></div>}
                    </div>
                  </section>
                )
              }
              const n = fotos.indexOf(c.url)
              return (
                <figure key={c.url + i}>
                  <img src={c.url} alt={`${p.nome}, foto ${n + 1}`} loading="lazy" onClick={() => setAberta(n)} />
                </figure>
              )
            })}
          </div>
        )}

        <section className="cs-ficha">
          <div className="cs-wrap">
            <h2>Ficha do projeto</h2>
            <dl>
              {ficha.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            <p className="cs-siga">
              <strong>Siga:</strong>{' '}
              <a href="https://www.instagram.com/pedropradodesign/" target="_blank" rel="noopener">@pedropradodesign</a>
              {' · '}
              <a href="https://www.instagram.com/drope.studio_/" target="_blank" rel="noopener">@drope.studio_</a>
            </p>
          </div>
        </section>

        <section id="contato" className="cs-contato">
          <div className="cs-wrap">
            <img className="cs-logo" src="/images/logo-branco.webp" alt="Drope Studio" />
            <h2>Vamos conversar sobre a sua marca.</h2>
            <p>Conte um pouco do seu negócio e do que você quer construir.<br />A gente começa pelas perguntas.</p>
            <a className="cs-mail" href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <div className="cs-redes">
              <a href={WHATSAPP} target="_blank" rel="noopener">WhatsApp</a>
              <a href="https://www.instagram.com/drope.studio_/" target="_blank" rel="noopener">Instagram</a>
              <a href="https://www.behance.net/dropestudio_" target="_blank" rel="noopener">Behance</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="cs-rodape">
        © {new Date().getFullYear()} Drope Studio. Todos os direitos reservados.
      </footer>

      {aberta >= 0 && fotos[aberta] && (
        <div className="cs-zoom" onClick={() => setAberta(-1)} role="dialog" aria-label="Foto ampliada">
          <img src={fotos[aberta]} alt="" />
          <button className="cs-x" aria-label="Fechar" onClick={() => setAberta(-1)}>×</button>
          {fotos.length > 1 && (
            <>
              <button className="cs-seta esq" aria-label="Foto anterior"
                onClick={(e) => { e.stopPropagation(); setAberta((aberta - 1 + fotos.length) % fotos.length) }}>‹</button>
              <button className="cs-seta dir" aria-label="Próxima foto"
                onClick={(e) => { e.stopPropagation(); setAberta((aberta + 1) % fotos.length) }}>›</button>
            </>
          )}
          <span className="cs-cont">{aberta + 1} / {fotos.length}</span>
        </div>
      )}
    </div>
  )
}
