const test = require('node:test');
const assert = require('node:assert');
const { respostaFalsa } = require('../apoio-testes/respostaFalsa');
const enderecoModel = require('../src/models/enderecoModel');
const usuarioModel = require('../src/models/usuarioModel');
const sensorModel = require('../src/models/sensorModel');
const controller = require('../src/controllers/usuarioController');

const corpoCadastro = (extra = {}) => ({
  nomeServer: 'Teste', documentoServer: '111', telefoneServer: '11', emailServer: 't@t.com',
  dtNascServer: '2000-01-01', senhaServer: 'Senha123', idEnderecoServer: '1', codigoAcessoServer: 'ZL2026', ...extra
});

test('cadastro com código de outra unidade responde 403 e não grava', async () => {
  let gravou = false;
  enderecoModel.validarCodigo = async () => [];
  usuarioModel.cadastrar = async () => { gravou = true; return { insertId: 9 }; };
  const res = respostaFalsa();
  await controller.cadastrar({ body: corpoCadastro({ codigoAcessoServer: 'PA2026' }) }, res);
  assert.strictEqual(res.statusCode, 403);
  assert.strictEqual(res.corpo, 'Código de acesso inválido.');
  assert.strictEqual(gravou, false);
});

test('cadastro com código certo grava com o endereço', async () => {
  let args;
  enderecoModel.validarCodigo = async (id, codigo) => (id === 1 && codigo === 'ZL2026' ? [{ idEndereco: 1 }] : []);
  usuarioModel.cadastrar = async (...a) => { args = a; return { insertId: 9 }; };
  const res = respostaFalsa();
  await controller.cadastrar({ body: corpoCadastro() }, res);
  assert.strictEqual(res.statusCode, 201);
  assert.deepStrictEqual(res.corpo, { id: 9 });
  assert.deepStrictEqual(args, ['Teste', '111', '11', 't@t.com', '2000-01-01', 'Senha123', 1]);
});

test('cadastro duplicado responde 409', async () => {
  enderecoModel.validarCodigo = async () => [{ idEndereco: 1 }];
  usuarioModel.cadastrar = async () => { const e = new Error('dup'); e.code = 'ER_DUP_ENTRY'; throw e; };
  const res = respostaFalsa();
  await controller.cadastrar({ body: corpoCadastro() }, res);
  assert.strictEqual(res.statusCode, 409);
  assert.strictEqual(res.corpo, 'Já existe um usuário com esse documento ou e-mail.');
});

test('cadastro sem unidade ou código responde 400', async () => {
  for (const faltando of [{ idEnderecoServer: '' }, { codigoAcessoServer: '' }]) {
    const res = respostaFalsa();
    await controller.cadastrar({ body: corpoCadastro(faltando) }, res);
    assert.strictEqual(res.statusCode, 400);
  }
});

test('login devolve unidade e sensores', async () => {
  usuarioModel.autenticar = async () => [{ id: 1, nome: 'Carlos', email: 'c@e.com', idEndereco: 1, nomeUnidade: 'Unidade Zona Leste', nomeEmpresa: 'Frigorífico São Paulo' }];
  sensorModel.listarPorEndereco = async (id) => (id === 1 ? [{ idSensor: 1, evaporador: '1' }] : []);
  const res = respostaFalsa();
  await controller.autenticar({ body: { emailServer: 'c@e.com', senhaServer: 'x' } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.deepStrictEqual(res.corpo, { id: 1, nome: 'Carlos', email: 'c@e.com', idEndereco: 1, nomeUnidade: 'Unidade Zona Leste', nomeEmpresa: 'Frigorífico São Paulo', sensores: [{ idSensor: 1, evaporador: '1' }] });
});
