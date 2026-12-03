const test = require('node:test');
const assert = require('node:assert');
const { respostaFalsa } = require('../apoio-testes/respostaFalsa');
const { agruparVazamentos, montarMes, montarDia } = require('../src/utils/vazamentos');
const relatorioModel = require('../src/models/relatorioModel');
const controller = require('../src/controllers/relatorioController');
const m = (idSensor, minuto) => ({ idSensor, evaporador: String(idSensor), minuto });

test('lista vazia', () => assert.deepStrictEqual(agruparVazamentos([]), []));
test('minutos seguidos viram um vazamento', () => {
  assert.deepStrictEqual(agruparVazamentos([m(3, '2026-12-03 10:00'), m(3, '2026-12-03 10:01'), m(3, '2026-12-03 10:02')]),
    [{ sensor: 'Sensor 3', evaporador: 'Evaporador 3', inicio: '10:00', fim: '10:03', duracaoMinutos: 3 }]);
});
test('intervalo de um minuto separa vazamentos', () => {
  assert.strictEqual(agruparVazamentos([m(3, '2026-12-03 10:00'), m(3, '2026-12-03 10:02')]).length, 2);
});
test('minutos seguidos que viram a hora continuam no mesmo vazamento', () => {
  const r = agruparVazamentos([m(3, '2026-12-03 10:59'), m(3, '2026-12-03 11:00')]);
  assert.deepStrictEqual(r.map(v => [v.inicio, v.fim, v.duracaoMinutos]), [['10:59', '11:01', 2]]);
});
test('sensores diferentes ficam separados e ordenados por início', () => {
  const r = agruparVazamentos([m(2, '2026-12-03 11:00'), m(5, '2026-12-03 09:30')]);
  assert.deepStrictEqual(r.map(v => v.inicio), ['09:30', '11:00']);
});
test('vazamento até 23:59 termina em 00:00 (+1 dia)', () => {
  assert.strictEqual(agruparVazamentos([m(1, '2026-12-03 23:58'), m(1, '2026-12-03 23:59')])[0].fim, '00:00 (+1 dia)');
});
test('montarMes cobre todos os dias e soma por dia', () => {
  const mes = montarMes([m(2, '2026-02-03 10:00'), m(2, '2026-02-03 10:01'), m(4, '2026-02-03 15:00')], 2026, 2);
  assert.strictEqual(mes.length, 28);
  assert.deepStrictEqual(mes[2], { dia: 3, dataISO: '2026-02-03', duracaoTotalMinutos: 3, quantidadeVazamentos: 2 });
  assert.strictEqual(mes[0].quantidadeVazamentos, 0);
});
test('montarDia', () => {
  const dia = montarDia([m(2, '2026-02-03 10:00')], '2026-02-03');
  assert.strictEqual(dia.dataISO, '2026-02-03');
  assert.strictEqual(dia.duracaoTotalMinutos, 1);
  assert.strictEqual(dia.vazamentos.length, 1);
});
test('rota do mês consulta o intervalo do mês inteiro', async () => {
  let args;
  relatorioModel.buscarMinutosComVazamento = async (...a) => { args = a; return []; };
  const res = respostaFalsa();
  await controller.mes({ params: { idEndereco: '1', mes: '2026-12' } }, res);
  assert.deepStrictEqual(args, [1, '2026-12-01', '2027-01-01']);
  assert.strictEqual(res.corpo.length, 31);
});
test('rota do dia consulta só aquele dia', async () => {
  let args;
  relatorioModel.buscarMinutosComVazamento = async (...a) => { args = a; return []; };
  const res = respostaFalsa();
  await controller.dia({ params: { idEndereco: '1', data: '2026-12-31' } }, res);
  assert.deepStrictEqual(args, [1, '2026-12-31', '2027-01-01']);
  assert.deepStrictEqual(res.corpo, { dataISO: '2026-12-31', duracaoTotalMinutos: 0, vazamentos: [] });
});
test('parâmetros inválidos respondem 400', async () => {
  const r1 = respostaFalsa(); await controller.mes({ params: { idEndereco: '1', mes: '2026-13' } }, r1);
  const r2 = respostaFalsa(); await controller.dia({ params: { idEndereco: 'x', data: '2026-12-03' } }, r2);
  assert.strictEqual(r1.statusCode, 400);
  assert.strictEqual(r2.statusCode, 400);
});
