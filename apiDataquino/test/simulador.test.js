const test = require('node:test');
const assert = require('node:assert');
const { criarGeradorPpm } = require('../src/simulador');

const sequencia = (...valores) => () => (valores.length ? valores.shift() : 0.5);

test('sem vazamento, os valores ficam abaixo de 1', () => {
  const gerar = criarGeradorPpm(() => 0.5);
  for (let i = 0; i < 100; i++) { const v = gerar(); assert.ok(v >= 0 && v < 1, v); }
});
test('vazamento de alerta dura DURACAO_MIN leituras e fica na faixa de alerta (10 a 19)', () => {
  // início (0.001 < 0.002), duração (0 → 15), não crítico (0.9), depois 0.5 para o resto
  const gerar = criarGeradorPpm(sequencia(0.001, 0, 0.9));
  const valores = Array.from({ length: 20 }, gerar);
  assert.ok(valores.slice(0, 15).every(v => v >= 10 && v < 20), valores);
  assert.ok(valores.slice(15).every(v => v < 1));
});
test('vazamento crítico fica a partir de 20 e até 30', () => {
  const gerar = criarGeradorPpm(sequencia(0.001, 0, 0.1));
  assert.ok(Array.from({ length: 15 }, gerar).every(v => v >= 20 && v <= 30));
});

test('se o banco estiver fora do ar no início, o simulador tenta de novo', async (t) => {
  const { iniciarSimulador } = require('../src/simulador');
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let consultas = 0;
  const pool = {
    async execute() {
      consultas++;
      if (consultas === 1) { const e = new Error(''); e.code = 'ECONNREFUSED'; throw e; }
      return [[{ idSensor: 2 }]];
    }
  };
  const gravados = [];
  const original = console.error; console.error = () => {};
  try {
    await iniciarSimulador(pool, (id) => gravados.push(id), 2000, 5000);
    t.mock.timers.tick(5000);
    await new Promise(setImmediate);
    t.mock.timers.tick(2000);
  } finally { console.error = original; }
  assert.strictEqual(consultas, 2);
  assert.deepStrictEqual(gravados, [2]);
});
