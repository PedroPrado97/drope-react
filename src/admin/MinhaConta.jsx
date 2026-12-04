import FormSenha from './FormSenha.jsx'
import { ConfigurarDuasEtapas } from './DuasEtapas.jsx'
import { avisar } from './avisos.js'

const NOMES = {
  ver_visao: 'Ver os números do site', ver_pedidos: 'Ver os pedidos de orçamento', editar_pedidos: 'Atender e organizar pedidos',
  editar_projetos: 'Cadastrar e editar projetos', gerenciar_usuarios: 'Criar e gerenciar usuários',
}

export default function MinhaConta({ acesso, onMudou }) {
  return (
    <main className="ad-wrap ad-pagina">
      <div className="ad-titulo">
        <div>
          <h1>Minha conta</h1>
          <p className="ad-mudo">{acesso.nome ? `${acesso.nome} · ` : ''}{acesso.email}</p>
        </div>
      </div>

      <div className="ad-grade ad-grade-listas">
        <section className="ad-bloco">
          <h2>Verificação em duas etapas</h2>
          <p className="ad-mudo">A proteção mais forte contra invasão: além da senha, o painel pede um código que só aparece no seu celular.</p>
          <ConfigurarDuasEtapas ligada={acesso.duas_etapas} onMudou={onMudou} />
        </section>

        <section className="ad-bloco">
          <h2>Trocar senha</h2>
          <FormSenha onPronto={() => avisar('Senha trocada. Use a nova na próxima vez que entrar.')} />
        </section>

        <section className="ad-bloco">
          <h2>Sua função: {acesso.funcao}</h2>
          <p className="ad-mudo">O que você pode fazer no painel:</p>
          <ul className="ad-pode">
            {Object.entries(NOMES).map(([k, v]) => (
              <li key={k} className={acesso.permissoes.includes(k) ? 'sim' : 'nao'}>
                <span aria-hidden="true">{acesso.permissoes.includes(k) ? '✓' : '–'}</span>{v}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
