import { expect, test } from '@playwright/test'

const newsPayload = {
  posts: [
    { title: 'Dados que melhoram decisões', slug: 'dados-decisoes', excerpt: 'Uma publicação de teste.', published_at: '2026-08-20T12:00:00.000Z', feature_image: 'https://images.example.org/news-1.png' },
    { title: 'Pesquisa aplicada', slug: 'pesquisa-aplicada', excerpt: 'Resultados do projeto.', published_at: '2026-08-19T12:00:00.000Z' },
    { title: 'Formação acadêmica', slug: 'formacao-academica', excerpt: 'Aprendizado aplicado.', published_at: '2026-08-18T12:00:00.000Z' },
    { title: 'Inteligência artificial', slug: 'inteligencia-artificial', excerpt: 'IA com dados públicos.', published_at: '2026-08-17T12:00:00.000Z' },
  ],
}

const reportsPayload = {
  1: { id_s3: 1, titulo: 'Mercado de trabalho', autor: 'DATA IESB', descricao: 'Indicadores de trabalho.', image_url: 'https://images.example.org/report-1.png' },
  33: { id_s3: 33, titulo: 'Como Votei – Eleições por Zona Eleitoral na RIDE-DF', autor: 'DATA IESB', descricao: 'Eleições de 2002 a 2022.', image_url: 'https://images.example.org/report-33.png', url: 'https://app.dataiesb.com/votei/' },
  32: { id_s3: 32, titulo: 'AIH Nacional', autor: 'DATA IESB / FUNASA', descricao: 'Internações hospitalares.' },
}

const teamPayload = {
  success: true,
  data: [{ id: '1', name: 'Sérgio Côrtes', role: 'Coordenador Geral', category: 'Coordenação', active: true }],
}

test.beforeEach(async ({ page }) => {
  await page.route('**/ghost/api/content/posts/**', (route) => route.fulfill({ json: newsPayload }))
  await page.route('**/dataiesb-auth/public-reports', (route) => route.fulfill({ json: reportsPayload }))
  await page.route('**/prod/team', (route) => route.fulfill({ json: teamPayload }))
  await page.route('https://images.example.org/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9" />' }))
  await page.route('https://d28lvm9jkyfotx.cloudfront.net/img/paineis/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9" />' }))
  await page.route('https://us-east-1.quicksight.aws.amazon.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<main><h1>Painel QuickSight</h1></main>' }))
  await page.route('https://aurya.dataiesb.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<main><h1>Aurya</h1></main>' }))
  await page.route('https://app.dataiesb.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<main><h1>Painel DATA IESB</h1></main>' }))
  await page.route('https://funasa.dataiesb.com/**', (route) => route.fulfill({ contentType: 'text/html', body: '<main><h1>Painel SUS</h1></main>' }))
})

test('all public routes render from the static export', async ({ page }) => {
  const routes = [
    '/', '/noticias/', '/aplicacoes/', '/aplicacoes/visualizar/?id=1',
    '/quem-somos/', '/parceiros/', '/contato/',
    '/assistentes/', '/assistentes/aurya-sus/', '/assistentes/aurya-pos-graduacao/', '/assistentes/aurya-iesb/', '/assistentes/athena-professores/', '/assistentes/athena-alunos/', '/assistentes/athena-viajante/', '/assistentes/athena-educacional/', '/assistentes/iara-sus/',
  ]
  for (const route of routes) {
    const response = await page.goto(route)
    expect(response?.ok(), route).toBeTruthy()
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
  }

  const embeddedRoutes = [
    '/paineis/sus-aih/',
    '/paineis/producao-ambulatorial/',
    '/paineis/sinan-doencas-agravos/',
    '/paineis/educacao-superior/',
    '/paineis/mestrado-doutorado/',
    '/paineis/inep/',
    '/paineis/ideb/',
    '/paineis/queimadas/',
    '/paineis/pib/',
    '/paineis/setores-censitarios/',
    '/paineis/prefeituras/',
    '/paineis/clusters-lisa/',
  ]
  for (const route of embeddedRoutes) {
    await page.goto(route)
    await expect(page.locator('iframe')).toBeHidden()
    await page.getByRole('button', { name: 'Exibir agora' }).click()
    await expect(page.locator('iframe')).toHaveClass(/is-revealed/)
    await expect(page.locator('iframe')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Abrir painel' })).toHaveAttribute('target', '_blank')
  }
})

test('restored news images are included in the static export', async ({ request }) => {
  for (const file of ['aurya-feature.png', 'reboot-feature.png', 'datai-feature.png']) {
    const response = await request.head(`/img/${file}`)
    expect(response.ok(), file).toBeTruthy()
    expect(response.headers()['content-type'], file).toContain('image/png')
  }
})

test('legacy news links remain available with the Athena name', async ({ request }) => {
  const articles = [
    '/posts/aurya-a-assistente-de-ia-que-democratiza-dados-publicos-brasileiros.html',
    '/posts/como-votei-mapa-eleitoral-interativo-da-ride-df.html',
    '/posts/datai-a-primeira-empresa-junior-de-ia-do-brasil.html',
    '/posts/reboot-iesb-2026-o-evento-que-vai-reiniciar-sua-visao-sobre-ia.html',
  ]
  for (const article of articles) {
    const response = await request.get(article)
    expect(response.ok(), article).toBeTruthy()
    if (article.includes('/aurya-')) {
      const html = await response.text()
      expect(html).toContain('<title>Athena:')
      expect(html).not.toMatch(/\bAurya\b/)
      expect(html).toContain('/img/aurya-feature.png')
    }
  }
  expect((await request.get('/news.html')).ok()).toBeTruthy()
})

test('the Eleições menu opens Como Votamos in the report viewer', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'The desktop sidebar is not rendered on mobile.')
  await page.goto('/')
  await page.getByRole('link', { name: 'Como Votamos', exact: true }).click()
  await expect(page).toHaveURL(/\/aplicacoes\/visualizar\/\?id=33$/)
  await expect(page.getByText('Painel exibido · disponibilidade externa não confirmada')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Recarregar painel' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Abrir painel' })).toHaveCount(0)
})

test('QuickSight opens from the AWS examples group with its AWS information', async ({ page }, testInfo) => {
  await page.goto('/')
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Abrir menu' }).click()
  const navigation = testInfo.project.name === 'mobile'
    ? page.getByRole('dialog', { name: 'Menu móvel' })
    : page.locator('.portal-sidebar')
  const examples = navigation.getByRole('region', { name: 'Exemplos de Aplicações com ferramentas de IA - AWS' })
  const link = examples.getByRole('link', { name: 'Painel QuickSight' })
  await expect(link).toHaveAttribute('href', '/paineis/quicksight/')
  await link.click()
  await expect(page).toHaveURL(/\/paineis\/quicksight\/$/)
  await expect(page.locator('iframe')).toBeVisible()
  await expect(page.locator('iframe')).toHaveAttribute('src', /us-east-1\.quicksight\.aws\.amazon\.com/)
  const badge = page.getByRole('button', { name: 'Construído com AWS' })
  await badge.click()
  await expect(page.getByRole('dialog', { name: 'Stack AWS utilizada neste painel' }).getByText('Amazon QuickSight')).toBeVisible()
})

test('the legacy Athena Educacional link keeps both working modes', async ({ page }) => {
  const socketUrls: string[] = []
  await page.routeWebSocket(/\/ws\//, (socket) => {
    socketUrls.push(socket.url())
    socket.onMessage(() => socket.send(JSON.stringify({ answer: 'Resposta simulada.' })))
  })

  await page.goto('/assistentes/athena-educacional/')
  await page.getByRole('button', { name: /Sou professor/ }).click()
  await page.getByLabel('Digite sua pergunta').fill('Pergunta de teste do professor')
  await page.getByRole('button', { name: 'Enviar pergunta' }).click()
  await expect(page.getByText('Resposta simulada.')).toBeVisible()
  expect(new URL(socketUrls[0]).searchParams.get('agent')).toBe('educacional')
  expect(new URL(socketUrls[0]).searchParams.get('mode')).toBe('professor')

  await page.getByRole('button', { name: 'Trocar modo (Sou professor)' }).click()
  await page.getByRole('button', { name: /Quero estudar/ }).click()
  await page.getByLabel('Digite sua pergunta').fill('Pergunta de teste do aluno')
  await page.getByRole('button', { name: 'Enviar pergunta' }).click()
  await expect(page.getByText('Resposta simulada.')).toBeVisible()
  expect(new URL(socketUrls[1]).searchParams.get('agent')).toBe('educacional')
  expect(new URL(socketUrls[1]).searchParams.get('mode')).toBe('aluno')
})

test('each embedded experience exposes a descriptive browser title', async ({ page }) => {
  const dashboards = [
    ['/assistentes/', 'Athena — DATA IESB'],
    ['/assistentes/aurya-sus/', 'Athena SUS — DATA IESB'],
    ['/assistentes/aurya-pos-graduacao/', 'Athena Pós-Graduação — DATA IESB'],
    ['/assistentes/aurya-iesb/', 'Athena IESB — DATA IESB'],
    ['/assistentes/athena-professores/', 'Athena Professores — DATA IESB'],
    ['/assistentes/athena-alunos/', 'Athena Alunos — DATA IESB'],
    ['/assistentes/athena-viajante/', 'Athena Copa do Mundo Feminina, cuidados com a saúde — DATA IESB'],
    ['/assistentes/athena-educacional/', 'Athena Educacional — DATA IESB'],
    ['/assistentes/iara-sus/', 'Athena SUS — DATA IESB'],
    ['/paineis/sus-aih/', 'Internações hospitalares (AIH) — DATA IESB'],
    ['/paineis/producao-ambulatorial/', 'Produção ambulatorial — DATA IESB'],
    ['/paineis/sinan-doencas-agravos/', 'SINAN — Doenças e Agravos — DATA IESB'],
    ['/paineis/educacao-superior/', 'Educação Superior — DATA IESB'],
    ['/paineis/mestrado-doutorado/', 'Mestrado e Doutorado no Brasil — DATA IESB'],
    ['/paineis/inep/', 'Censo Escolar — Ensino Médio e Fundamental — DATA IESB'],
    ['/paineis/ideb/', 'IDEB — Índice de Desenvolvimento da Educação Básica — DATA IESB'],
    ['/paineis/queimadas/', 'Monitoramento de Queimadas — DATA IESB'],
    ['/paineis/pib/', 'Conheça o seu Município — DATA IESB'],
    ['/paineis/setores-censitarios/', 'Setores Censitários 2022 — DATA IESB'],
    ['/paineis/prefeituras/', 'Painel das Prefeituras — DATA IESB'],
    ['/paineis/clusters-lisa/', 'Clusters LISA — DATA IESB'],
    ['/paineis/quicksight/', 'Painel QuickSight — Big Data IESB — DATA IESB'],
  ] as const

  for (const [route, title] of dashboards) {
    await page.goto(route)
    await expect(page).toHaveTitle(title)
  }
})

test('AIH uses the healthy official dashboard behind the branded preparation screen', async ({ page }) => {
  await page.goto('/paineis/sus-aih/')

  const frame = page.locator('iframe')
  await expect(frame).toHaveAttribute('src', 'https://funasa.dataiesb.com/aih/')
  await expect(frame).toHaveClass(/is-preparing/)
  await expect(page.getByRole('status')).toContainText('Preparando dados do painel')
  await expect(page.locator('.dashboard-toolbar')).toContainText('Preparando painel DATA IESB')
  await page.getByRole('button', { name: 'Exibir agora' }).click()
  await expect(frame).toHaveClass(/is-revealed/)
  await expect(page.locator('.dashboard-toolbar')).toHaveText(/Recarregar painel\s+Abrir painel/)
  await expect(page.getByText('Painel exibido · disponibilidade externa não confirmada')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Abrir painel' })).toHaveAttribute(
    'href',
    'https://funasa.dataiesb.com/aih/',
  )
})

test('team page uses the registered Projeto Big Data IESB roster and available photos', async ({ page }) => {
  await page.goto('/quem-somos/')

  await expect(page.getByRole('img', { name: 'Logotipo DATA IESB' })).toBeVisible()
  const professorCategory = page.locator('.team-category').filter({ hasText: 'Professores Coordenadores do Projeto' })
  await expect(professorCategory.locator('.team-card')).toHaveCount(6)
  expect(await professorCategory.locator('.team-card h4').allTextContents()).toEqual([
    'Sérgio da Costa Côrtes',
    'Simone de Araújo Góes Assis',
    'Natália Ribeiro de Souza Evangelista',
    'José Roberto Steiner de Moura',
    'Ivan Sasha Viana Stemler',
    'Daniella Goulart',
  ])
  await expect(professorCategory.getByText('Professor Coordenador do Projeto', { exact: true })).toHaveCount(2)
  await expect(professorCategory.getByText('Professora Coordenadora do Projeto', { exact: true })).toHaveCount(2)
  const ivanCard = professorCategory.locator('.team-card').filter({ hasText: 'Ivan Sasha Viana Stemler' })
  await expect(ivanCard).toContainText('Professor Colaborador do Projeto')
  await expect(ivanCard.getByRole('img', { name: 'Foto de Ivan Sasha Viana Stemler' })).toHaveAttribute('src', '/img/team/ivan-stemler.webp')
  await expect(ivanCard.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/sashastemler/')
  await expect(ivanCard.getByRole('link', { name: 'Lattes' })).toHaveAttribute('href', 'http://lattes.cnpq.br/0431403577503497')
  const studentCategory = page.locator('.team-category').filter({ hasText: 'Alunos Cientistas de Dados e Analistas de Inteligência Artificial (IA)' })
  await expect(studentCategory.locator('.team-card')).toHaveCount(17)
  expect(await studentCategory.locator('.team-card h4').allTextContents()).toEqual([
    'Roberto Diniz',
    'Joel Carolino Farias',
    'Marco Antônio Valério Da Cunha',
    'Luca Adriano Melo Mendonça Soares',
    'Pedro Henrique de Oliveira Marques',
    'Mateus de Lima Costa',
    'Erick Lopes Jost',
    'Arthur Souza de Melo Rosa',
    'Kaike Armond Costa',
    'Diego Alexandre Rodrigues de Sá',
    'Felipe Melo Moreira Nunes',
    'Samuel Tavares Rego',
    'Igor dos Santos Conceição de Andrade Filho',
    'Nicole Lima Duarte',
    'Luiza Vitoria Brito Vasconcelos',
    'Ana Sophia Sousa Barros',
    'Mirna Favacho da Silveira',
  ])
  const lucaCard = studentCategory.locator('.team-card').filter({ hasText: 'Luca Adriano Melo Mendonça Soares' })
  await expect(lucaCard.getByRole('img', { name: 'Foto de Luca Adriano Melo Mendonça Soares' })).toHaveAttribute('src', '/img/team/luca-soares.webp')

  const card = page.locator('.team-card').filter({ hasText: 'Marco Antônio Valério Da Cunha' })
  await expect(card).toContainText('Integrante do Projeto Big Data IESB')
  await expect(card.getByRole('img', { name: 'Foto de Marco Antônio Valério Da Cunha' })).toHaveAttribute(
    'src', '/img/team/marco-cunha.webp')
  await expect(card.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/marcovallerio')
  await expect(card.getByRole('link', { name: 'Lattes' })).toHaveAttribute('href', 'http://lattes.cnpq.br/9300328811249938')
  await expect(card.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/marcoantoniio')
  const felipeCard = page.locator('.team-card').filter({ hasText: 'Felipe Melo Moreira Nunes' })
  await expect(felipeCard.getByRole('img', { name: 'Foto de Felipe Melo Moreira Nunes' })).toHaveAttribute('src', '/img/team/felipe-moreira-v2.jpg')
  const pedroCard = page.locator('.team-card').filter({ hasText: 'Pedro Henrique de Oliveira Marques' })
  await expect(pedroCard.getByRole('img', { name: 'Foto de Pedro Henrique de Oliveira Marques' })).toHaveAttribute('src', '/img/team/pedro-marques-v2.jpg')
  const joelCard = page.locator('.team-card').filter({ hasText: 'Joel Carolino Farias' })
  const robertoCard = page.locator('.team-card').filter({ hasText: 'Roberto Diniz' })
  await expect(robertoCard.getByLabel('Iniciais de Roberto Diniz')).toBeVisible()
  await expect(robertoCard.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/s33ding/')
  await expect(joelCard.getByRole('img', { name: 'Foto de Joel Carolino Farias' })).toHaveAttribute('src', '/img/team/joel-farias.png')
  await expect(joelCard.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/joel-carolinof/')
  await expect(joelCard.getByRole('link', { name: 'Lattes' })).toHaveAttribute('href', 'http://lattes.cnpq.br/3218791434540061')
  await expect(joelCard.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/JoelFarias')
  await expect(professorCategory.getByRole('img', { name: 'Foto de Simone de Araújo Góes Assis' })).toHaveAttribute('src', '/img/team/simone-assis.webp')
  await expect(studentCategory.getByRole('img', { name: 'Foto de Ana Sophia Sousa Barros' })).toHaveAttribute('src', '/img/team/ana-sophia.webp')
  await expect(studentCategory.getByRole('img', { name: 'Foto de Diego Alexandre Rodrigues de Sá' })).toHaveAttribute('src', '/img/team/diego-sa.png')
})

test('keyboard navigation and theme preference remain available', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()

  await page.getByRole('button', { name: 'Ativar tema escuro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('home preserves the institutional, service and recent-publication content', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('img', { name: 'Mapa do Brasil' })).toBeVisible()
  await expect(page.getByText('214,2 milhões')).toBeVisible()
  await expect(page.getByText('178,8 mil')).toBeVisible()
  await expect(page.getByText('25,8 milhões')).toBeVisible()
  await expect(page.getByText('R$ 23,8 bi')).toBeVisible()
  await expect(page.getByText('R$ 10,4 bi')).toBeVisible()
  await expect(page.getByRole('heading', { name: '5 cursos integrados' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'O que entregamos' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Análise de Dados' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Publicações recentes' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Resultados que comprovam capacidade' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'O Projeto Big Data — IESB' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Equipe DataIESB em sessão de trabalho colaborativo' })).toHaveAttribute('src', '/img/meeting.png')
  const results = page.getByLabel('Resultados do DATA IESB')
  await expect(results).toContainText('12Projetos entregues')
  await expect(results).toContainText('25Membros ativos')
  await expect(page.locator('.service-card-media')).toHaveCount(3)
  await expect(page.getByRole('img', { name: 'Capa de Como Votei – Eleições por Zona Eleitoral na RIDE-DF' })).toBeVisible()
  await expect(page.locator('#projects .application-card')).toHaveCount(14)
  await expect(page.locator('#projects').getByRole('link', { name: 'Visualizar Painel QuickSight' })).toHaveAttribute('href', '/paineis/quicksight/')
  await expect(page.getByRole('img', { name: 'Capa de Painel QuickSight' })).toHaveAttribute('src', '/aws-icons/quicksight.svg')
  await expect(page.locator('#projects')).not.toContainText('Mercado de trabalho')
  // Créditos de desenvolvimento e patrocínio comentados no rodapé:
  // await expect(page.getByText(/Desenvolvido por/)).toBeVisible()
  // await expect(page.getByRole('link', { name: 'Joel Farias' })).toHaveAttribute('href', 'https://github.com/JoelFarias')
})

test('legacy aliases and section anchors remain compatible', async ({ page }) => {
  for (const [legacy, current] of [['/quem-somos.html', '/quem-somos/'], ['/parceiros.html', '/parceiros/'], ['/contato.html', '/contato/']]) {
    await page.goto(legacy)
    await expect(page).toHaveURL(new RegExp(`${current.replace(/\/$/, '')}/?$`))
  }
  await page.goto('/#projects')
  await expect(page.locator('#projects')).toBeVisible()
  await page.goto('/#contact')
  await expect(page.locator('#contact')).toBeVisible()

  await page.goto('/ia-iesb/')
  await expect(page).toHaveURL(/\/assistentes\/aurya-sus\/$/)
  await expect(page.getByRole('heading', { name: /ATHENA SUS/ })).toBeVisible()
})

test('mobile drawer and shortcuts are usable', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Fluxo exclusivo da navegação móvel')
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  const dialog = page.getByRole('dialog', { name: 'Menu móvel' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Fechar menu' })).toBeFocused()
  await expect(dialog.getByRole('link', { name: 'Athena', exact: true })).toHaveAttribute('href', '/assistentes/')
  await expect(dialog.getByRole('link', { name: 'Athena SUS' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Fechar menu', exact: true })).toHaveCount(1)
  await expect(page.locator('.portal-header .mobile-menu-button')).toBeHidden()
  await dialog.getByRole('button', { name: 'Fechar menu' }).click()
  await expect(dialog).toBeHidden()
  const shortcuts = page.getByRole('navigation', { name: 'Atalhos móveis' })
  await expect(shortcuts).toBeVisible()
  await expect(shortcuts.getByRole('link', { name: 'Início' })).toHaveAttribute('aria-current', 'page')
})

test('partner logos remain contained inside their visual frames', async ({ page }) => {
  await page.goto('/parceiros/')

  await expect(page.locator('.partner-logo.is-iesb')).toHaveCSS('background-color', 'rgb(255, 255, 255)')

  const logos = page.locator('.partner-logo')
  await expect(logos).toHaveCount(6)
  for (let index = 0; index < await logos.count(); index += 1) {
    const frameBox = await logos.nth(index).boundingBox()
    const imageBox = await logos.nth(index).locator('img').boundingBox()
    expect(frameBox).not.toBeNull()
    expect(imageBox).not.toBeNull()
    expect(imageBox!.x).toBeGreaterThanOrEqual(frameBox!.x)
    expect(imageBox!.y).toBeGreaterThanOrEqual(frameBox!.y)
    expect(imageBox!.x + imageBox!.width).toBeLessThanOrEqual(frameBox!.x + frameBox!.width)
    expect(imageBox!.y + imageBox!.height).toBeLessThanOrEqual(frameBox!.y + frameBox!.height)
  }
})

test('dashboard crop follows the iframe width at tablet size', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Uma execução desktop controla a largura intermediária')
  await page.setViewportSize({ width: 900, height: 900 })
  await page.goto('/paineis/producao-ambulatorial/')

  const canvasBox = await page.getByTestId('dashboard-canvas').boundingBox()
  const frameBox = await page.locator('iframe').boundingBox()
  expect(canvasBox).not.toBeNull()
  expect(frameBox).not.toBeNull()
  expect(Math.round(frameBox!.x)).toBe(Math.round(canvasBox!.x))
  expect(Math.round(frameBox!.width)).toBe(Math.round(canvasBox!.width))
  expect(Math.round(frameBox!.height - canvasBox!.height)).toBe(150)
})

test('the Athena hub lists assistants and opens the selected native chat', async ({ page }) => {
  await page.goto('/assistentes/')

  await expect(page.getByRole('heading', { name: 'Athena', exact: true })).toBeVisible()
  await expect(page.getByText('Bem-vindo(a) ao hub')).toHaveCount(0)

  const susCard = page.locator('.application-card').filter({ hasText: 'Athena SUS' })
  await expect(susCard).toContainText('Base SUS')
  await expect(susCard.getByRole('link', { name: 'Conversar' })).toHaveAttribute(
    'href',
    '/assistentes/aurya-sus/',
  )

  const posCard = page.locator('.application-card').filter({ hasText: 'Athena Pós-Graduação' })
  await expect(posCard).toContainText('Base CAPES')
  await expect(posCard.getByRole('link', { name: 'Conversar' })).toHaveAttribute(
    'href',
    '/assistentes/aurya-pos-graduacao/',
  )

  const iesbCard = page.locator('.application-card').filter({ hasText: 'Athena IESB' })
  await expect(iesbCard).toContainText('Guias IESB')
  await expect(iesbCard.getByRole('link', { name: 'Conversar' })).toHaveAttribute(
    'href',
    '/assistentes/aurya-iesb/',
  )

  const professoresCard = page.locator('.application-card').filter({ hasText: 'Athena Professores' })
  await expect(professoresCard).toContainText('Material didático')
  await expect(professoresCard.getByRole('link', { name: 'Conversar' })).toHaveAttribute(
    'href',
    '/assistentes/athena-professores/',
  )

  const alunosCard = page.locator('.application-card').filter({ hasText: 'Athena Alunos' })
  await expect(alunosCard).toContainText('Material didático')
  await expect(alunosCard.getByRole('link', { name: 'Conversar' })).toHaveAttribute(
    'href',
    '/assistentes/athena-alunos/',
  )

  const viajanteCard = page.locator('.application-card').filter({ hasText: 'Athena Copa do Mundo Feminina' })
  await expect(viajanteCard).toContainText('Copa do Mundo Feminina')
  await expect(viajanteCard.getByRole('link', { name: 'Conversar' })).toHaveAttribute(
    'href',
    '/assistentes/athena-viajante/',
  )

  await iesbCard.getByRole('link', { name: 'Conversar' }).click()
  await expect(page).toHaveURL(/\/assistentes\/aurya-iesb\/$/)
  await expect(page.getByRole('heading', { name: /ATHENA IESB/ })).toBeVisible()

  const guia = page.getByRole('link', { name: 'Guia de Extensão Curricularizada' })
  await expect(guia).toHaveAttribute('href', '/pdfs/guia-de-extensao-curricularizada.pdf')
  await expect(guia).toHaveAttribute('target', '_blank')
})

test('the Athena Professores and Athena Alunos chats open in fixed mode', async ({ page }) => {
  await page.goto('/assistentes/athena-professores/')

  await expect(page.getByRole('heading', { name: /ATHENA PROFESSORES/ })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Como você quer usar a Athena Educacional?' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Monte uma lista bem fácil sobre introdução à inteligência artificial/ })).toBeVisible()

  const material = page.getByRole('link', { name: /01\. Introdução à inteligência artificial/ })
  await expect(material).toHaveAttribute('href', '/pdfs/01-introducao-a-inteligencia-artificial.pdf')
  await expect(material).toHaveAttribute('target', '_blank')

  await page.goto('/assistentes/athena-alunos/')

  await expect(page.getByRole('heading', { name: /ATHENA ALUNOS/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Quero entender o que é inteligência artificial/ })).toBeVisible()
})

test('the Athena Copa do Mundo Feminina chat opens with its suggestions', async ({ page }, testInfo) => {
  await page.goto('/assistentes/athena-viajante/')

  await expect(page.getByRole('heading', { name: /ATHENA COPA DO MUNDO FEMININA, CUIDADOS COM A SAÚDE/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Quais vacinas preciso tomar antes de viajar/ })).toBeVisible()
  if (testInfo.project.name === 'desktop') {
    await expect(page.getByText('Fonte dos dados: Ministério da Saúde — Saúde do Viajante.')).toBeVisible()
  }
})

test('the Athena Copa do Mundo Feminina chat renders streamed responses', async ({ page }) => {
  await page.routeWebSocket(/\/ws\//, (socket) => {
    socket.onMessage(() => {
      socket.send(JSON.stringify({ type: 'delta', text: 'Resposta ' }))
      setTimeout(() => {
        socket.send(JSON.stringify({ type: 'delta', text: 'em streaming.' }))
        socket.send(JSON.stringify({ type: 'done', answer: 'Resposta em streaming.' }))
      }, 80)
    })
  })

  await page.goto('/assistentes/athena-viajante/')
  await page.getByLabel('Digite sua pergunta').fill('Teste de streaming')
  await page.getByRole('button', { name: 'Enviar pergunta' }).click()
  await expect(page.getByText('Resposta', { exact: true })).toBeVisible()
  await expect(page.getByText('Resposta em streaming.', { exact: true })).toBeVisible()
})

test('the native Athena SUS chat renders and answers locally', async ({ page }, testInfo) => {
  test.setTimeout(180_000)
  await page.goto('/assistentes/aurya-sus/')

  await expect(page.locator('iframe')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /ATHENA SUS/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Reiniciar' })).toBeVisible()
  if (testInfo.project.name === 'desktop') {
    await expect(page.getByRole('button', { name: 'Nova conversa' })).toBeVisible()
  }
  await expect(page.getByRole('button', { name: 'Enviar pergunta' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Gravar mensagem por voz' })).toBeEnabled()

  const composer = page.getByLabel('Digite sua pergunta')
  await composer.fill('Quais estados mais gastam com o SUS?')
  await page.getByRole('button', { name: 'Enviar pergunta' }).click()
  await expect(page.locator('.aurya-chat-message.message-user p')).toHaveText(
    'Quais estados mais gastam com o SUS?',
  )
  await page.waitForFunction(
    () => document.querySelectorAll('.aurya-chat-message.message-assistant p').length >= 2,
    undefined,
    { timeout: 180_000 },
  )
  await expect(page.locator('.aurya-chat-message.message-assistant p').last()).not.toHaveText(
    'Olá! Sou a Athena SUS, a assistente de inteligência artificial do DATA IESB. Digite sua pergunta abaixo ou escolha uma sugestão para começar.',
  )
  await expect(page.getByRole('button', { name: 'Ouvir resposta em áudio' }).last()).toBeVisible()
})

test('mobile dashboard geometry preserves Setores scale and Ambulatorial native width', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Geometria exclusiva da visualização móvel')

  await page.goto('/paineis/setores-censitarios/')
  await page.getByRole('button', { name: 'Exibir agora' }).click()
  const sectorsCanvas = await page.getByTestId('dashboard-canvas').boundingBox()
  const sectorsFrameLocator = page.locator('iframe')
  const sectorsFrame = await sectorsFrameLocator.boundingBox()
  const sectorsStyle = await sectorsFrameLocator.evaluate((element) => ({
    transform: getComputedStyle(element).transform,
    width: Number.parseFloat(getComputedStyle(element).width),
  }))
  expect(sectorsCanvas).not.toBeNull()
  expect(sectorsFrame).not.toBeNull()
  expect(Math.round(sectorsStyle.width)).toBe(Math.round(sectorsCanvas!.width * 1.25))
  expect(sectorsStyle.transform).toBe('matrix(0.8, 0, 0, 0.8, 0, 0)')
  expect(Math.round(sectorsFrame!.width)).toBe(Math.round(sectorsCanvas!.width))

  await page.goto('/paineis/producao-ambulatorial/')
  await page.getByRole('button', { name: 'Exibir agora' }).click()
  const outpatientCanvas = await page.getByTestId('dashboard-canvas').boundingBox()
  const outpatientFrame = await page.locator('iframe').boundingBox()
  expect(outpatientCanvas).not.toBeNull()
  expect(outpatientFrame).not.toBeNull()
  expect(Math.round(outpatientFrame!.width)).toBe(Math.round(outpatientCanvas!.width))
})

test('contact flow is validated without sending a real message', async ({ page }) => {
  let submitted = false
  await page.route('**/default/dataiesb-contato', async (route) => {
    submitted = true
    await route.fulfill({ json: { ok: true } })
  })
  await page.goto('/contato/')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(page.locator('.form-error')).toContainText('Preencha nome')
  await expect(page.getByLabel('Nome')).toBeFocused()
  await page.getByLabel('Nome').fill('Pessoa Teste')
  await page.getByLabel('Cidade').fill('Brasília')
  await page.getByLabel('E-mail').fill('teste@example.com')
  await page.getByLabel('Mensagem').fill('Mensagem de validação local.')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(page.getByRole('status')).toContainText('Mensagem enviada')
  expect(submitted).toBe(true)
})

test('tcc page lists registered students, verified photos, and application links', async ({ page }) => {
  await page.goto('/trabalhos-academicos/tcc/')

  const cards = page.locator('.tcc-student-card')
  await expect(cards).toHaveCount(17)
  await expect(cards.filter({ hasText: 'Marley Abe Silva' })).toBeVisible()
  await expect(cards.filter({ hasText: 'Cesar Eustaquio da Fonseca Filho' })).toBeVisible()
  await expect(cards.filter({ hasText: 'Matheus Lima Ribeiro' })).toBeVisible()
  await expect(cards.filter({ hasText: 'Vinicius de Paula R Carvalho' })).toBeVisible()

  const expectedAppLinks = [
    'https://tccwilliam.dataiesb.com/',
    'https://tcccarlos.dataiesb.com/',
    'https://tccjoel.dataiesb.com/',
    'https://observatorio.163-176-169-135.sslip.io/',
    'https://app.dataiesb.com/noticia-fake',
    'https://breath-dr.vercel.app/',
    'https://caiorj2004.github.io/pdad_tipologia_cluster/',
    'https://datalock-studio.tech/',
    'https://enzordta.github.io/AstroML/',
    'https://tecnicas-de-ciencia-de-dados-em-dados-do-instagram-qqlz9knev4u.streamlit.app/',
  ]
  for (const href of expectedAppLinks) {
    await expect(page.locator(`.tcc-student-links a[href="${href}"]`)).toHaveText(/Aplicação/)
  }

  const photos = page.locator('.tcc-student-photo')
  const photoCount = await photos.count()
  expect(photoCount).toBe(16)
  for (let i = 0; i < photoCount; i++) {
    await expect(photos.nth(i)).toBeVisible()
    const loaded = await photos.nth(i).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)
    expect(loaded).toBe(true)
  }
})
