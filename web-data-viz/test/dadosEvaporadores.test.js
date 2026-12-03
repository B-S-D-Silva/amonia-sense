const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const codigo = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'dados-evaporadores.js'), 'utf-8');

function carregar(sessao = {}) {
  const window = {
    sessionStorage: { getItem: (chave) => (chave in sessao ? sessao[chave] : null) },
    setTimeout: () => {}
  };
  vm.runInNewContext(codigo, { window, Date, Math, Number, JSON, Array, Object, String, console });
  return window.DadosEvaporadores;
}

test('obterEstado usa os limites da equipe (até 1, até 20, acima de 20)', () => {
  const { obterEstado } = carregar();
  assert.strictEqual(obterEstado(1).chave, 'stable');
  assert.strictEqual(obterEstado(1.01).chave, 'attention');
  assert.strictEqual(obterEstado(20).chave, 'attention');
  assert.strictEqual(obterEstado(20.01).chave, 'critical');
  assert.strictEqual(obterEstado(null).chave, 'inactive');
});

test('evaporadores vêm dos sensores da unidade na sessão', () => {
  const dados = carregar({ SENSORES: JSON.stringify([{ idSensor: 7, evaporador: '1' }, { idSensor: 8, evaporador: '2' }]) });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(dados.evaporadores)), [
    { id: 7, nome: 'Evaporador 1', sensor: 'Sensor 7' },
    { id: 8, nome: 'Evaporador 2', sensor: 'Sensor 8' }
  ]);
  assert.strictEqual(dados.obterEvaporador(8).nome, 'Evaporador 2');
});

test('sem sessão, a lista de evaporadores é vazia', () => {
  assert.strictEqual(carregar().evaporadores.length, 0);
});

test('sensor sem captação aparece inativo mesmo com leituras antigas', () => {
  const { obterResumo } = carregar();
  const leituras = Array(24).fill(null); leituras[3] = 5;
  const resumo = obterResumo({ id: 9 }, '2026-12-03', { leituras, picos: leituras, ativo: false, atual: 5 });
  assert.strictEqual(resumo.estado.chave, 'inactive');
});

test('capturasDaHora converte a resposta da API em vetores de 24 horas', () => {
  const { capturasDasHoras } = carregar();
  const r = capturasDasHoras([{ hora: 9, pico: 3.1, ultima: 0.5 }]);
  assert.strictEqual(r.leituras[9], 0.5);
  assert.strictEqual(r.picos[9], 3.1);
  assert.strictEqual(r.leituras.length, 24);
  assert.strictEqual(r.leituras[8], null);
});
