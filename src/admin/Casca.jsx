import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Painel from './Painel.jsx'
import VisaoGeral from './VisaoGeral.jsx'
import Pedidos from './Pedidos.jsx'
import Usuarios from './Usuarios.jsx'
import MinhaConta from './MinhaConta.jsx'
import Avisos from './Avisos.jsx'
import Simbolo from './Simbolo.jsx'
import { AoVivoProvider } from './AoVivo.jsx'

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
    <div className="ad ad-casca">
      <aside className="ad-lateral">
        <a href="/admin" className="ad-lateral-marca" aria-label="Painel Drope Studio">
          <Simbolo className="ad-lateral-simbolo" />
          <span>Drope<br />Studio</span>
        </a>
        <nav className="ad-menu" aria-label="Partes do painel">
          {partes.map((p) => (
            <button key={p.id} className={'ad-menu-item' + (parte === p.id ? ' on' : '')} aria-current={parte === p.id ? 'page' : undefined} onClick={() => ir(p.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={p.icone} /></svg>
              <span>{p.txt}</span>
              {p.id === 'pedidos' && novos > 0 && <span className="ad-contador" aria-label={`${novos} novos`}>{novos}</span>}
            </button>
          ))}
        </nav>
        <div className="ad-lateral-pe">
          <div className="ad-eu">
            <span className="ad-avatar" aria-hidden="true">{primeiroNome.charAt(0).toUpperCase()}</span>
            <span><b>{primeiroNome}</b><small>{acesso.funcao}</small></span>
          </div>
          <a className="ad-lateral-link" href="/" target="_blank" rel="noopener">Ver site ↗</a>
          <button className="ad-lateral-link" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
      </aside>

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
