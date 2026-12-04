import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Simbolo from './Simbolo.jsx'

/* Depois de 5 tentativas erradas seguidas, espera um pouco antes de deixar tentar de novo */
const ESPERA = [0, 0, 0, 0, 0, 30, 60, 120, 300]

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [ver, setVer] = useState(false)
  const [falhas, setFalhas] = useState(() => Number(sessionStorage.getItem('drope-falhas') || 0))
  const [inativo] = useState(() => { const v = sessionStorage.getItem('drope-saiu-inativo'); sessionStorage.removeItem('drope-saiu-inativo'); return !!v })
  const [bloqueadoAte, setBloqueadoAte] = useState(() => Number(sessionStorage.getItem('drope-bloqueio') || 0))

  const entrar = async (e) => {
    e.preventDefault()
    const falta = Math.ceil((bloqueadoAte - Date.now()) / 1000)
    if (falta > 0) return setErro(`Muitas tentativas erradas. Espere ${falta} segundos e tente de novo.`)
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha.trim() })
    setEnviando(false)
    if (!error) { sessionStorage.removeItem('drope-falhas'); sessionStorage.removeItem('drope-bloqueio'); return }
    const n = falhas + 1
    const espera = ESPERA[Math.min(n, ESPERA.length - 1)]
    setFalhas(n); sessionStorage.setItem('drope-falhas', String(n))
    if (espera) { const ate = Date.now() + espera * 1000; setBloqueadoAte(ate); sessionStorage.setItem('drope-bloqueio', String(ate)) }
    if (/rate|too many/i.test(error.message)) setErro('Muitas tentativas. Espere alguns minutos e tente de novo.')
    else if (/banned|bloque/i.test(error.message)) setErro('Este usuário está bloqueado. Fale com um administrador.')
    else setErro(espera ? `E-mail ou senha incorretos. Por segurança, espere ${espera} segundos para tentar de novo.`
      : 'E-mail ou senha incorretos. Confira maiúsculas e minúsculas (use “Mostrar”) e tente de novo.')
  }

  return (
    <div className="ad ad-entrar">
      <div className="ad-entrar-arte" aria-hidden="true">
        <Simbolo className="ad-entrar-simbolo" />
      </div>
      <form className="ad-entrar-form" onSubmit={entrar}>
        <img src="/images/logo-branco.webp" alt="Drope Studio" className="ad-logo" />
        <h1>Painel do estúdio</h1>
        <p className="ad-mudo">Pedidos, projetos e números do site, num lugar só.</p>
        {inativo && <p className="ad-info">Por segurança, você saiu depois de 30 minutos sem usar o painel. Entre de novo.</p>}

        <label className="ad-campo">
          <span>E-mail</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="ad-campo">
          <span>Senha</span>
          <span className="ad-senha">
            <input type={ver ? 'text' : 'password'} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
            <button type="button" className="ad-link" onClick={() => setVer((v) => !v)}>{ver ? 'Esconder' : 'Mostrar'}</button>
          </span>
        </label>

        {erro && <p className="ad-erro" role="alert">{erro}</p>}

        <button className="ad-bt ad-bt-cheio ad-bt-grande" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <a className="ad-link" href="/">Voltar ao site</a>
      </form>
    </div>
  )
}
