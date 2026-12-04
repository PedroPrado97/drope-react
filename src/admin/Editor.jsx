import { useEffect, useRef, useState } from 'react'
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
  const [idioma, setIdioma] = useState('pt')
  const [arrastando, setArrastando] = useState(null)   // índice do item da página sendo arrastado
  const [sobre, setSobre] = useState(null)
  const formRef = useRef(null)

  /* tem alteração sem salvar? */
  const fotoInicial = useRef(null)
  const retrato = (x) => JSON.stringify({ ...x, conteudo: x.conteudo.map(semChave) })
  if (fotoInicial.current === null) fotoInicial.current = retrato(f)
  const alterado = retrato(f) !== fotoInicial.current

  useEffect(() => {
    const sair = (e) => { if (alterado) { e.preventDefault(); e.returnValue = '' } }
    const atalho = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); formRef.current?.requestSubmit() }
    }
    window.addEventListener('beforeunload', sair)
    window.addEventListener('keydown', atalho)
    return () => { window.removeEventListener('beforeunload', sair); window.removeEventListener('keydown', atalho) }
  }, [alterado])

  const voltar = () => {
    if (alterado && !window.confirm('Você tem alterações que não foram salvas. Sair mesmo assim?')) return
    onFechar()
  }
  const moverPara = (de, para) => setF((x) => {
    if (de === para || de == null) return x
    const g = [...x.conteudo]
    const [item] = g.splice(de, 1)
    g.splice(para, 0, item)
    return { ...x, conteudo: g }
  })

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

  const tipo = [f.segmento, f.servico].filter(Boolean).join(' · ')
  const fotos = f.conteudo.filter((c) => c.tipo === 'foto').length
  const textos = f.conteudo.length - fotos

  return (
    <main className="ad-editor2">
      <div className="ad-ed-barra">
        <div className="ad-wrap ad-ed-barra-in">
          <button type="button" className="ad-ed-voltar" onClick={voltar} aria-label="Voltar para Projetos">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
            <span>Projetos</span>
          </button>
          <div className="ad-ed-titulo">
            <strong>{f.nome.trim() || (novo ? 'Novo projeto' : 'Sem nome')}</strong>
            <span className="ad-ed-estado">
              <span className={'ad-ed-pub' + (f.publicado ? ' on' : '')}>{f.publicado ? 'No site' : 'Rascunho'}</span>
              {alterado ? <span className="ad-ed-mudou"><span className="ad-ed-mudou-longo">Alterações não salvas</span><span className="ad-ed-mudou-curto">Não salvo</span></span> : !novo && <span className="ad-mudo">Tudo salvo</span>}
            </span>
          </div>
          {linkSite && <a className="ad-bt ad-bt-leve ad-ed-ver" href={linkSite} target="_blank" rel="noopener">Ver página ↗</a>}
          <button type="submit" form="ad-ed-form" className="ad-bt ad-bt-cheio" disabled={salvando || !!enviando} title="Salvar (Ctrl+S)">
            {salvando ? 'Salvando…' : novo ? 'Criar projeto' : 'Salvar'}
          </button>
        </div>
        {enviando && <div className="ad-ed-progresso" role="status"><span />{enviando}</div>}
      </div>

      <form id="ad-ed-form" ref={formRef} onSubmit={salvar} className="ad-wrap ad-ed-grade">
        {erro && <p className="ad-erro ad-ed-erro" role="alert">{erro}</p>}

        <div className="ad-ed-principal">
          <section className="ad-bloco">
            <div className="ad-bloco-cab"><h2>Informações</h2></div>
            <label className="ad-campo">
              <span>Nome do projeto / marca</span>
              <input className="ad-ed-nome" value={f.nome} onChange={muda('nome')} placeholder="Ex.: Brisa Beachwear" required />
            </label>
            <div className="ad-ed-campos">
              <Campo rotulo="Segmento" valor={f.segmento} onChange={muda('segmento')} dica="Ex.: Moda praia" />
              <Campo rotulo="Serviço" valor={f.servico} onChange={muda('servico')} dica="Ex.: Identidade visual" />
              <Campo rotulo="Ano" valor={f.ano} onChange={muda('ano')} dica="2026" />
              <Campo rotulo="Cidade" valor={f.cidade} onChange={muda('cidade')} dica="Vitória da Conquista, Brasil" />
              <Campo rotulo="Agência" valor={f.agencia} onChange={muda('agencia')} dica="Drope Studio" />
              <Campo rotulo="Cliente" valor={f.cliente} onChange={muda('cliente')} dica="Vazio = nome do projeto" />
            </div>
            <div className="ad-campo">
              <div className="ad-ed-texto-cab">
                <span>Sobre o projeto</span>
                <div className="ad-segmento ad-segmento-peq" role="tablist" aria-label="Idioma do texto">
                  <button type="button" role="tab" aria-selected={idioma === 'pt'} className={idioma === 'pt' ? 'on' : ''} onClick={() => setIdioma('pt')}>Português</button>
                  <button type="button" role="tab" aria-selected={idioma === 'en'} className={idioma === 'en' ? 'on' : ''} onClick={() => setIdioma('en')}>
                    Inglês{!f.descricao_en.trim() && <span className="ad-ed-opc"> · opcional</span>}
                  </button>
                </div>
              </div>
              {idioma === 'pt'
                ? <textarea key="pt" rows={7} value={f.descricao} onChange={muda('descricao')} placeholder="Conte a história da marca e o que foi feito." aria-label="Sobre o projeto em português" />
                : <textarea key="en" rows={7} value={f.descricao_en} onChange={muda('descricao_en')} placeholder="Same text in English (optional)." aria-label="Sobre o projeto em inglês" />}
              <span className="ad-mudo ad-ed-conta">{(idioma === 'pt' ? f.descricao : f.descricao_en).length} caracteres</span>
            </div>
          </section>

          <section className="ad-bloco">
            <div className="ad-bloco-cab"><h2>Logo e capa</h2></div>
            <div className="ad-ed-imagens">
              <Soltar titulo="Logo" dica="Vai na faixa de logos. Ideal: fundo transparente (PNG ou SVG)."
                url={f.logo_url} logo ocupado={!!enviando} onArquivos={(a) => subir(a, 'logo_url')} onTirar={() => tirar('logo_url')} />
              <Soltar titulo="Capa" dica="Vai na vitrine de Projetos da página inicial. Ideal: horizontal."
                url={f.capa_url} ocupado={!!enviando} onArquivos={(a) => subir(a, 'capa_url')} onTirar={() => tirar('capa_url')} />
            </div>
          </section>

          <section className="ad-bloco">
            <div className="ad-bloco-cab">
              <h2>Página do case</h2>
              <span className="ad-mudo">{fotos} {fotos === 1 ? 'foto' : 'fotos'}{textos ? ` · ${textos} ${textos === 1 ? 'texto' : 'textos'}` : ''}</span>
            </div>
            <p className="ad-mudo">De cima para baixo, como aparece na página. <b>A primeira foto vai para o topo.</b> Arraste os itens para mudar a ordem.</p>

            <ol className="ad-ed-pagina">
              {f.conteudo.map((c, i) => (
                <li key={c._k}
                  className={'ad-ed-item' + (c.tipo === 'texto' ? ' texto' : '') + (arrastando === i ? ' arrastando' : '') + (sobre === i && arrastando !== i ? ' sobre' : '')}
                  draggable={c.tipo === 'foto'}
                  onDragStart={(e) => { setArrastando(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)) }}
                  onDragOver={(e) => { if (arrastando !== null) { e.preventDefault(); setSobre(i) } }}
                  onDrop={(e) => { if (arrastando !== null) { e.preventDefault(); moverPara(arrastando, i) } setArrastando(null); setSobre(null) }}
                  onDragEnd={() => { setArrastando(null); setSobre(null) }}>
                  <span className="ad-ed-num">{i === 0 && c.tipo === 'foto' ? 'Topo' : i + 1}</span>
                  {c.tipo === 'foto' ? (
                    <img src={c.url} alt={`Foto ${i + 1}`} loading="lazy" draggable="false" />
                  ) : (
                    <div className="ad-texto-bloco">
                      <span className="ad-ed-tag">Bloco de texto</span>
                      <input value={c.titulo} onChange={(e) => mudaTexto(i, 'titulo', e.target.value)} placeholder="Título (ex.: Tipografia)" />
                      <textarea rows={3} value={c.pt} onChange={(e) => mudaTexto(i, 'pt', e.target.value)} placeholder="Texto em português" />
                      <textarea rows={2} value={c.en} onChange={(e) => mudaTexto(i, 'en', e.target.value)} placeholder="Texto em inglês (opcional)" />
                    </div>
                  )}
                  <div className="ad-ed-item-acoes">
                    <button type="button" onClick={() => moverItem(i, -1)} disabled={i === 0} aria-label="Mover para antes" title="Mover para antes">←</button>
                    <button type="button" onClick={() => moverItem(i, 1)} disabled={i === f.conteudo.length - 1} aria-label="Mover para depois" title="Mover para depois">→</button>
                    <button type="button" className="ad-tirar" onClick={() => tirar('conteudo', i)} aria-label="Remover" title="Remover">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12M10 7V5h4v2M8 7l1 12h6l1-12" /></svg>
                    </button>
                  </div>
                </li>
              ))}
            </ol>

            <div className="ad-ed-adicionar">
              <Soltar varias ocupado={!!enviando} titulo="Adicionar fotos" dica="Arraste várias fotos para cá ou clique para escolher"
                onArquivos={(a) => subir(a, 'conteudo')} />
              <button type="button" className="ad-ed-addtexto" onClick={novoTexto}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h9" /></svg>
                <b>Bloco de texto</b><span className="ad-mudo">Ex.: Tipografia, Paleta de cores</span>
              </button>
            </div>
          </section>
        </div>

        <aside className="ad-ed-lado">
          <section className="ad-bloco ad-ed-previa">
            <div className="ad-bloco-cab"><h2>Prévia</h2><span className="ad-mudo">como aparece no site</span></div>
            <div className={'ad-ed-vitrine' + (f.na_vitrine && f.publicado ? '' : ' apagada')}>
              {f.capa_url ? <img src={f.capa_url} alt="" /> : <span className="ad-ed-semcapa">Sem capa</span>}
              <div className="ad-ed-vitrine-txt">
                <small>{tipo || 'Segmento · Serviço'}</small>
                <strong>{(f.nome || 'Nome do projeto').toUpperCase()}</strong>
                <span className="ad-ed-vitrine-bt">Ver case ↗</span>
              </div>
            </div>
            <div className="ad-ed-faixa">
              <span className={'ad-ed-logo' + (f.na_faixa && f.publicado ? '' : ' apagada')}>
                {f.logo_url ? <img src={f.logo_url} alt="" /> : <span>Sem logo</span>}
              </span>
              <span className="ad-mudo">Assim fica na faixa de logos{!(f.na_faixa && f.publicado) ? ' (desligado)' : ''}.</span>
            </div>
          </section>

          <section className="ad-bloco">
            <div className="ad-bloco-cab"><h2>Onde aparece</h2></div>
            <Chave marcado={f.publicado} onChange={muda('publicado')} titulo="Publicado no site" dica="Desligado: fica como rascunho, só a equipe vê." />
            <Chave marcado={f.na_vitrine} onChange={muda('na_vitrine')} titulo="Vitrine de Projetos" dica="Carrossel grande da página inicial. Precisa de capa." />
            <Chave marcado={f.na_faixa} onChange={muda('na_faixa')} titulo="Faixa de logos" dica="A faixa que passa sozinha. Precisa de logo." />
            {f.link_case && (
              <p className="ad-mudo ad-ed-antiga">
                Usa a página de case antiga (<code>{f.link_case}</code>).{' '}
                <button type="button" className="ad-link" onClick={() => setF((x) => ({ ...x, link_case: null }))}>Usar a página nova</button>
              </p>
            )}
          </section>

          {!novo && (
            <button type="button" className="ad-ed-excluir" onClick={excluir} disabled={salvando}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12M10 7V5h4v2M8 7l1 12h6l1-12" /></svg>
              Excluir projeto
            </button>
          )}
        </aside>
      </form>
    </main>
  )
}

function Campo({ rotulo, valor, onChange, dica }) {
  return (
    <label className="ad-campo">
      <span>{rotulo}</span>
      <input value={valor} onChange={onChange} placeholder={dica} />
    </label>
  )
}

/* Área para soltar imagens (arrastar do computador) ou clicar para escolher */
function Soltar({ titulo, dica, url, logo, varias, ocupado, onArquivos, onTirar }) {
  const [em, setEm] = useState(false)
  const entrada = useRef(null)
  const soltar = (e) => {
    e.preventDefault(); setEm(false)
    const lista = [...(e.dataTransfer?.files || [])].filter((a) => a.type.startsWith('image/'))
    if (lista.length && !ocupado) onArquivos(varias ? lista : [lista[0]])
  }
  return (
    <div className={'ad-soltar2' + (em ? ' em' : '') + (url ? ' tem' : '') + (logo ? ' logo' : '') + (varias ? ' varias' : '') + (ocupado ? ' ocupado' : '')}
      onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setEm(true) } }}
      onDragLeave={() => setEm(false)} onDrop={soltar}>
      <input ref={entrada} type="file" accept="image/*" multiple={!!varias} hidden disabled={ocupado}
        onChange={(e) => { onArquivos(e.target.files); e.target.value = '' }} />
      {url ? (
        <>
          <img src={url} alt={titulo} />
          <div className="ad-soltar2-acoes">
            <span className="ad-soltar2-nome">{titulo}</span>
            <button type="button" className="ad-bt ad-bt-peq" onClick={() => entrada.current?.click()} disabled={ocupado}>Trocar</button>
            <button type="button" className="ad-bt ad-bt-peq ad-bt-leve" onClick={onTirar}>Remover</button>
          </div>
        </>
      ) : (
        <button type="button" className="ad-soltar2-vazio" onClick={() => entrada.current?.click()} disabled={ocupado}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></svg>
          <b>{em ? 'Solte aqui' : varias ? titulo : `Enviar ${titulo.toLowerCase()}`}</b>
          <span className="ad-mudo">{dica}</span>
        </button>
      )}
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
