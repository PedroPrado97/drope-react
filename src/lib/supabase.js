import { createClient } from '@supabase/supabase-js'

/* Conexão com o banco do Drope Studio (Supabase).
   A chave abaixo é a chave PÚBLICA: ela só permite o que as regras do banco deixam
   (qualquer visitante lê os projetos publicados; só o Pedro, logado, altera). */
const URL = import.meta.env.VITE_SUPABASE_URL || 'https://whaujrcypysqsiapczlz.supabase.co'
const CHAVE = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_6n5w-OqkwhrZN1MvJqyKww_zmSVfhGN'

export const supabase = createClient(URL, CHAVE)

export const BUCKET = 'projetos'
