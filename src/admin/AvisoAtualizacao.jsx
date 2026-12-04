import useNovaVersao from './useNovaVersao.js'
import Simbolo from './Simbolo.jsx'

/* Faixa que aparece quando sai uma versão nova do painel */
export default function AvisoAtualizacao() {
  const nova = useNovaVersao()
  if (!nova) return null
  return (
    <div className="ad-atualizar" role="status">
      <Simbolo className="ad-atualizar-simbolo" />
      <span><b>Saiu uma versão nova do painel.</b> Atualize para usar as novidades. O que você já salvou não se perde.</span>
      <button className="ad-bt ad-bt-cheio" onClick={() => window.location.reload()}>Atualizar agora</button>
    </div>
  )
}
