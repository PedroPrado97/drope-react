import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Editor from './Editor.jsx'
import TrocarSenha from './TrocarSenha.jsx'

/* Tela principal do painel: lista de projetos, busca, ordem e botões de ação. */
export default function Painel({ email }) {
  const [projetos, setProjetos] = useState(null)
  const [erro, setErro] = useState('')
  const [editando, setEditando] = useState(null)      // null = lista; {} = novo; objeto = editar
  const [senhaAberta, setSenhaAberta] = useState(false)
  const [busca, setBusca] = useState('')
  const [aviso, setAviso] = useState('')

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('projetos').select('*')
      .order('ordem', { ascending: true }).order('nome', { ascending: true })
    if (error) setErro('Não foi possível carregar os projetos. Verifique a internet e recarregue a página.')
    else { setErro(''); setProjetos(data) }
  }, [])

  useEffect(() => { carregar() }, [carregar])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(''), 3500)
    return () => clearTimeout(t)
  }, [aviso])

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
      setAviso(`"${p.nome}" ${valor ? 'agora aparece' : 'não aparece mais'} ${nomes[campo]}.`)
    }
  }

  const fecharEditor = (msg) => {
    setEditando(null)
    if (msg) setAviso(msg)
    carregar()
    window.scrollTo(0, 0)
  }

  if (editando) {
    return (
      <div className="ad">
        <Topo email={email} onSenha={() => setSenhaAberta(true)} />
        <Editor
          projeto={editando}
          proximaOrdem={(projetos?.length || 0) + 1}
          onFechar={fecharEditor}
        />
        {senhaAberta && <TrocarSenha onFechar={() => setSenhaAberta(false)} />}
      </div>
    )
  }

  const filtro = busca.trim().toLowerCase()
  const visiveis = (projetos || []).filter((p) => !filtro || p.nome.toLowerCase().includes(filtro))

  return (
    <div className="ad">
      <Topo email={email} onSenha={() => setSenhaAberta(true)} />

      <main className="ad-wrap">
        <div className="ad-titulo">
          <div>
            <h1>Projetos</h1>
            <p className="ad-mudo">
              Tudo que aparece no site sai daqui. Clique em <b>Editar</b> para mudar um projeto
              ou em <b>Novo projeto</b> para cadastrar um. Os botões verdes de cada projeto ligam e desligam
              onde ele aparece: <b>No site</b>, na <b>Vitrine</b> (carrossel grande) e na <b>Faixa de logos</b> (a faixa que passa sozinha).
            </p>
          </div>
          <button className="ad-bt ad-bt-cheio" onClick={() => setEditando({})}>+ Novo projeto</button>
        </div>

        {aviso && <p className="ad-ok" role="status">{aviso}</p>}
        {erro && <p className="ad-erro" role="alert">{erro}</p>}

        <div className="ad-ferramentas">
          <input className="ad-busca" type="search" placeholder="Buscar pelo nome…" value={busca} onChange={(e) => setBusca(e.target.value)} />
          {projetos && <span className="ad-mudo">{projetos.length} projetos</span>}
        </div>

        {!projetos && !erro && <p className="ad-mudo">Carregando…</p>}

        <ul className="ad-lista">
          {visiveis.map((p) => {
            const i = projetos.indexOf(p)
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
                  <div className="ad-selos">
                    <Botao p={p} campo="publicado" txt="No site" onTrocar={trocar} />
                    <Botao p={p} campo="na_vitrine" txt="Vitrine" falta={!p.capa_url && 'Precisa de capa: abra em Editar e envie a capa'} onTrocar={trocar} />
                    <Botao p={p} campo="na_faixa" txt="Faixa de logos" falta={!p.logo_url && 'Precisa de logo: abra em Editar e envie o logo'} onTrocar={trocar} />
                  </div>
                </div>
                <div className="ad-item-acoes">
                  {!filtro && (
                    <span className="ad-ordem">
                      <button title="Subir na ordem" aria-label={`Subir ${p.nome}`} disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                      <button title="Descer na ordem" aria-label={`Descer ${p.nome}`} disabled={i === projetos.length - 1} onClick={() => mover(i, 1)}>↓</button>
                    </span>
                  )}
                  <button className="ad-bt" onClick={() => setEditando(p)}>Editar</button>
                </div>
              </li>
            )
          })}
        </ul>
      </main>

      {senhaAberta && <TrocarSenha onFechar={() => setSenhaAberta(false)} />}
    </div>
  )
}

function Botao({ p, campo, txt, falta, onTrocar }) {
  const ligado = p[campo]
  const bloqueado = !ligado && falta
  return (
    <button type="button" className={'ad-selo ad-selo-bt' + (ligado ? ' ad-selo-on' : '')}
      aria-pressed={ligado} disabled={!!bloqueado}
      title={bloqueado ? falta : ligado ? 'Clique para tirar' : 'Clique para mostrar'}
      onClick={() => onTrocar(p, campo)}>
      <span aria-hidden="true">{ligado ? '✓' : '○'}</span> {txt}
    </button>
  )
}

function Topo({ email, onSenha }) {
  return (
    <header className="ad-topo">
      <div className="ad-wrap ad-topo-in">
        <a href="/admin" className="ad-marca">
          <img src="/images/logo-branco.webp" alt="Drope Studio" />
          <span>Painel</span>
        </a>
        <nav className="ad-topo-nav">
          <span className="ad-mudo ad-email">{email}</span>
          <a className="ad-bt ad-bt-leve" href="/" target="_blank" rel="noopener">Ver site ↗</a>
          <button className="ad-bt ad-bt-leve" onClick={onSenha}>Trocar senha</button>
          <button className="ad-bt ad-bt-leve" onClick={() => supabase.auth.signOut()}>Sair</button>
        </nav>
      </div>
    </header>
  )
}
