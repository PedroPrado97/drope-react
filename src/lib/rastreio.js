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
    const utm = new URLSearchParams(location.search).get('utm_source')
    if (utm) return utm.toLowerCase().slice(0, 60)
    const salvo = sessionStorage.getItem('drope-origem')
    if (salvo !== null) return salvo
    let o = ''
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, '')
      if (host !== location.hostname) {
        const conhecidos = { 'instagram.com': 'instagram', 'facebook.com': 'facebook', 'google.com': 'google', 'google.com.br': 'google',
          'wa.me': 'whatsapp', 'whatsapp.com': 'whatsapp', 'web.whatsapp.com': 'whatsapp', 'behance.net': 'behance', 'linkedin.com': 'linkedin',
          't.co': 'twitter', 'x.com': 'twitter', 'bing.com': 'bing', 'pinterest.com': 'pinterest', 'tiktok.com': 'tiktok', 'youtube.com': 'youtube' }
        o = conhecidos[host] || host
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

let iniciado = false
export function iniciarRastreio() {
  if (iniciado) return
  iniciado = true
  enviar('visita')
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
