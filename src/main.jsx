import React, { lazy, Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './styles/global.css'
import { iniciarRastreio } from './lib/rastreio.js'

/* Três partes do site, escolhidas pelo endereço:
   /admin            → painel do Pedro (login e gestão de projetos)
   /case/nome-marca  → página de um case cadastrado pelo painel
   qualquer outro    → o site normal */
const Admin = lazy(() => import('./admin/Admin.jsx'))
const CasePagina = lazy(() => import('./cases/CasePagina.jsx'))

const caminho = window.location.pathname.replace(/\/+$/, '')
let Pagina = App
let props = {}
if (caminho === '/admin' || caminho.startsWith('/admin/')) Pagina = Admin
else if (caminho.startsWith('/case/')) {
  Pagina = CasePagina
  props = { slug: decodeURIComponent(caminho.slice('/case/'.length)) }
}

/* conta a visita (fora do painel) */
if (Pagina !== Admin) iniciarRastreio()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <Pagina {...props} />
    </Suspense>
  </React.StrictMode>
)
