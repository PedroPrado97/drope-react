import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { avisar } from './avisos.js'
import { useAoVivo } from './AoVivo.jsx'

/* Pedidos de orçamento que chegaram pelo formulário do site. */
export const SITUACOES = [
  { id: 'novo', txt: 'Novo' },
  { id: 'conversando', txt: 'Em conversa' },
  { id: 'fechado', txt: 'Fechado' },
  { id: 'perdido', txt: 'Não fechou' },
]
const nomeSituacao = Object.fromEntries(SITUACOES.map((s) => [s.id, s.txt]))

const dataBonita = (iso) => new Date(iso).toLocaleString('pt-BR', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
/* (77) 99999-9999 → 5577999999999 para abrir a conversa no WhatsApp */
const numeroWhats = (txt) => {
  let n = String(txt).replace(/\D/g, '')
  if (n.length === 10 || n.length === 11) n = '55' + n
  return n
}

export default function Pedidos({ onMudou, podeEditar }) {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [aberto, setAberto] = useState(null)
  const [busca, setBusca] = useState('')

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('pedidos').select('*').order('criado_em', { ascending: false }).limit(500)
    if (error) setErro('Não foi possível carregar os pedidos. Verifique a internet e recarregue a página.')
    else { setErro(''); setLista(data) }
  }, [])
  useEffect(() => { carregar() }, [carregar])

  /* chegou ou mudou algum pedido (outra pessoa da equipe, ou alguém preenchendo agora): atualiza a lista sozinha */
  const aoVivo = useAoVivo()
  useEffect(() => {
    if (!aoVivo?.mudouPedido) return
    const t = setTimeout(carregar, 600)
    return () => clearTimeout(t)
  }, [aoVivo?.mudouPedido, carregar])

  const salvar = async (id, campos) => {
    setLista((l) => l.map((p) => (p.id === id ? { ...p, ...campos } : p)))
    const { error } = await supabase.from('pedidos').update(campos).eq('id', id)
    if (error) { avisar('Não foi possível salvar. Tente de novo.', 'erro'); carregar() }
    else if (campos.status) avisar('Situação atualizada.')
    onMudou?.()
  }

  const excluir = async (p) => {
    if (!window.confirm(`Apagar o pedido de ${p.nome}? Não dá para desfazer.`)) return
    const { error } = await supabase.from('pedidos').delete().eq('id', p.id)
    if (error) return avisar('Não foi possível apagar. Tente de novo.', 'erro')
    setLista((l) => l.filter((x) => x.id !== p.id))
    setAberto(null)
    avisar('Pedido apagado.')
    onMudou?.()
  }

  const contagem = (id) => (lista || []).filter((p) => (id === 'incompleto' ? !p.enviado : p.status === id)).length
  const termo = busca.trim().toLowerCase()
  const visiveis = (lista || []).filter((p) => (filtro === 'todos' || (filtro === 'incompleto' ? !p.enviado : p.status === filtro))
    && (!termo || [p.nome, p.empresa, p.cidade, p.whatsapp].join(' ').toLowerCase().includes(termo)))
  const sel = (lista || []).find((p) => p.id === aberto) || null
  /* no computador, abre o primeiro da lista automaticamente */
  useEffect(() => {
    if (!aberto && lista?.length && window.matchMedia('(min-width: 1001px)').matches) setAberto(lista[0].id)
  }, [lista])

  const copiar = async (txt, oque) => {
    try { await navigator.clipboard.writeText(txt); avisar(`${oque} copiado.`) } catch { avisar('Não deu para copiar.', 'erro') }
  }

  return (
    <main className={'ad-wrap ad-pagina ad-pedidos-tela' + (sel ? ' com-sel' : '')}>
      <div className="ad-titulo">
        <div>
          <h1>Pedidos</h1>
          <p className="ad-mudo ad-ped-intro">Tudo que as pessoas preenchem no orçamento do site, <b>mesmo quem não clicou em enviar</b>. Chegam aqui na hora.</p>
        </div>
      </div>

      {erro && <p className="ad-erro" role="alert">{erro}</p>}

      <div className="ad-ped-resumo">
        {[{ id: 'novo', txt: 'Novos' }, { id: 'conversando', txt: 'Em conversa' }, { id: 'fechado', txt: 'Fechados' }, { id: 'incompleto', txt: 'Não enviaram' }].map((c) => (
          <button key={c.id} className={'ad-ped-num ad-ped-num-' + c.id + (filtro === c.id ? ' on' : '')} onClick={() => setFiltro(filtro === c.id ? 'todos' : c.id)}>
            <strong>{lista ? contagem(c.id) : '…'}</strong><span>{c.txt}</span>
          </button>
        ))}
      </div>

      <div className="ad-ped-colunas">
        <section className="ad-ped-lista" aria-label="Lista de pedidos">
          <div className="ad-ped-ferr">
            <label className="ad-busca-caixa">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
              <input type="search" placeholder="Buscar nome, empresa, cidade…" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar pedido" />
            </label>
            <select className="ad-select ad-ped-filtro" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por situação">
              <option value="todos">Todos ({lista?.length ?? 0})</option>
              {SITUACOES.map((s) => <option key={s.id} value={s.id}>{s.txt} ({contagem(s.id)})</option>)}
              <option value="incompleto">Não enviaram ({contagem('incompleto')})</option>
            </select>
          </div>

          {!lista && !erro && [0, 1, 2].map((k) => <div key={k} className="ad-esqueleto" style={{ height: 84, marginBottom: 8 }} />)}
          {lista && visiveis.length === 0 && (
            <div className="ad-vazio">
              <p><b>{lista.length === 0 ? 'Nenhum pedido ainda.' : 'Nada encontrado.'}</b></p>
              <p className="ad-mudo">{lista.length === 0 ? 'Quando alguém preencher o orçamento do site, aparece aqui na hora.' : 'Mude o filtro ou a busca.'}</p>
            </div>
          )}
          <ul className="ad-ped-itens">
            {visiveis.map((p, k) => (
              <li key={p.id} style={{ '--i': Math.min(k, 10) }}>
                <button className={'ad-ped-item' + (aberto === p.id ? ' on' : '') + (p.status === 'novo' ? ' novo' : '')} onClick={() => setAberto(p.id)} aria-current={aberto === p.id}>
                  <span className={'ad-ped-avatar ad-sit-borda-' + p.status} aria-hidden="true">{(p.nome || '?').trim().charAt(0).toUpperCase()}</span>
                  <span className="ad-ped-item-txt">
                    <span className="ad-ped-item-linha"><strong>{p.nome || 'Sem nome'}</strong><time>{haQuanto(p.enviado ? p.criado_em : p.atualizado_em)}</time></span>
                    <span className="ad-mudo">{[p.empresa, p.cidade].filter(Boolean).join(' · ') || p.whatsapp || '—'}</span>
                    <span className="ad-ped-item-selos">
                      <span className={'ad-situacao ad-sit-' + p.status}>{nomeSituacao[p.status]}</span>
                      {!p.enviado && <span className="ad-selo ad-selo-aviso">Não enviou</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="ad-ped-detalhe" aria-label="Pedido aberto">
          {!sel ? (
            <div className="ad-ped-nada">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4zM8 9h8M8 12h5" /></svg>
              <p>Escolha um pedido na lista para ver os detalhes.</p>
            </div>
          ) : (
            <article className="ad-ped-card" key={sel.id}>
              <button className="ad-ped-voltar" onClick={() => setAberto(null)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg> Pedidos
              </button>
              <header className="ad-ped-cab">
                <span className={'ad-ped-avatar grande ad-sit-borda-' + sel.status} aria-hidden="true">{(sel.nome || '?').trim().charAt(0).toUpperCase()}</span>
                <div>
                  <h2>{sel.nome || 'Sem nome'}</h2>
                  <p className="ad-mudo">{[sel.empresa, sel.cidade].filter(Boolean).join(' · ') || 'Sem empresa informada'}</p>
                  <p className="ad-ped-quando">{sel.enviado ? 'Enviado' : 'Preenchido'} em {dataBonita(sel.enviado ? sel.criado_em : sel.atualizado_em)}{sel.origem ? ` · veio de ${sel.origem}` : ''}</p>
                </div>
              </header>

              {!sel.enviado && (
                <p className="ad-info">Começou a preencher, mas <b>não clicou em enviar</b>. Vale chamar no WhatsApp enquanto o interesse está quente.</p>
              )}

              <div className="ad-ped-acoes">
                {sel.whatsapp && (
                  <a className="ad-bt ad-bt-cheio ad-bt-whats" href={`https://wa.me/${numeroWhats(sel.whatsapp)}`} target="_blank" rel="noopener"
                    onClick={() => podeEditar && sel.status === 'novo' && salvar(sel.id, { status: 'conversando' })}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20z"/></svg>
                    Responder no WhatsApp
                  </a>
                )}
                {sel.whatsapp && (
                  <button className="ad-bt ad-bt-leve ad-ped-copiar" onClick={() => copiar(sel.whatsapp, 'Número')} aria-label="Copiar número" title="Copiar número">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a1 1 0 0 1 1-1h10" /></svg>
                    <span className="ad-ped-copiar-txt">Copiar número</span>
                  </button>
                )}
              </div>

              {podeEditar && (
                <div className="ad-ped-etapas" role="radiogroup" aria-label="Situação do pedido">
                  {SITUACOES.map((s) => (
                    <button key={s.id} role="radio" aria-checked={sel.status === s.id}
                      className={'ad-ped-etapa ad-etapa-' + s.id + (sel.status === s.id ? ' on' : '')}
                      onClick={() => sel.status !== s.id && salvar(sel.id, { status: s.id })}>
                      <span className="ad-ped-etapa-ponto" aria-hidden="true" />{s.txt}
                    </button>
                  ))}
                </div>
              )}

              <dl className="ad-ped-dados">
                <div><dt>WhatsApp</dt><dd>{sel.whatsapp || '—'}</dd></div>
                <div><dt>Empresa</dt><dd>{sel.empresa || '—'}</dd></div>
                <div><dt>Cidade</dt><dd>{sel.cidade || '—'}</dd></div>
                <div><dt>Veio de</dt><dd>{sel.origem ? sel.origem.charAt(0).toUpperCase() + sel.origem.slice(1) : 'Direto'}</dd></div>
              </dl>

              <div className="ad-ped-bloco">
                <h3>O que procura</h3>
                <p>{sel.opcao || <span className="ad-mudo">Ainda não escolheu.</span>}</p>
              </div>
              <div className="ad-ped-bloco">
                <h3>Sobre o projeto</h3>
                {sel.sobre ? <blockquote className="ad-quebra">{sel.sobre}</blockquote> : <p className="ad-mudo">A pessoa não escreveu nada.</p>}
              </div>

              {podeEditar && <Anotacao key={sel.id} valor={sel.anotacao} onSalvar={(v) => salvar(sel.id, { anotacao: v })} />}

              {podeEditar && (
                <div className="ad-ped-pe">
                  <button className="ad-link ad-perigo-txt" onClick={() => excluir(sel)}>Apagar pedido</button>
                </div>
              )}
            </article>
          )}
        </section>
      </div>
    </main>
  )
}

function haQuanto(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000)
  if (s < 60) return 'agora'
  if (s < 3600) return `${Math.round(s / 60)} min`
  if (s < 86400) return `${Math.round(s / 3600)} h`
  if (s < 7 * 86400) return `${Math.round(s / 86400)} d`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

/* Campo de anotação: salva quando a pessoa sai do campo */
function Anotacao({ valor, onSalvar }) {
  const [txt, setTxt] = useState(valor || '')
  const [salvo, setSalvo] = useState(false)
  return (
    <label className="ad-campo">
      <span>Anotações (só você vê) {salvo && <em className="ad-salvo">salvo ✓</em>}</span>
      <textarea rows={3} value={txt} placeholder="Ex.: enviei proposta dia 10, retornar sexta."
        onChange={(e) => { setTxt(e.target.value); setSalvo(false) }}
        onBlur={() => { if (txt !== (valor || '')) { onSalvar(txt); setSalvo(true) } }} />
    </label>
  )
}
