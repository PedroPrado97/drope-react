import { useState } from 'react'
import { supabase } from '../lib/supabase.js'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const entrar = async (e) => {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    setEnviando(false)
    if (error) setErro('E-mail ou senha incorretos. Confira e tente de novo.')
  }

  return (
    <div className="ad ad-centro">
      <form className="ad-cartao ad-login" onSubmit={entrar}>
        <img src="/images/logo-branco.webp" alt="Drope Studio" className="ad-logo" />
        <h1>Painel do estúdio</h1>
        <p className="ad-mudo">Entre para cadastrar e editar os projetos do site.</p>

        <label className="ad-campo">
          <span>E-mail</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="ad-campo">
          <span>Senha</span>
          <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </label>

        {erro && <p className="ad-erro" role="alert">{erro}</p>}

        <button className="ad-bt ad-bt-cheio" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <a className="ad-link" href="/">← Voltar ao site</a>
      </form>
    </div>
  )
}
