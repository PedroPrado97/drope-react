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
    avisar('Pedido apagado.')
    onMudou?.()
  }

  const contagem = (id) => (lista || []).filter((p) => (id === 'incompleto' ? !p.enviado : p.status === id)).length
  const visiveis = (lista || []).filter((p) => filtro === 'todos' || (filtro === 'incompleto' ? !p.enviado : p.status === filtro))

  return (
    <main className="ad-wrap ad-pagina">
      <div className="ad-titulo">
        <div>
          <h1>Pedidos</h1>
          <p className="ad-mudo">
            Tudo que as pessoas preenchem no formulário “Pedir orçamento” do site aparece aqui, <b>mesmo quem
            não chegou a clicar em enviar</b> (esses ficam marcados como “Não enviou”). Mude a situação para organizar quem já foi atendido.
          </p>
        </div>
      </div>

      {erro && <p className="ad-erro" role="alert">{erro}</p>}

      <div className="ad-filtros" role="group" aria-label="Filtrar pedidos">
        <button className={'ad-filtro' + (filtro === 'todos' ? ' on' : '')} onClick={() => setFiltro('todos')}>
          Todos <span>{lista?.length ?? '…'}</span>
        </button>
        {SITUACOES.map((s) => (
          <button key={s.id} className={'ad-filtro' + (filtro === s.id ? ' on' : '')} onClick={() => setFiltro(s.id)}>
            {s.txt} <span>{lista ? contagem(s.id) : '…'}</span>
          </button>
        ))}
        <button className={'ad-filtro' + (filtro === 'incompleto' ? ' on' : '')} onClick={() => setFiltro('incompleto')}>
          Não enviaram <span>{lista ? contagem('incompleto') : '…'}</span>
        </button>
      </div>

      {!lista && !erro && <p className="ad-mudo">Carregando…</p>}
      {lista && visiveis.length === 0 && (
        <div className="ad-vazio">
          <p><b>{filtro === 'todos' ? 'Nenhum pedido ainda.' : 'Nenhum pedido nesta situação.'}</b></p>
          <p className="ad-mudo">Quando alguém preencher o formulário do site, ele aparece aqui.</p>
        </div>
      )}

      <ul className="ad-pedidos">
        {visiveis.map((p) => {
          const aberta = aberto === p.id
          return (
            <li key={p.id} className={'ad-pedido' + (p.status === 'novo' ? ' ad-pedido-novo' : '')}>
              <button className="ad-pedido-topo" onClick={() => setAberto(aberta ? null : p.id)} aria-expanded={aberta}>
                <span className={'ad-situacao ad-sit-' + p.status}>{nomeSituacao[p.status]}</span>
                <strong>{p.nome || 'Sem nome'}</strong>
                {!p.enviado && <span className="ad-selo ad-selo-aviso" title="Preencheu o formulário mas não clicou em enviar">Não enviou</span>}
                <span className="ad-mudo ad-pedido-resumo">{[p.empresa, p.cidade].filter(Boolean).join(' · ')}</span>
                <span className="ad-mudo ad-pedido-data">{dataBonita(p.enviado ? p.criado_em : p.atualizado_em)}</span>
                <span className="ad-seta" aria-hidden="true">{aberta ? '▴' : '▾'}</span>
              </button>

              {aberta && (
                <div className="ad-pedido-corpo">
                  {!p.enviado && (
                    <p className="ad-info">Esta pessoa começou a preencher o formulário, mas <b>não clicou em enviar</b>. Vale chamar no WhatsApp.</p>
                  )}
                  <dl className="ad-dados">
                    <div><dt>WhatsApp</dt><dd>{p.whatsapp || '—'}</dd></div>
                    <div><dt>Empresa</dt><dd>{p.empresa || '—'}</dd></div>
                    <div><dt>Cidade</dt><dd>{p.cidade || '—'}</dd></div>
                    <div><dt>Veio de</dt><dd>{p.origem || 'direto / não identificado'}</dd></div>
                    <div className="ad-dados-largo"><dt>O que procura</dt><dd>{p.opcao || '—'}</dd></div>
                    <div className="ad-dados-largo"><dt>Sobre o projeto</dt><dd className="ad-quebra">{p.sobre || '—'}</dd></div>
                  </dl>

                  {podeEditar && <div className="ad-grade">
                    <label className="ad-campo">
                      <span>Situação</span>
                      <select className="ad-select" value={p.status} onChange={(e) => salvar(p.id, { status: e.target.value })}>
                        {SITUACOES.map((s) => <option key={s.id} value={s.id}>{s.txt}</option>)}
                      </select>
                    </label>
                    <Anotacao valor={p.anotacao} onSalvar={(v) => salvar(p.id, { anotacao: v })} />
                  </div>}

                  <div className="ad-linha">
                    {p.whatsapp && (
                      <a className="ad-bt ad-bt-cheio" href={`https://wa.me/${numeroWhats(p.whatsapp)}`} target="_blank" rel="noopener"
                        onClick={() => podeEditar && p.status === 'novo' && salvar(p.id, { status: 'conversando' })}>
                        Responder no WhatsApp ↗
                      </a>
                    )}
                    <span className="ad-espaco" />
                    {podeEditar && <button className="ad-bt ad-bt-perigo" onClick={() => excluir(p)}>Apagar</button>}
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </main>
  )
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
