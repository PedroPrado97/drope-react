import { useEffect, useState } from 'react'

export default function Avisos() {
  const [lista, setLista] = useState([])
  useEffect(() => {
    const chegou = (e) => {
      const a = e.detail
      setLista((l) => [...l.slice(-2), a])
      setTimeout(() => setLista((l) => l.filter((x) => x.id !== a.id)), a.tipo === 'erro' ? 6000 : 3500)
    }
    window.addEventListener('ad-aviso', chegou)
    return () => window.removeEventListener('ad-aviso', chegou)
  }, [])
  return (
    <div className="ad-avisos" role="status" aria-live="polite">
      {lista.map((a) => (
        <div key={a.id} className={'ad-aviso ad-aviso-' + a.tipo}>
          <span aria-hidden="true">{a.tipo === 'erro' ? '!' : '✓'}</span>
          {a.texto}
        </div>
      ))}
    </div>
  )
}
