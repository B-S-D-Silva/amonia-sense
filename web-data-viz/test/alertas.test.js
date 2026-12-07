const test = require('node:test');
const assert = require('node:assert');
const { respostaFalsa } = require('../apoio-testes/respostaFalsa');
const alertaModel = require('../src/models/alertaModel');
const controller = require('../src/controllers/alertaController');

test('lista os alertas pendentes com PPM inicial, pico e vazamento em andamento', async () => {
  const aberto = new Date('2026-12-03T10:00:00');
  const enviado = new Date('2026-12-03T10:02:00');
  alertaModel.listarPorUsuario = async (id) => (id === 1
    ? [{ idAlerta: 5, classificacao: 'Alerta Crítico', dataHora: aberto, dataHoraFim: null, dataEnvio: enviado,
         evaporador: '3', ppmInicial: '10.40', ppmPico: '23.10' }]
    : []);
  const res = respostaFalsa();
  await controller.listarPorUsuario({ params: { idUsuario: '1' } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.deepStrictEqual(res.corpo, [{
    idAlerta: 5, classificacao: 'Alerta Crítico', dataHora: aberto, dataHoraFim: null, dataEnvio: enviado,
    evaporador: '3', ppmInicial: 10.4, ppmPico: 23.1, emAndamento: true,
    descricao: 'Evaporador 3 · inicial 10,40 ppm · pico 23,10 ppm · em andamento'
  }]);
});

test('alerta de vazamento encerrado não diz "em andamento"', async () => {
  const fim = new Date('2026-12-03T10:05:00');
  alertaModel.listarPorUsuario = async () => [{ idAlerta: 6, classificacao: 'Alerta', dataHora: fim, dataHoraFim: fim,
    dataEnvio: fim, evaporador: '2', ppmInicial: '11.00', ppmPico: '15.75' }];
  const res = respostaFalsa();
  await controller.listarPorUsuario({ params: { idUsuario: '1' } }, res);
  assert.strictEqual(res.corpo[0].emAndamento, false);
  assert.strictEqual(res.corpo[0].descricao, 'Evaporador 2 · inicial 11,00 ppm · pico 15,75 ppm');
});

test('marcar como visto remove o alerta do usuário (204)', async () => {
  let args;
  alertaModel.marcarVisualizado = async (...a) => { args = a; return { affectedRows: 1 }; };
  const res = respostaFalsa();
  await controller.marcarVisualizado({ params: { idAlerta: '5', idUsuario: '1' } }, res);
  assert.strictEqual(res.statusCode, 204);
  assert.deepStrictEqual(args, [5, 1]);
});

test('marcar alerta que não é do usuário responde 404', async () => {
  alertaModel.marcarVisualizado = async () => ({ affectedRows: 0 });
  const res = respostaFalsa();
  await controller.marcarVisualizado({ params: { idAlerta: '5', idUsuario: '2' } }, res);
  assert.strictEqual(res.statusCode, 404);
});

test('ids inválidos respondem 400', async () => {
  const res1 = respostaFalsa();
  await controller.listarPorUsuario({ params: { idUsuario: 'x' } }, res1);
  assert.strictEqual(res1.statusCode, 400);
  const res2 = respostaFalsa();
  await controller.marcarVisualizado({ params: { idAlerta: '0', idUsuario: '1' } }, res2);
  assert.strictEqual(res2.statusCode, 400);
});
