import { supabase } from './supabase.js'

/* Contador de visitas e cliques do site, que alimenta a "Visão geral" do painel.
   Anônimo: guarda só um código aleatório do navegador (sem nome, sem IP),
   a página, de onde a pessoa veio e se é celular ou computador.
   Visitas de quem já entrou no painel (o Pedro) não são contadas. */

const MARCA_ADMIN = 'drope-admin'

export function marcarComoAdmin() {
  try { localStorage.setItem(MARCA_ADMIN, '1') } catch { /* sem armazenamento */ }
}

const ignorar = () => {
  try {
    if (localStorage.getItem(MARCA_ADMIN)) return true
  } catch { /* segue */ }
  return location.pathname.startsWith('/admin')
}

function codigo(armazem, chave) {
  try {
    let v = armazem.getItem(chave)
    if (!v) {
      v = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)).slice(0, 36)
      armazem.setItem(chave, v)
    }
    return v
  } catch {
    return ''
  }
}

/* De onde a pessoa veio: ?utm_source=..., senão o site anterior (instagram, google...) */
function origem() {
  try {
    const q = new URLSearchParams(location.search)
    const utm = q.get('utm_source')
    if (utm) { const v = utm.toLowerCase().slice(0, 60); sessionStorage.setItem('drope-origem', v); return v }
    const salvo = sessionStorage.getItem('drope-origem')
    if (salvo !== null) return salvo
    /* aplicativos que abrem o site no navegador deles deixam uma "marca" reconhecível */
    const ua = navigator.userAgent || ''
    let o = /Instagram/i.test(ua) || q.has('igshid') || q.has('igsh') ? 'instagram'
      : /FBAN|FBAV|FB_IAB|FBIOS|Messenger/i.test(ua) ? 'facebook'
      : /musical_ly|BytedanceWebview|TikTok/i.test(ua) ? 'tiktok'
      : /\bTwitter\b|TwitterAndroid/i.test(ua) ? 'twitter'
      : /LinkedInApp/i.test(ua) ? 'linkedin'
      : /WhatsApp/i.test(ua) ? 'whatsapp'
      : /Snapchat/i.test(ua) ? 'snapchat'
      : /Pinterest/i.test(ua) ? 'pinterest'
      : q.has('fbclid') ? 'facebook'
      : q.has('gclid') ? 'google'
      : ''
    if (o) { sessionStorage.setItem('drope-origem', o); return o }
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, '')
      if (host !== location.hostname) {
        const conhecidos = { 'instagram.com': 'instagram', 'facebook.com': 'facebook', 'google.com': 'google', 'google.com.br': 'google',
          'wa.me': 'whatsapp', 'whatsapp.com': 'whatsapp', 'web.whatsapp.com': 'whatsapp', 'behance.net': 'behance', 'linkedin.com': 'linkedin',
          't.co': 'twitter', 'x.com': 'twitter', 'bing.com': 'bing', 'pinterest.com': 'pinterest', 'tiktok.com': 'tiktok', 'youtube.com': 'youtube' }
        o = conhecidos[host] || (/(^|\.)google\./.test(host) ? 'google' : /(^|\.)facebook\.com$|fb\.me$/.test(host) ? 'facebook'
          : /(^|\.)instagram\.com$/.test(host) ? 'instagram' : /(^|\.)whatsapp\.(com|net)$/.test(host) ? 'whatsapp' : host)
      }
    }
    sessionStorage.setItem('drope-origem', o)
    return o
  } catch {
    return ''
  }
}

function dispositivo() {
  const w = Math.min(window.screen?.width || innerWidth, innerWidth)
  if (/iPad|Tablet/i.test(navigator.userAgent) || (w >= 600 && w < 1024 && 'ontouchstart' in window)) return 'tablet'
  return w < 768 ? 'celular' : 'computador'
}

function enviar(tipo, alvo = '') {
  if (ignorar()) return
  const linha = {
    tipo,
    pagina: location.pathname.slice(0, 200),
    alvo: String(alvo).slice(0, 200),
    visitante: codigo(localStorage, 'drope-visitante'),
    sessao: codigo(sessionStorage, 'drope-sessao'),
    origem: origem(),
    dispositivo: dispositivo(),
    idioma: (document.documentElement.lang || '').slice(0, 10),
  }
  supabase.from('eventos').insert(linha).then(() => {}, () => {})
}

/* O que foi clicado, em palavras simples */
function nomeDoClique(a) {
  const href = a.getAttribute('href') || ''
  if (/wa\.me|whatsapp/i.test(href)) return 'whatsapp'
  if (/instagram\.com/i.test(href)) return 'instagram'
  if (/behance\.net/i.test(href)) return 'behance'
  if (href.startsWith('mailto:')) return 'email'
  if (href.includes('#contato')) return 'orcamento'
  const m = href.match(/\/case\/([^/?#]+)/)
  if (m) return 'case:' + decodeURIComponent(m[1])
  return ''
}

/* "Estou no site agora": um sinal ao vivo, sem guardar nada, que o painel usa para
   mostrar quantas pessoas estão no site neste momento, de onde vieram e o que estão vendo. */
export const CANAL_AO_VIVO = 'site-ao-vivo'
function entrarAoVivo() {
  try {
    const canal = supabase.channel(CANAL_AO_VIVO, { config: { presence: { key: codigo(sessionStorage, 'drope-sessao') || undefined } } })
    const inicio = Date.now()
    const estado = () => ({
      pagina: location.pathname.slice(0, 120),
      origem: origem(),
      dispositivo: dispositivo(),
      desde: inicio,
      aba: document.visibilityState === 'visible',
      equipe: ignorar(),
    })
    canal.subscribe((status) => { if (status === 'SUBSCRIBED') canal.track(estado()) })
    document.addEventListener('visibilitychange', () => canal.track(estado()))
  } catch { /* sem tempo real: tudo continua funcionando */ }
}

let iniciado = false
export function iniciarRastreio() {
  if (iniciado) return
  iniciado = true
  enviar('visita')
  /* aparece ao vivo mesmo sendo da equipe (marcado como "equipe"), mas não entra nos números */
  if (!location.pathname.startsWith('/admin')) entrarAoVivo()
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]')
    if (!a) return
    const nome = nomeDoClique(a)
    if (nome) enviar('clique', nome)
  }, { capture: true })
}

export function registrarClique(nome) {
  enviar('clique', nome)
}
