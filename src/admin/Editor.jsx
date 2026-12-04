import { useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { enviarImagem, apagarImagens } from './imagens.js'

/* Formulário de um projeto (novo ou existente). */
const VAZIO = {
  nome: '', segmento: '', servico: 'Identidade visual', ano: String(new Date().getFullYear()), cidade: '',
  descricao: '', descricao_en: '', capa_url: null, logo_url: null, conteudo: [], link_case: null,
  agencia: 'Drope Studio', cliente: '',
  publicado: false, na_vitrine: true, na_faixa: true,
}

/* cada item do conteúdo ganha uma chave só para a tela (não vai para o banco) */
const comChave = (c) => ({ ...c, _k: Math.random().toString(36).slice(2) })
const semChave = ({ _k, ...c }) => c

const paraSlug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projeto'

export default function Editor({ projeto, proximaOrdem, onFechar }) {
  const novo = !projeto.id
  const [f, setF] = useState(() => ({ ...VAZIO, ...projeto, conteudo: (projeto.conteudo || []).map(comChave) }))
  const [enviando, setEnviando] = useState('')   // texto do que está subindo
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [removidas, setRemovidas] = useState([]) // imagens tiradas, apagadas ao salvar
  const pasta = useRef(projeto.slug || `${paraSlug(projeto.nome || 'novo')}-${Date.now().toString(36)}`)

  const muda = (campo) => (e) => setF((x) => ({ ...x, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const subir = async (arquivos, onde) => {
    const lista = [...arquivos]
    if (!lista.length) return
    setErro('')
    try {
      const urls = []
      for (let i = 0; i < lista.length; i++) {
        setEnviando(lista.length > 1 ? `Enviando imagem ${i + 1} de ${lista.length}…` : 'Enviando imagem…')
        urls.push(await enviarImagem(lista[i], pasta.current))
      }
      setF((x) => {
        if (onde === 'conteudo') return { ...x, conteudo: [...x.conteudo, ...urls.map((url) => comChave({ tipo: 'foto', url }))] }
        if (x[onde]) setRemovidas((r) => [...r, x[onde]])
        return { ...x, [onde]: urls[0] }
      })
    } catch {
      setErro('Uma imagem não subiu. Ela pode ser grande demais (máximo 15 MB) ou estar num formato diferente de JPG, PNG, WebP, GIF ou SVG.')
    } finally {
      setEnviando('')
    }
  }

  const tirar = (onde, i) => {
    setF((x) => {
      if (onde === 'conteudo') {
        const item = x.conteudo[i]
        if (item.tipo === 'foto') setRemovidas((r) => [...r, item.url])
        return { ...x, conteudo: x.conteudo.filter((_, k) => k !== i) }
      }
      setRemovidas((r) => [...r, x[onde]])
      return { ...x, [onde]: null }
    })
  }

  const moverItem = (i, dir) => setF((x) => {
    const g = [...x.conteudo]
    const j = i + dir
    if (j < 0 || j >= g.length) return x
    ;[g[i], g[j]] = [g[j], g[i]]
    return { ...x, conteudo: g }
  })
  const novoTexto = () => setF((x) => ({ ...x, conteudo: [...x.conteudo, comChave({ tipo: 'texto', titulo: '', pt: '', en: '' })] }))
  const mudaTexto = (i, campo, valor) => setF((x) => ({
    ...x, conteudo: x.conteudo.map((c, k) => (k === i ? { ...c, [campo]: valor } : c)),
  }))

  const salvar = async (e) => {
    e.preventDefault()
    setErro('')
    if (!f.nome.trim()) return setErro('Escreva o nome do projeto.')
    if (f.na_vitrine && !f.capa_url) return setErro('Para aparecer na vitrine de Projetos, envie uma imagem de capa (ou desmarque "Vitrine").')
    if (f.na_faixa && !f.logo_url) return setErro('Para aparecer na faixa de logos, envie o logo (ou desmarque "Faixa de logos").')
    setSalvando(true)

    const dados = {
      nome: f.nome.trim(), segmento: f.segmento.trim(), servico: f.servico.trim(), ano: f.ano.trim(), cidade: f.cidade.trim(),
      agencia: f.agencia.trim(), cliente: f.cliente.trim(),
      descricao: f.descricao.trim(), descricao_en: f.descricao_en.trim(),
      capa_url: f.capa_url, logo_url: f.logo_url, link_case: f.link_case || null,
      conteudo: f.conteudo.map(semChave).filter((c) => c.tipo === 'foto' || c.titulo || c.pt || c.en),
      publicado: f.publicado, na_vitrine: f.na_vitrine, na_faixa: f.na_faixa,
    }

    let resp
    if (novo) {
      /* endereço da página: /case/nome-do-projeto (se já existir, ganha um número) */
      const base = paraSlug(dados.nome)
      for (let n = 1; n < 20; n++) {
        const slug = n === 1 ? base : `${base}-${n}`
        resp = await supabase.from('projetos').insert({ ...dados, slug, ordem: proximaOrdem }).select().single()
        if (resp.error?.code !== '23505') break
      }
    } else {
      resp = await supabase.from('projetos').update(dados).eq('id', projeto.id).select().single()
    }

    if (resp.error) {
      setSalvando(false)
      return setErro('Não foi possível salvar. Verifique a internet e tente de novo.')
    }
    await apagarImagens(removidas).catch(() => {})
    setSalvando(false)
    onFechar(dados.publicado ? `"${dados.nome}" foi salvo e já está no site.` : `"${dados.nome}" foi salvo como rascunho (não aparece no site).`)
  }

  const excluir = async () => {
    if (!window.confirm(`Excluir "${projeto.nome}" de vez? Ele some do site e não dá para desfazer.`)) return
    setSalvando(true)
    const { error } = await supabase.from('projetos').delete().eq('id', projeto.id)
    if (error) {
      setSalvando(false)
      return setErro('Não foi possível excluir. Tente de novo.')
    }
    await apagarImagens([projeto.capa_url, projeto.logo_url, ...(projeto.conteudo || []).map((c) => c.url), ...removidas]).catch(() => {})
    setSalvando(false)
    onFechar(`"${projeto.nome}" foi excluído.`)
  }

  const linkSite = projeto.slug ? (projeto.link_case || `/case/${projeto.slug}`) : null

  return (
    <main className="ad-wrap ad-editor">
      <button className="ad-link" onClick={() => onFechar()}>← Voltar para a lista (sem salvar)</button>
      <h1>{novo ? 'Novo projeto' : `Editar: ${projeto.nome}`}</h1>

      <form onSubmit={salvar}>
        <section className="ad-bloco">
          <h2>1. Onde aparece no site</h2>
          <Chave marcado={f.publicado} onChange={muda('publicado')} titulo="Publicado"
            dica="Ligado: aparece no site. Desligado: fica guardado como rascunho, só você vê aqui no painel." />
          <Chave marcado={f.na_vitrine} onChange={muda('na_vitrine')} titulo="Vitrine de Projetos"
            dica="O carrossel grande “Projetos”, com a capa e o botão “Ver case”. Precisa de capa." />
          <Chave marcado={f.na_faixa} onChange={muda('na_faixa')} titulo="Faixa de logos"
            dica="A faixa “Marcas que ajudamos a tornar únicas”, que passa sozinha. Precisa de logo." />
          {f.link_case && (
            <p className="ad-mudo">
              Este projeto usa a página de case antiga (<code>{f.link_case}</code>).{' '}
              <button type="button" className="ad-link" onClick={() => setF((x) => ({ ...x, link_case: null }))}>
                Usar a página nova, montada com as informações e fotos acima
              </button>
            </p>
          )}
        </section>

        <section className="ad-bloco">
          <h2>2. Informações</h2>
          <label className="ad-campo">
            <span>Nome do projeto / marca *</span>
            <input value={f.nome} onChange={muda('nome')} placeholder="Ex.: Brisa Beachwear" required />
          </label>
          <div className="ad-grade">
            <label className="ad-campo">
              <span>Segmento</span>
              <input value={f.segmento} onChange={muda('segmento')} placeholder="Ex.: Moda praia" />
            </label>
            <label className="ad-campo">
              <span>Serviço</span>
              <input value={f.servico} onChange={muda('servico')} placeholder="Ex.: Identidade visual" />
            </label>
            <label className="ad-campo">
              <span>Ano</span>
              <input value={f.ano} onChange={muda('ano')} placeholder="2026" />
            </label>
            <label className="ad-campo">
              <span>Cidade</span>
              <input value={f.cidade} onChange={muda('cidade')} placeholder="Ex.: Vitória da Conquista, Brasil" />
            </label>
            <label className="ad-campo">
              <span>Agência</span>
              <input value={f.agencia} onChange={muda('agencia')} placeholder="Drope Studio" />
            </label>
            <label className="ad-campo">
              <span>Cliente</span>
              <input value={f.cliente} onChange={muda('cliente')} placeholder="Se ficar vazio, usa o nome do projeto" />
            </label>
          </div>
          <label className="ad-campo">
            <span>Sobre o projeto (português)</span>
            <textarea rows={6} value={f.descricao} onChange={muda('descricao')} placeholder="Conte a história da marca e o que foi feito." />
          </label>
          <label className="ad-campo">
            <span>Sobre o projeto (inglês) — opcional</span>
            <textarea rows={4} value={f.descricao_en} onChange={muda('descricao_en')} />
          </label>
        </section>

        <section className="ad-bloco">
          <h2>3. Imagens</h2>
          <p className="ad-mudo">Pode enviar JPG, PNG, WebP, GIF ou SVG. Fotos grandes são reduzidas automaticamente para o site ficar rápido.</p>
          <div className="ad-grade">
            <UmaImagem titulo="Logo" dica="Aparece na faixa de logos que passa sozinha. Ideal: fundo transparente (PNG ou SVG)."
              url={f.logo_url} onEnviar={(a) => subir(a, 'logo_url')} onTirar={() => tirar('logo_url')} logo ocupado={!!enviando} />
            <UmaImagem titulo="Capa" dica="Imagem grande da vitrine de Projetos (o carrossel da página inicial). Ideal: horizontal."
              url={f.capa_url} onEnviar={(a) => subir(a, 'capa_url')} onTirar={() => tirar('capa_url')} ocupado={!!enviando} />
          </div>

          {enviando && <p className="ad-ok" role="status">{enviando}</p>}
        </section>

        <section className="ad-bloco">
          <h2>4. Conteúdo da página do case</h2>
          <p className="ad-mudo">
            É tudo que aparece na página do projeto, de cima para baixo. <b>A primeira foto vai para o topo da página</b>,
            antes do texto “Sobre o projeto”. Use as setas para mudar a ordem e “+ Bloco de texto” para pôr um texto entre
            as fotos (ex.: Tipografia, Paleta de cores).
          </p>
          <div className="ad-galeria">
            {f.conteudo.map((c, i) => (
              <figure key={c._k} className={c.tipo === 'texto' ? 'ad-item-texto' : ''}>
                {c.tipo === 'foto' ? (
                  <img src={c.url} alt={`Item ${i + 1}`} loading="lazy" />
                ) : (
                  <div className="ad-texto-bloco">
                    <input value={c.titulo} onChange={(e) => mudaTexto(i, 'titulo', e.target.value)} placeholder="Título (ex.: Tipografia)" />
                    <textarea rows={4} value={c.pt} onChange={(e) => mudaTexto(i, 'pt', e.target.value)} placeholder="Texto em português" />
                    <textarea rows={3} value={c.en} onChange={(e) => mudaTexto(i, 'en', e.target.value)} placeholder="Texto em inglês (opcional)" />
                  </div>
                )}
                <figcaption>
                  <button type="button" onClick={() => moverItem(i, -1)} disabled={i === 0} aria-label="Mover para antes">←</button>
                  <span>{i === 0 && c.tipo === 'foto' ? 'Topo' : i + 1}</span>
                  <button type="button" onClick={() => moverItem(i, 1)} disabled={i === f.conteudo.length - 1} aria-label="Mover para depois">→</button>
                  <button type="button" className="ad-tirar" onClick={() => tirar('conteudo', i)} aria-label="Remover">Remover</button>
                </figcaption>
              </figure>
            ))}
            <label className={'ad-soltar' + (enviando ? ' ad-desligado' : '')}>
              <input type="file" accept="image/*" multiple disabled={!!enviando}
                onChange={(e) => { subir(e.target.files, 'conteudo'); e.target.value = '' }} />
              <span>+ Adicionar fotos</span>
            </label>
            <button type="button" className="ad-soltar" onClick={novoTexto}>+ Bloco de texto</button>
          </div>
        </section>


        {erro && <p className="ad-erro" role="alert">{erro}</p>}

        <div className="ad-rodape-form">
          {!novo && <button type="button" className="ad-bt ad-bt-perigo" onClick={excluir} disabled={salvando}>Excluir</button>}
          <span className="ad-espaco" />
          {linkSite && <a className="ad-bt ad-bt-leve" href={linkSite} target="_blank" rel="noopener">Ver página ↗</a>}
          <button className="ad-bt ad-bt-cheio" disabled={salvando || !!enviando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </main>
  )
}

function UmaImagem({ titulo, dica, url, onEnviar, onTirar, logo, ocupado }) {
  return (
    <div className="ad-campo">
      <span>{titulo}</span>
      <p className="ad-mudo">{dica}</p>
      <div className={'ad-uma' + (logo ? ' ad-uma-logo' : '')}>
        {url ? <img src={url} alt={titulo} /> : <span className="ad-mudo">Nenhuma imagem</span>}
      </div>
      <div className="ad-linha">
        <label className={'ad-bt' + (ocupado ? ' ad-desligado' : '')}>
          <input type="file" accept="image/*" hidden disabled={ocupado}
            onChange={(e) => { onEnviar(e.target.files); e.target.value = '' }} />
          {url ? 'Trocar' : 'Enviar'} {titulo.toLowerCase()}
        </label>
        {url && <button type="button" className="ad-bt ad-bt-leve" onClick={onTirar}>Remover</button>}
      </div>
    </div>
  )
}

function Chave({ marcado, onChange, titulo, dica }) {
  return (
    <label className="ad-chave">
      <input type="checkbox" checked={marcado} onChange={onChange} />
      <span className="ad-chave-bola" aria-hidden="true" />
      <span><b>{titulo}</b><br /><span className="ad-mudo">{dica}</span></span>
    </label>
  )
}
