import { IdiomaProvider } from './context/Idioma.jsx'
import useReveal from './hooks/useReveal.js'
import useCursor from './hooks/useCursor.js'
import useSmoothWheel from './hooks/useSmoothWheel.js'
import useVideosNaTela from './hooks/useVideosNaTela.js'
import Hero from './components/Hero.jsx'
import Marcas from './components/Marcas.jsx'
import Projetos from './components/Projetos.jsx'
import Sobre from './components/Sobre.jsx'
import Processo from './components/Processo.jsx'
import Valores from './components/Valores.jsx'
import Dock from './components/Dock.jsx'
import Displacement from './components/Displacement.jsx'
import BlocoMarca from './components/BlocoMarca.jsx'
import Cta from './components/Cta.jsx'
import ChatFlutuante from './components/ChatFlutuante.jsx'
import Rodape from './components/Rodape.jsx'

function Pagina() {
  useReveal()
  useCursor()
  useSmoothWheel()
  useVideosNaTela()
  return (
    <>
      <main>
        <Hero />
        <Marcas />
        <Projetos />
        <Processo />
        <Valores />
        <Sobre />
        <BlocoMarca />
        <Cta />
      </main>
      <Rodape />
      <Dock />
      <ChatFlutuante />
      <Displacement />
    </>
  )
}

export default function App() {
  return (
    <IdiomaProvider>
      <Pagina />
    </IdiomaProvider>
  )
}
