import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import useContagem from './useContagem.js'
import { useAoVivo } from './AoVivo.jsx'

/* Visão geral: o site ao vivo (quem está agora e o que está acontecendo) e os números do período. */
const PERIODOS = [
  { dias: 7, txt: '7 dias' },
  { dias: 30, txt: '30 dias' },
  { dias: 90, txt: '90 dias' },
]
const ORIGENS = {
  instagram: { nome: 'Instagram', sigla: 'IG' }, whatsapp: { nome: 'WhatsApp', sigla: 'WA' }, facebook: { nome: 'Facebook', sigla: 'f' },
  twitter: { nome: 'X (Twitter)', sigla: 'X' }, tiktok: { nome: 'TikTok', sigla: 'TT' }, linkedin: { nome: 'LinkedIn', sigla: 'in' },
  google: { nome: 'Google', sigla: 'G' }, behance: { nome: 'Behance', sigla: 'Bē' }, pinterest: { nome: 'Pinterest', sigla: 'P' },
  youtube: { nome: 'YouTube', sigla: '▶' }, bing: { nome: 'Bing', sigla: 'B' }, snapchat: { nome: 'Snapchat', sigla: 'S' },
  direto: { nome: 'Direto', sigla: '↗', dica: 'digitou o endereço, link salvo ou app que não se identifica' },
}
const NOMES_CLIQUE = {
  whatsapp: 'Botão do WhatsApp', orcamento: 'Botão “Solicitar orçamento”', formulario: 'Enviou o formulário',
  instagram: 'Link do Instagram', behance: 'Link do Behance', email: 'E-mail do estúdio',
}
const NOMES_DISP = { celular: 'Celular', computador: 'Computador', tablet: 'Tablet', outro: 'Outro' }
const capital = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const fmt = (n) => Number(n || 0).toLocaleString('pt-BR')
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }
const hoje = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const APELIDOS = { ig: 'instagram', insta: 'instagram', fb: 'facebook', face: 'facebook', wa: 'whatsapp', zap: 'whatsapp', whats: 'whatsapp',
  x: 'twitter', tw: 'twitter', tt: 'tiktok', li: 'linkedin', yt: 'youtube' }
const origemInfo = (o) => {
  let k = (o || '').toLowerCase().replace(/-.*/, '') || 'direto'
  k = APELIDOS[k] || k
  const base = ORIGENS[k] || { nome: capital(o), sigla: (o || '?').charAt(0).toUpperCase() }
  return { ...base, nome: o && o.includes('-') && ORIGENS[k] ? `${base.nome} (${o.split('-').slice(1).join(' ')})` : base.nome, chave: ORIGENS[k] ? k : 'outro' }
}
/* "ig" e "instagram" (ou "fb" e "facebook") são a mesma origem: soma numa linha só */
function juntarOrigens(lista) {
  const mapa = new Map()
  for (const o of lista) {
    const info = origemInfo(o.nome)
    const atual = mapa.get(info.nome)
    if (atual) atual.n += o.n
    else mapa.set(info.nome, { nome: info.chave === 'outro' ? o.nome : (o.nome.includes('-') ? o.nome : info.chave), n: o.n })
  }
  return [...mapa.values()].sort((a, b) => b.n - a.n)
}

/* tela estreita (celular) */
function useEstreito() {
  const q = '(max-width: 700px)'
  const [e, setE] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q); const f = () => setE(m.matches)
    m.addEventListener('change', f); return () => m.removeEventListener('change', f)
  }, [])
  return e
}

function haQuanto(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000)
  if (s < 45) return 'agora'
  if (s < 3600) return `há ${Math.round(s / 60)} min`
  if (s < 86400) return `há ${Math.round(s / 3600)} h`
  return new Date(iso).toLocaleDateString('pt-BR')
}

export default function VisaoGeral({ onVerPedidos, nome, acesso }) {
  const vePedidos = acesso?.permissoes?.includes('ver_pedidos')
  const aoVivo = useAoVivo()
  const [dias, setDias] = useState(30)
  const [r, setR] = useState(null)
  const [erro, setErro] = useState('')
  const [nomesCases, setNomesCases] = useState({})
  const [, setRelogio] = useState(0)

  useEffect(() => {
    supabase.from('projetos').select('slug,nome').then(({ data }) => {
      setNomesCases(Object.fromEntries((data || []).map((p) => [p.slug, p.nome])))
    })
    const t = setInterval(() => setRelogio((n) => n + 1), 15000)   /* atualiza o "há X min" */
    return () => clearInterval(t)
  }, [])

  const carregar = (comEsqueleto) => {
    if (comEsqueleto) setR(null)
    return supabase.rpc('resumo_site', { dias, fuso: 'America/Bahia' }).then(({ data, error }) => {
      if (error) setErro('Não foi possível carregar os números. Verifique a internet e recarregue a página.')
      else { setErro(''); setR(data) }
    })
  }
  useEffect(() => { carregar(true) }, [dias])
  /* chegou visita ou pedido: atualiza os números sozinho (sem piscar a tela) */
  const primeira = useRef(true)
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return }
    const t = setTimeout(() => carregar(false), 2500)
    return () => clearTimeout(t)
  }, [aoVivo?.mudouEvento, aoVivo?.mudouPedido])

  const nomeCase = (slug) => nomesCases[slug] || slug
  const nomePagina = (pg) => (!pg || pg === '/' ? 'a página inicial' : pg.startsWith('/case/') ? `o case ${nomeCase(pg.slice(6))}` : pg)
  const nomeClique = (alvo) => (alvo.startsWith('case:') ? `Abriu o case ${nomeCase(alvo.slice(5))}` : NOMES_CLIQUE[alvo] || alvo)

  return (
    <main className="ad-wrap ad-pagina ad-visao">
      <div className="ad-visao-topo">
        <div>
          <p className="ad-data">{capital(hoje())}</p>
          <h1>{saudacao()}, {nome}.</h1>
        </div>
        <div className="ad-segmento" role="group" aria-label="Período dos números">
          {PERIODOS.map((p) => (
            <button key={p.dias} className={dias === p.dias ? 'on' : ''} aria-pressed={dias === p.dias} onClick={() => setDias(p.dias)}>{p.txt}</button>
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

      <AoVivoBloco aoVivo={aoVivo} nomePagina={nomePagina} nomeCase={nomeCase} onVerPedidos={onVerPedidos} />

      <section className="ad-kpis" aria-label={`Números dos últimos ${dias} dias`}>
        <Numero titulo="Pessoas" valor={r?.visitantes} antes={r?.anterior?.visitantes} dias={dias} dica="Cada pessoa conta uma vez." />
        <Numero titulo="Visitas" valor={r?.visitas} antes={r?.anterior?.visitas} dias={dias} dica="Cada vez que alguém abre o site." />
        <Numero titulo="Pedidos enviados" valor={r?.pedidos} antes={r?.anterior?.pedidos} dias={dias}
          dica={r?.incompletos ? `+ ${r.incompletos} preencheram e não enviaram` : 'Formulários enviados.'} />
        <Numero titulo="Cliques no WhatsApp" valor={r?.cliques_whatsapp} antes={r?.anterior?.cliques_whatsapp} dias={dias} dica="Botões de WhatsApp do site." />
      </section>

      <div className="ad-visao-grade">
        <section className="ad-bloco ad-visao-grafico">
          <div className="ad-bloco-cab"><h2>Pessoas por dia</h2><span className="ad-mudo">últimos {dias} dias</span></div>
          {r ? <GraficoDias dados={r.por_dia} /> : <div className="ad-esqueleto" style={{ height: 220 }} />}
        </section>

        <section className="ad-bloco">
          <div className="ad-bloco-cab"><h2>De onde vêm</h2></div>
          {!r && <div className="ad-esqueleto" style={{ height: 160 }} />}
          {r && r.origens.length === 0 && <p className="ad-mudo">Ainda sem visitas no período.</p>}
          {r && r.origens.length > 0 && (
            <ol className="ad-origens">
              {juntarOrigens(r.origens).map((o, k, lista) => {
                const info = origemInfo(o.nome)
                const total = lista.reduce((s, x) => s + x.n, 0)
                return (
                  <li key={o.nome} title={info.dica}>
                    <SinalOrigem chave={info.chave} sigla={info.sigla} />
                    <span className="ad-origem-nome">{info.nome}</span>
                    <span className="ad-origem-num"><b>{fmt(o.n)}</b> <small>{Math.round((o.n / total) * 100)}%</small></span>
                    <span className="ad-rank-trilho"><span className="ad-rank-barra" style={{ width: `${(o.n / lista[0].n) * 100}%`, '--i': k }} /></span>
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        <section className="ad-bloco">
          <div className="ad-bloco-cab"><h2>Caminho até o pedido</h2></div>
          {r ? <Funil f={r.funil} /> : <div className="ad-esqueleto" style={{ height: 160 }} />}
        </section>

        <Ranking titulo="Cases mais vistos" vazio="Nenhum case aberto no período."
          itens={r?.cases?.map((c) => ({ nome: nomeCase(c.nome), n: c.n }))} unidade="visitas" />

        <Ranking titulo="O que mais clicam" vazio="Nenhum clique registrado no período."
          itens={r?.cliques?.map((c) => ({ nome: nomeClique(c.nome), n: c.n }))} unidade="cliques" />

        <section className="ad-bloco">
          <div className="ad-bloco-cab"><h2>Celular ou computador</h2></div>
          {r ? <Dispositivos itens={r.dispositivos} /> : <div className="ad-esqueleto" style={{ height: 90 }} />}
        </section>
      </div>

      <p className="ad-mudo ad-nota">
        Para saber de qual post ou lugar as pessoas vieram, use no link o final <code>?utm_source=nome</code>.
        Ex.: <code>dropestudio.vercel.app/?utm_source=instagram-bio</code> aparece como “Instagram (bio)”.
      </p>
    </main>
  )
}

/* ---------- Ao vivo ---------- */
function AoVivoBloco({ aoVivo, nomePagina, nomeCase, onVerPedidos }) {
  const estreito = useEstreito()
  const [todos, setTodos] = useState(false)
  const limite = estreito && !todos ? 4 : 14
  const online = aoVivo?.online || []
  const atividades = aoVivo?.atividades || []
  const daEquipe = online.filter((p) => p.equipe).length
  const n = useContagem(online.length, 400)
  return (
    <section className="ad-aovivo" aria-label="O site ao vivo">
      <div className="ad-aovivo-agora">
        <p className="ad-aovivo-rotulo">
          <span className={'ad-pulso' + (aoVivo?.conectado ? '' : ' off')} aria-hidden="true" />
          {aoVivo?.conectado ? 'Ao vivo' : 'Conectando…'}
        </p>
        <p className="ad-aovivo-num"><strong>{n}</strong> {online.length === 1 ? 'pessoa no site agora' : 'pessoas no site agora'}
          {daEquipe > 0 && <span className="ad-aovivo-equipe">{daEquipe === online.length ? (daEquipe === 1 ? 'é da equipe' : 'todas da equipe') : `${daEquipe} da equipe`}</span>}
        </p>
        {online.length === 0 ? (
          <p className="ad-mudo">Ninguém no site neste momento. Quando alguém entrar, aparece aqui na hora.</p>
        ) : (
          <ul className="ad-online">
            {online.slice(0, 6).map((p) => {
              const info = origemInfo(p.origem)
              return (
                <li key={p.id}>
                  <SinalOrigem chave={info.chave} sigla={info.sigla} />
                  <span className="ad-online-txt">
                    <span><b>{p.dispositivo === 'celular' ? 'Celular' : p.dispositivo === 'tablet' ? 'Tablet' : 'Computador'}</b> · {p.equipe ? <span className="ad-selo ad-selo-on">equipe</span> : <>veio {info.chave === 'direto' ? 'direto' : `do ${info.nome}`}</>}</span>
                    <small>vendo {nomePagina(p.pagina)}{p.desde ? ` · ${haQuanto(new Date(p.desde).toISOString()).replace('agora', 'chegou agora')}` : ''}</small>
                  </span>
                </li>
              )
            })}
            {online.length > 6 && <li className="ad-mudo">e mais {online.length - 6}…</li>}
          </ul>
        )}
        <div className="ad-aovivo-pe">
          {!aoVivo?.avisoComputador ? (
            <button className="ad-link" onClick={aoVivo?.ativarAvisoComputador}>Receber aviso neste aparelho quando chegar pedido</button>
          ) : <span className="ad-mudo">Avisos ligados neste aparelho.</span>}
        </div>
      </div>

      <div className="ad-aovivo-feed">
        <p className="ad-aovivo-rotulo">Atividade recente</p>
        {atividades.length === 0 ? (
          <p className="ad-mudo">Nada nas últimas 24 horas. Visitas, cliques e pedidos aparecem aqui assim que acontecem.</p>
        ) : (
          <ol className="ad-feed">
            {atividades.slice(0, limite).map((a) => <ItemFeed key={a.id} a={a} nomePagina={nomePagina} nomeCase={nomeCase} onVerPedidos={onVerPedidos} />)}
          </ol>
        )}
        {estreito && atividades.length > 4 && (
          <button className="ad-feed-mais" onClick={() => setTodos((v) => !v)}>{todos ? 'Mostrar menos' : `Ver mais atividade (${Math.min(atividades.length, 14) - 4})`}</button>
        )}
      </div>
    </section>
  )
}

function ItemFeed({ a, nomePagina, nomeCase, onVerPedidos }) {
  let texto, destaque = false, clicavel = false
  const quem = a.origem && origemInfo(a.origem).chave !== 'direto' ? `Alguém vindo do ${origemInfo(a.origem).nome}` : 'Alguém'
  const aparelho = a.dispositivo === 'celular' ? ' pelo celular' : a.dispositivo === 'computador' ? ' pelo computador' : ''
  if (a.tipo === 'enviou') { texto = <><b>{a.nome || 'Alguém'}</b>{a.empresa ? ` (${a.empresa})` : ''} enviou um pedido de orçamento</>; destaque = true; clicavel = true }
  else if (a.tipo === 'comecou') { texto = <><b>{a.nome || 'Alguém'}</b> começou a preencher o orçamento</>; clicavel = true }
  else if (a.tipo === 'visita') texto = <>{quem} abriu {nomePagina(a.pagina)}{aparelho}</>
  else if (a.alvo === 'whatsapp') texto = <>{quem} clicou no <b>WhatsApp</b></>
  else if (a.alvo?.startsWith('case:')) texto = <>{quem} clicou para ver o case {nomeCase(a.alvo.slice(5))}</>
  else if (a.alvo === 'orcamento') texto = <>{quem} foi para o orçamento</>
  else if (a.alvo === 'formulario') return null
  else texto = <>{quem} clicou em {a.alvo}</>
  const Tag = clicavel ? 'button' : 'div'
  return (
    <li className={'ad-feed-item' + (destaque ? ' destaque' : '') + (a.tipo === 'comecou' ? ' meio' : '')}>
      <span className="ad-feed-ponto" aria-hidden="true" />
      <Tag className="ad-feed-txt" {...(clicavel ? { onClick: onVerPedidos } : {})}>{texto}</Tag>
      <time className="ad-mudo" dateTime={a.quando}>{haQuanto(a.quando)}</time>
    </li>
  )
}

/* ---------- peças ---------- */
function SinalOrigem({ chave, sigla }) {
  return <span className={'ad-sinal ad-sinal-' + chave} aria-hidden="true">{sigla}</span>
}

function Numero({ titulo, valor, antes, dias, dica }) {
  const v = useContagem(valor)
  let comparacao = null
  if (valor !== undefined && antes !== undefined) {
    const dif = valor - antes
    comparacao = dif === 0 ? <span className="ad-var igual"><span className="ad-var-longo">igual aos {dias} dias anteriores</span><span className="ad-var-curto">= antes</span></span>
      : <span className={'ad-var ' + (dif > 0 ? 'sobe' : 'desce')}>{dif > 0 ? '▲' : '▼'} {fmt(Math.abs(dif))}<span className="ad-var-longo"> a {dif > 0 ? 'mais' : 'menos'} que nos {dias} dias anteriores</span><span className="ad-var-curto"> vs. antes</span></span>
  }
  return (
    <div className="ad-numero">
      <span className="ad-numero-titulo">{titulo}</span>
      <strong>{valor === undefined ? '…' : fmt(v)}</strong>
      {comparacao}
      <span className="ad-mudo">{dica}</span>
    </div>
  )
}

function Funil({ f }) {
  const passos = [
    { txt: 'Abriram o site', n: f.visitas },
    { txt: 'Viram algum projeto', n: f.viram_projetos },
    { txt: 'Começaram o orçamento', n: f.comecaram },
    { txt: 'Enviaram o pedido', n: f.enviaram },
  ]
  const max = Math.max(1, passos[0].n)
  if (!f.visitas) return <p className="ad-mudo">Ainda sem visitas no período.</p>
  return (
    <ol className="ad-funil">
      {passos.map((p, i) => (
        <li key={p.txt}>
          <div className="ad-rank-linha"><span>{p.txt}</span><b>{fmt(p.n)}{i > 0 && passos[0].n ? <small> · {Math.round((p.n / passos[0].n) * 100)}%</small> : null}</b></div>
          <div className="ad-rank-trilho"><div className="ad-rank-barra" style={{ width: `${(p.n / max) * 100}%`, '--i': i }} /></div>
        </li>
      ))}
    </ol>
  )
}

function Dispositivos({ itens }) {
  const total = itens.reduce((s, i) => s + i.n, 0)
  if (!total) return <p className="ad-mudo">Ainda sem visitas no período.</p>
  return (
    <div className="ad-disp">
      <div className="ad-disp-barra" role="img" aria-label={itens.map((i) => `${NOMES_DISP[i.nome] || i.nome}: ${i.n}`).join(', ')}>
        {itens.map((i, k) => <span key={i.nome} className={'ad-disp-' + k} style={{ flexGrow: i.n }} />)}
      </div>
      <ul>
        {itens.map((i, k) => (
          <li key={i.nome}><span className={'ad-disp-chip ad-disp-' + k} aria-hidden="true" />{NOMES_DISP[i.nome] || i.nome} <b>{Math.round((i.n / total) * 100)}%</b> <span className="ad-mudo">({fmt(i.n)})</span></li>
        ))}
      </ul>
    </div>
  )
}

function Ranking({ titulo, itens, unidade, vazio }) {
  const max = Math.max(1, ...(itens || []).map((i) => i.n))
  return (
    <section className="ad-bloco ad-ranking">
      <div className="ad-bloco-cab"><h2>{titulo}</h2></div>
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
  const estreito = useEstreito()
  const lista = dados || []
  const total = lista.reduce((s, d) => s + d.visitantes, 0)
  if (!total) {
    return (
      <div className="ad-vazio">
        <p><b>Ainda sem visitas neste período.</b></p>
        <p className="ad-mudo">Conforme as pessoas entrarem no site, as barras aparecem aqui.</p>
      </div>
    )
  }
  const W = estreito ? 400 : 1000, H = estreito ? 200 : 220, topo = 16, base = 28, esq = estreito ? 26 : 36
  const max = Math.max(...lista.map((d) => d.visitantes))
  const passo = Math.max(1, Math.ceil(max / 4))
  const teto = passo * 4
  const larg = (W - esq) / lista.length
  const barra = Math.max(2, Math.min(28, larg - (estreito ? 1.5 : 3)))
  const y = (v) => topo + (H - topo - base) * (1 - v / teto)
  const rotulo = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}` }
  const cadaQuantos = Math.ceil(lista.length / (estreito ? 4 : 8))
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
