// the words around a page in another language: navigation, labels and the notes every page carries. what a page says is in
// its own record (seo/languages/<lang>/<name>.json). tag is the hreflang and lang value, locale formats numbers and days
export const LANGS = {
  de: {
    tag: 'de', locale: 'de-DE', name: 'Deutsch',
    site: { download: 'Download', docs: 'Doku', pricing: 'Preise', "what's new": 'Neuigkeiten', about: 'Über uns', contact: 'Kontakt', 'sign in': 'Anmelden', product: 'Produkt', learn: 'Lernen', guides: 'Ratgeber', legal: 'Rechtliches',
      'get started': 'Erste Schritte', 'your own server': 'Eigener Server', questions: 'Fragen', 'ai status': 'KI-Status', facts: 'Fakten', brand: 'Marke', security: 'Sicherheit', alternatives: 'Alternativen', integrations: 'Integrationen', 'use cases': 'Anwendungsfälle', 'routines to copy': 'Routinen', routines: 'Routinen', glossary: 'Glossar', 'ai plans': 'KI-Tarife', 'free tools': 'Kostenlose Tools', terms: 'AGB', privacy: 'Datenschutz', refunds: 'Erstattungen', license: 'Lizenz', 'acceptable use': 'Nutzungsregeln', subprocessors: 'Unterauftragsverarbeiter' },
    skip: 'Zum Inhalt springen', menu: 'Menü', main: 'Hauptnavigation', every: 'Alle Seiten', tagline: 'Ein Team aus KI-Bots, das dort läuft, wo du willst.', fine: 'Die Seiten hinter diesen Links sind auf Englisch.',
    onPage: 'Auf dieser Seite', questionsH: 'Häufige Fragen', sources: 'Quellen', read: 'gelesen am', edited: 'bearbeitet am', sourcesRead: 'Quellen geprüft am', by: 'von', related: 'Weiterlesen', all: 'Ratgeber auf Deutsch', table: 'Tabelle', source: 'Quelle', english: 'Diese Seite auf Englisch',
    cta: 'dusk bot ist eine Desktop-App für Mac, Windows und Linux, in der KI-Bots mit dem Abo arbeiten, das du schon hast. Wir machen sie. Die App gibt es auf Deutsch, Webseite und Doku nur auf Englisch.', button: 'Zum Download',
    made: 'Preise lesen wir jeden Tag automatisch von den Seiten der Anbieter. Ändert sich einer, ändert er sich auch hier. Den Text hat eine KI geschrieben, zwei weitere haben Sprache und Fakten geprüft. Fehler gefunden? hello@dusk.bot',
  },
  'pt-br': {
    tag: 'pt-BR', locale: 'pt-BR', name: 'Português',
    site: { download: 'Baixar', docs: 'Documentação', pricing: 'Preços', "what's new": 'Novidades', about: 'Sobre', contact: 'Contato', 'sign in': 'Entrar', product: 'Produto', learn: 'Aprender', guides: 'Guias', legal: 'Jurídico',
      'get started': 'Primeiros passos', 'your own server': 'Seu próprio servidor', questions: 'Perguntas', 'ai status': 'Status das IAs', facts: 'Fatos', brand: 'Marca', security: 'Segurança', alternatives: 'Alternativas', integrations: 'Integrações', 'use cases': 'Casos de uso', 'routines to copy': 'Rotinas', routines: 'Rotinas', glossary: 'Glossário', 'ai plans': 'Planos de IA', 'free tools': 'Ferramentas grátis', terms: 'Termos', privacy: 'Privacidade', refunds: 'Reembolsos', license: 'Licença', 'acceptable use': 'Uso aceitável', subprocessors: 'Suboperadores' },
    skip: 'Ir para o conteúdo', menu: 'Menu', main: 'Navegação principal', every: 'Todas as páginas', tagline: 'Um time de bots de IA que roda onde você quiser.', fine: 'As páginas desses links estão em inglês.',
    onPage: 'Nesta página', questionsH: 'Perguntas frequentes', sources: 'Fontes', read: 'lida em', edited: 'editada em', sourcesRead: 'fontes conferidas em', by: 'por', related: 'Continue lendo', all: 'Guias em português', table: 'Tabela', source: 'fonte', english: 'Esta página em inglês',
    cta: 'O dusk bot é um app para Mac, Windows e Linux em que bots de IA trabalham com a assinatura que você já paga. Nós fazemos o app. Ele existe em português; o site e a documentação, só em inglês.', button: 'Ir para o download',
    made: 'Os preços são lidos todos os dias, automaticamente, nas páginas das empresas. Se um muda lá, muda aqui. O texto foi escrito por uma IA, e outras duas revisaram o português e os fatos. Achou um erro? hello@dusk.bot',
  },
};
// an address of one of these pages
export const isForeign = (at) => Object.keys(LANGS).some((lang) => at.startsWith(`/${lang}/`));
