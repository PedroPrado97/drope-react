import { supabase, BUCKET } from '../lib/supabase.js'

/* Envio de imagens do painel.
   Fotos grandes são reduzidas (até 2400px) e convertidas para WebP antes de subir,
   para o site continuar leve. SVG e GIF sobem como estão. */
const LADO_MAX = 2400

async function comprimir(arquivo) {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(arquivo.type)) return arquivo
  try {
    const bmp = await createImageBitmap(arquivo)
    const escala = Math.min(1, LADO_MAX / Math.max(bmp.width, bmp.height))
    const w = Math.round(bmp.width * escala)
    const h = Math.round(bmp.height * escala)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d').drawImage(bmp, 0, 0, w, h)
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.86))
    if (!blob || blob.type !== 'image/webp') return arquivo
    /* só usa a versão reduzida se ela ficou menor de verdade */
    return blob.size < arquivo.size ? new File([blob], 'img.webp', { type: 'image/webp' }) : arquivo
  } catch {
    return arquivo
  }
}

const extensao = (f) =>
  ({ 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' }[f.type] || 'img')

export async function enviarImagem(arquivo, pasta) {
  const pronto = await comprimir(arquivo)
  const nome = `${pasta || 'geral'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensao(pronto)}`
  const { error } = await supabase.storage.from(BUCKET).upload(nome, pronto, {
    contentType: pronto.type,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw error
  return supabase.storage.from(BUCKET).getPublicUrl(nome).data.publicUrl
}

/* Apaga do armazenamento as imagens que eram do painel (as antigas do site, em /media, ficam) */
export async function apagarImagens(urls) {
  const marca = `/storage/v1/object/public/${BUCKET}/`
  const caminhos = urls
    .filter((u) => typeof u === 'string' && u.includes(marca))
    .map((u) => decodeURIComponent(u.split(marca)[1]))
  if (caminhos.length) await supabase.storage.from(BUCKET).remove(caminhos)
}
