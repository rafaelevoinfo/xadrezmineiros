import { expect, test, type Page } from '@playwright/test';
import { ADMIN, ADMIN2, ID_TORNEIO_ABERTO, SENHA } from './ambiente';

/**
 * Login pela tela. O Better Auth limita os logins por IP (poucos a cada 10 s) e os testes entram
 * várias vezes seguidas: se o limite aparecer, espera a janela passar e tenta de novo.
 */
async function entrar(page: Page, email: string) {
  for (let tentativa = 1; ; tentativa++) {
    await page.goto('/entrar');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(SENHA);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    const limite = page.getByText('Muitas tentativas');
    await expect(limite.or(page.getByRole('button', { name: 'Sair' }))).toBeVisible();
    if (!(await limite.isVisible()) || tentativa === 2) break;
    await page.waitForTimeout(11_000);
  }
  await page.waitForURL((url) => !url.pathname.startsWith('/entrar'));
}

async function sairDoDialogo(page: Page) {
  await expect(page.getByRole('dialog')).toBeHidden();
}

async function criarJogadorSemConta(page: Page, nome: string, rating: number) {
  await page.getByRole('button', { name: 'Criar jogador sem conta' }).click();
  const dialogo = page.getByRole('dialog');
  await dialogo.getByLabel('Nome').fill(nome);
  await dialogo.getByLabel('Sexo').click();
  await page.getByRole('option', { name: 'Masculino' }).click();
  await dialogo.getByLabel('Nascimento').fill('2000-01-01');
  await dialogo.getByLabel('Rating (opcional)').fill(String(rating));
  await dialogo.getByRole('button', { name: 'Criar e inscrever' }).click();
  await sairDoDialogo(page);
  const inscritos = page.getByRole('region', { name: 'Inscritos' });
  await expect(inscritos.getByRole('listitem').filter({ hasText: nome })).toBeVisible();
}

/** Lança 1-0 em todas as partidas da rodada atual e espera cada botão ficar marcado. */
async function lancarBrancasVencem(page: Page, partidas: number) {
  const botoes = page.getByRole('button', { name: /^1-0 \(vitória das brancas\)/ });
  await expect(botoes).toHaveCount(partidas);
  for (let i = 0; i < partidas; i++) {
    await botoes.nth(i).click();
    await expect(botoes.nth(i)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(page.getByText(`${partidas} de ${partidas} com resultado`)).toBeVisible();
}

test('admin conduz um suíço de 2 rodadas até o campeão', async ({ page, browser, baseURL }) => {
  await entrar(page, ADMIN);

  await page.goto('/admin/torneios/novo');
  await page.getByLabel('Nome', { exact: true }).fill('E2E Suíço');
  await page.getByLabel('Rodadas').fill('2');
  await page.getByLabel('Ritmo').fill('10+0');
  await page.getByLabel('Data e hora de início').fill('2030-01-01T10:00');
  await page.getByLabel('Local').fill('Clube XV, Belo Horizonte');
  await expect(page.getByRole('switch', { name: 'Inscrições abertas' })).toBeChecked();
  // Clique duplo não pode criar dois torneios: dois cliques na mesma tarefa, antes de o React
  // desabilitar o botão.
  await page.getByRole('button', { name: 'Criar torneio' }).evaluate((b: HTMLButtonElement) => {
    b.click();
    b.click();
  });

  await page.waitForURL(/\/admin\/torneios\/[^/?]+\?aba=jogadores/);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await page.goto(`/torneios?busca=${encodeURIComponent('E2E Suíço')}`);
  await expect(page.getByRole('link', { name: /E2E Suíço/ })).toHaveCount(1);
  await page.goto(`/admin/torneios/${id}?aba=jogadores`);

  const jogadores: [string, number][] = [
    ['Jogador A', 2000],
    ['Jogador B', 1900],
    ['Jogador C', 1800],
    ['Jogador D', 1700],
    ['Jogador Faltoso', 1600],
  ];
  for (const [nome, rating] of jogadores) await criarJogadorSemConta(page, nome, rating);

  // Sem check-in liberado não dá para iniciar.
  await page.getByRole('tab', { name: 'Configurações' }).click();
  await expect(page.getByRole('button', { name: 'Iniciar torneio' })).toBeDisabled();

  // Libera o check-in e marca a presença de quatro; o quinto falta.
  await page.getByRole('tab', { name: /Jogadores/ }).click();
  await page.getByRole('button', { name: 'Liberar check-in' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Liberar', exact: true }).click();
  for (const [nome] of jogadores.slice(0, 4)) {
    const presenca = page.getByRole('checkbox', { name: `Presença de ${nome}` });
    await presenca.click();
    await expect(presenca).toBeChecked();
  }
  await expect(page.getByText('4 de 5 inscritos com check-in.')).toBeVisible();

  await page.getByRole('tab', { name: 'Configurações' }).click();
  await page.getByRole('button', { name: 'Iniciar torneio' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    '1 inscrito sem check-in ficará como ausente.',
  );
  await page.getByRole('dialog').getByRole('button', { name: 'Iniciar', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Rodada 1 de 2/ })).toBeVisible();

  await lancarBrancasVencem(page, 2);
  await page.getByRole('button', { name: 'Gerar rodada 2' }).click();
  await expect(page.getByRole('heading', { name: /Rodada 2 de 2/ })).toBeVisible();

  // Em andamento, a classificação fica escondida do público; o admin continua vendo.
  const espiao = await browser.newContext({ baseURL });
  const visitante = await espiao.newPage();
  await visitante.goto(`/torneios/${id}`);
  await expect(visitante.getByRole('tab', { name: 'Rodadas' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(visitante.getByRole('tab', { name: 'Classificação' })).toHaveCount(0);

  // Com a opção ligada nas configurações, os jogadores passam a ver a classificação.
  await page.goto(`/admin/torneios/${id}?aba=configuracoes`);
  await page
    .getByRole('switch', { name: 'Mostrar a classificação aos jogadores durante o torneio' })
    .click();
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Torneio salvo.')).toBeVisible();
  await visitante.reload();
  await expect(visitante.getByRole('tab', { name: 'Classificação' })).toBeVisible();
  await espiao.close();
  await page.goto(`/torneios/${id}`);
  await expect(page.getByRole('tab', { name: 'Classificação' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.goto(`/admin/torneios/${id}`);

  await lancarBrancasVencem(page, 2);
  await page.getByRole('button', { name: 'Finalizar torneio' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Finalizar', exact: true }).click();
  await expect(page.getByText('Finalizado', { exact: true }).first()).toBeVisible();

  // Visitante anônimo: contexto novo, sem cookies.
  const contexto = await browser.newContext({ baseURL });
  const publica = await contexto.newPage();
  await publica.goto(`/torneios/${id}`);
  const campeao = publica.getByRole('row').filter({ hasText: 'Campeão' });
  await expect(campeao).toHaveCount(1);
  await expect(campeao.getByRole('cell').nth(0)).toHaveText('1');
  await expect(campeao.getByRole('cell').nth(2)).toHaveText('2');
  // O faltoso não está na classificação; aparece entre os que não compareceram.
  await expect(publica.getByRole('row').filter({ hasText: 'Jogador Faltoso' })).toHaveCount(0);
  await publica.getByRole('tab', { name: /Inscritos/ }).click();
  await expect(publica.getByRole('listitem').filter({ hasText: 'Jogador Faltoso' })).toContainText(
    'não compareceu',
  );
  // Nenhum e-mail no texto visível nem no HTML (o HTML tem "@" de CSS, por isso o domínio).
  expect(await publica.locator('body').innerText()).not.toContain('@');
  expect(await publica.content()).not.toContain('e2e.local');
  await contexto.close();
});

test('usuário cria conta e se inscreve', async ({ page }) => {
  // Sem login, "Inscrever-me" leva ao login, que guarda a volta para a seção de inscrição.
  await page.goto(`/torneios/${ID_TORNEIO_ABERTO}`);
  await expect(page.getByRole('link', { name: 'Gerenciar torneio' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Clube XV, Rua das Flores/ })).toHaveAttribute(
    'href',
    /google\.com\/maps\/search.*Clube%20XV/,
  );
  await page.getByRole('link', { name: 'Inscrever-me' }).click();
  await page.waitForURL('**/entrar?**');
  expect(new URL(page.url()).searchParams.get('voltar')).toBe(
    `/torneios/${ID_TORNEIO_ABERTO}#inscricao`,
  );
  await page.getByRole('link', { name: 'Criar conta' }).click();
  await page.waitForURL('**/criar-conta?**');
  await page.getByLabel('Nome').fill('Maria E2E');
  await page.getByLabel('Sexo').click();
  await page.getByRole('option', { name: 'Feminino' }).click();
  await page.getByLabel('Nascimento').fill('2000-01-01');
  await page.getByLabel('Cidade (opcional)').fill('Rio Verde - GO');
  await page.getByLabel('E-mail').fill('maria@e2e.local');
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', { name: 'Criar conta' }).click();

  await page.waitForURL(`**/torneios/${ID_TORNEIO_ABERTO}#inscricao`);
  await expect(page.getByRole('link', { name: 'Gerenciar torneio' })).toHaveCount(0);
  await expect(page.getByText('Taxa de R$ 20 pelo Pix até a véspera.')).toBeVisible();
  // O regulamento vem formatado (Markdown → título, lista e negrito).
  await expect(page.getByRole('heading', { name: 'Regulamento', level: 1 })).toBeVisible();
  await expect(page.locator('strong', { hasText: 'desligado' })).toBeVisible();
  const inscrever = page.getByRole('button', { name: 'Inscrever-me' });
  await expect(inscrever).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Eu li o regulamento' }).click();
  await inscrever.click();
  await expect(page.getByText('Você está inscrito')).toBeVisible();

  await page.getByRole('tab', { name: /Inscritos/ }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Maria E2E' })).toBeVisible();
});

test('só o admin faz o check-in; o jogador vê o status', async ({ page, browser, baseURL }) => {
  await page.goto(`/criar-conta?voltar=${encodeURIComponent(`/torneios/${ID_TORNEIO_ABERTO}`)}`);
  await page.getByLabel('Nome').fill('Joana Check-in');
  await page.getByLabel('Sexo').click();
  await page.getByRole('option', { name: 'Feminino' }).click();
  await page.getByLabel('Nascimento').fill('2000-01-01');
  await page.getByLabel('E-mail').fill('joana@e2e.local');
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.waitForURL(`**/torneios/${ID_TORNEIO_ABERTO}`);
  await page.getByRole('checkbox', { name: 'Eu li o regulamento' }).click();
  await page.getByRole('button', { name: 'Inscrever-me' }).click();
  await expect(page.getByText('Você está inscrito')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fazer check-in' })).toHaveCount(0);

  // O admin libera o check-in em outra sessão.
  const contexto = await browser.newContext({ baseURL });
  const admin = await contexto.newPage();
  await entrar(admin, ADMIN);
  await admin.goto(`/admin/torneios/${ID_TORNEIO_ABERTO}?aba=jogadores`);
  await admin.getByRole('button', { name: 'Liberar check-in' }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Liberar', exact: true }).click();
  await expect(admin.getByText(/Check-in liberado:/)).toBeVisible();

  await page.reload();
  await expect(page.getByText('Check-in pendente.')).toBeVisible();
  await expect(page.getByRole('button', { name: /check-in/i })).toHaveCount(0);

  // Só o admin marca a presença (ex.: depois de conferir o pagamento).
  const presenca = admin.getByRole('checkbox', { name: 'Presença de Joana Check-in' });
  await presenca.click();
  await expect(presenca).toBeChecked();

  await page.reload();
  await expect(page.getByText('Check-in confirmado', { exact: true })).toBeVisible();
  await contexto.close();
});

test('admin vê a engrenagem para gerenciar o torneio', async ({ page }) => {
  await entrar(page, ADMIN2);
  await page.goto(`/torneios/${ID_TORNEIO_ABERTO}`);
  await page.getByRole('link', { name: 'Gerenciar torneio' }).click();
  await page.waitForURL(`**/admin/torneios/${ID_TORNEIO_ABERTO}`);
});

test('admin rebaixa a si mesmo quando há outro admin', async ({ page }) => {
  await entrar(page, ADMIN2);
  await page.goto('/admin/usuarios');
  const linha = page.getByRole('row').filter({ hasText: ADMIN2 });
  await linha.getByRole('button', { name: 'Remover admin' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover admin' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Admin', exact: true })).toHaveCount(0);
});
