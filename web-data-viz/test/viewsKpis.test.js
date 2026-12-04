const test = require('node:test');
const assert = require('node:assert/strict');
const database = require('../src/database/config');
const relatorioModel = require('../src/models/relatorioModel');
const alertaModel = require('../src/models/alertaModel');

async function capturarConsulta(chamar) {
  const executarOriginal = database.executar;
  const capturada = {};
  database.executar = async (sql, params) => {
    capturada.sql = sql;
    capturada.params = params;
    return [];
  };
  try {
    await chamar();
    return capturada;
  } finally {
    database.executar = executarOriginal;
  }
}

test('relatórios de vazamento consultam a view de leituras acima do limite', async () => {
  const { sql, params } = await capturarConsulta(() =>
    relatorioModel.buscarMinutosComVazamento(1, '2026-12-01', '2027-01-01'));

  assert.match(sql, /FROM vw_leituras_vazamento/);
  assert.doesNotMatch(sql, /Dado_captado/);
  // O limite de alerta fica só na view, não repetido na consulta.
  assert.doesNotMatch(sql, /ppm\s*[<>]=?\s*\d/);
  assert.match(sql, /WHERE idEndereco = \? AND dataHora >= \? AND dataHora < \?/);
  assert.deepStrictEqual(params, [1, '2026-12-01', '2027-01-01']);
});

test('alertas pendentes do usuário consultam a view de alertas', async () => {
  const { sql, params } = await capturarConsulta(() => alertaModel.listarPorUsuario(7));

  assert.match(sql, /FROM UsuarioAlerta ua\s+JOIN vw_alertas_sensor a ON a\.idAlerta = ua\.fkAlerta/);
  assert.doesNotMatch(sql, /Dado_captado/);
  assert.match(sql, /a\.idAlerta, a\.classificacao, a\.dataHora,\s+a\.evaporador, a\.ppm/);
  assert.deepStrictEqual(params, [7]);
});

test('alertas do dia de um sensor consultam a view de alertas', async () => {
  const { sql, params } = await capturarConsulta(() => alertaModel.listarPorSensorDia(3, '2026-12-03'));

  assert.match(sql, /FROM vw_alertas_sensor/);
  assert.match(sql, /WHERE idSensor = \? AND dataHora >= \? AND dataHora < DATE_ADD\(\?, INTERVAL 1 DAY\)/);
  assert.match(sql, /DATE_FORMAT\(dataHora, '%H:%i:%s'\) AS horario/);
  assert.match(sql, /ORDER BY dataHora, idAlerta/);
  assert.deepStrictEqual(params, [3, '2026-12-03', '2026-12-03']);
});
