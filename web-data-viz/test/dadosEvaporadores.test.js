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

test('obterEstado usa os limites da equipe (estável < 10, alerta < 20, crítico a partir de 20)', () => {
  const { obterEstado } = carregar();
  assert.strictEqual(obterEstado(0).chave, 'stable');
  assert.strictEqual(obterEstado(9.99).chave, 'stable');
  assert.strictEqual(obterEstado(10).chave, 'attention');
  assert.strictEqual(obterEstado(19.99).chave, 'attention');
  assert.strictEqual(obterEstado(20).chave, 'critical');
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

test('alertas do dia vêm da API (vw_alertas_sensor), com início, fim, PPM inicial e pico', () => {
  const { obterResumo } = carregar();
  const picos = Array(24).fill(null); picos[14] = 23.1; picos[16] = 15;
  const resumo = obterResumo({ id: 3 }, '2026-12-03', {
    leituras: picos, picos, ativo: true, atual: 15,
    alertas: [
      { idAlerta: 1, classificacao: 'Alerta Crítico', inicio: '14:32:10', fim: '14:35:40', ppmInicial: 10.4, ppmPico: 23.1 },
      { idAlerta: 2, classificacao: 'Alerta', inicio: '16:02:00', fim: null, ppmInicial: 10.1, ppmPico: 15.8 }
    ]
  });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(resumo.alertas)), [
    { inicio: '14:32:10', fim: '14:35:40', ppmInicial: 10.4, ppmPico: 23.1, chave: 'critical', rotulo: 'Alerta crítico' },
    { inicio: '16:02:00', fim: null, ppmInicial: 10.1, ppmPico: 15.8, chave: 'attention', rotulo: 'Alerta' }
  ]);
});

test('sem alertas da API, a lista do dia fica vazia mesmo com picos altos', () => {
  const { obterResumo } = carregar();
  const picos = Array(24).fill(null); picos[9] = 25;
  assert.strictEqual(obterResumo({ id: 3 }, '2026-12-03', { leituras: picos, picos, ativo: true, atual: 25 }).alertas.length, 0);
});

test('capturasDaHora converte a resposta da API em vetores de 24 horas', () => {
  const { capturasDasHoras } = carregar();
  const r = capturasDasHoras([{ hora: 9, pico: 3.1, ultima: 0.5 }]);
  assert.strictEqual(r.leituras[9], 0.5);
  assert.strictEqual(r.picos[9], 3.1);
  assert.strictEqual(r.leituras.length, 24);
  assert.strictEqual(r.leituras[8], null);
});
