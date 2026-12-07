const test = require('node:test');
const assert = require('node:assert');
const { criarRepositorio } = require('../src/repositorioAlertas');

// Pool que registra cada consulta e devolve `linhas` (SELECT) ou um resultado de escrita.
function poolFalso(linhas = []) {
  const chamadas = [];
  return {
    chamadas,
    async execute(sql, params) {
      chamadas.push({ sql, params });
      return /^\s*SELECT/i.test(sql) ? [linhas] : [{ insertId: 42, affectedRows: 1 }];
    }
  };
}

test('inserirLeitura grava o dado e devolve o id', async () => {
  const pool = poolFalso();
  assert.strictEqual(await criarRepositorio(pool).inserirLeitura(3, 12.5), 42);
  assert.match(pool.chamadas[0].sql, /INSERT INTO Dado_captado \(fkSensor, concentracaoAmonia\)/);
  assert.deepStrictEqual(pool.chamadas[0].params, [3, 12.5]);
});

test('buscarAlertaAberto procura o alerta sem fim do sensor e converte o pico', async () => {
  const pool = poolFalso([{ idAlerta: 7, classificacao: 'Alerta', ppmPico: '15.20' }]);
  const aberto = await criarRepositorio(pool).buscarAlertaAberto(3);
  assert.deepStrictEqual(aberto, { idAlerta: 7, classificacao: 'Alerta', ppmPico: 15.2 });
  const { sql, params } = pool.chamadas[0];
  assert.match(sql, /a\.fkSensor = \?/);
  assert.match(sql, /a\.dataHoraFim IS NULL/);
  assert.match(sql, /d\.idDado = a\.fkDadoPico/);
  assert.deepStrictEqual(params, [3]);
});

test('buscarAlertaAberto devolve null quando não há alerta aberto', async () => {
  assert.strictEqual(await criarRepositorio(poolFalso([])).buscarAlertaAberto(3), null);
});

test('abrirAlerta grava inicial e pico com a mesma leitura', async () => {
  const pool = poolFalso();
  assert.strictEqual(await criarRepositorio(pool).abrirAlerta(3, 42, 'Alerta'), 42);
  assert.match(pool.chamadas[0].sql, /INSERT INTO Alerta \(classificacao, fkDado, fkDadoPico, fkSensor\)/);
  assert.deepStrictEqual(pool.chamadas[0].params, ['Alerta', 42, 42, 3]);
});

test('atualizarPico troca a leitura do pico e a classificação', async () => {
  const pool = poolFalso();
  await criarRepositorio(pool).atualizarPico(7, 50, 'Alerta Crítico');
  assert.match(pool.chamadas[0].sql, /UPDATE Alerta SET fkDadoPico = \?, classificacao = \?/);
  assert.deepStrictEqual(pool.chamadas[0].params, [50, 'Alerta Crítico', 7]);
});

test('entregarAosUsuarios entrega à unidade do sensor e renova quem já tinha o alerta', async () => {
  const pool = poolFalso();
  await criarRepositorio(pool).entregarAosUsuarios(7, 3);
  const { sql, params } = pool.chamadas[0];
  assert.match(sql, /INSERT INTO UsuarioAlerta/);
  assert.match(sql, /s\.fkEndereco = u\.fkEndereco/);
  assert.match(sql, /ON DUPLICATE KEY UPDATE dataEnvio = CURRENT_TIMESTAMP/);
  assert.deepStrictEqual(params, [7, 3]);
});

test('ultimasLeituras traz as mais recentes primeiro, como números', async () => {
  const pool = poolFalso([{ ppm: '3.00' }, { ppm: '2.50' }]);
  assert.deepStrictEqual(await criarRepositorio(pool).ultimasLeituras(3, 5), [3, 2.5]);
  assert.match(pool.chamadas[0].sql, /ORDER BY dataHora DESC, idDado DESC LIMIT 5/);
  assert.deepStrictEqual(pool.chamadas[0].params, [3]);
});

test('fecharAlertasAbertos encerra todos os alertas abertos do sensor no horário da leitura', async () => {
  const pool = poolFalso();
  await criarRepositorio(pool).fecharAlertasAbertos(3, 50);
  const { sql, params } = pool.chamadas[0];
  assert.match(sql, /SET a\.dataHoraFim = d\.dataHora/);
  assert.match(sql, /WHERE a\.fkSensor = \? AND a\.dataHoraFim IS NULL/);
  assert.deepStrictEqual(params, [50, 3]);
});

test('ultimaLeitura traz o id e há quantos segundos o sensor leu pela última vez', async () => {
  const pool = poolFalso([{ idDado: 9, segundosDesde: '75' }]);
  assert.deepStrictEqual(await criarRepositorio(pool).ultimaLeitura(3), { idDado: 9, segundosDesde: 75 });
  const { sql, params } = pool.chamadas[0];
  assert.match(sql, /TIMESTAMPDIFF\(SECOND, dataHora, NOW\(\)\) AS segundosDesde/);
  assert.match(sql, /ORDER BY dataHora DESC, idDado DESC LIMIT 1/);
  assert.deepStrictEqual(params, [3]);
});

test('ultimaLeitura devolve null para sensor sem leituras', async () => {
  assert.strictEqual(await criarRepositorio(poolFalso([])).ultimaLeitura(3), null);
});
