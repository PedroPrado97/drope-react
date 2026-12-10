import { useEffect, useRef, useState } from 'react'
import { useIdioma } from '../context/Idioma.jsx'
import { supabase } from '../lib/supabase.js'
import { registrarClique } from '../lib/rastreio.js'

/* CTA: conversa em 3 passos curtos sobre o vídeo de fundo.
   1) nome e WhatsApp  2) o que a pessoa procura  3) sobre o negócio → abre o WhatsApp do estúdio.
   Tudo que é preenchido fica guardado no painel do estúdio, mesmo se a pessoa não enviar. */
export const WHATSAPP_NUMERO = '5577992123818'

const OPCOES = [
  { id: 'zero', titulo: 'Criar uma marca do zero', desc: 'Estratégia e identidade visual para um negócio novo.' },
  { id: 'transformar', titulo: 'Transformar minha marca', desc: 'Reposicionamento ou rebranding de uma marca que já existe.' },
  { id: 'identidade', titulo: 'Identidade visual', desc: 'Desenvolver ou profissionalizar a aparência da marca.' },
  { id: 'estrategia', titulo: 'Estratégia e posicionamento', desc: 'Essência, diferenciais e direção da marca.' },
  { id: 'direcao', titulo: 'Direção criativa e aplicações', desc: 'Materiais e desdobramentos da identidade.' },
  { id: 'orientacao', titulo: 'Ainda não sei', desc: 'Quero uma orientação para entender o que preciso.' },
]

const SUPA_URL = 'https://whaujrcypysqsiapczlz.supabase.co'
const SUPA_CHAVE = 'sb_publishable_6n5w-OqkwhrZN1MvJqyKww_zmSVfhGN'

/* Cada preenchimento ganha um código e uma chave guardados só neste navegador.
   A chave permite atualizar o mesmo pedido enquanto a pessoa digita, sem deixar ninguém mexer nos dos outros. */
function codigoDoPreenchimento(novo = false) {
  const gera = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  }))
  try {
    let v = JSON.parse(sessionStorage.getItem('drope-form') || 'null')
    if (!v || novo) { v = { id: gera(), chave: gera() + gera() }; sessionStorage.setItem('drope-form', JSON.stringify(v)) }
    return v
  } catch {
    return { id: gera(), chave: gera() + gera() }
  }
}

/* (77) 99999-9999 enquanto digita */
function formatarWhats(txt) {
  const d = txt.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

const VAZIO = { nome: '', whatsapp: '', empresa: '', cidade: '', opcao: '', sobre: '' }
const PASSOS = 3

export default function Cta() {
  const { t, idioma } = useIdioma()
  const [aba, setAba] = useState('orcamento')
  const [passo, setPasso] = useState(1)
  const [dados, setDados] = useState(VAZIO)
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)
  const nomeRef = useRef(null)
  const corpoRef = useRef(null)

  const mudar = (campo) => (e) => {
    const v = campo === 'whatsapp' ? formatarWhats(e.target.value) : e.target.value
    setDados((d) => ({ ...d, [campo]: v }))
    if (erro) setErro('')
  }

  /* ---------- guardar no painel ---------- */
  const ultimoSalvo = useRef('')
  const dadosRef = useRef(dados)
  dadosRef.current = dados
  const montar = (enviadoAgora) => {
    const d = dadosRef.current
    if (!d.nome.trim() && !d.whatsapp.trim()) return null
    const { id, chave } = codigoDoPreenchimento()
    let origem = ''
    try { origem = sessionStorage.getItem('drope-origem') || '' } catch { /* segue */ }
    const opcao = OPCOES.find((o) => o.id === d.opcao)
    return {
      p_id: id, p_chave: chave, p_enviado: enviadoAgora,
      p_dados: { ...d, opcao: opcao ? `${opcao.titulo} — ${opcao.desc}` : '', idioma: idioma || '', origem },
    }
  }
  const guardar = (enviadoAgora = false) => {
    const txt = JSON.stringify(dadosRef.current)
    if (!enviadoAgora && txt === ultimoSalvo.current) return
    const corpo = montar(enviadoAgora)
    if (!corpo) return
    ultimoSalvo.current = txt
    supabase.rpc('salvar_formulario', corpo).then(() => {}, () => {})
  }
  /* um pouco depois de parar de digitar */
  useEffect(() => {
    const t = setTimeout(() => guardar(false), 700)
    return () => clearTimeout(t)
  }, [dados])
  /* e se a pessoa fechar ou trocar de aba no meio, guarda na hora (mesmo com a página fechando) */
  useEffect(() => {
    const saindo = () => {
      const txt = JSON.stringify(dadosRef.current)
      if (txt === ultimoSalvo.current) return
      const corpo = montar(false)
      if (!corpo) return
      ultimoSalvo.current = txt
      try {
        fetch(`${SUPA_URL}/rest/v1/rpc/salvar_formulario`, {
          method: 'POST', keepalive: true,
          headers: { 'Content-Type': 'application/json', apikey: SUPA_CHAVE },
          body: JSON.stringify(corpo),
        })
      } catch { /* segue */ }
    }
    const aoEsconder = () => { if (document.visibilityState === 'hidden') saindo() }
    document.addEventListener('visibilitychange', aoEsconder)
    window.addEventListener('pagehide', saindo)
    return () => { document.removeEventListener('visibilitychange', aoEsconder); window.removeEventListener('pagehide', saindo) }
  }, [idioma])

  /* ---------- passos ---------- */
  const irPara = (n) => {
    setErro('')
    setPasso(n)
    requestAnimationFrame(() => {
      /* no celular, mostra o começo do passo novo */
      const card = corpoRef.current?.closest('.ct-card')
      if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ behavior: 'smooth', block: 'start' })
      const primeiro = corpoRef.current?.querySelector('input, button.ct-opcao, textarea')
      primeiro?.focus({ preventScroll: true })
    })
  }
  const avancar = (e) => {
    e?.preventDefault()
    if (passo === 1) {
      if (dados.nome.trim().length < 2) return setErro('Escreva seu nome para a gente saber como te chamar.')
      if (dados.whatsapp.replace(/\D/g, '').length < 10) return setErro('Confira o WhatsApp: precisa ter DDD e número, como (77) 99999-9999.')
      guardar(false)
      return irPara(2)
    }
    if (passo === 2) {
      if (!dados.opcao) return setErro('Escolha uma das opções para continuar.')
      guardar(false)
      return irPara(3)
    }
    enviar()
  }
  const escolher = (id) => {
    setDados((d) => ({ ...d, opcao: id }))
    setErro('')
    setTimeout(() => irPara(3), 260)
  }

  const linkWhats = () => {
    const opcao = OPCOES.find((o) => o.id === dados.opcao)
    const linhas = [
      'Olá! Vim pelo site do Drope Studio.',
      '',
      `*Nome:* ${dados.nome}`,
      `*WhatsApp:* ${dados.whatsapp}`,
      `*Empresa:* ${dados.empresa || '-'}`,
      `*Cidade:* ${dados.cidade || '-'}`,
      `*Procura:* ${opcao ? opcao.titulo : '-'}`,
      `*Sobre o projeto:* ${dados.sobre || '-'}`,
    ]
    return `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(linhas.join('\n'))}`
  }

  const enviar = () => {
    guardar(true)
    registrarClique('formulario')
    window.open(linkWhats(), '_blank', 'noopener')
    setEnviado(true)
  }

  const recomecar = () => {
    codigoDoPreenchimento(true)
    ultimoSalvo.current = ''
    setDados(VAZIO)
    setEnviado(false)
    setPasso(1)
  }

  const opcaoEscolhida = OPCOES.find((o) => o.id === dados.opcao)
  const primeiroNome = dados.nome.trim().split(' ')[0]

  return (
    <section className="ct" id="contato" aria-label="Pedir um orçamento">
      <video className="ct-video" src="/media/cta/fundo.mp4" poster="/media/cta/fundo-poster.jpg" muted loop playsInline preload="none" aria-hidden="true" />
      <div className="ct-veu" aria-hidden="true" />

      <div className="ct-wrap">
        <div className="ct-esquerda">
          <p className="ct-eyebrow">{t('Vamos conversar')}</p>
          <h2 className="ct-titulo">
            {t('Sua marca tem algo a dizer.')}{' '}
            <span className="ct-destaque">{t('Vamos descobrir o quê.')}</span>
          </h2>
          <p className="ct-texto">{t('Conte um pouco do que você precisa. Queremos entender seu negócio antes de pensar em qualquer solução.')}</p>

          <a className="ct-contato" href={`https://wa.me/${WHATSAPP_NUMERO}`} target="_blank" rel="noopener">
            <span className="ct-contato-logo" aria-hidden="true"><img src="/logo/drope-simbolo.svg" alt="" /></span>
            <span className="ct-contato-info">
              <strong>Drope Studio</strong>
              <small>{t('Atendimento direto com o estúdio')}</small>
            </span>
            <span className="ct-contato-btn" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20z"/></svg>
            </span>
          </a>
        </div>

        <div className="ct-direita">
          <div className="ct-abas" role="tablist">
            <button type="button" role="tab" aria-selected={aba === 'orcamento'} className={'ct-aba' + (aba === 'orcamento' ? ' on' : '')} onClick={() => setAba('orcamento')}>
              {t('Pedir orçamento')}
            </button>
            <button type="button" role="tab" aria-selected={aba === 'conversa'} className={'ct-aba' + (aba === 'conversa' ? ' on' : '')} onClick={() => setAba('conversa')}>
              {t('Marcar uma conversa')}
            </button>
          </div>

          {aba === 'orcamento' ? (
            <form className="ct-card ct-passos" onSubmit={avancar} noValidate>
              {!enviado && (
                <div className="ct-progresso" aria-hidden="true">
                  {[1, 2, 3].map((n) => <span key={n} className={n <= passo ? 'on' : ''} />)}
                </div>
              )}

              <div className="ct-corpo" ref={corpoRef} key={enviado ? 'fim' : passo}>
                {enviado ? (
                  <div className="ct-fim">
                    <span className="ct-fim-check" aria-hidden="true">✓</span>
                    <h3 className="ct-pergunta">{t('Pronto')}{primeiroNome ? `, ${primeiroNome}` : ''}!</h3>
                    <p className="ct-ajuda">{t('Abrimos o WhatsApp do estúdio com tudo o que você contou. É só tocar em enviar por lá. A gente responde rapidinho.')}</p>
                    <a className="ct-enviar" href={linkWhats()} target="_blank" rel="noopener">
                      {t('Abrir o WhatsApp de novo')}
                      <span className="ct-enviar-seta" aria-hidden="true">↗</span>
                    </a>
                    <button type="button" className="ct-voltar" onClick={recomecar}>{t('Fazer outro pedido')}</button>
                  </div>
                ) : passo === 1 ? (
                  <>
                    <p className="ct-passo-n">{t('Passo')} 1 {t('de')} {PASSOS}</p>
                    <h3 className="ct-pergunta">{t('Primeiro, como a gente te chama?')}</h3>
                    <label className="ct-campo">
                      <span>{t('Seu nome')}</span>
                      <input ref={nomeRef} value={dados.nome} onChange={mudar('nome')} autoComplete="name" placeholder={t('Como você prefere ser chamado')} />
                    </label>
                    <label className="ct-campo">
                      <span>{t('WhatsApp com DDD')}</span>
                      <input value={dados.whatsapp} onChange={mudar('whatsapp')} placeholder="(77) 99999-9999" inputMode="tel" autoComplete="tel" />
                    </label>
                  </>
                ) : passo === 2 ? (
                  <>
                    <p className="ct-passo-n">{t('Passo')} 2 {t('de')} {PASSOS}</p>
                    <h3 className="ct-pergunta">{primeiroNome ? `${primeiroNome}, ` : ''}{t('o que você procura?')}</h3>
                    <div className="ct-opcoes" role="radiogroup" aria-label={t('O que você procura?')}>
                      {OPCOES.map((o) => (
                        <button type="button" key={o.id} role="radio" aria-checked={dados.opcao === o.id}
                          className={'ct-opcao' + (dados.opcao === o.id ? ' on' : '')} onClick={() => escolher(o.id)}>
                          <strong>{t(o.titulo)}</strong>
                          <span>{t(o.desc)}</span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="ct-passo-n">{t('Passo')} 3 {t('de')} {PASSOS}</p>
                    <h3 className="ct-pergunta">{t('Conta um pouco sobre o seu negócio')}</h3>
                    {opcaoEscolhida && (
                      <button type="button" className="ct-escolha" onClick={() => irPara(2)}>
                        {t(opcaoEscolhida.titulo)} <span>{t('trocar')}</span>
                      </button>
                    )}
                    <div className="ct-linha">
                      <label className="ct-campo">
                        <span>{t('Empresa')} <em>({t('opcional')})</em></span>
                        <input value={dados.empresa} onChange={mudar('empresa')} autoComplete="organization" />
                      </label>
                      <label className="ct-campo">
                        <span>{t('Cidade')} <em>({t('opcional')})</em></span>
                        <input value={dados.cidade} onChange={mudar('cidade')} autoComplete="address-level2" />
                      </label>
                    </div>
                    <label className="ct-campo">
                      <span>{t('Conte rapidinho')} <em>({t('opcional')})</em></span>
                      <textarea rows={3} value={dados.sobre} onChange={mudar('sobre')} placeholder={t('O que você está construindo ou gostaria de transformar?')} />
                    </label>
                  </>
                )}
              </div>

              {!enviado && (
                <>
                  {erro && <p className="ct-erro" role="alert">{t(erro)}</p>}
                  <div className="ct-acoes">
                    {passo > 1 && (
                      <button type="button" className="ct-voltar ct-voltar-seta" onClick={() => irPara(passo - 1)} aria-label={t('Voltar')}>
                        <span aria-hidden="true">←</span><span className="ct-voltar-txt">{t('Voltar')}</span>
                      </button>
                    )}
                    {passo !== 2 && (
                      <button type="submit" className="ct-enviar">
                        {passo === 3 ? t('Enviar pelo WhatsApp') : t('Continuar')}
                        <span className="ct-enviar-seta" aria-hidden="true">{passo === 3 ? '↗' : '→'}</span>
                      </button>
                    )}
                  </div>
                  <p className="ct-aviso-dados">{t('O que você preencher fica salvo para o estúdio poder retornar o seu contato.')}</p>
                </>
              )}
            </form>
          ) : (
            <div className="ct-card ct-card-conversa">
              <h3 className="ct-card-titulo">{t('Marcar uma conversa')}</h3>
              <p className="ct-card-desc">{t('Prefere falar direto? Chame o estúdio no WhatsApp e escolha o melhor horário.')}</p>
              <a className="ct-enviar" href={`https://wa.me/${WHATSAPP_NUMERO}`} target="_blank" rel="noopener">
                {t('Falar no WhatsApp')}
                <span className="ct-enviar-seta" aria-hidden="true">↗</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
