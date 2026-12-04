/* Avisos que aparecem no canto da tela ("Salvo!", "Não foi possível...") */
export function avisar(texto, tipo = 'ok') {
  window.dispatchEvent(new CustomEvent('ad-aviso', { detail: { texto, tipo, id: Math.random() } }))
}
