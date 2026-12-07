import { expect, test } from '@playwright/test';

test('página inicial mostra o texto do clube, redes e o tabuleiro', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Junte-se a nós e evolua!' }),
  ).toBeVisible();
  await expect(page.getByText('apaixonadas pelo jogo de xadrez')).toBeVisible();
  // Só os próximos torneios: os em andamento ficam na lista de torneios.
  await expect(page.getByRole('heading', { level: 2, name: 'Próximos torneios' })).toBeVisible();
  for (const rede of ['WhatsApp', 'Facebook', 'Instagram']) {
    await expect(
      page.getByRole('main').getByRole('link', { name: new RegExp(rede) }),
    ).toHaveAttribute('target', '_blank');
  }
  await expect(page.getByText('Em andamento')).toHaveCount(0);
});

test('com reduzir movimento, só a imagem parada', async ({ browser }) => {
  const ctx = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 375, height: 812 },
  });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('[data-estado="parado"]')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await ctx.close();
});
