import { expect, test } from '@playwright/test';

test('página inicial mostra a chamada, os botões e as redes no rodapé', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Seu próximo lance começa aqui.' }),
  ).toBeVisible();
  await expect(page.getByText('participe de torneios e evolua')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Entrar no grupo' })).toHaveAttribute(
    'target',
    '_blank',
  );
  // Só os próximos torneios: os em andamento ficam na lista de torneios.
  await expect(page.getByRole('heading', { level: 2, name: 'Próximos torneios' })).toBeVisible();
  for (const rede of ['WhatsApp', 'Facebook', 'Instagram']) {
    await expect(
      page.getByRole('contentinfo').getByRole('link', { name: new RegExp(rede) }),
    ).toHaveAttribute('target', '_blank');
  }
  await expect(page.getByText('Em andamento')).toHaveCount(0);
});

test('Comunidade abre o painel do grupo', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Comunidade' }).click();
  const painel = page.getByRole('dialog', { name: 'XadrezMineiros' });
  await expect(painel.getByRole('link', { name: 'Conversar no WhatsApp' })).toBeVisible();
  await painel.getByRole('button', { name: 'Fechar' }).click();
  await expect(painel).toHaveCount(0);
});

test('no celular a página não rola para o lado', async ({ browser }) => {
  const ctx = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 375, height: 812 },
  });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await ctx.close();
});
