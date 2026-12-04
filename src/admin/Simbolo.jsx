/* Símbolo da Drope (os raios), desenhado em código para poder animar */
export default function Simbolo({ className = '', titulo }) {
  return (
    <svg className={className} viewBox="288 311 624 578" role={titulo ? 'img' : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
      <path fill="currentColor" fillRule="evenodd" d="M 300 322.98 L 900 322.98 L 900 624.39 L 769.39 398.17 L 676.09 452.04 L 759.27 594.71 L 532.96 464.05 L 479.1 557.35 L 622.46 639.32 L 361.16 639.32 L 361.16 747.05 L 526.3 746.36 L 300 877.02 Z" />
    </svg>
  )
}
