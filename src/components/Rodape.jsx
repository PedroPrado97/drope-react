import { useIdioma } from '../context/Idioma.jsx'
import { WHATSAPP_NUMERO } from './Cta.jsx'

/* Rodapé: fechamento do site com chamada final, atalhos, contato e redes.
   Os links internos (#...) passam pela transição de seção (Displacement) e não mudam o endereço. */
const NAVEGUE = [
  { href: '#inicio', txt: 'Início' },
  { href: '#projetos', txt: 'Projetos' },
  { href: '#processo', txt: 'Processo' },
  { href: '#sobre', txt: 'Sobre' },
  { href: '#contato', txt: 'Orçamento' },
]
const EMAIL = 'pedropradodesigner@gmail.com'
const REDES = [
  { href: 'https://www.instagram.com/drope.studio_/', txt: 'Instagram', arroba: '@drope.studio_' },
  { href: 'https://www.behance.net/dropestudio_', txt: 'Behance', arroba: 'dropestudio_' },
]

export default function Rodape() {
  const { t } = useIdioma()
  const ano = new Date().getFullYear()

  return (
    <footer className="rd" aria-label={t('Rodapé')}>
      <div className="rd-wrap">
        <div className="rd-topo">
          <p className="rd-frase">
            {t('Toda marca tem algo a dizer.')}{' '}
            <span>{t('Vamos descobrir o que é?')}</span>
          </p>
          <a className="rd-cta" href="#contato">
            <span>{t('Solicitar orçamento')}</span>
            <span className="rd-cta-seta" aria-hidden="true">↗</span>
          </a>
        </div>

        <div className="rd-colunas">
          <div className="rd-marca">
            <img src="/images/logo-branco.webp" alt="Drope Studio" loading="lazy" />
            <p>{t('Estúdio de criação e estruturação de marcas.')}</p>
          </div>

          <nav className="rd-col" aria-label={t('Navegue')}>
            <h3>{t('Navegue')}</h3>
            <ul>
              {NAVEGUE.map((l) => (
                <li key={l.href}><a href={l.href}>{t(l.txt)}</a></li>
              ))}
            </ul>
          </nav>

          <div className="rd-col">
            <h3>{t('Contato')}</h3>
            <ul>
              <li>
                <a href={`https://wa.me/${WHATSAPP_NUMERO}`} target="_blank" rel="noopener">WhatsApp</a>
              </li>
              <li>
                <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              </li>
            </ul>
          </div>

          <div className="rd-col">
            <h3>{t('Redes')}</h3>
            <ul>
              {REDES.map((r) => (
                <li key={r.href}>
                  <a href={r.href} target="_blank" rel="noopener">
                    {r.txt} <span className="rd-arroba">{r.arroba}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rd-base">
          <span>© {ano} Drope Studio. {t('Todos os direitos reservados.')}</span>
          <a className="rd-topo-link" href="#inicio">{t('Voltar ao topo')} <span aria-hidden="true">↑</span></a>
        </div>
      </div>
    </footer>
  )
}
