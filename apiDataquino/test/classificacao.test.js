const test = require('node:test');
const assert = require('node:assert');
const { classificar, deveGerarAlerta, rotulo } = require('../src/classificacao');

test('classificar usa os limites 10 e 20 (inclusivos na faixa de cima)', () => {
  assert.strictEqual(classificar(0), 'estavel');
  assert.strictEqual(classificar(9.99), 'estavel');
  assert.strictEqual(classificar(10), 'alerta');
  assert.strictEqual(classificar(19.99), 'alerta');
  assert.strictEqual(classificar(20), 'critico');
  assert.strictEqual(classificar(25), 'critico');
});
test('deveGerarAlerta só quando o nível sobe', () => {
  assert.strictEqual(deveGerarAlerta('estavel', 'alerta'), true);
  assert.strictEqual(deveGerarAlerta('estavel', 'critico'), true);
  assert.strictEqual(deveGerarAlerta('alerta', 'critico'), true);
  assert.strictEqual(deveGerarAlerta('alerta', 'alerta'), false);
  assert.strictEqual(deveGerarAlerta('critico', 'alerta'), false);
  assert.strictEqual(deveGerarAlerta('alerta', 'estavel'), false);
});
test('rotulo segue o CHECK da tabela Alerta', () => {
  assert.strictEqual(rotulo('alerta'), 'Alerta');
  assert.strictEqual(rotulo('critico'), 'Alerta Crítico');
});
