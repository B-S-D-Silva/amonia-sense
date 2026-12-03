const test = require('node:test');
const assert = require('node:assert');
const { respostaFalsa } = require('../apoio-testes/respostaFalsa');
const alertaModel = require('../src/models/alertaModel');
const controller = require('../src/controllers/alertaController');

test('lista os alertas pendentes com a descrição montada', async () => {
  const quando = new Date('2026-12-03T10:00:00');
  alertaModel.listarPorUsuario = async (id) => (id === 1
    ? [{ idAlerta: 5, classificacao: 'Alerta', dataHora: quando, evaporador: '3', ppm: '4.52' }]
    : []);
  const res = respostaFalsa();
  await controller.listarPorUsuario({ params: { idUsuario: '1' } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.deepStrictEqual(res.corpo, [{
    idAlerta: 5, classificacao: 'Alerta', dataHora: quando, evaporador: '3', ppm: 4.52,
    descricao: 'Evaporador 3 · 4,52 ppm'
  }]);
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
