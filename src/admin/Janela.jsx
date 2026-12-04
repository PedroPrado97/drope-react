import { useEffect } from 'react'
import { createPortal } from 'react-dom'

/* Janela por cima de tudo (fica fora da página, então sempre aparece centralizada na tela).
   Fecha com Esc e trava a rolagem da página enquanto está aberta. */
export default function Janela({ onFechar, children }) {
  useEffect(() => {
    const tecla = (e) => { if (e.key === 'Escape') onFechar?.() }
    const antes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', tecla)
    return () => { document.body.style.overflow = antes; window.removeEventListener('keydown', tecla) }
  }, [onFechar])
  return createPortal(
    <div className="ad ad-camada">
      <div className="ad-fundo" onClick={(e) => { if (e.target === e.currentTarget) onFechar?.() }} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>,
    document.body,
  )
}
