import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import Simbolo from './Simbolo.jsx'
import { avisar } from './avisos.js'

/* Confere o código. Se a conexão da pessoa trocar de endereço no meio (comum no celular,
   ao alternar Wi-Fi e 4G), o servidor recusa; então tenta de novo algumas vezes sozinho. */
async function verificarCodigo(factorId, codigo) {
  let ultimo = null
  for (let i = 0; i < 4; i++) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: codigo.replace(/\D/g, '') })
    if (!error) return null
    ultimo = error
    if (!/ip_address_mismatch|IP addresses mismatch/i.test(error.code + ' ' + error.message)) break
  }
  if (/ip_address_mismatch|IP addresses mismatch/i.test(ultimo.code + ' ' + ultimo.message)) {
    return 'Sua internet mudou de conexão no meio da confirmação. Espere alguns segundos e tente de novo.'
  }
  return 'errado'
}

/* Tela que pede o código de 6 números do aplicativo do celular, depois da senha */
export function CodigoDuasEtapas({ onPronto }) {
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const confirmar = async (e) => {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    const { data } = await supabase.auth.mfa.listFactors()
    const fator = data?.totp?.find((f) => f.status === 'verified')
    if (!fator) { setEnviando(false); return onPronto() }
    const problema = await verificarCodigo(fator.id, codigo)
    setEnviando(false)
    if (problema) { setCodigo(''); return setErro(problema === 'errado' ? 'Código errado ou vencido. Abra o aplicativo e digite o código que está aparecendo agora.' : problema) }
    onPronto()
  }

  return (
    <div className="ad ad-centro">
      <form className="ad-cartao ad-entrada" onSubmit={confirmar}>
        <Simbolo className="ad-mini-simbolo" />
        <h1>Código de segurança</h1>
        <p className="ad-mudo">Abra o aplicativo autenticador no celular (Google Authenticator, por exemplo) e digite os 6 números da Drope Studio.</p>
        <input className="ad-codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus
          value={codigo} onChange={(e) => setCodigo(e.target.value)} aria-label="Código de 6 números" placeholder="000000" />
        {erro && <p className="ad-erro" role="alert">{erro}</p>}
        <button className="ad-bt ad-bt-cheio ad-bt-grande" disabled={enviando || codigo.replace(/\D/g, '').length !== 6}>
          {enviando ? 'Conferindo…' : 'Confirmar'}
        </button>
        <button type="button" className="ad-link" onClick={() => supabase.auth.signOut()}>Sair</button>
        <p className="ad-mudo ad-nota">Perdeu o celular? Peça a um administrador para desligar a verificação do seu usuário.</p>
      </form>
    </div>
  )
}

/* Liga/desliga a verificação em duas etapas da própria pessoa (em Minha conta) */
export function ConfigurarDuasEtapas({ ligada, onMudou }) {
  const [novo, setNovo] = useState(null)   // { id, qr, segredo }
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)


  const comecar = async () => {
    setErro('')
    /* limpa tentativas antigas que ficaram pela metade, antes de começar uma nova */
    const { data: antigos } = await supabase.auth.mfa.listFactors()
    for (const f of (antigos?.all || []).filter((x) => x.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: f.id })
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Drope ' + Date.now().toString(36), issuer: 'Drope Studio' })
    if (error) return setErro('Não foi possível começar. Tente de novo.')
    setNovo({ id: data.id, qr: data.totp.qr_code, segredo: data.totp.secret })
  }

  const confirmar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    const problema = await verificarCodigo(novo.id, codigo)
    setEnviando(false)
    if (problema) return setErro(problema === 'errado' ? 'Código errado. Confira no aplicativo e digite de novo.' : problema)
    setNovo(null); setCodigo('')
    avisar('Verificação em duas etapas ligada.')
    onMudou()
  }

  const desligar = async () => {
    if (!window.confirm('Desligar a verificação em duas etapas? Seu acesso fica menos protegido.')) return
    const { data } = await supabase.auth.mfa.listFactors()
    for (const f of data?.totp || []) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id })
      if (error) return avisar('Não foi possível desligar. Saia e entre de novo, e tente outra vez.', 'erro')
    }
    avisar('Verificação em duas etapas desligada.')
    onMudou()
  }

  if (ligada) {
    return (
      <div className="ad-2fa">
        <p><span className="ad-ponto ad-ponto-on" aria-hidden="true" /> <b>Ligada.</b> Ao entrar, o painel pede o código do seu celular.</p>
        <button className="ad-bt ad-bt-perigo" onClick={desligar}>Desligar</button>
      </div>
    )
  }
  if (!novo) {
    return (
      <div className="ad-2fa">
        <p><span className="ad-ponto" aria-hidden="true" /> <b>Desligada.</b> Com ela ligada, mesmo que alguém descubra sua senha, não consegue entrar sem o seu celular.</p>
        {erro && <p className="ad-erro" role="alert">{erro}</p>}
        <button className="ad-bt ad-bt-cheio" onClick={comecar}>Ligar verificação em duas etapas</button>
      </div>
    )
  }
  return (
    <form className="ad-2fa ad-2fa-passos" onSubmit={confirmar}>
      <ol>
        <li>Instale no celular um aplicativo autenticador, como o <b>Google Authenticator</b> ou o <b>Microsoft Authenticator</b>.</li>
        <li>No aplicativo, toque em “+” e aponte a câmera para este código:</li>
      </ol>
      <img className="ad-qr" src={novo.qr} alt="Código QR para o aplicativo autenticador" />
      <p className="ad-mudo">Sem câmera? Digite esta chave no aplicativo: <code className="ad-segredo">{novo.segredo}</code></p>
      <ol start={3}>
        <li>Digite aqui os 6 números que aparecem no aplicativo:</li>
      </ol>
      <input className="ad-codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={codigo}
        onChange={(e) => setCodigo(e.target.value)} aria-label="Código de 6 números" placeholder="000000" />
      {erro && <p className="ad-erro" role="alert">{erro}</p>}
      <div className="ad-linha">
        <button className="ad-bt ad-bt-cheio" disabled={enviando || codigo.replace(/\D/g, '').length !== 6}>{enviando ? 'Conferindo…' : 'Confirmar e ligar'}</button>
        <button type="button" className="ad-bt ad-bt-leve" onClick={() => { supabase.auth.mfa.unenroll({ factorId: novo.id }); setNovo(null) }}>Cancelar</button>
      </div>
    </form>
  )
}
