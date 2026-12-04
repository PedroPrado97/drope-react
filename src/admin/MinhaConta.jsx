import { useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import FormSenha from './FormSenha.jsx'
import { ConfigurarDuasEtapas } from './DuasEtapas.jsx'
import Avatar from './Avatar.jsx'
import RecortarFoto from './RecortarFoto.jsx'
import { avisar } from './avisos.js'
import { useTema } from './tema.js'

const NOMES = {
  ver_visao: 'Ver os números do site', ver_pedidos: 'Ver os pedidos de orçamento', editar_pedidos: 'Atender e organizar pedidos',
  editar_projetos: 'Cadastrar e editar projetos', gerenciar_usuarios: 'Criar e gerenciar usuários',
}
const PUBLICO = 'https://whaujrcypysqsiapczlz.supabase.co/storage/v1/object/public/avatares/'

export default function MinhaConta({ acesso, onMudou }) {
  const [modoTema, mudarTema] = useTema()
  const [nome, setNome] = useState(acesso.nome || '')
  const [salvandoNome, setSalvandoNome] = useState(false)
  const [arquivo, setArquivo] = useState(null)
  const [salvandoFoto, setSalvandoFoto] = useState(false)
  const [abaSenha, setAbaSenha] = useState(false)
  const entrada = useRef(null)

  const escolher = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!/^image\//.test(f.type)) return avisar('Escolha uma imagem (JPG, PNG ou WebP).', 'erro')
    if (f.size > 15 * 1024 * 1024) return avisar('Foto grande demais (máximo 15 MB).', 'erro')
    setArquivo(f)
  }

  const salvarFoto = async (pronta) => {
    setSalvandoFoto(true)
    const { data: u } = await supabase.auth.getUser()
    const caminho = `${u.user.id}/${Date.now()}.webp`
    const { error } = await supabase.storage.from('avatares').upload(caminho, pronta, { contentType: 'image/webp', cacheControl: '31536000' })
    if (error) { setSalvandoFoto(false); return avisar('Não foi possível enviar a foto. Tente de novo.', 'erro') }
    const { error: e2 } = await supabase.rpc('atualizar_meu_perfil', { p_foto: PUBLICO + caminho })
    if (e2) { setSalvandoFoto(false); return avisar('Não foi possível salvar a foto.', 'erro') }
    if (acesso.foto_url?.startsWith(PUBLICO)) supabase.storage.from('avatares').remove([acesso.foto_url.slice(PUBLICO.length)])
    setSalvandoFoto(false); setArquivo(null)
    avisar('Foto de perfil atualizada.')
    onMudou()
  }

  const tirarFoto = async () => {
    if (!window.confirm('Remover sua foto de perfil?')) return
    const { error } = await supabase.rpc('atualizar_meu_perfil', { p_tirar_foto: true })
    if (error) return avisar('Não foi possível remover a foto.', 'erro')
    if (acesso.foto_url?.startsWith(PUBLICO)) supabase.storage.from('avatares').remove([acesso.foto_url.slice(PUBLICO.length)])
    avisar('Foto removida.')
    onMudou()
  }

  const salvarNome = async (e) => {
    e.preventDefault()
    if (!nome.trim()) return avisar('Escreva seu nome.', 'erro')
    setSalvandoNome(true)
    const { error } = await supabase.rpc('atualizar_meu_perfil', { p_nome: nome.trim() })
    setSalvandoNome(false)
    if (error) return avisar('Não foi possível salvar o nome.', 'erro')
    avisar('Nome atualizado.')
    onMudou()
  }

  const desde = acesso.desde ? new Date(acesso.desde).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : null
  const pode = Object.entries(NOMES).filter(([k]) => acesso.permissoes.includes(k))
  const naoPode = Object.entries(NOMES).filter(([k]) => !acesso.permissoes.includes(k))

  return (
    <main className="ad-wrap ad-pagina ad-conta">
      <section className="ad-perfil">
        <div className="ad-perfil-capa" aria-hidden="true" />
        <div className="ad-perfil-corpo">
          <div className="ad-perfil-foto">
            <Avatar nome={acesso.nome || acesso.email} foto={acesso.foto_url} className="ad-avatar-xl" />
            <button className="ad-perfil-trocar" onClick={() => entrada.current?.click()} aria-label="Trocar foto de perfil" title="Trocar foto">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            </button>
            <input ref={entrada} type="file" accept="image/*" hidden onChange={escolher} />
          </div>
          <div className="ad-perfil-txt">
            <h1>{acesso.nome || 'Sem nome'}</h1>
            <p className="ad-mudo">{acesso.email}</p>
            <div className="ad-perfil-selos">
              <span className={'ad-papel ad-papel-' + (acesso.funcao || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}>{acesso.funcao}</span>
              {acesso.duas_etapas ? <span className="ad-selo ad-selo-on">Duas etapas ligada</span> : <span className="ad-selo ad-selo-aviso">Duas etapas desligada</span>}
              {desde && <span className="ad-selo">Na equipe desde {desde}</span>}
            </div>
          </div>
          <div className="ad-perfil-acoes">
            <button className="ad-bt" onClick={() => entrada.current?.click()}>{acesso.foto_url ? 'Trocar foto' : 'Colocar foto'}</button>
            {acesso.foto_url && <button className="ad-bt ad-bt-leve" onClick={tirarFoto}>Remover</button>}
          </div>
        </div>
      </section>

      <div className="ad-conta-grade">
        <section className="ad-bloco">
          <div className="ad-bloco-cab"><h2>Seus dados</h2></div>
          <form className="ad-conta-form" onSubmit={salvarNome}>
            <label className="ad-campo">
              <span>Nome que aparece no painel</span>
              <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} autoComplete="name" />
            </label>
            <label className="ad-campo">
              <span>E-mail de acesso</span>
              <input value={acesso.email} disabled />
              <span className="ad-mudo">Para trocar o e-mail, fale com um administrador.</span>
            </label>
            <button className="ad-bt ad-bt-cheio" disabled={salvandoNome || nome.trim() === (acesso.nome || '')}>{salvandoNome ? 'Salvando…' : 'Salvar nome'}</button>
          </form>
        </section>

        <section className="ad-bloco ad-seguranca">
          <div className="ad-bloco-cab"><h2>Segurança</h2></div>
          <div className={'ad-seg-item' + (acesso.duas_etapas ? ' ok' : ' alerta')}>
            <span className="ad-seg-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />{acesso.duas_etapas && <path d="M8.5 12l2.5 2.5 4.5-5" />}</svg>
            </span>
            <div>
              <h3>Verificação em duas etapas</h3>
              <p className="ad-mudo">Além da senha, o painel pede um código que só aparece no seu celular.</p>
              <ConfigurarDuasEtapas ligada={acesso.duas_etapas} onMudou={onMudou} />
            </div>
          </div>
          <div className="ad-seg-item">
            <span className="ad-seg-icone" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span>
            <div>
              <h3>Senha</h3>
              {!abaSenha ? (
                <>
                  <p className="ad-mudo">Troque de tempos em tempos e não use a mesma de outros sites.</p>
                  <button className="ad-bt ad-bt-leve" onClick={() => setAbaSenha(true)}>Trocar senha</button>
                </>
              ) : (
                <FormSenha onPronto={() => { setAbaSenha(false); avisar('Senha trocada. Use a nova na próxima vez que entrar.') }} />
              )}
            </div>
          </div>
        </section>

        <section className="ad-bloco ad-aparencia">
          <div className="ad-bloco-cab"><h2>Aparência</h2></div>
          <div className="ad-temas" role="radiogroup" aria-label="Tema do painel">
            {[{ id: 'escuro', txt: 'Escuro' }, { id: 'claro', txt: 'Claro' }, { id: 'auto', txt: 'Automático' }].map((t) => (
              <button key={t.id} role="radio" aria-checked={modoTema === t.id} className={'ad-tema-op ad-tema-op-' + t.id + (modoTema === t.id ? ' on' : '')}
                onClick={(e) => mudarTema(t.id, e)}>
                <span className="ad-tema-mini" aria-hidden="true"><i /><b /><b /></span>
                <span>{t.txt}</span>
              </button>
            ))}
          </div>
          <p className="ad-mudo">Automático segue o modo do seu celular ou computador. A escolha fica salva neste aparelho.</p>
        </section>

        <section className="ad-bloco ad-conta-acesso">
          <div className="ad-bloco-cab"><h2>O que você pode fazer</h2><span className="ad-mudo">função {acesso.funcao}</span></div>
          <ul className="ad-pode">
            {pode.map(([k, v]) => <li key={k} className="sim"><span aria-hidden="true">✓</span>{v}</li>)}
            {naoPode.map(([k, v]) => <li key={k} className="nao"><span aria-hidden="true">–</span>{v}</li>)}
          </ul>
          {naoPode.length > 0 && <p className="ad-mudo ad-nota">Precisa de mais acesso? Peça a um administrador.</p>}
        </section>
      </div>

      {arquivo && <RecortarFoto arquivo={arquivo} salvando={salvandoFoto} onPronto={salvarFoto} onCancelar={() => setArquivo(null)} />}
    </main>
  )
}
