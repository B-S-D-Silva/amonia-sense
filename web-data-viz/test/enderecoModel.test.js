const test = require('node:test');
const assert = require('node:assert/strict');
const database = require('../src/database/config');
const enderecoModel = require('../src/models/enderecoModel');

test('lista unidades usando o nome definido no esquema atual', async () => {
  const executarOriginal = database.executar;
  let instrucaoExecutada;
  let valoresExecutados;

  database.executar = async (instrucao, valores) => {
    instrucaoExecutada = instrucao;
    valoresExecutados = valores;
    return [{ id: 2, nome: 'São Paulo - Av. Paulista, 1500' }];
  };

  try {
    const unidades = await enderecoModel.listarPorEmpresa(1);

    assert.match(instrucaoExecutada, /SELECT idEndereco AS id, nome/);
    assert.match(instrucaoExecutada, /WHERE fkEmpresa = \?/);
    assert.match(instrucaoExecutada, /ORDER BY nome/);
    assert.deepStrictEqual(valoresExecutados, [1]);
    assert.deepStrictEqual(unidades, [{ id: 2, nome: 'São Paulo - Av. Paulista, 1500' }]);
  } finally {
    database.executar = executarOriginal;
  }
});