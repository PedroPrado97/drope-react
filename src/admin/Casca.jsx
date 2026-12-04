import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Painel from './Painel.jsx'
import VisaoGeral from './VisaoGeral.jsx'
import Pedidos from './Pedidos.jsx'
import TrocarSenha from './TrocarSenha.jsx'

/* Moldura do painel: barra de cima e as três abas.
   A aba aberta fica no endereço (/admin#pedidos), então recarregar a página não perde o lugar. */
const ABAS = [
  { id: 'visao', txt: 'Visão geral' },
  { id: 'pedidos', txt: 'Pedidos' },
  { id: 'projetos', txt: 'Projetos' },
]
const abaDoEndereco = () => {
  const h = location.hash.replace('#', '')
  return ABAS.some((a) => a.id === h) ? h : 'visao'
}

export default function Casca({ email }) {
  const [aba, setAba] = useState(abaDoEndereco)
  const [senhaAberta, setSenhaAberta] = useState(false)
  const [novos, setNovos] = useState(0)

  const contarNovos = () => {
    supabase.from('pedidos').select('id', { count: 'exact', head: true }).eq('status', 'novo')
      .then(({ count }) => setNovos(count || 0))
  }

  useEffect(() => {
    contarNovos()
    const volta = () => setAba(abaDoEndereco())
    window.addEventListener('hashchange', volta)
    /* confere pedidos novos a cada minuto */
    const t = setInterval(contarNovos, 60000)
    return () => { window.removeEventListener('hashchange', volta); clearInterval(t) }
  }, [])

  const ir = (id) => {
    history.replaceState(null, '', '#' + id)
    setAba(id)
    window.scrollTo(0, 0)
  }

  return (
    <div className="ad">
      <header className="ad-topo">
        <div className="ad-wrap ad-topo-in">
          <a href="/admin" className="ad-marca">
            <img src="/images/logo-branco.webp" alt="Drope Studio" />
            <span>Painel</span>
          </a>
          <nav className="ad-topo-nav">
            <span className="ad-mudo ad-email">{email}</span>
            <a className="ad-bt ad-bt-leve" href="/" target="_blank" rel="noopener">Ver site ↗</a>
            <button className="ad-bt ad-bt-leve" onClick={() => setSenhaAberta(true)}>Trocar senha</button>
            <button className="ad-bt ad-bt-leve" onClick={() => supabase.auth.signOut()}>Sair</button>
          </nav>
        </div>
        <div className="ad-wrap">
          <nav className="ad-abas" role="tablist" aria-label="Partes do painel">
            {ABAS.map((a) => (
              <button key={a.id} role="tab" aria-selected={aba === a.id}
                className={'ad-aba' + (aba === a.id ? ' on' : '')} onClick={() => ir(a.id)}>
                {a.txt}
                {a.id === 'pedidos' && novos > 0 && <span className="ad-contador" aria-label={`${novos} novos`}>{novos}</span>}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {aba === 'visao' && <VisaoGeral onVerPedidos={() => ir('pedidos')} />}
      {aba === 'pedidos' && <Pedidos onMudou={contarNovos} />}
      {aba === 'projetos' && <Painel />}

      {senhaAberta && <TrocarSenha onFechar={() => setSenhaAberta(false)} />}
    </div>
  )
}
