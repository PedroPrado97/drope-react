import { useState } from 'react'
import { supabase } from '../lib/supabase.js'

export default function TrocarSenha({ onFechar }) {
  const [senha, setSenha] = useState('')
  const [repete, setRepete] = useState('')
  const [msg, setMsg] = useState(null)
  const [enviando, setEnviando] = useState(false)

  const salvar = async (e) => {
    e.preventDefault()
    if (senha.length < 8) return setMsg({ erro: 'A senha precisa ter pelo menos 8 caracteres.' })
    if (senha !== repete) return setMsg({ erro: 'As duas senhas não estão iguais.' })
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setEnviando(false)
    if (error) setMsg({ erro: 'Não foi possível trocar a senha. Tente outra senha.' })
    else setMsg({ ok: 'Senha trocada! Use a nova senha na próxima vez que entrar.' })
  }

  return (
    <div className="ad-fundo" onClick={onFechar}>
      <form className="ad-cartao ad-modal" onClick={(e) => e.stopPropagation()} onSubmit={salvar}>
        <h2>Trocar senha</h2>
        <label className="ad-campo">
          <span>Nova senha</span>
          <input type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} autoFocus />
        </label>
        <label className="ad-campo">
          <span>Repita a nova senha</span>
          <input type="password" autoComplete="new-password" value={repete} onChange={(e) => setRepete(e.target.value)} />
        </label>
        {msg?.erro && <p className="ad-erro" role="alert">{msg.erro}</p>}
        {msg?.ok && <p className="ad-ok" role="status">{msg.ok}</p>}
        <div className="ad-linha">
          <button type="button" className="ad-bt ad-bt-leve" onClick={onFechar}>Fechar</button>
          {!msg?.ok && <button className="ad-bt ad-bt-cheio" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar nova senha'}</button>}
        </div>
      </form>
    </div>
  )
}
