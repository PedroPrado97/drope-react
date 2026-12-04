import { useEffect, useRef, useState } from 'react'
import Janela from './Janela.jsx'

/* Janela para enquadrar a foto num círculo: arrastar para mover, controle para dar zoom.
   Devolve um arquivo quadrado de 512px (WebP), leve para o site. */
const LADO = 280
export default function RecortarFoto({ arquivo, onPronto, onCancelar, salvando }) {
  const [img, setImg] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const arrasto = useRef(null)

  useEffect(() => {
    const url = URL.createObjectURL(arquivo)
    const i = new Image()
    i.onload = () => setImg(i)
    i.src = url
    return () => URL.revokeObjectURL(url)
  }, [arquivo])

  const base = img ? LADO / Math.min(img.width, img.height) : 1
  const w = img ? img.width * base * zoom : 0
  const h = img ? img.height * base * zoom : 0
  const limitar = (p) => ({ x: Math.min((w - LADO) / 2, Math.max(-(w - LADO) / 2, p.x)), y: Math.min((h - LADO) / 2, Math.max(-(h - LADO) / 2, p.y)) })
  useEffect(() => { setPos((p) => limitar(p)) }, [zoom, img])

  const inicio = (e) => { arrasto.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }; e.currentTarget.setPointerCapture(e.pointerId) }
  const mover = (e) => { if (arrasto.current) setPos(limitar({ x: e.clientX - arrasto.current.x, y: e.clientY - arrasto.current.y })) }
  const fim = () => { arrasto.current = null }

  const salvar = async () => {
    const S = 512, k = S / LADO
    const c = document.createElement('canvas'); c.width = S; c.height = S
    const ctx = c.getContext('2d')
    ctx.drawImage(img, (S - w * k) / 2 + pos.x * k, (S - h * k) / 2 + pos.y * k, w * k, h * k)
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.88))
    onPronto(new File([blob], 'foto.webp', { type: blob.type || 'image/webp' }))
  }

  return (
    <Janela onFechar={salvando ? undefined : onCancelar}>
      <div className="ad-cartao ad-modal ad-recorte">
        <h2>Enquadrar foto</h2>
        <p className="ad-mudo">Arraste a foto para posicionar e use o controle para aproximar.</p>
        <div className="ad-recorte-area" style={{ width: LADO, height: LADO }}
          onPointerDown={inicio} onPointerMove={mover} onPointerUp={fim} onPointerCancel={fim}>
          {img && <img src={img.src} alt="" draggable="false"
            style={{ width: w, height: h, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))` }} />}
          <span className="ad-recorte-circulo" aria-hidden="true" />
        </div>
        <label className="ad-recorte-zoom">
          <span aria-hidden="true">−</span>
          <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
          <span aria-hidden="true">+</span>
        </label>
        <div className="ad-linha">
          <button className="ad-bt ad-bt-leve" onClick={onCancelar} disabled={salvando}>Cancelar</button>
          <button className="ad-bt ad-bt-cheio" onClick={salvar} disabled={!img || salvando}>{salvando ? 'Salvando…' : 'Usar esta foto'}</button>
        </div>
      </div>
    </Janela>
  )
}
