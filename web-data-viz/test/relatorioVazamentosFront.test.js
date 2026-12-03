const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const codigo = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'relatorio_vazamentos.js'), 'utf-8');

function carregar(respostas) {
  const urls = [];
  const window = {
    sessionStorage: { getItem: (c) => ({ ID_ENDERECO: '3', NOME_UNIDADE: 'Unidade Paulista' })[c] ?? null },
    fetch: async (url) => {
      urls.push(url);
      const r = respostas[url];
      return r ? { ok: true, status: 200, json: async () => r } : { ok: false, status: 500, json: async () => null };
    }
  };
  vm.runInNewContext(codigo, { window, Date, Math, Number, JSON, Array, Object, String, Promise, console: { error() {} } });
  return { api: window.RelatoriosVazamentos, urls };
}

test('criarMes busca o mês da unidade da sessão', async () => {
  const mes = [{ dia: 1, dataISO: '2026-12-01', duracaoTotalMinutos: 0, quantidadeVazamentos: 0 }];
  const { api, urls } = carregar({ '/relatorios/endereco/3/mes/2026-12': mes });
  const r = await api.criarMes(2026, 12);
  assert.deepStrictEqual(urls, ['/relatorios/endereco/3/mes/2026-12']);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), mes);
});

test('obterDia preenche a sala com o nome da unidade', async () => {
  const dia = { dataISO: '2026-12-03', duracaoTotalMinutos: 2, vazamentos: [{ sensor: 'Sensor 10', evaporador: 'Evaporador 1', inicio: '10:00', fim: '10:02', duracaoMinutos: 2 }] };
  const { api } = carregar({ '/relatorios/endereco/3/dia/2026-12-03': dia });
  const r = await api.obterDia('2026-12-03');
  assert.strictEqual(r.vazamentos[0].sala, 'Unidade Paulista');
  assert.strictEqual(r.duracaoTotalMinutos, 2);
});

test('obterDia devolve null para data inválida ou erro de HTTP', async () => {
  const { api, urls } = carregar({});
  assert.strictEqual(await api.obterDia('2026-02-30'), null);
  assert.strictEqual(urls.length, 0);
  assert.strictEqual(await api.obterDia('2026-12-03'), null);
});

test('formatarDuracao continua igual', () => {
  const { api } = carregar({});
  assert.strictEqual(api.formatarDuracao(75), '1 h 15 min');
});
