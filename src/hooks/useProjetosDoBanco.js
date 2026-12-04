import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'

/* Lista de projetos publicados, vinda do painel do Pedro (/admin).
   Enquanto o banco não responde, usa a última lista que este navegador já viu;
   se nunca viu, devolve null e quem chama usa a lista fixa do código. */
const CHAVE_CACHE = 'drope-projetos-v1'

function lerCache() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_CACHE))
    return Array.isArray(salvo) ? salvo : null
  } catch {
    return null
  }
}

let pedido = null
function buscar() {
  if (!pedido) {
    pedido = supabase
      .from('projetos')
      .select('slug,nome,segmento,servico,capa_url,logo_url,link_case,na_vitrine,na_faixa,ordem')
      .eq('publicado', true)
      .order('ordem', { ascending: true })
      .order('nome', { ascending: true })
      .then(({ data, error }) => {
        if (error || !Array.isArray(data)) throw error || new Error('sem dados')
        try { localStorage.setItem(CHAVE_CACHE, JSON.stringify(data)) } catch { /* sem armazenamento */ }
        return data
      })
      .catch(() => { pedido = null; return null })
  }
  return pedido
}

export default function useProjetosDoBanco() {
  const [lista, setLista] = useState(lerCache)
  useEffect(() => {
    let vivo = true
    buscar().then((data) => { if (vivo && data) setLista(data) })
    return () => { vivo = false }
  }, [])
  return lista
}

/* Endereço da página do case: as páginas antigas (brisa.html etc.) ou a página nova /case/nome */
export function linkDoCase(p) {
  return p.link_case || `/case/${p.slug}`
}
