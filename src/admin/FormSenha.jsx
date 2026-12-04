import { useState } from 'react'
import { supabase } from '../lib/supabase.js'

/* Regras de senha forte, mostradas enquanto a pessoa digita */
const REGRAS = [
  { txt: 'Pelo menos 10 caracteres', ok: (s) => s.length >= 10 },
  { txt: 'Uma letra maiúscula e uma minúscula', ok: (s) => /[a-z]/.test(s) && /[A-Z]/.test(s) },
  { txt: 'Pelo menos um número', ok: (s) => /\d/.test(s) },
  { txt: 'Um símbolo (ex.: ! @ # -)', ok: (s) => /[^A-Za-z0-9]/.test(s) },
]

export default function FormSenha({ onPronto, botao = 'Salvar nova senha' }) {
  const [senha, setSenha] = useState('')
  const [repete, setRepete] = useState('')
  const [ver, setVer] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const forte = REGRAS.every((r) => r.ok(senha))

  const salvar = async (e) => {
    e.preventDefault()
    setErro('')
    if (!forte) return setErro('A senha ainda não cumpre todas as regras da lista.')
    if (senha !== repete) return setErro('As duas senhas não estão iguais.')
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    if (error) {
      setEnviando(false)
      const msg = /same|different/i.test(error.message) ? 'A nova senha precisa ser diferente da atual.'
        : /weak|pwned|leaked/i.test(error.message) ? 'Essa senha é conhecida em vazamentos. Escolha outra.'
        : /reauth|recent/i.test(error.message) ? 'Por segurança, saia e entre de novo antes de trocar a senha.'
        : 'Não foi possível trocar a senha. Tente outra.'
      return setErro(msg)
    }
    await supabase.rpc('senha_trocada')
    setEnviando(false)
    setSenha(''); setRepete('')
    onPronto?.()
  }

  return (
    <form className="ad-form-senha" onSubmit={salvar}>
      <label className="ad-campo">
        <span>Nova senha</span>
        <span className="ad-senha">
          <input type={ver ? 'text' : 'password'} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
          <button type="button" className="ad-link" onClick={() => setVer((v) => !v)}>{ver ? 'Esconder' : 'Mostrar'}</button>
        </span>
      </label>
      <ul className="ad-regras">
        {REGRAS.map((r) => <li key={r.txt} className={r.ok(senha) ? 'ok' : ''}><span aria-hidden="true">{r.ok(senha) ? '✓' : '·'}</span>{r.txt}</li>)}
      </ul>
      <label className="ad-campo">
        <span>Repita a nova senha</span>
        <input type={ver ? 'text' : 'password'} autoComplete="new-password" value={repete} onChange={(e) => setRepete(e.target.value)} />
      </label>
      {erro && <p className="ad-erro" role="alert">{erro}</p>}
      <button className="ad-bt ad-bt-cheio" disabled={enviando}>{enviando ? 'Salvando…' : botao}</button>
    </form>
  )
}
