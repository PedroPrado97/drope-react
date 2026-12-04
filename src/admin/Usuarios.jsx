import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { avisar } from './avisos.js'
import Janela from './Janela.jsx'
import Avatar from './Avatar.jsx'

/* Usuários da equipe e funções (o que cada função pode fazer). Só para quem pode gerenciar usuários. */
/* Módulos do painel (o que cada pessoa pode abrir e fazer) */
export const PERMISSOES = [
  { id: 'ver_visao', txt: 'Visão geral', curto: 'Visão geral', dica: 'Números do site: visitas, origem, cliques' },
  { id: 'ver_pedidos', txt: 'Pedidos: ver', curto: 'Pedidos', dica: 'Nome, WhatsApp e o que a pessoa escreveu' },
  { id: 'editar_pedidos', txt: 'Pedidos: atender', curto: 'Atender pedidos', dica: 'Mudar situação, anotar e apagar' },
  { id: 'editar_projetos', txt: 'Projetos', curto: 'Projetos', dica: 'Portfólio, vitrine e faixa de logos' },
  { id: 'gerenciar_usuarios', txt: 'Usuários', curto: 'Usuários', dica: 'Criar, bloquear e remover pessoas da equipe' },
]

/* módulos que a pessoa tem de fato: os da função + ligados só para ela − desligados só para ela */
export function modulosDe(m, funcao) {
  if (!funcao) return []
  if (funcao.protegida) return PERMISSOES.map((p) => p.id)
  const extra = m.modulos_extra || [], bloq = m.modulos_bloqueados || []
  return PERMISSOES.map((p) => p.id).filter((id) => (funcao.permissoes.includes(id) || extra.includes(id)) && !bloq.includes(id))
}

async function chamar(corpo) {
  const { data, error } = await supabase.functions.invoke('gerenciar-usuarios', { body: corpo })
  if (error) {
    let msg = 'Não foi possível concluir. Tente de novo.'
    try { msg = (await error.context.json()).erro || msg } catch { /* segue */ }
    throw new Error(msg)
  }
  return data
}

const quando = (iso) => {
  if (!iso) return 'Nunca entrou'
  const d = (Date.now() - new Date(iso)) / 86400000
  if (d < 1 / 24) return 'Entrou agora há pouco'
  if (d < 1) return `Entrou há ${Math.round(d * 24)} h`
  if (d < 30) return `Entrou há ${Math.round(d)} ${Math.round(d) === 1 ? 'dia' : 'dias'}`
  return 'Entrou em ' + new Date(iso).toLocaleDateString('pt-BR')
}

export default function Usuarios() {
  const [membros, setMembros] = useState(null)
  const [funcoes, setFuncoes] = useState([])
  const [eu, setEu] = useState(null)
  const [criando, setCriando] = useState(false)
  const [senhaNova, setSenhaNova] = useState(null)   // { email, senha }
  const [ocupado, setOcupado] = useState('')
  const [modulosDeQuem, setModulosDeQuem] = useState(null)

  const carregar = useCallback(async () => {
    const [{ data: f }, { data: u }] = await Promise.all([
      supabase.from('funcoes').select('*').order('criado_em'),
      supabase.auth.getUser(),
    ])
    setFuncoes(f || [])
    setEu(u?.user?.id)
    try { setMembros((await chamar({ acao: 'listar' })).membros) } catch (e) { avisar(e.message, 'erro') }
  }, [])
  useEffect(() => { carregar() }, [carregar])

  const acao = async (corpo, ok) => {
    setOcupado(corpo.user_id || 'novo')
    try {
      const r = await chamar(corpo)
      if (r.senha) setSenhaNova({ email: corpo.email || membros.find((m) => m.user_id === corpo.user_id)?.email, senha: r.senha })
      if (ok) avisar(ok)
      await carregar()
      return true
    } catch (e) {
      avisar(e.message, 'erro')
      return false
    } finally {
      setOcupado('')
    }
  }

  const nomeFuncao = (id) => funcoes.find((f) => f.id === id)?.nome || '—'

  const comDuas = (membros || []).filter((m) => m.duas_etapas).length
  const provisorias = (membros || []).filter((m) => m.trocar_senha).length

  return (
    <main className="ad-wrap ad-pagina ad-usuarios">
      <div className="ad-titulo ad-usu-titulo">
        <div>
          <h1>Usuários</h1>
          <p className="ad-mudo">Quem entra no painel e o que cada pessoa pode fazer. Cada pessoa tem uma <b>função</b>, e a função define o acesso.</p>
        </div>
        <button className="ad-bt ad-bt-cheio" onClick={() => setCriando(true)}>
          <svg className="ad-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span className="ad-usu-add-txt">Adicionar<span className="ad-usu-add-longo"> pessoa</span></span>
        </button>
      </div>

      {membros && (
        <div className="ad-resumo-equipe">
          <span><b>{membros.length}</b> {membros.length === 1 ? 'pessoa na equipe' : 'pessoas na equipe'}</span>
          <span className={comDuas === membros.length ? 'ok' : 'aviso'}>
            <b>{comDuas}</b> com verificação em duas etapas
          </span>
          {provisorias > 0 && <span className="aviso"><b>{provisorias}</b> ainda com senha provisória</span>}
        </div>
      )}

      {!membros && <div className="ad-grade-membros">{[0, 1].map((k) => <div key={k} className="ad-esqueleto" style={{ height: 190 }} />)}</div>}
      <ul className="ad-grade-membros">
        {(membros || []).map((m, k) => {
          const funcao = funcoes.find((f) => f.id === m.funcao_id)
          return (
            <li key={m.user_id} className={'ad-membro-card' + (m.ativo ? '' : ' off')} style={{ '--i': k }}>
              <div className="ad-membro-topo">
                <Avatar nome={m.nome || m.email} foto={m.foto_url} grande />
                <div className="ad-membro-txt">
                  <strong>{m.nome || m.email}{m.user_id === eu && <em className="ad-voce">você</em>}</strong>
                  <span className="ad-mudo">{m.email}</span>
                </div>
                <span className={'ad-papel ad-papel-' + (funcao?.nome || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}>{funcao?.nome || '—'}</span>
              </div>
              <ul className="ad-membro-info">
                <li><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{quando(m.ultimo_acesso)}</li>
                <li className={m.duas_etapas ? 'ok' : 'aviso'}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />{m.duas_etapas && <path d="M8.5 12l2.5 2.5 4.5-5" />}</svg>
                  {m.duas_etapas ? 'Duas etapas ligada' : 'Sem duas etapas'}
                </li>
                {m.trocar_senha && <li className="aviso"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>Senha provisória</li>}
                {!m.ativo && <li className="perigo"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M6 6l12 12" /></svg>Acesso bloqueado</li>}
              </ul>
              {(() => {
                const tem = modulosDe(m, funcao)
                const personalizado = !funcao?.protegida && ((m.modulos_extra || []).length + (m.modulos_bloqueados || []).length) > 0
                return (
                  <button className="ad-membro-modulos" onClick={() => setModulosDeQuem(m)} aria-label={`Módulos de ${m.nome || m.email}`}>
                    <span className="ad-membro-modulos-cab">
                      <b>Módulos</b>
                      {personalizado && <span className="ad-selo ad-selo-aviso">personalizado</span>}
                      <span className="ad-membro-modulos-editar">Ajustar</span>
                    </span>
                    <span className="ad-membro-modulos-lista">
                      {PERMISSOES.map((p) => <span key={p.id} className={'ad-mod-chip' + (tem.includes(p.id) ? ' on' : '')}>{p.curto}</span>)}
                    </span>
                  </button>
                )
              })()}
              <div className="ad-membro-acoes">
                <label className="ad-membro-funcao">
                  <span className="ad-so-leitor">Função de {m.nome || m.email}</span>
                  <select className="ad-select" value={m.funcao_id} disabled={ocupado === m.user_id}
                    onChange={(e) => acao({ acao: 'atualizar', user_id: m.user_id, funcao_id: e.target.value }, `${m.nome || m.email} agora é ${nomeFuncao(e.target.value)}.`)}>
                    {funcoes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                  </select>
                </label>
                {m.user_id !== eu && (
                  <details className="ad-mais">
                    <summary className="ad-bt ad-bt-leve" aria-label={`Mais opções para ${m.nome || m.email}`}>
                      <svg className="ad-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></svg>
                    </summary>
                    <div className="ad-mais-menu">
                      <button onClick={() => acao({ acao: 'nova_senha', user_id: m.user_id })}>Gerar nova senha provisória</button>
                      {m.duas_etapas && (
                        <button onClick={() => window.confirm(`Desligar as duas etapas de ${m.nome || m.email}? Use se a pessoa perdeu o celular.`) &&
                          acao({ acao: 'zerar_duas_etapas', user_id: m.user_id }, 'Verificação em duas etapas desligada para essa pessoa.')}>
                          Desligar duas etapas (perdeu o celular)
                        </button>
                      )}
                      <button onClick={() => acao({ acao: 'atualizar', user_id: m.user_id, ativo: !m.ativo }, m.ativo ? 'Acesso bloqueado.' : 'Acesso liberado.')}>
                        {m.ativo ? 'Bloquear acesso' : 'Liberar acesso'}
                      </button>
                      <button className="ad-perigo-txt" onClick={() => window.confirm(`Remover ${m.nome || m.email} da equipe? Não dá para desfazer.`) &&
                        acao({ acao: 'remover', user_id: m.user_id }, 'Pessoa removida da equipe.')}>
                        Remover da equipe
                      </button>
                    </div>
                  </details>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <Funcoes funcoes={funcoes} membros={membros || []} onMudou={carregar} />

      {criando && (
        <NovaPessoa funcoes={funcoes} onFechar={() => setCriando(false)}
          onCriar={async (d) => { const ok = await acao({ acao: 'criar', ...d }, 'Pessoa adicionada.'); if (ok) setCriando(false) }}
          ocupado={ocupado === 'novo'} />
      )}
      {senhaNova && <MostrarSenha {...senhaNova} onFechar={() => setSenhaNova(null)} />}
      {modulosDeQuem && (
        <ModulosPessoa m={modulosDeQuem} funcao={funcoes.find((f) => f.id === modulosDeQuem.funcao_id)} souEu={modulosDeQuem.user_id === eu}
          onFechar={() => setModulosDeQuem(null)}
          onSalvar={async (extra, bloqueados) => {
            const ok = await acao({ acao: 'modulos', user_id: modulosDeQuem.user_id, extra, bloqueados }, `Módulos de ${modulosDeQuem.nome || modulosDeQuem.email} salvos.`)
            if (ok) setModulosDeQuem(null)
          }} />
      )}
    </main>
  )
}

function NovaPessoa({ funcoes, onFechar, onCriar, ocupado }) {
  const [d, setD] = useState({ nome: '', email: '', funcao_id: funcoes.find((f) => f.nome === 'Designer')?.id || funcoes[0]?.id || '' })
  const muda = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const escolhida = funcoes.find((f) => f.id === d.funcao_id)
  return (
    <Janela onFechar={onFechar}>
      <form className="ad-cartao ad-modal" onSubmit={(e) => { e.preventDefault(); onCriar(d) }}>
        <h2>Adicionar pessoa</h2>
        <label className="ad-campo"><span>Nome</span><input value={d.nome} onChange={muda('nome')} autoFocus required /></label>
        <label className="ad-campo"><span>E-mail</span><input type="email" value={d.email} onChange={muda('email')} required /></label>
        <label className="ad-campo">
          <span>Função</span>
          <select className="ad-select" value={d.funcao_id} onChange={muda('funcao_id')}>
            {funcoes.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
          {escolhida && <span className="ad-mudo">{escolhida.descricao}</span>}
        </label>
        <p className="ad-mudo">O painel cria uma senha provisória. Você passa para a pessoa, e no primeiro acesso ela cria a senha dela.</p>
        <div className="ad-linha">
          <button type="button" className="ad-bt ad-bt-leve" onClick={onFechar}>Cancelar</button>
          <button className="ad-bt ad-bt-cheio" disabled={ocupado}>{ocupado ? 'Criando…' : 'Adicionar'}</button>
        </div>
      </form>
    </Janela>
  )
}

function MostrarSenha({ email, senha, onFechar }) {
  const texto = `Acesso ao painel da Drope Studio\nEndereço: ${location.origin}/admin\nE-mail: ${email}\nSenha provisória: ${senha}`
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); avisar('Copiado. Agora é só colar no WhatsApp da pessoa.') } catch { avisar('Não deu para copiar. Selecione o texto e copie.', 'erro') }
  }
  return (
    <Janela>
      <div className="ad-cartao ad-modal">
        <h2>Senha provisória criada</h2>
        <p className="ad-mudo">Mande estes dados para a pessoa. A senha aparece só agora: depois de fechar, não dá para ver de novo.</p>
        <pre className="ad-credencial">{texto}</pre>
        <div className="ad-linha">
          <button className="ad-bt ad-bt-cheio" onClick={copiar}>Copiar dados</button>
          <button className="ad-bt ad-bt-leve" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </Janela>
  )
}

/* Janela: ligar/desligar módulos só para uma pessoa */
function ModulosPessoa({ m, funcao, souEu, onFechar, onSalvar }) {
  const [extra, setExtra] = useState(m.modulos_extra || [])
  const [bloq, setBloq] = useState(m.modulos_bloqueados || [])
  const [salvando, setSalvando] = useState(false)
  const daFuncao = (id) => funcao?.permissoes.includes(id)
  const ligado = (id) => funcao?.protegida || ((daFuncao(id) || extra.includes(id)) && !bloq.includes(id))
  const alternar = (id) => {
    if (ligado(id)) {
      setExtra((x) => x.filter((k) => k !== id))
      if (daFuncao(id)) setBloq((b) => [...new Set([...b, id])])
    } else {
      setBloq((b) => b.filter((k) => k !== id))
      if (!daFuncao(id)) setExtra((x) => [...new Set([...x, id])])
    }
  }
  const origem = (id) => (extra.includes(id) ? 'Ligado só para esta pessoa' : bloq.includes(id) ? 'Desligado só para esta pessoa' : daFuncao(id) ? `Vem da função ${funcao.nome}` : `A função ${funcao?.nome} não tem`)
  const mudou = extra.length + bloq.length > 0
  return (
    <Janela onFechar={salvando ? undefined : onFechar}>
      <div className="ad-cartao ad-modal ad-modulos-janela">
        <div className="ad-modulos-cab">
          <Avatar nome={m.nome || m.email} foto={m.foto_url} grande />
          <div>
            <h2>Módulos de {m.nome || m.email}</h2>
            <p className="ad-mudo">Função: <b>{funcao?.nome}</b>. Ligue ou desligue módulos só para esta pessoa, sem mudar a função.</p>
          </div>
        </div>
        {funcao?.protegida ? (
          <p className="ad-info">Administrador sempre tem todos os módulos. Para limitar esta pessoa, troque a função dela.</p>
        ) : (
          <ul className="ad-modulos-lista">
            {PERMISSOES.map((p) => {
              const travado = souEu && p.id === 'gerenciar_usuarios'
              return (
                <li key={p.id} className={(extra.includes(p.id) || bloq.includes(p.id)) ? 'mexido' : ''}>
                  <label className="ad-chave ad-chave-peq">
                    <input type="checkbox" checked={ligado(p.id)} disabled={travado} onChange={() => alternar(p.id)} />
                    <span className="ad-chave-bola" aria-hidden="true" />
                    <span><b>{p.txt}</b><br /><span className="ad-mudo">{p.dica}</span></span>
                  </label>
                  <span className="ad-modulos-origem">{travado ? 'Você não pode tirar de si mesmo' : origem(p.id)}</span>
                </li>
              )
            })}
          </ul>
        )}
        <div className="ad-linha">
          {!funcao?.protegida && mudou && (
            <button type="button" className="ad-link" onClick={() => { setExtra([]); setBloq([]) }}>Voltar ao padrão da função</button>
          )}
          <span className="ad-espaco" />
          <button type="button" className="ad-bt ad-bt-leve" onClick={onFechar} disabled={salvando}>Cancelar</button>
          {!funcao?.protegida && (
            <button type="button" className="ad-bt ad-bt-cheio" disabled={salvando}
              onClick={async () => { setSalvando(true); await onSalvar(extra, bloq); setSalvando(false) }}>
              {salvando ? 'Salvando…' : 'Salvar módulos'}
            </button>
          )}
        </div>
      </div>
    </Janela>
  )
}

function Funcoes({ funcoes, membros, onMudou }) {
  const [nova, setNova] = useState('')
  const [aberta, setAberta] = useState(null)
  const usam = (id) => membros.filter((m) => m.funcao_id === id).length

  const alternar = async (f, p) => {
    const permissoes = f.permissoes.includes(p) ? f.permissoes.filter((x) => x !== p) : [...f.permissoes, p]
    const { error } = await supabase.from('funcoes').update({ permissoes }).eq('id', f.id)
    if (error) return avisar('Não foi possível salvar a função.', 'erro')
    avisar(`Função ${f.nome} atualizada.`)
    onMudou()
  }
  const criar = async (e) => {
    e.preventDefault()
    if (!nova.trim()) return
    const { error } = await supabase.from('funcoes').insert({ nome: nova.trim(), permissoes: [] })
    if (error) return avisar(error.code === '23505' ? 'Já existe uma função com esse nome.' : 'Não foi possível criar a função.', 'erro')
    setNova('')
    avisar('Função criada. Marque o que ela pode fazer.')
    onMudou()
  }
  const apagar = async (f) => {
    if (usam(f.id)) return avisar('Mude a função das pessoas que usam esta antes de apagar.', 'erro')
    if (!window.confirm(`Apagar a função ${f.nome}?`)) return
    const { error } = await supabase.from('funcoes').delete().eq('id', f.id)
    if (error) return avisar('Não foi possível apagar a função.', 'erro')
    onMudou()
  }

  return (
    <section className="ad-funcoes">
      <div className="ad-titulo ad-titulo-sec">
        <div>
          <h2>Módulos por função</h2>
          <p className="ad-mudo">Ligue os módulos de cada função. Vale na hora para todas as pessoas dela (menos o que foi ajustado só para uma pessoa).</p>
        </div>
      </div>
      <div className="ad-grade-funcoes">
        {funcoes.map((f, k) => (
          <article key={f.id} className={'ad-funcao' + (f.protegida ? ' trancada' : '') + (aberta === f.id ? ' aberta' : '')} style={{ '--i': k }}>
            <button type="button" className="ad-funcao-abrir" aria-expanded={aberta === f.id} onClick={() => setAberta(aberta === f.id ? null : f.id)}>
              <span><b>{f.nome}</b><small>{usam(f.id)} {usam(f.id) === 1 ? 'pessoa' : 'pessoas'} · {f.protegida ? 'todos' : f.permissoes.length} {f.protegida || f.permissoes.length !== 1 ? 'módulos' : 'módulo'}</small></span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            <header>
              <div>
                <h3>{f.nome}</h3>
                <span className="ad-mudo">{usam(f.id)} {usam(f.id) === 1 ? 'pessoa' : 'pessoas'}{f.protegida ? ' · acesso total, não muda' : ''}</span>
              </div>
              {f.protegida
                ? <svg className="ad-cadeado" viewBox="0 0 24 24" aria-label="Função protegida"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                : <button className="ad-link ad-perigo-txt" onClick={() => apagar(f)}>Apagar</button>}
            </header>
            <ul>
              {PERMISSOES.map((p) => (
                <li key={p.id}>
                  <label className="ad-chave ad-chave-peq">
                    <input type="checkbox" checked={f.permissoes.includes(p.id)} disabled={f.protegida} onChange={() => alternar(f, p.id)} />
                    <span className="ad-chave-bola" aria-hidden="true" />
                    <span><b>{p.txt}</b><br /><span className="ad-mudo">{p.dica}</span></span>
                  </label>
                </li>
              ))}
            </ul>
          </article>
        ))}
        <form className="ad-funcao ad-funcao-nova" onSubmit={criar}>
          <h3>Nova função</h3>
          <p className="ad-mudo">Ex.: Social media, Estagiário, Atendimento.</p>
          <input value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nome da função" maxLength={40} aria-label="Nome da nova função" />
          <button className="ad-bt ad-bt-cheio">Criar função</button>
        </form>
      </div>
    </section>
  )
}
