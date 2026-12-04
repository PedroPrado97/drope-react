import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/* Cada publicação ganha um "número de versão" (o código do envio na Vercel, ou a hora do build).
   Ele vai dentro do site e também num arquivo /versao.json. O painel compara os dois de tempos
   em tempos: se forem diferentes, saiu versão nova e aparece o botão "Atualizar agora". */
const VERSAO = (process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 12) || String(Date.now())

const arquivoDeVersao = () => ({
  name: 'arquivo-de-versao',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'versao.json', source: JSON.stringify({ versao: VERSAO }) })
  },
})

export default defineConfig({
  plugins: [react(), arquivoDeVersao()],
  define: { __VERSAO__: JSON.stringify(VERSAO) },
})
