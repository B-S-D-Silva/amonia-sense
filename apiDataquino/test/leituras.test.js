const test = require('node:test');
const assert = require('node:assert');
const { criarRegistrador, LEITURAS_PARA_BAIXAR } = require('../src/leituras');

function poolFalso({ falhar = false } = {}) {
  const chamadas = [];
  return {
    chamadas,
    async execute(sql, params) {
      chamadas.push({ sql, params });
      if (falhar) throw new Error('ECONNREFUSED');
      return [{ insertId: 42, affectedRows: 1 }];
    }
  };
}
const contar = (pool, re) => pool.chamadas.filter(c => re.test(c.sql)).length;

test('leitura estável só grava o dado', async () => {
  const pool = poolFalso();
  await criarRegistrador(pool).registrarLeitura(3, 0.5);
  assert.strictEqual(contar(pool, /INSERT INTO Dado_captado/i), 1);
  assert.strictEqual(contar(pool, /INSERT INTO Alerta\b/i), 0);
});
test('alerta só quando a classificação sobe', async () => {
  const pool = poolFalso();
  const { registrarLeitura } = criarRegistrador(pool);
  for (const ppm of [0.5, 12.52, 13, 14, 25, 3, 0.2, 2]) await registrarLeitura(3, ppm);
  // 12.52 (alerta) e 25 (crítico); 3, 0.2 e 2 não bastam para baixar o nível, então não há novo alerta
  assert.strictEqual(contar(pool, /INSERT INTO Alerta\b/i), 2);
  assert.strictEqual(contar(pool, /INSERT INTO UsuarioAlerta/i), 2);
});
test('sensor oscilando em volta do limite não repete o alerta', async () => {
  const pool = poolFalso();
  const { registrarLeitura } = criarRegistrador(pool);
  for (const ppm of [10.03, 9.98, 10.05, 9.97, 10.02, 9.99, 10.04]) await registrarLeitura(1, ppm);
  assert.strictEqual(contar(pool, /INSERT INTO Alerta\b/i), 1);
});
test('depois de LEITURAS_PARA_BAIXAR leituras estáveis seguidas, nova subida gera novo alerta', async () => {
  const pool = poolFalso();
  const { registrarLeitura } = criarRegistrador(pool);
  await registrarLeitura(1, 15);
  for (let i = 0; i < LEITURAS_PARA_BAIXAR; i++) await registrarLeitura(1, 0.5);
  await registrarLeitura(1, 15);
  assert.strictEqual(contar(pool, /INSERT INTO Alerta\b/i), 2);
});
test('uma leitura alta no meio das estáveis zera a contagem para baixar', async () => {
  const pool = poolFalso();
  const { registrarLeitura } = criarRegistrador(pool);
  await registrarLeitura(1, 15);
  for (let i = 0; i < LEITURAS_PARA_BAIXAR - 1; i++) await registrarLeitura(1, 0.5);
  await registrarLeitura(1, 15);
  for (let i = 0; i < LEITURAS_PARA_BAIXAR - 1; i++) await registrarLeitura(1, 0.5);
  await registrarLeitura(1, 15);
  assert.strictEqual(contar(pool, /INSERT INTO Alerta\b/i), 1);
});
test('cada sensor tem sua própria classificação', async () => {
  const pool = poolFalso();
  const { registrarLeitura } = criarRegistrador(pool);
  await registrarLeitura(3, 15);
  await registrarLeitura(4, 15);
  assert.strictEqual(contar(pool, /INSERT INTO Alerta\b/i), 2);
});
test('alerta grava classificação, dado e sensor; entrega aos usuários da unidade do sensor', async () => {
  const pool = poolFalso();
  await criarRegistrador(pool).registrarLeitura(3, 25);
  const alerta = pool.chamadas.find(c => /INSERT INTO Alerta\b/i.test(c.sql));
  assert.deepStrictEqual(alerta.params, ['Alerta Crítico', 42, 3]);
  const entrega = pool.chamadas.find(c => /INSERT INTO UsuarioAlerta/i.test(c.sql));
  assert.deepStrictEqual(entrega.params, [42, 3]);
  assert.match(entrega.sql, /s\.fkEndereco = u\.fkEndereco/);
});
test('banco fora do ar não derruba o processo', async () => {
  await assert.doesNotReject(criarRegistrador(poolFalso({ falhar: true })).registrarLeitura(1, 30));
});
