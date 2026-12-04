import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Painel from './Painel.jsx'
import VisaoGeral from './VisaoGeral.jsx'
import Pedidos from './Pedidos.jsx'
import Usuarios from './Usuarios.jsx'
import MinhaConta from './MinhaConta.jsx'
import Avisos from './Avisos.jsx'
import Simbolo from './Simbolo.jsx'
import Avatar from './Avatar.jsx'
import { useTema } from './tema.js'
import { AoVivoProvider, useAoVivo } from './AoVivo.jsx'

/* Moldura do painel: menu lateral (embaixo no celular) com só as partes que a função da pessoa permite.
   A parte aberta fica no endereço (/admin#pedidos). Sem uso por 30 minutos, sai sozinho. */
const PARTES = [
  { id: 'visao', txt: 'Visão geral', pode: 'ver_visao', icone: 'M4 19V9m6 10V5m6 14v-7m4 7H2' },
  { id: 'pedidos', txt: 'Pedidos', pode: 'ver_pedidos', icone: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5' },
  { id: 'projetos', txt: 'Projetos', pode: 'editar_projetos', icone: 'M3 5h7v6H3zM14 5h7v14h-7zM3 15h7v4H3z' },
  { id: 'usuarios', txt: 'Usuários', pode: 'gerenciar_usuarios', icone: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 10c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 0 0 0-6m5 16c0-3-2-5-4-5.5' },
  { id: 'conta', txt: 'Minha conta', pode: null, icone: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-8 10c0-4.5 3.5-7 8-7s8 2.5 8 7' },
]
const INATIVO_MS = 30 * 60 * 1000

export default function Casca({ acesso, onAtualizar }) {
  const pode = (p) => !p || acesso.permissoes.includes(p)
  const partes = useMemo(() => PARTES.filter((p) => pode(p.pode)), [acesso])
  const daUrl = () => {
    const h = location.hash.replace('#', '')
    return partes.some((p) => p.id === h) ? h : partes[0].id
  }
  const [parte, setParte] = useState(daUrl)
  const [recolhido, setRecolhido] = useState(() => { try { return localStorage.getItem('drope-menu-recolhido') === '1' } catch { return false } })
  const alternarMenu = () => setRecolhido((v) => { try { localStorage.setItem('drope-menu-recolhido', v ? '0' : '1') } catch { /* segue */ } return !v })
  const [novos, setNovos] = useState(0)

  const contarNovos = () => {
    if (!pode('ver_pedidos')) return
    supabase.from('pedidos').select('id', { count: 'exact', head: true }).eq('status', 'novo')
      .then(({ count }) => setNovos(count || 0))
  }

  useEffect(() => {
    contarNovos()
    const volta = () => setParte(daUrl())
    window.addEventListener('hashchange', volta)
    const t = setInterval(contarNovos, 60000)
    /* saída automática por falta de uso */
    let ultimo = Date.now()
    const mexeu = () => { ultimo = Date.now() }
    const eventos = ['pointerdown', 'keydown', 'scroll', 'pointermove']
    eventos.forEach((e) => window.addEventListener(e, mexeu, { passive: true }))
    const vigia = setInterval(() => {
      if (Date.now() - ultimo > INATIVO_MS) {
        sessionStorage.setItem('drope-saiu-inativo', '1')
        supabase.auth.signOut()
      }
    }, 30000)
    return () => {
      window.removeEventListener('hashchange', volta); clearInterval(t); clearInterval(vigia)
      eventos.forEach((e) => window.removeEventListener(e, mexeu))
    }
  }, [])

  const ir = (id) => {
    history.replaceState(null, '', '#' + id)
    setParte(id)
    window.scrollTo(0, 0)
  }

  const primeiroNome = (acesso.nome || acesso.email).split(' ')[0]

  return (
    <AoVivoProvider permissoes={acesso.permissoes} onPedido={contarNovos}>
    <div className={'ad ad-casca' + (recolhido ? ' recolhido' : '')}>
      <Lateral partes={partes} parte={parte} ir={ir} novos={novos} nome={primeiroNome} foto={acesso.foto_url} funcao={acesso.funcao} recolhido={recolhido} onAlternar={alternarMenu} />

      <div className="ad-conteudo" key={parte}>
        {parte === 'visao' && <VisaoGeral nome={primeiroNome} acesso={acesso} onVerPedidos={() => ir('pedidos')} />}
        {parte === 'pedidos' && <Pedidos podeEditar={pode('editar_pedidos')} onMudou={contarNovos} />}
        {parte === 'projetos' && <Painel />}
        {parte === 'usuarios' && <Usuarios />}
        {parte === 'conta' && <MinhaConta acesso={acesso} onMudou={onAtualizar} />}
      </div>
      <Avisos />
    </div>
    </AoVivoProvider>
  )
}

/* Menu: lateral no computador; no celular vira um dock de vidro flutuante.
   Uma "lente" desliza até o item escolhido (mede o botão e anima posição e tamanho). */
function Lateral({ partes, parte, ir, novos, nome, foto, funcao, recolhido, onAlternar }) {
  const [, mudarTema, temaAtual] = useTema()
  const aoVivo = useAoVivo()
  const online = (aoVivo?.online || []).filter((p) => !p.equipe).length
  const menu = useRef(null)
  const [lente, setLente] = useState(null)

  useLayoutEffect(() => {
    const medir = () => {
      const bt = menu.current?.querySelector(`[data-parte="${parte}"]`)
      if (!bt) return
      setLente({ x: bt.offsetLeft, y: bt.offsetTop, w: bt.offsetWidth, h: bt.offsetHeight })
    }
    medir()
    const ro = new ResizeObserver(medir)
    if (menu.current) ro.observe(menu.current)
    window.addEventListener('resize', medir)
    return () => { ro.disconnect(); window.removeEventListener('resize', medir) }
  }, [parte, partes.length, recolhido])

  return (
    <aside className="ad-lateral">
      <div className="ad-lateral-cab">
        <a href="/admin" className="ad-lateral-marca" aria-label="Painel Drope Studio">
          <Simbolo className="ad-lateral-simbolo" />
          <span className="ad-some">Drope<br />Studio</span>
        </a>
        <button className="ad-recolher" onClick={onAlternar} aria-expanded={!recolhido}
          aria-label={recolhido ? 'Abrir o menu' : 'Recolher o menu'} title={recolhido ? 'Abrir o menu' : 'Recolher o menu'}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /><path className="ad-recolher-seta" d="M15.5 10l-2 2 2 2" /></svg>
        </button>
      </div>
      <nav className="ad-menu" aria-label="Partes do painel" ref={menu}>
        {lente && (
          <span className="ad-lente" aria-hidden="true"
            style={{ transform: `translate(${lente.x}px, ${lente.y}px)`, width: lente.w, height: lente.h }} />
        )}
        {partes.map((p, i) => (
          <button key={p.id} data-parte={p.id} style={{ '--i': i }} title={recolhido ? p.txt : undefined}
            className={'ad-menu-item' + (parte === p.id ? ' on' : '')} aria-current={parte === p.id ? 'page' : undefined} onClick={() => ir(p.id)}>
            <span className="ad-menu-icone">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={p.icone} /></svg>
              {p.id === 'pedidos' && novos > 0 && <span className="ad-contador" aria-label={`${novos} novos`}>{novos}</span>}
            </span>
            <span className="ad-menu-txt ad-some">{p.txt}</span>
            {p.id === 'visao' && online > 0 && (
              <span className="ad-menu-vivo" title={`${online} ${online === 1 ? 'pessoa' : 'pessoas'} no site agora`}>
                <span className="ad-pulso" aria-hidden="true" />{online}
              </span>
            )}
          </button>
        ))}
      </nav>
      <div className="ad-lateral-pe">
        <button className="ad-eu" onClick={() => ir('conta')} title="Minha conta">
          <Avatar nome={nome} foto={foto} />
          <span className="ad-some"><b>{nome}</b><small>{funcao}</small></span>
        </button>
        <button className={'ad-tema-bt' + (temaAtual === 'claro' ? ' claro' : '')} onClick={(e) => mudarTema(temaAtual === 'claro' ? 'escuro' : 'claro', e)}
          aria-label={temaAtual === 'claro' ? 'Mudar para modo escuro' : 'Mudar para modo claro'} title={temaAtual === 'claro' ? 'Modo escuro' : 'Modo claro'}>
          <span className="ad-tema-trilho" aria-hidden="true">
            <span className="ad-tema-bola">
              <svg className="ad-tema-lua" viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>
              <svg className="ad-tema-sol" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
            </span>
          </span>
          <span className="ad-some">{temaAtual === 'claro' ? 'Modo claro' : 'Modo escuro'}</span>
        </button>
        <div className="ad-lateral-acoes">
          <a className="ad-lateral-link" href="/" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
            <span className="ad-some">Ver site</span>
          </a>
          <button className="ad-lateral-link" onClick={() => supabase.auth.signOut()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" /></svg>
            <span className="ad-some">Sair</span>
          </button>
        </div>
      </div>
    </aside>
  )
}
