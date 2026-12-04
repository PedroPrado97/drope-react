/* Foto de perfil (ou a inicial, se não tiver foto) */
export default function Avatar({ nome, foto, grande, className = '' }) {
  const letra = (nome || '?').trim().charAt(0).toUpperCase()
  return (
    <span className={'ad-avatar' + (grande ? ' ad-avatar-g' : '') + (foto ? ' com-foto' : '') + (className ? ' ' + className : '')} aria-hidden="true">
      {foto ? <img src={foto} alt="" loading="lazy" /> : letra}
    </span>
  )
}
