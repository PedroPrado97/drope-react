import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { CANAL_AO_VIVO } from '../lib/rastreio.js'
import { avisar } from './avisos.js'

/* Central "ao vivo" do painel: escuta o banco e o site e repassa para as telas.
   - quem está no site agora (sinal de presença dos visitantes)
   - atividade recente: visitas, cliques e pedidos, chegando na hora
   - avisa quando chega pedido novo (na tela e, se permitido, no computador) */
const Contexto = createContext(null)
export const useAoVivo = () => useContext(Contexto)

const MAX_ATIVIDADES = 40

function deEvento(e) {
  return { id: 'e' + e.id, quando: e.criado_em, tipo: e.tipo, alvo: e.alvo, pagina: e.pagina, origem: e.origem, dispositivo: e.dispositivo }
}
function dePedido(p, tipo) {
  return { id: 'p' + p.id + tipo, quando: p.atualizado_em || p.criado_em, tipo, nome: p.nome, empresa: p.empresa, pedidoId: p.id }
}

export function AoVivoProvider({ permissoes, onPedido, children }) {
  const aoMudarPedido = useRef(onPedido)
  aoMudarPedido.current = onPedido
  const vePedidos = permissoes.includes('ver_pedidos')
  const veVisao = permissoes.includes('ver_visao')
  const [online, setOnline] = useState([])
  const [atividades, setAtividades] = useState([])
  const [conectado, setConectado] = useState(false)
  const [mudouPedido, setMudouPedido] = useState(0)
  const [mudouEvento, setMudouEvento] = useState(0)
  const [avisoComputador, setAvisoComputador] = useState(() => typeof Notification !== 'undefined' && Notification.permission === 'granted')
  const enviados = useRef(new Map())   // pedido -> já enviado?

  const juntar = (novas) => setAtividades((lista) => {
    const ids = new Set(lista.map((a) => a.id))
    return [...novas.filter((n) => !ids.has(n.id)), ...lista]
      .sort((a, b) => new Date(b.quando) - new Date(a.quando)).slice(0, MAX_ATIVIDADES)
  })

  /* o que aconteceu nas últimas horas, para a lista não começar vazia */
  useEffect(() => {
    const desde = new Date(Date.now() - 24 * 3600 * 1000).toISOString()
    if (veVisao) {
      supabase.from('eventos').select('*').gte('criado_em', desde).order('criado_em', { ascending: false }).limit(30)
        .then(({ data }) => data && juntar(data.map(deEvento)))
    }
    if (vePedidos) {
      supabase.from('pedidos').select('id,nome,empresa,enviado,criado_em,atualizado_em').order('atualizado_em', { ascending: false }).limit(15)
        .then(({ data }) => {
          (data || []).forEach((p) => enviados.current.set(p.id, p.enviado))
          data && juntar(data.filter((p) => new Date(p.atualizado_em) > new Date(desde)).map((p) => dePedido(p, p.enviado ? 'enviou' : 'comecou')))
        })
    }
  }, [veVisao, vePedidos])

  useEffect(() => {
    const canal = supabase.channel('painel-ao-vivo')
    if (vePedidos) {
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, ({ eventType, new: p }) => {
        setMudouPedido((n) => n + 1)
        aoMudarPedido.current?.()
        if (eventType === 'DELETE' || !p?.id) return
        const antes = enviados.current.get(p.id)
        enviados.current.set(p.id, p.enviado)
        if (antes === undefined) {
          juntar([dePedido(p, p.enviado ? 'enviou' : 'comecou')])
          if (p.enviado) chegouPedido(p)
          else avisar(`${p.nome || 'Alguém'} começou a preencher o orçamento.`)
        } else if (!antes && p.enviado) {
          juntar([dePedido(p, 'enviou')])
          chegouPedido(p)
        }
      })
    }
    if (veVisao) {
      canal.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'eventos' }, ({ new: e }) => {
        juntar([deEvento(e)])
        setMudouEvento((n) => n + 1)
      })
    }
    canal.subscribe((status) => setConectado(status === 'SUBSCRIBED'))

    /* quem está no site agora */
    const presenca = supabase.channel(CANAL_AO_VIVO)
    const atualizar = () => {
      const estado = presenca.presenceState()
      setOnline(Object.entries(estado).map(([id, metas]) => ({ id, ...metas[metas.length - 1] }))
        .sort((a, b) => (b.desde || 0) - (a.desde || 0)))
    }
    presenca.on('presence', { event: 'sync' }, atualizar)
    presenca.subscribe()

    return () => { supabase.removeChannel(canal); supabase.removeChannel(presenca) }
  }, [vePedidos, veVisao])

  function chegouPedido(p) {
    avisar(`Pedido novo de ${p.nome || 'alguém'}${p.empresa ? ` (${p.empresa})` : ''}.`)
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
        const n = new Notification('Pedido novo no site', { body: `${p.nome || 'Alguém'}${p.empresa ? ` · ${p.empresa}` : ''}`, icon: '/favicon.png', tag: 'pedido-' + p.id })
        n.onclick = () => { window.focus(); location.hash = 'pedidos'; n.close() }
      }
    } catch { /* sem avisos do navegador */ }
  }

  const ativarAvisoComputador = async () => {
    if (typeof Notification === 'undefined') return avisar('Este navegador não mostra avisos.', 'erro')
    const r = await Notification.requestPermission()
    setAvisoComputador(r === 'granted')
    avisar(r === 'granted' ? 'Pronto: quando chegar pedido, aparece um aviso neste aparelho.' : 'Os avisos foram bloqueados no navegador.', r === 'granted' ? 'ok' : 'erro')
  }

  return (
    <Contexto.Provider value={{ online, atividades, conectado, mudouPedido, mudouEvento, avisoComputador, ativarAvisoComputador }}>
      {children}
    </Contexto.Provider>
  )
}
