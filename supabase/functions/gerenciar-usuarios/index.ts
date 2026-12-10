// Função do servidor que cria, altera e remove usuários do painel.
// Só funciona para quem tem a permissão "gerenciar_usuarios" (Administrador),
// conferida no banco com a mesma regra das outras telas (inclusive as duas etapas).
import { createClient } from 'npm:@supabase/supabase-js@2'

const ORIGENS = ['https://dropestudio.com.br', 'https://www.dropestudio.com.br', 'https://dropestudio.vercel.app', 'http://localhost:4173', 'http://localhost:5173']

function cors(req: Request) {
  const o = req.headers.get('origin') || ''
  const permitida = ORIGENS.includes(o) || /^https:\/\/drope-react-[a-z0-9-]+-drope-studio\.vercel\.app$/.test(o)
  return {
    'Access-Control-Allow-Origin': permitida ? o : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

const resposta = (req: Request, corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } })

/* Senha provisória fácil de ler (sem 0/O, 1/l/I) */
function senhaProvisoria() {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  const s = Array.from(bytes, (b) => letras[b % letras.length]).join('')
  return `Drope-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`
}

const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 160

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, { erro: 'Método não permitido.' }, 405)

  const URL = Deno.env.get('SUPABASE_URL')!
  const ANON = Deno.env.get('SUPABASE_ANON_KEY')!
  const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const auth = req.headers.get('Authorization') || ''

  // 1) quem está pedindo? (com o login da própria pessoa)
  const comoUsuario = createClient(URL, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: eu } = await comoUsuario.auth.getUser()
  if (!eu?.user) return resposta(req, { erro: 'Entre de novo no painel.' }, 401)
  const { data: pode } = await comoUsuario.rpc('tem_permissao', { p: 'gerenciar_usuarios' })
  if (!pode) return resposta(req, { erro: 'Você não tem permissão para gerenciar usuários.' }, 403)

  // 2) ação com a chave de serviço (só aqui no servidor)
  const adm = createClient(URL, SERVICO, { auth: { persistSession: false } })
  let corpo: Record<string, unknown> = {}
  try { corpo = await req.json() } catch { return resposta(req, { erro: 'Pedido inválido.' }, 400) }
  const acao = String(corpo.acao || '')

  const funcaoAdmin = async () => (await adm.from('funcoes').select('id').eq('nome', 'Administrador').single()).data?.id
  /* não deixa o sistema ficar sem nenhum administrador ativo */
  const ultimoAdmin = async (userId: string) => {
    const idAdm = await funcaoAdmin()
    const { data } = await adm.from('membros').select('user_id').eq('funcao_id', idAdm).eq('ativo', true)
    return (data || []).length <= 1 && (data || []).some((m) => m.user_id === userId)
  }

  try {
    if (acao === 'listar') {
      const { data: membros } = await adm.from('membros').select('*').order('criado_em')
      const { data: lista } = await adm.auth.admin.listUsers({ perPage: 1000 })
      const extra = new Map((lista?.users || []).map((u) => [u.id, u]))
      return resposta(req, {
        membros: (membros || []).map((m) => {
          const u = extra.get(m.user_id)
          return { ...m, ultimo_acesso: u?.last_sign_in_at || null, duas_etapas: (u?.factors || []).some((f) => f.status === 'verified') }
        }),
      })
    }

    if (acao === 'criar') {
      const email = String(corpo.email || '').trim().toLowerCase()
      const nome = String(corpo.nome || '').trim().slice(0, 80)
      const funcao_id = String(corpo.funcao_id || '')
      if (!emailValido(email)) return resposta(req, { erro: 'E-mail inválido.' }, 400)
      const { data: f } = await adm.from('funcoes').select('id').eq('id', funcao_id).maybeSingle()
      if (!f) return resposta(req, { erro: 'Escolha uma função.' }, 400)
      const senha = senhaProvisoria()
      const { data: novo, error } = await adm.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } })
      if (error) {
        const ja = /already|registered|exists/i.test(error.message)
        return resposta(req, { erro: ja ? 'Já existe um usuário com esse e-mail.' : 'Não foi possível criar o usuário.' }, 400)
      }
      const { error: e2 } = await adm.from('membros').insert({ user_id: novo.user.id, email, nome, funcao_id, trocar_senha: true })
      if (e2) { await adm.auth.admin.deleteUser(novo.user.id); return resposta(req, { erro: 'Não foi possível criar o usuário.' }, 400) }
      return resposta(req, { ok: true, senha })
    }

    const userId = String(corpo.user_id || '')
    const { data: alvo } = await adm.from('membros').select('*').eq('user_id', userId).maybeSingle()
    if (!alvo) return resposta(req, { erro: 'Usuário não encontrado.' }, 404)
    const souEu = userId === eu.user.id

    if (acao === 'atualizar') {
      const mudar: Record<string, unknown> = {}
      if (typeof corpo.nome === 'string') mudar.nome = corpo.nome.trim().slice(0, 80)
      if (typeof corpo.funcao_id === 'string' && corpo.funcao_id !== alvo.funcao_id) {
        const { data: f } = await adm.from('funcoes').select('id').eq('id', corpo.funcao_id).maybeSingle()
        if (!f) return resposta(req, { erro: 'Função inválida.' }, 400)
        if (await ultimoAdmin(userId)) return resposta(req, { erro: 'Esse é o único administrador. Crie outro antes de mudar a função dele.' }, 400)
        mudar.funcao_id = corpo.funcao_id
      }
      if (typeof corpo.ativo === 'boolean' && corpo.ativo !== alvo.ativo) {
        if (souEu) return resposta(req, { erro: 'Você não pode bloquear o seu próprio acesso.' }, 400)
        if (!corpo.ativo && await ultimoAdmin(userId)) return resposta(req, { erro: 'Esse é o único administrador.' }, 400)
        mudar.ativo = corpo.ativo
        await adm.auth.admin.updateUserById(userId, { ban_duration: corpo.ativo ? 'none' : '876000h' })
      }
      if (Object.keys(mudar).length) await adm.from('membros').update(mudar).eq('user_id', userId)
      return resposta(req, { ok: true })
    }

    if (acao === 'modulos') {
      const VALIDOS = ['ver_visao', 'ver_pedidos', 'editar_pedidos', 'editar_projetos', 'gerenciar_usuarios']
      const limpar = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).map(String).filter((x) => VALIDOS.includes(x)))]
      const extra = limpar(corpo.extra)
      const bloqueados = limpar(corpo.bloqueados).filter((x) => !extra.includes(x))
      if (souEu && bloqueados.includes('gerenciar_usuarios')) return resposta(req, { erro: 'Você não pode tirar de si mesmo o acesso a Usuários.' }, 400)
      const { error } = await adm.from('membros').update({ modulos_extra: extra, modulos_bloqueados: bloqueados }).eq('user_id', userId)
      if (error) return resposta(req, { erro: 'Não foi possível salvar os módulos.' }, 400)
      return resposta(req, { ok: true })
    }

    if (acao === 'nova_senha') {
      const senha = senhaProvisoria()
      const { error } = await adm.auth.admin.updateUserById(userId, { password: senha })
      if (error) return resposta(req, { erro: 'Não foi possível gerar a senha.' }, 400)
      await adm.from('membros').update({ trocar_senha: true }).eq('user_id', userId)
      return resposta(req, { ok: true, senha })
    }

    if (acao === 'zerar_duas_etapas') {
      const { data: u } = await adm.auth.admin.getUserById(userId)
      for (const f of u?.user?.factors || []) await adm.auth.admin.mfa.deleteFactor({ id: f.id, userId })
      return resposta(req, { ok: true })
    }

    if (acao === 'remover') {
      if (souEu) return resposta(req, { erro: 'Você não pode remover a si mesmo.' }, 400)
      if (await ultimoAdmin(userId)) return resposta(req, { erro: 'Esse é o único administrador.' }, 400)
      const { error } = await adm.auth.admin.deleteUser(userId)
      if (error) return resposta(req, { erro: 'Não foi possível remover.' }, 400)
      return resposta(req, { ok: true })
    }

    return resposta(req, { erro: 'Ação desconhecida.' }, 400)
  } catch (_e) {
    return resposta(req, { erro: 'Algo deu errado no servidor. Tente de novo.' }, 500)
  }
})
