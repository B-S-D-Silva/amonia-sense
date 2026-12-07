const test = require('node:test');
const assert = require('node:assert');
const { respostaFalsa } = require('../apoio-testes/respostaFalsa');
const { statusAoVivo, montarMedidasEndereco } = require('../src/utils/medidas');
const sensorModel = require('../src/models/sensorModel');
const medidaModel = require('../src/models/medidaModel');
const alertaModel = require('../src/models/alertaModel');
const controller = require('../src/controllers/medidaController');

test('statusAoVivo converte o DECIMAL e só mostra ppm se o sensor estiver ativo', () => {
  assert.deepStrictEqual(statusAoVivo({ ultimaPpm: '4.52', ativo: 1 }), { atual: 4.52, ativo: true });
  assert.deepStrictEqual(statusAoVivo({ ultimaPpm: '4.52', ativo: 0 }), { atual: null, ativo: false });
  assert.deepStrictEqual(statusAoVivo({ ultimaPpm: null, ativo: null }), { atual: null, ativo: false });
});

test('montarMedidasEndereco agrupa as horas por sensor e mantém sensores sem leitura', () => {
  const sensores = [
    { idSensor: 1, evaporador: '1', ultimaPpm: null, ativo: null },
    { idSensor: 2, evaporador: '2', ultimaPpm: '0.40', ativo: 1 }
  ];
  const horas = [
    { idSensor: 2, hora: 9, pico: '3.10', ultima: '0.50' },
    { idSensor: 2, hora: 10, pico: '0.90', ultima: '0.40' }
  ];
  assert.deepStrictEqual(montarMedidasEndereco(sensores, horas), [
    { idSensor: 1, evaporador: '1', horas: [], atual: null, ativo: false },
    { idSensor: 2, evaporador: '2', horas: [{ hora: 9, pico: 3.1, ultima: 0.5 }, { hora: 10, pico: 0.9, ultima: 0.4 }], atual: 0.4, ativo: true }
  ]);
});

test('rota por sensor rejeita id ou data inválidos', async () => {
  for (const params of [{ idSensor: 'abc', data: '2026-12-03' }, { idSensor: '3', data: '2026-02-30' }]) {
    const res = respostaFalsa();
    await controller.porSensor({ params, query: {} }, res);
    assert.strictEqual(res.statusCode, 400);
  }
});

test('rota por sensor devolve horas, recentes em ordem cronológica e status', async () => {
  medidaModel.buscarHorasSensor = async () => [{ hora: 9, pico: '3.10', ultima: '0.50' }];
  medidaModel.buscarUltimasSensor = async (id) => {
    assert.strictEqual(id, 3);
    return [{ id: 2, ppm: '0.50' }, { id: 1, ppm: '0.40' }];
  };
  sensorModel.buscarStatus = async () => [{ idSensor: 3, evaporador: '3', ultimaPpm: '0.50', ativo: 1 }];
  alertaModel.listarPorSensorDia = async (id, data) => (id === 3 && data === '2026-12-03'
    ? [{ idAlerta: 4, classificacao: 'Alerta Crítico', inicio: '09:12:40', fim: null, ppmInicial: '10.40', ppmPico: '25.30' }]
    : []);
  const res = respostaFalsa();
  await controller.porSensor({ params: { idSensor: '3', data: '2026-12-03' }, query: { tempoReal: '1' } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.deepStrictEqual(res.corpo, {
    horas: [{ hora: 9, pico: 3.1, ultima: 0.5 }],
    recentes: [{ id: 1, ppm: 0.4 }, { id: 2, ppm: 0.5 }],
    alertas: [{ idAlerta: 4, classificacao: 'Alerta Crítico', inicio: '09:12:40', fim: null, ppmInicial: 10.4, ppmPico: 25.3 }],
    atual: 0.5, ativo: true
  });
});

test('rota por sensor sem tempoReal devolve recentes vazio', async () => {
  medidaModel.buscarHorasSensor = async () => [];
  sensorModel.buscarStatus = async () => [{ idSensor: 3, evaporador: '3', ultimaPpm: null, ativo: null }];
  alertaModel.listarPorSensorDia = async () => [];
  const res = respostaFalsa();
  await controller.porSensor({ params: { idSensor: '3', data: '2026-12-03' }, query: {} }, res);
  assert.deepStrictEqual(res.corpo, { horas: [], recentes: [], alertas: [], atual: null, ativo: false });
});
