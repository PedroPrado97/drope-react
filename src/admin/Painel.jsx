import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Editor from './Editor.jsx'
import { avisar } from './avisos.js'

/* Tela principal do painel: lista de projetos, busca, ordem e botões de ação. */
export default function Painel() {
  const [projetos, setProjetos] = useState(null)
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState(null)      // null = lista; {} = novo; objeto = editar
  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState('todos')
  const [visao, setVisao] = useState(() => { try { return localStorage.getItem('drope-projetos-visao') || 'grade' } catch { return 'grade' } })

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('projetos').select('*')
      .order('ordem', { ascending: true }).order('nome', { ascending: true })
    if (error) setErro('Não foi possível carregar os projetos. Verifique a internet e recarregue a página.')
    else { setErro(''); setProjetos(data) }
  }, [])

  useEffect(() => { carregar() }, [carregar])


  /* Sobe ou desce um projeto na ordem (troca de lugar com o vizinho) */
  const mover = async (i, dir) => {
    const lista = [...projetos]
    const j = i + dir
    if (j < 0 || j >= lista.length) return
    ;[lista[i], lista[j]] = [lista[j], lista[i]]
    const novos = lista.map((p, k) => ({ ...p, ordem: k + 1 }))
    setProjetos(novos)
    const antes = new Map(projetos.map((p) => [p.id, p.ordem]))
    const mudou = novos.filter((p) => antes.get(p.id) !== p.ordem)
    const res = await Promise.all(mudou.map((p) => supabase.from('projetos').update({ ordem: p.ordem }).eq('id', p.id)))
    if (res.some((r) => r.error)) { setErro('Não foi possível salvar a nova ordem. Recarregue a página.'); carregar() }
  }

  /* Liga/desliga direto da lista (No site, Vitrine, Faixa de logos) */
  const trocar = async (p, campo) => {
    const valor = !p[campo]
    setProjetos((lista) => lista.map((x) => (x.id === p.id ? { ...x, [campo]: valor } : x)))
    const { error } = await supabase.from('projetos').update({ [campo]: valor }).eq('id', p.id)
    if (error) { setErro('Não foi possível salvar a mudança. Recarregue a página.'); carregar() }
    else {
      const nomes = { publicado: 'no site', na_vitrine: 'na vitrine', na_faixa: 'na faixa de logos' }
      avisar(`"${p.nome}" ${valor ? 'agora aparece' : 'não aparece mais'} ${nomes[campo]}.`)
    }
  }

  const fecharEditor = (msg) => {
    setEditando(null)
    if (msg) avisar(msg)
    carregar()
    window.scrollTo(0, 0)
  }

  if (editando) {
    return (
      <>
        <Editor
          projeto={editando}
          proximaOrdem={(projetos?.length || 0) + 1}
          onFechar={fecharEditor}
        />
      </>
    )
  }

  const filtro = busca.trim().toLowerCase()
  const FILTROS = [
    { id: 'todos', txt: 'Todos', ok: () => true },
    { id: 'site', txt: 'No site', ok: (p) => p.publicado },
    { id: 'rascunho', txt: 'Rascunhos', ok: (p) => !p.publicado },
    { id: 'vitrine', txt: 'Na vitrine', ok: (p) => p.na_vitrine },
    { id: 'faixa', txt: 'Na faixa de logos', ok: (p) => p.na_faixa },
  ]
  const filtroAtual = FILTROS.find((f) => f.id === tipo) || FILTROS[0]
  const visiveis = (projetos || []).filter((p) => filtroAtual.ok(p) && (!filtro || p.nome.toLowerCase().includes(filtro)))
  const podeOrdenar = !filtro && tipo === 'todos'
  const mudarVisao = (v) => { setVisao(v); try { localStorage.setItem('drope-projetos-visao', v) } catch { /* segue */ } }

  return (
    <main className="ad-wrap ad-pagina ad-projetos">
      <div className="ad-titulo ad-proj-titulo">
        <div>
          <h1>Projetos</h1>
          <p className="ad-mudo">O portfólio do site. Os botões de cada projeto ligam e desligam onde ele aparece; <b>Editar</b> abre tudo (textos, fotos e página do case).</p>
        </div>
        <button className="ad-bt ad-bt-cheio" onClick={() => setEditando({})}>
          <svg className="ad-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span className="ad-proj-novo-txt">Novo projeto</span>
        </button>
      </div>

      {erro && <p className="ad-erro" role="alert">{erro}</p>}

      <div className="ad-barra-ferr">
        <label className="ad-busca-caixa">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input type="search" placeholder="Buscar projeto…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar projeto pelo nome" />
        </label>
        <div className="ad-segmento" role="group" aria-label="Como mostrar">
          <button className={visao === 'grade' ? 'on' : ''} aria-pressed={visao === 'grade'} onClick={() => mudarVisao('grade')}>Grade</button>
          <button className={visao === 'lista' ? 'on' : ''} aria-pressed={visao === 'lista'} onClick={() => mudarVisao('lista')}>Lista</button>
        </div>
      </div>
      <div className="ad-filtros" role="group" aria-label="Filtrar projetos">
        {FILTROS.map((f) => (
          <button key={f.id} className={'ad-filtro' + (tipo === f.id ? ' on' : '')} onClick={() => setTipo(f.id)}>
            {f.txt} <span>{projetos ? projetos.filter(f.ok).length : '…'}</span>
          </button>
        ))}
      </div>

      <p className="ad-proj-legenda" aria-hidden="true">
        <span><svg viewBox="0 0 24 24"><path d={ICONES.publicado} /></svg>No site</span>
        <span><svg viewBox="0 0 24 24"><path d={ICONES.na_vitrine} /></svg>Vitrine</span>
        <span><svg viewBox="0 0 24 24"><path d={ICONES.na_faixa} /></svg>Faixa de logos</span>
        <span>— toque no ícone para ligar ou desligar</span>
      </p>
      {!projetos && !erro && <div className="ad-grade-proj">{[0, 1, 2, 3, 4, 5].map((k) => <div key={k} className="ad-esqueleto" style={{ height: 300 }} />)}</div>}
      {projetos && visiveis.length === 0 && (
        <div className="ad-vazio"><p><b>Nenhum projeto aqui.</b></p><p className="ad-mudo">Mude o filtro ou a busca, ou clique em Novo projeto.</p></div>
      )}
      {projetos && !podeOrdenar && visiveis.length > 0 && <p className="ad-mudo ad-nota-ordem">Para mudar a ordem, escolha “Todos” e limpe a busca.</p>}

      <ul className={visao === 'grade' ? 'ad-grade-proj' : 'ad-lista'}>
        {visiveis.map((p, k) => {
          const i = projetos.indexOf(p)
          const ordem = podeOrdenar && (
            <span className="ad-ordem">
              <button title="Mover para antes" aria-label={`Mover ${p.nome} para antes`} disabled={i === 0} onClick={() => mover(i, -1)}>{visao === 'grade' ? '←' : '↑'}</button>
              <button title="Mover para depois" aria-label={`Mover ${p.nome} para depois`} disabled={i === projetos.length - 1} onClick={() => mover(i, 1)}>{visao === 'grade' ? '→' : '↓'}</button>
            </span>
          )
          const selos = (
            <div className="ad-selos">
              <Botao p={p} campo="publicado" txt="No site" onTrocar={trocar} />
              <Botao p={p} campo="na_vitrine" txt="Vitrine" falta={!p.capa_url && 'Precisa de capa: abra em Editar e envie a capa'} onTrocar={trocar} />
              <Botao p={p} campo="na_faixa" txt="Faixa de logos" falta={!p.logo_url && 'Precisa de logo: abra em Editar e envie o logo'} onTrocar={trocar} />
            </div>
          )
          if (visao === 'grade') {
            return (
              <li key={p.id} className={'ad-card-proj' + (p.publicado ? '' : ' ad-rascunho')} style={{ '--i': Math.min(k, 12) }}>
                <button className="ad-card-capa" onClick={() => setEditando(p)} aria-label={`Editar ${p.nome}`}>
                  {p.capa_url ? <img src={p.capa_url} alt="" loading="lazy" />
                    : p.logo_url ? <span className="ad-card-so-logo"><img src={p.logo_url} alt="" loading="lazy" /></span>
                    : <span className="ad-mudo">Sem imagem</span>}
                  {p.capa_url && p.logo_url && <span className="ad-card-logo"><img src={p.logo_url} alt="" loading="lazy" /></span>}
                  <span className={'ad-card-estado' + (p.publicado ? ' on' : '')}>{p.publicado ? 'No site' : 'Rascunho'}</span>
                  <span className="ad-card-editar" aria-hidden="true">Editar</span>
                </button>
                <div className="ad-card-corpo">
                  <div className="ad-card-tit">
                    <strong>{p.nome}</strong>
                    {podeOrdenar && <span className="ad-card-pos">#{i + 1}</span>}
                  </div>
                  <span className="ad-mudo">{[p.segmento, p.servico].filter(Boolean).join(' · ') || 'Sem segmento'}</span>
                  {selos}
                  <div className="ad-card-pe">
                    {ordem || <span />}
                    <button className="ad-bt ad-bt-leve ad-bt-peq" onClick={() => setEditando(p)}>Editar</button>
                  </div>
                </div>
              </li>
            )
          }
          return (
            <li key={p.id} className={'ad-item' + (p.publicado ? '' : ' ad-rascunho')}>
              <div className="ad-thumb">
                {p.capa_url ? <img src={p.capa_url} alt="" loading="lazy" />
                  : p.logo_url ? <img className="ad-thumb-logo" src={p.logo_url} alt="" loading="lazy" />
                  : <span>sem imagem</span>}
              </div>
              <div className="ad-item-txt">
                <strong>{p.nome}</strong>
                <span className="ad-mudo">{[p.segmento, p.servico].filter(Boolean).join(' · ') || '—'}</span>
                {selos}
              </div>
              <div className="ad-item-acoes">
                {ordem}
                <button className="ad-bt" onClick={() => setEditando(p)}>Editar</button>
              </div>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

const ICONES = {
  publicado: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z',
  na_vitrine: 'M3 6h18v12H3zM7 18v2M17 18v2M3 14h18',
  na_faixa: 'M3 9h18M3 15h18M7 9v6M12 9v6M17 9v6',
}
function Botao({ p, campo, txt, falta, onTrocar }) {
  const ligado = p[campo]
  const bloqueado = !ligado && falta
  return (
    <button type="button" className={'ad-selo ad-selo-bt' + (ligado ? ' ad-selo-on' : '')}
      aria-pressed={ligado} disabled={!!bloqueado}
      title={bloqueado ? falta : `${txt}: ${ligado ? 'ligado (toque para tirar)' : 'desligado (toque para ligar)'}`}
      aria-label={`${txt}: ${ligado ? 'ligado' : 'desligado'}`}
      onClick={() => onTrocar(p, campo)}>
      <span className="ad-selo-marca" aria-hidden="true">{ligado ? '✓' : '○'}</span>
      <svg className="ad-selo-ico" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONES[campo]} /></svg>
      <span className="ad-selo-txt">{txt}</span>
    </button>
  )
}
