const test = require('node:test');
const assert = require('node:assert');
const { idValido, dataValida, mesValido } = require('../src/utils/validacao');

test('idValido aceita só inteiros positivos', () => {
  assert.strictEqual(idValido('3'), 3);
  for (const v of ['0', '-1', 'a', '1.5', '', undefined]) assert.strictEqual(idValido(v), null);
});
test('dataValida rejeita datas inexistentes', () => {
  assert.strictEqual(dataValida('2026-12-03'), true);
  assert.strictEqual(dataValida('2026-02-30'), false);
  assert.strictEqual(dataValida('03/12/2026'), false);
});
test('mesValido', () => {
  assert.strictEqual(mesValido('2026-12'), true);
  assert.strictEqual(mesValido('2026-13'), false);
});
