import { useEffect, useState } from 'react'

/* Confere se saiu uma versão nova do sistema: a cada 2 minutos, ao voltar para a aba
   e quando uma parte do painel não carrega (sinal de que os arquivos mudaram). */
export default function useNovaVersao() {
  const [nova, setNova] = useState(false)
  useEffect(() => {
    let vivo = true
    const conferir = async () => {
      try {
        const r = await fetch('/versao.json?t=' + Date.now(), { cache: 'no-store' })
        if (!r.ok) return
        const { versao } = await r.json()
        if (vivo && versao && versao !== __VERSAO__) setNova(true)
      } catch { /* sem internet: tenta na próxima */ }
    }
    const aoVoltar = () => { if (document.visibilityState === 'visible') conferir() }
    const falhaDeArquivo = (e) => {
      const msg = String(e?.reason?.message || e?.message || '')
      if (/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(msg)) conferir()
    }
    conferir()
    const t = setInterval(conferir, 2 * 60 * 1000)
    document.addEventListener('visibilitychange', aoVoltar)
    window.addEventListener('unhandledrejection', falhaDeArquivo)
    window.addEventListener('error', falhaDeArquivo)
    return () => {
      vivo = false; clearInterval(t)
      document.removeEventListener('visibilitychange', aoVoltar)
      window.removeEventListener('unhandledrejection', falhaDeArquivo)
      window.removeEventListener('error', falhaDeArquivo)
    }
  }, [])
  return nova
}
