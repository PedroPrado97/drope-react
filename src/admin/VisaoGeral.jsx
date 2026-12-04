import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import useContagem from './useContagem.js'

/* Visão geral: números do site (visitas, de onde vêm, cases mais vistos, cliques) e pedidos. */
const PERIODOS = [
  { dias: 7, txt: '7 dias' },
  { dias: 30, txt: '30 dias' },
  { dias: 90, txt: '90 dias' },
]
const NOMES_CLIQUE = {
  whatsapp: 'Botão do WhatsApp',
  orcamento: 'Botão “Solicitar orçamento”',
  formulario: 'Enviou o formulário de orçamento',
  instagram: 'Link do Instagram',
  behance: 'Link do Behance',
  email: 'E-mail do estúdio',
}
const NOMES_ORIGEM = { direto: 'Direto (digitou o endereço ou link salvo)' }
const NOMES_DISP = { celular: 'Celular', computador: 'Computador', tablet: 'Tablet', outro: 'Outro' }
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const fmt = (n) => Number(n || 0).toLocaleString('pt-BR')

const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }
const hoje = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

export default function VisaoGeral({ onVerPedidos, nome, acesso }) {
  const vePedidos = acesso?.permissoes?.includes('ver_pedidos')
  const [dias, setDias] = useState(30)
  const [r, setR] = useState(null)
  const [erro, setErro] = useState('')
  const [nomesCases, setNomesCases] = useState({})

  useEffect(() => {
    supabase.from('projetos').select('slug,nome').then(({ data }) => {
      setNomesCases(Object.fromEntries((data || []).map((p) => [p.slug, p.nome])))
    })
  }, [])

  useEffect(() => {
    let vivo = true
    setR(null)
    supabase.rpc('resumo_site', { dias, fuso: 'America/Bahia' }).then(({ data, error }) => {
      if (!vivo) return
      if (error) setErro('Não foi possível carregar os números. Verifique a internet e recarregue a página.')
      else { setErro(''); setR(data) }
    })
    return () => { vivo = false }
  }, [dias])

  const nomeCase = (slug) => nomesCases[slug] || slug
  const nomeClique = (alvo) => (alvo.startsWith('case:') ? `Abriu o case ${nomeCase(alvo.slice(5))}` : NOMES_CLIQUE[alvo] || alvo)

  return (
    <main className="ad-wrap ad-pagina">
      <div className="ad-titulo">
        <div>
          <p className="ad-data">{capital(hoje())}</p>
          <h1>{saudacao()}, {nome}.</h1>
          <p className="ad-mudo">
            Como o site está indo. Os números contam pessoas de forma anônima (sem nome nem dados pessoais)
            e não incluem as visitas da equipe.
          </p>
        </div>
        <div className="ad-filtros" role="group" aria-label="Período">
          {PERIODOS.map((p) => (
            <button key={p.dias} className={'ad-filtro' + (dias === p.dias ? ' on' : '')} onClick={() => setDias(p.dias)}>
              Últimos {p.txt}
            </button>
          ))}
        </div>
      </div>

      {erro && <p className="ad-erro" role="alert">{erro}</p>}

      {vePedidos && r && r.pedidos_novos > 0 && (
        <button className="ad-alerta" onClick={onVerPedidos}>
          <span className="ad-alerta-ponto" aria-hidden="true" />
          <span><b>{r.pedidos_novos === 1 ? '1 pedido novo' : `${r.pedidos_novos} pedidos novos`}</b> esperando resposta.</span>
          <span className="ad-alerta-acao">Ver pedidos</span>
        </button>
      )}

      <section className="ad-cartoes" aria-label="Números principais">
        <Numero titulo="Pessoas que visitaram" valor={r?.visitantes} dica="Cada pessoa conta uma vez, mesmo voltando várias vezes." />
        <Numero titulo="Visitas" valor={r?.visitas} dica="Cada vez que alguém abre o site." />
        <Numero titulo="Pedidos de orçamento" valor={r?.pedidos} dica={r?.incompletos ? `+ ${r.incompletos} que preencheram e não enviaram.` : 'Formulários enviados no período.'} />
        <Numero titulo="Cliques no WhatsApp" valor={r?.cliques_whatsapp} dica="Botões de WhatsApp do site." />
      </section>

      <section className="ad-bloco">
        <h2>Pessoas por dia</h2>
        {r ? <GraficoDias dados={r.por_dia} /> : <div className="ad-esqueleto" style={{ height: 220 }} />}
      </section>

      <div className="ad-grade ad-grade-listas">
        <Ranking titulo="Cases mais vistos" vazio="Nenhum case aberto no período."
          itens={r?.cases?.map((c) => ({ nome: nomeCase(c.nome), n: c.n }))} unidade="visitas" />
        <Ranking titulo="De onde as pessoas vêm" vazio="Ainda sem visitas no período."
          itens={r?.origens?.map((c) => ({ nome: NOMES_ORIGEM[c.nome] || capital(c.nome), n: c.n }))} unidade="visitas" />
        <Ranking titulo="O que mais clicam" vazio="Nenhum clique registrado no período."
          itens={r?.cliques?.map((c) => ({ nome: nomeClique(c.nome), n: c.n }))} unidade="cliques" />
        <Ranking titulo="Celular ou computador" vazio="Ainda sem visitas no período."
          itens={r?.dispositivos?.map((c) => ({ nome: NOMES_DISP[c.nome] || c.nome, n: c.n }))} unidade="pessoas" />
      </div>

      <p className="ad-mudo ad-nota">
        Dica: para saber quantas pessoas vieram de um post, use no link o final <code>?utm_source=nome</code>.
        Ex.: <code>dropestudio.vercel.app/?utm_source=instagram-bio</code> aparece como “Instagram-bio” em “De onde as pessoas vêm”.
      </p>
    </main>
  )
}

function Numero({ titulo, valor, dica }) {
  const v = useContagem(valor)
  return (
    <div className="ad-numero">
      <span className="ad-numero-titulo">{titulo}</span>
      <strong>{valor === undefined ? '…' : fmt(v)}</strong>
      <span className="ad-mudo">{dica}</span>
    </div>
  )
}

/* Lista com barrinhas (maior em cima) */
function Ranking({ titulo, itens, unidade, vazio }) {
  const max = Math.max(1, ...(itens || []).map((i) => i.n))
  return (
    <section className="ad-bloco ad-ranking">
      <h2>{titulo}</h2>
      {!itens && <div className="ad-esqueleto" style={{ height: 120 }} />}
      {itens && itens.length === 0 && <p className="ad-mudo">{vazio}</p>}
      {itens && itens.length > 0 && (
        <ol>
          {itens.map((i, k) => (
            <li key={i.nome} title={`${i.nome}: ${fmt(i.n)} ${unidade}`}>
              <div className="ad-rank-linha"><span>{i.nome}</span><b>{fmt(i.n)}</b></div>
              <div className="ad-rank-trilho"><div className="ad-rank-barra" style={{ width: `${(i.n / max) * 100}%`, '--i': k }} /></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/* Barras verticais, uma por dia, com dica ao passar o mouse/dedo */
function GraficoDias({ dados }) {
  const [foco, setFoco] = useState(null)
  const lista = dados || []
  const total = lista.reduce((s, d) => s + d.visitantes, 0)
  if (!total) {
    return (
      <div className="ad-vazio">
        <p><b>Ainda sem visitas neste período.</b></p>
        <p className="ad-mudo">A contagem começou agora. Conforme as pessoas entrarem no site, as barras aparecem aqui.</p>
      </div>
    )
  }
  const W = 1000, H = 220, topo = 16, base = 28, esq = 36
  const max = Math.max(...lista.map((d) => d.visitantes))
  const passo = Math.max(1, Math.ceil(max / 4))
  const teto = passo * 4
  const larg = (W - esq) / lista.length
  const barra = Math.max(2, larg - 2)
  const y = (v) => topo + (H - topo - base) * (1 - v / teto)
  const rotulo = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}` }
  const cadaQuantos = Math.ceil(lista.length / 8)
  const d = foco !== null ? lista[foco] : null

  return (
    <div className="ad-grafico">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Pessoas por dia: total ${total} no período`} onMouseLeave={() => setFoco(null)}>
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <line x1={esq} x2={W} y1={y(passo * k)} y2={y(passo * k)} className="ad-g-grade" />
            <text x={esq - 8} y={y(passo * k) + 4} className="ad-g-eixo" textAnchor="end">{passo * k}</text>
          </g>
        ))}
        {lista.map((p, i) => {
          const x = esq + i * larg + (larg - barra) / 2
          const alto = Math.max(0, H - base - y(p.visitantes))
          const r = Math.min(4, barra / 2, alto)
          return (
            <g key={p.dia} onMouseEnter={() => setFoco(i)} onTouchStart={() => setFoco(i)}>
              <rect x={esq + i * larg} y={topo} width={larg} height={H - topo - base} fill="transparent" />
              {alto > 0 && (
                <path className={'ad-g-barra' + (foco === i ? ' on' : '')} style={{ '--i': i }}
                  d={`M${x},${H - base} V${y(p.visitantes) + r} Q${x},${y(p.visitantes)} ${x + r},${y(p.visitantes)} H${x + barra - r} Q${x + barra},${y(p.visitantes)} ${x + barra},${y(p.visitantes) + r} V${H - base} Z`} />
              )}
              {i % cadaQuantos === 0 && <text x={x + barra / 2} y={H - 8} className="ad-g-eixo" textAnchor="middle">{rotulo(p.dia)}</text>}
            </g>
          )
        })}
      </svg>
      {d && (
        <div className="ad-g-dica" style={{
          left: `${((esq + foco * larg + larg / 2) / W) * 100}%`,
          /* perto das bordas a dica encosta para dentro, em vez de ser cortada */
          transform: foco > lista.length * 0.8 ? 'translateX(-100%)' : foco < lista.length * 0.2 ? 'none' : 'translateX(-50%)',
        }}>
          <b>{rotulo(d.dia)}</b> · {fmt(d.visitantes)} {d.visitantes === 1 ? 'pessoa' : 'pessoas'}
        </div>
      )}
      <div className="ad-so-leitor">
      <table>
        <caption>Pessoas por dia</caption>
        <thead><tr><th>Dia</th><th>Pessoas</th></tr></thead>
        <tbody>{lista.map((p) => <tr key={p.dia}><td>{rotulo(p.dia)}</td><td>{p.visitantes}</td></tr>)}</tbody>
      </table>
      </div>
    </div>
  )
}
