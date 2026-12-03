const test = require('node:test');
const assert = require('node:assert');
const mysql = require('mysql2');

process.env.AMBIENTE_PROCESSO = 'desenvolvimento';
const database = require('../src/database/config');

function conexaoFalsa(chamadas) {
  return {
    promise: () => ({
      connect: async () => chamadas.push('connect'),
      beginTransaction: async () => chamadas.push('begin'),
      query: async (sql) => { chamadas.push('query'); return [{ insertId: 7 }]; },
      commit: async () => chamadas.push('commit'),
      rollback: async () => chamadas.push('rollback'),
      end: async () => chamadas.push('end'),
      destroy: () => chamadas.push('destroy')
    })
  };
}

test('erro no meio da transação faz rollback, fecha a conexão e repassa o erro original', async (t) => {
  const chamadas = [];
  t.mock.method(mysql, 'createConnection', () => conexaoFalsa(chamadas));
  const duplicado = Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' });

  await assert.rejects(database.transacao(async (executar) => {
    await executar('INSERT INTO Usuario ...');
    throw duplicado;
  }), (erro) => erro === duplicado);

  assert.ok(chamadas.includes('rollback'));
  assert.ok(!chamadas.includes('commit'));
  assert.strictEqual(chamadas[chamadas.length - 1], 'end');
});

test('transação sem erro faz commit e devolve o resultado do callback', async (t) => {
  const chamadas = [];
  t.mock.method(mysql, 'createConnection', () => conexaoFalsa(chamadas));

  const resultado = await database.transacao(async (executar) => executar('INSERT INTO Usuario ...'));

  assert.deepStrictEqual(resultado, { insertId: 7 });
  assert.deepStrictEqual(chamadas, ['connect', 'begin', 'query', 'commit', 'end']);
});
