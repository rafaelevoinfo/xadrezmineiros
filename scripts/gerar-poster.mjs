// Gera public/modelos/xadrez-poster.webp a partir da cena 3D, na posição inicial da partida.
// Uso (com o servidor de dev no ar): node scripts/gerar-poster.mjs [url]
import { chromium } from 'playwright';
import sharp from 'sharp';

const url = new URL(process.argv[2] ?? 'http://localhost:3000/');
url.searchParams.set('poster', '1');
const destino = 'public/modelos/xadrez-poster.webp';

const navegador = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const pagina = await navegador.newPage({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 2,
  });
  await pagina.goto(url.href);
  await pagina.locator('[data-estado="pronto"]').waitFor({ timeout: 60_000 });
  await pagina.waitForTimeout(1500); // deixa o ambiente de luz e as texturas assentarem
  const png = await pagina.locator('[data-estado] canvas').screenshot({ omitBackground: true });
  const info = await sharp(png)
    .resize(1120, 1120, { fit: 'cover' })
    .webp({ quality: 80, alphaQuality: 90 })
    .toFile(destino);
  console.log(`${destino}: ${info.width}×${info.height}, ${(info.size / 1024).toFixed(0)} KB`);
} finally {
  await navegador.close();
}
