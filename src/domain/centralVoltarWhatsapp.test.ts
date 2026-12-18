// Correções do Luciano depois de ver a Central no site (17/12, 21h27):
// 1) a página aberta por um card da Central tem, no FIM do texto, um botão "Voltar às Informações" (além do de cima);
// 2) "Sobre loja" ganha o botão "Agendar pelo WhatsApp" (o texto já mandava chamar no WhatsApp e não tinha o link).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../../public/site/index.html', import.meta.url), 'utf8');
const linhaSobreLoja = html.match(/\n\s*'sobre-loja':\{title:[^\n]*/)?.[0] ?? '';

test('sobre loja: tem o botão "Agendar pelo WhatsApp" com o número da loja, e o texto continua', () => {
  assert.match(linhaSobreLoja, /atendemos presencialmente em Blumenau somente com horário marcado/);
  assert.match(linhaSobreLoja, /<a class="ab-info-action" href="https:\/\/wa\.me\/5547999321202\?text=[^"]+" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-whatsapp"><\/i> Agendar pelo WhatsApp <i class="fa-solid fa-chevron-right"><\/i><\/a><\/div><\/div>'\}/);
});

test('central: página aberta pelo card tem "Voltar às Informações" também no fim; aberta pelo topo, não', () => {
  assert.match(html, /veioDaCentral\?'<button type="button" class="ab-info-back ab-info-back-fim" onclick="openInfoHub\(\)"><i class="fa-solid fa-arrow-left"><\/i> Voltar às Informações<\/button>':''/);
  assert.match(html, /\.ab-info-back-fim\{margin:28px 0 0\}/);
});
