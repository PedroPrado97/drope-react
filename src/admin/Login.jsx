import { useState } from 'react'
import { supabase } from '../lib/supabase.js'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [ver, setVer] = useState(false)

  const entrar = async (e) => {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha.trim() })
    setEnviando(false)
    if (error) setErro('E-mail ou senha incorretos. Confira letras maiúsculas e minúsculas (use "Mostrar senha") e tente de novo.')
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
          <span className="ad-senha">
            <input type={ver ? 'text' : 'password'} autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
            <button type="button" className="ad-link" onClick={() => setVer((v) => !v)}>{ver ? 'Esconder' : 'Mostrar senha'}</button>
          </span>
        </label>

        {erro && <p className="ad-erro" role="alert">{erro}</p>}

        <button className="ad-bt ad-bt-cheio" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <a className="ad-link" href="/">← Voltar ao site</a>
      </form>
    </div>
  )
}
