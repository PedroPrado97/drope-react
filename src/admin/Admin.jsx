import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Login from './Login.jsx'
import Casca from './Casca.jsx'
import { CodigoDuasEtapas } from './DuasEtapas.jsx'
import FormSenha from './FormSenha.jsx'
import Simbolo from './Simbolo.jsx'
import AvisoAtualizacao from './AvisoAtualizacao.jsx'
import { marcarComoAdmin } from '../lib/rastreio.js'
import './admin.css'
import { aplicarTema } from './tema.js'

aplicarTema()

/* Área da equipe (/admin), passo a passo:
   1) ninguém logado → entrar com e-mail e senha
   2) tem verificação em duas etapas → pede o código do celular
   3) não faz parte da equipe ou está bloqueado → aviso
   4) senha provisória → obriga a criar uma senha própria
   5) tudo certo → painel, mostrando só o que a função da pessoa permite */
export default function Admin() {
  return (
    <>
      <PainelPorEtapa />
      <AvisoAtualizacao />
    </>
  )
}

function PainelPorEtapa() {
  const [sessao, setSessao] = useState(undefined)
  const [etapa, setEtapa] = useState('carregando')
  const [acesso, setAcesso] = useState(null)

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

  const conferir = useCallback(async () => {
    if (sessao === undefined) return
    if (!sessao) { setEtapa('login'); setAcesso(null); return }
    const { data: nivel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (nivel && nivel.nextLevel === 'aal2' && nivel.currentLevel !== 'aal2') { setEtapa('codigo'); return }
    const { data } = await supabase.rpc('meu_acesso')
    if (!data) { setEtapa('sem-acesso'); return }
    if (!data.ativo) { setEtapa('bloqueado'); return }
    setAcesso(data)
    if (data.permissoes.length) marcarComoAdmin()
    setEtapa(data.trocar_senha ? 'nova-senha' : 'painel')
  }, [sessao])

  useEffect(() => { conferir() }, [conferir])

  if (etapa === 'carregando') return <div className="ad ad-centro"><Simbolo className="ad-carregando" /></div>
  if (etapa === 'login') return <Login />
  if (etapa === 'codigo') return <CodigoDuasEtapas onPronto={conferir} />
  if (etapa === 'sem-acesso' || etapa === 'bloqueado') {
    return (
      <div className="ad ad-centro">
        <div className="ad-cartao ad-entrada">
          <h1>{etapa === 'bloqueado' ? 'Acesso bloqueado' : 'Sem acesso ao painel'}</h1>
          <p className="ad-mudo">
            {etapa === 'bloqueado'
              ? 'Um administrador bloqueou este usuário. Fale com ele para liberar de novo.'
              : 'Este e-mail não faz parte da equipe. Peça a um administrador para te cadastrar.'}
          </p>
          <button className="ad-bt" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
      </div>
    )
  }
  if (etapa === 'nova-senha') {
    return (
      <div className="ad ad-centro">
        <div className="ad-cartao ad-entrada">
          <h1>Crie a sua senha</h1>
          <p className="ad-mudo">Você entrou com uma senha provisória. Escolha agora uma senha só sua para continuar.</p>
          <FormSenha botao="Salvar e entrar no painel" onPronto={conferir} />
          <button className="ad-link" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
      </div>
    )
  }
  return <Casca acesso={acesso} onAtualizar={conferir} />
}
