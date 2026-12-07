const test = require('node:test');
const assert = require('node:assert/strict');
const database = require('../src/database/config');
const medidaModel = require('../src/models/medidaModel');
const sensorModel = require('../src/models/sensorModel');

test('consultas de medidas do dashboard usam a view de leituras', async () => {
  const executarOriginal = database.executar;
  const consultas = [];
  const valores = [];
  database.executar = async (sql, params) => {
    consultas.push(sql);
    valores.push(params);
    return [];
  };

  try {
    await medidaModel.buscarHorasSensor(1, '2026-12-04');
    await medidaModel.buscarRecentesSensor(1, '2026-12-04');
    await medidaModel.buscarUltimasSensor(1);
    await medidaModel.buscarHorasEndereco(1, '2026-12-04');

    assert.strictEqual(consultas.length, 4);
    [consultas[0], consultas[1], consultas[2], consultas[3]].forEach((sql) => {
      assert.match(sql, /vw_medidas_dashboard/);
      assert.doesNotMatch(sql, /FROM\s+Dado_captado/i);
    });
    assert.match(consultas[0], /MAX\(ppm\) AS pico/);
    assert.match(consultas[0], /ORDER BY leitura\.dataHora DESC, leitura\.idDado DESC/);
    assert.match(consultas[2], /ORDER BY dataHora DESC, idDado DESC\s+LIMIT 60/);
    assert.doesNotMatch(consultas[2], /dataHora\s*>=/);
    assert.match(consultas[3], /MAX\(ppm\) AS pico/);
    assert.match(consultas[3], /ORDER BY leitura\.dataHora DESC, leitura\.idDado DESC/);
    assert.deepStrictEqual(valores, [
      [1, '2026-12-04', '2026-12-04', 1, '2026-12-04', '2026-12-04'],
      [1, '2026-12-04', '2026-12-04'],
      [1],
      ['2026-12-04', '2026-12-04', 1, '2026-12-04', '2026-12-04']
    ]);
  } finally {
    database.executar = executarOriginal;
  }
});

test('status atual do sensor também é consultado pela view', async () => {
  const executarOriginal = database.executar;
  let consulta;
  database.executar = async (sql) => {
    consulta = sql;
    return [];
  };

  try {
    await sensorModel.listarComStatus(1);
    assert.match(consulta, /FROM vw_medidas_dashboard/);
    assert.match(consulta, /MAX\(v\.dataHora\)/);
    assert.match(consulta, /DATE_SUB\(NOW\(\), INTERVAL 10 SECOND\)/);
  } finally {
    database.executar = executarOriginal;
  }
});
