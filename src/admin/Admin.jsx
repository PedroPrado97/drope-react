import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Login from './Login.jsx'
import Casca from './Casca.jsx'
import { marcarComoAdmin } from '../lib/rastreio.js'
import './admin.css'

/* Área do Pedro (/admin).
   1) Ninguém logado → tela de login.
   2) Logado, mas não é administrador → aviso.
   3) Logado e administrador → painel de projetos. */
export default function Admin() {
  const [sessao, setSessao] = useState(undefined)
  const [ehAdmin, setEhAdmin] = useState(undefined)

  useEffect(() => {
    document.title = 'Painel | Drope Studio'
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex,nofollow'
    document.head.appendChild(meta)

    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_ev, s) => setSessao(s))
    return () => { data.subscription.unsubscribe(); meta.remove() }
  }, [])

  useEffect(() => {
    if (!sessao) { setEhAdmin(undefined); return }
    supabase.rpc('is_admin').then(({ data }) => {
      setEhAdmin(Boolean(data))
      /* este navegador é do Pedro: as visitas dele não entram na contagem */
      if (data) marcarComoAdmin()
    })
  }, [sessao])

  if (sessao === undefined || (sessao && ehAdmin === undefined)) {
    return <div className="ad ad-centro"><p className="ad-mudo">Carregando…</p></div>
  }
  if (!sessao) return <Login />
  if (!ehAdmin) {
    return (
      <div className="ad ad-centro">
        <div className="ad-cartao">
          <h1>Sem permissão</h1>
          <p className="ad-mudo">Este usuário não tem acesso ao painel.</p>
          <button className="ad-bt" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
      </div>
    )
  }
  return <Casca email={sessao.user.email} />
}
