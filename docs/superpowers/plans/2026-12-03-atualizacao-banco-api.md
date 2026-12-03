# Atualização do banco, da API e do dashboard — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer tudo o que o dashboard mostra (leituras, alertas e relatórios) vir do banco, com cada usuário vinculado a uma unidade (Endereco) escolhida no cadastro e validada por código de acesso.

**Architecture:**
- Banco: `Endereco` vira a "unidade", com as colunas `nome` e `codigoAcesso`, e `Usuario` passa a ter `fkEndereco`.
- API do Arduino (`apiDataquino`): grava as leituras reais (sensor 1) e as simuladas (demais sensores) por uma única função `registrarLeitura`, que também gera os alertas.
- API do site (`web-data-viz`): ganha rotas por unidade e por sensor, de alertas e de relatórios.
- Front: deixa de simular dados e passa a consumir só essas rotas.

**Tech Stack:** Node.js 26, Express 4, mysql2, MySQL 8 (porta 3307), HTML/CSS/JS puro, Chart.js via CDN, testes com `node --test` (embutido no Node, sem dependência nova).

**Spec:** `docs/superpowers/specs/2026-12-03-atualizacao-banco-api-design.md`

## Global Constraints

- Limites de PPM (definidos pela equipe): `≤ 1` = estável, `> 1 e ≤ 20` = alerta, `> 20` = alerta crítico. Os mesmos valores no banco (CASE de exemplo), na API do Arduino e no front (`obterEstado` e as cores dos pontos do gráfico em `evaporador.html`).
- Sensor "ativo" = última leitura há no máximo **10 s** (`TIMESTAMPDIFF(SECOND, MAX(dataHora), NOW()) <= 10`).
- Intervalos:
  - simulador grava a cada **2 s**;
  - dashboard diário e página do evaporador consultam a cada **2 s**;
  - a lista de alertas é atualizada a cada **5 s**.
- Sensor físico: **`idSensor = 1`**. O simulador grava para todos os sensores com `idSensor <> 1`.
- Senhas em texto puro, sem hash (decisão da equipe). Não há autenticação de rota no servidor.
- Todo SQL novo ou alterado usa parâmetros `?`. Nada de juntar valores recebidos dentro do texto da query.
- Única dependência nova: `dotenv` em `apiDataquino`.
- Nomes de código e textos da interface em português, seguindo o projeto.
- Textos fixos:
  - `"Código de acesso inválido."` (HTTP 403);
  - `"Já existe um usuário com esse documento ou e-mail."` (HTTP 409);
  - `"Nenhum alerta pendente."`;
  - descrição do alerta no formato `"Evaporador 3 · 4,52 ppm"`.
- Conexão MySQL para verificação manual: `mysql -h 127.0.0.1 -P 3307 -u amoniasense -p'AmoniaSense2026#' amonia_sense`. Esse comando é chamado de **`$MYSQL`** nos passos abaixo.

## Review Focus

1. **Código válido de outra unidade** (código da Unidade Paulista enviado com a Zona Leste selecionada) → deve responder 403, sem gravar nada. Teste na Task 4.
2. **E-mail repetido no cadastro** → deve responder 409 sem deixar um `Usuario` órfão, sem `Login`. Teste na Task 4.
3. **MySQL fora do ar com a API do Arduino rodando** → o processo continua vivo e só registra o erro no log. Teste na Task 6.
4. **Vazamento até 23:59** → o relatório do dia mostra fim `00:00 (+1 dia)`. Teste na Task 10.
5. **Troca rápida de mês no relatório mensal** → uma resposta antiga não pode sobrescrever o mês que está selecionado. Verificação na Task 11.

## Ordem de execução

A ordem do spec é 0 → 7. A única mudança: o simulador e os alertas da Parte 5 (Task 6) vêm **antes** do dashboard (Tasks 7–8), para o dashboard já ter dados para mostrar quando for testado.

**Git:** o trabalho é feito direto na `main`, e **os commits são feitos pela equipe**. Os passos "Commit" de cada task são só sugestões de mensagem: o executor não roda `git commit`.

---

### Task 1: API do Arduino — credenciais via `.env.dev`, pool compartilhado e INSERT protegido (Parte 0)

**Files:**
- Create: `apiDataquino/src/banco.js`
- Modify: `apiDataquino/main.js:1-32` (imports e pool), `apiDataquino/main.js:96-103` (INSERT)
- Modify: `apiDataquino/package.json` (dependência `dotenv`, script `test`)

**Interfaces:**
- Produces: `apiDataquino/src/banco.js` exporta `pool`, um pool **promise** do mysql2 (`mysql.createPool({...}).promise()`). Ele lê `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` e `DB_PORT` (convertido com `Number`) do arquivo `web-data-viz/.env.dev`, carregado com `require('dotenv').config({ path: path.resolve(__dirname, '..', '..', 'web-data-viz', '.env.dev') })`.

- [ ] **Step 1:** Instalar a dependência e adicionar o script de teste.
  Run: `cd apiDataquino && npm install dotenv`
  Depois, em `package.json`, dentro de `"scripts"`, adicionar `"test": "node --test"`.
  Expected: `dotenv` aparece em `dependencies`.
- [ ] **Step 2:** Criar `src/banco.js` conforme a seção Interfaces.
- [ ] **Step 3:** Em `main.js`:
  - remover o `mysql.createPool` que está dentro de `serial()` e passar a usar `const { pool } = require('./src/banco');`;
  - remover o `require('mysql2')` e as credenciais escritas no código;
  - colocar o `await pool.execute(...)` do INSERT dentro de `try { ... } catch (erro) { console.error('Erro ao gravar leitura:', erro.message); }`.
- [ ] **Step 4:** Verificar a conexão com o banco.
  Run: `cd apiDataquino && node -e "require('./src/banco').pool.query('SELECT 1 AS ok').then(([r]) => { console.log(r[0].ok); process.exit(0); })"`
  Expected: `1`
- [ ] **Step 5:** Commit: `fix(api-arduino): credenciais via .env.dev e INSERT protegido`.

---

### Task 2: Remover o legado do template "aquário" e corrigir o cadastro (Partes 0 e 1)

**Files:**
- Delete:
  - `web-data-viz/src/models/avisoModel.js`
  - `web-data-viz/src/controllers/avisoController.js`
  - `web-data-viz/src/routes/avisos.js`
  - `web-data-viz/src/controllers/aquarioController.js`
  - `web-data-viz/src/routes/aquarios.js`
  - `web-data-viz/src/controllers/medidaController.js`
  - `web-data-viz/src/database/script-tabelas.sql`
  - `web-data-viz/public/js/alerta.js`
  - `web-data-viz/public/js/sessao.js`
  - `web-data-viz/public/js/dashboard-auth.js`
  - `web-data-viz/public/dashboard/dashboard_mensal2.html`
- Modify:
  - `web-data-viz/app.js:20,22,33,35`: remover os `require` e `app.use` de `avisos` e `aquarios`;
  - `web-data-viz/src/models/medidaModel.js:3-28`: remover `buscarUltimasMedidas` e `buscarMedidasEmTempoReal` e tirá-las do `module.exports`;
  - `web-data-viz/src/routes/medidas.js:5-13`: remover o `require` do controller e as rotas `/ultimas/:idAquario` e `/tempo-real/:idAquario`;
  - `web-data-viz/src/models/aquarioModel.js:15-21`: remover `cadastrar`. O arquivo inteiro sai na Task 4;
  - `web-data-viz/src/models/usuarioModel.js:14`: trocar o parâmetro `docFumento` por `documento`.

**Interfaces:**
- Produces: nada novo. O `aquarioModel.buscarAquariosPorEmpresa` continua existindo até a Task 4.

- [ ] **Step 1:** Apagar os arquivos e aplicar as mudanças listadas acima.
- [ ] **Step 2:** Confirmar que não sobrou referência ao legado.
  Run: `grep -rnE "avisoModel|avisoController|/avisos|routes/aquarios|aquarioController|medidaController|alerta\.js|sessao\.js|dashboard-auth|dashboard_mensal2|fk_aquario" web-data-viz/app.js web-data-viz/src web-data-viz/public`
  Expected: nenhuma linha.
- [ ] **Step 3:** Confirmar que o servidor sobe.
  Run: `cd web-data-viz && timeout 5 node app.js; echo exit=$?`
  Expected: aparece a mensagem "Servidor do seu site já está rodando!" e `exit=124` (o processo foi encerrado pelo `timeout`, e não por um erro).
- [ ] **Step 4:** Commit: `refactor: remove legado do template aquario e corrige cadastro`.

---

### Task 3: Script do banco com unidades e códigos de acesso (Parte 2, banco)

**Files:**
- Modify: `Banco-de-Dados/tabelas_v2.sql` (o arquivo inteiro)

**Interfaces:**
- Produces, para todas as tasks seguintes:
  - `Endereco(idEndereco, nome VARCHAR(45) NOT NULL, codigoAcesso VARCHAR(10) NOT NULL UNIQUE, UF, cidade, logradouro, cep, fkEmpresa INT NOT NULL)`;
  - `Usuario(idUsuario, nome, documento, telefone, dtNasc, fkEndereco INT NOT NULL → Endereco)`. A coluna `fkEmpresa` sai;
  - `Dado_captado` com `INDEX idxSensorDataHora (fkSensor, dataHora)`;
  - `Empresa`, `Login`, `Sensor`, `Alerta` e `UsuarioAlerta` sem mudanças de colunas.

- [ ] **Step 1:** Reescrever o script:
  - abrir com `DROP DATABASE IF EXISTS amonia_sense;`;
  - criar as tabelas na ordem `Empresa → Endereco → Usuario → Login → Sensor → Dado_captado → Alerta → UsuarioAlerta`, todas com `CREATE TABLE IF NOT EXISTS`;
  - usar `INSERT IGNORE` em todos os seeds e remover o comentário que fala em `ON DUPLICATE KEY UPDATE`.

  Seeds:

  | idEndereco | nome | codigoAcesso | UF / cidade / logradouro / cep | fkEmpresa |
  |---|---|---|---|---|
  | 1 | Unidade Zona Leste | ZL2026 | SP / São Paulo / Av. Jacu-Pêssego, 1000 / 03000000 | 1 |
  | 2 | Unidade Industrial | CT2026 | PR / Curitiba / Av. das Indústrias, 800 / 80000000 | 2 |
  | 3 | Unidade Paulista | PA2026 | SP / São Paulo / Av. Paulista, 1500 / 01310000 | 1 |
  | 4 | Unidade Centro | CC2026 | PR / Curitiba / Rua XV de Novembro, 300 / 80020000 | 2 |

  - Sensores, todos `('MQ-2', 'Sensor de Gás', '<evaporador>', fkEndereco)`:
    - 1–6 → endereço 1, evaporadores '1'–'6';
    - 7–9 → endereço 2, evaporadores '1'–'3';
    - 10–12 → endereço 3, evaporadores '1'–'3';
    - 13–15 → endereço 4, evaporadores '1'–'3'.
  - Usuários: Carlos com `fkEndereco = 1` e João com `fkEndereco = 2`, com os mesmos `Login` de hoje.
  - As duas consultas de exemplo no fim passam a usar este CASE, nesta ordem: `WHEN concentracaoAmonia IS NULL THEN 'Sensor inativo' WHEN concentracaoAmonia <= 1 THEN 'Estável' WHEN concentracaoAmonia <= 20 THEN 'Alerta' ELSE 'Alerta crítico'`. O filtro da segunda consulta muda de empresa para `WHERE Endereco.idEndereco = 2`.
- [ ] **Step 2:** Rodar o script **duas vezes seguidas**. Isso apaga as leituras atuais, como o spec aprovou.
  Run: `$MYSQL < Banco-de-Dados/tabelas_v2.sql && $MYSQL < Banco-de-Dados/tabelas_v2.sql && echo OK`
  Expected: `OK`, sem erro. Se aparecer `Access denied ... DROP`, o usuário `amoniasense` não tem permissão para apagar o banco: rodar o script como `root` no Workbench e avisar a equipe.
- [ ] **Step 3:** Conferir os dados.
  Run: `$MYSQL -e "SELECT e.idEndereco, e.nome, e.codigoAcesso, COUNT(s.idSensor) AS sensores FROM Endereco e LEFT JOIN Sensor s ON s.fkEndereco = e.idEndereco GROUP BY e.idEndereco; SELECT nome, fkEndereco FROM Usuario; SHOW INDEX FROM Dado_captado WHERE Key_name = 'idxSensorDataHora';"`
  Expected:
  - endereços 1/2/3/4 com 6/3/3/3 sensores;
  - Carlos com endereço 1 e João com endereço 2;
  - duas linhas para o índice, uma para `fkSensor` e outra para `dataHora`.
- [ ] **Step 4:** Commit: `feat(banco): unidades com nome e codigo de acesso; usuario vinculado ao endereco`.

---

### Task 4: API do site — unidades, cadastro com código e login por unidade (Parte 2, API)

**Files:**
- Create:
  - `web-data-viz/src/models/enderecoModel.js`
  - `web-data-viz/src/controllers/enderecoController.js`
  - `web-data-viz/src/routes/enderecos.js`
  - `web-data-viz/src/models/sensorModel.js`
  - `web-data-viz/src/utils/validacao.js`
  - `web-data-viz/test/validacao.test.js`
- Modify:
  - `web-data-viz/src/database/config.js` (adicionar `transacao`);
  - `web-data-viz/src/models/usuarioModel.js`;
  - `web-data-viz/src/controllers/usuarioController.js`;
  - `web-data-viz/app.js` (montar `/enderecos`);
  - `web-data-viz/package.json` (script `"test": "node --test"`).
- Delete: `web-data-viz/src/models/aquarioModel.js`

**Interfaces:**
- Produces:
  - `validacao.idValido(valor: string): number | null`: devolve um inteiro positivo ou `null`.
  - `validacao.dataValida(valor: string): boolean`: aceita `AAAA-MM-DD` que exista no calendário (a mesma regra da rota atual `/medidas/evaporador-1`).
  - `validacao.mesValido(valor: string): boolean`: aceita `/^\d{4}-(0[1-9]|1[0-2])$/`.
  - `database.transacao(async function (executar) { ... })`: abre uma conexão dedicada, faz `beginTransaction`, passa `executar(instrucao, valores) → Promise<resultados>` usando essa mesma conexão, faz `commit` se o callback terminar sem erro e `rollback` se der erro (repassando o erro), fecha a conexão e devolve o valor do callback.
  - `enderecoModel.listarPorEmpresa(idEmpresa) → Promise<[{ id, nome }]>`, ordenado por `nome`. **Nunca** seleciona `codigoAcesso`.
  - `enderecoModel.validarCodigo(idEndereco, codigoAcesso) → Promise<[{ idEndereco }]>`: devolve uma lista vazia se o código não for o daquela unidade.
  - `sensorModel.listarPorEndereco(idEndereco) → Promise<[{ idSensor, evaporador }]>`, ordenado por `CAST(evaporador AS UNSIGNED), idSensor`.
  - `usuarioModel.autenticar(email, senha) → Promise<[{ id, nome, email, idEndereco, nomeUnidade }]>`.
  - `usuarioModel.cadastrar(nome, documento, telefone, email, dtNasc, senha, idEndereco) → Promise<{ insertId }>`: grava `Usuario` e `Login` dentro de `database.transacao`.
  - Rota `GET /enderecos/empresa/:idEmpresa`: responde 200 com `[{ id, nome }]`, ou 400 se o id não for válido.
  - Rota `POST /usuarios/cadastrar`: o corpo troca `idEmpresaVincularServer` por `idEnderecoServer` e `codigoAcessoServer`. Respostas: 201 `{ id }`; 400 se faltar campo; 403 `"Código de acesso inválido."`; 409 se houver duplicado.
  - Rota `POST /usuarios/autenticar`: responde 200 com `{ id, nome, email, idEndereco, nomeUnidade, sensores: [{ idSensor, evaporador }] }`.

- [ ] **Step 1: Teste de validação (deve falhar)** em `test/validacao.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert');
const { idValido, dataValida, mesValido } = require('../src/utils/validacao');

test('idValido aceita só inteiros positivos', () => {
  assert.strictEqual(idValido('3'), 3);
  for (const v of ['0', '-1', 'a', '1.5', '', undefined]) assert.strictEqual(idValido(v), null);
});
test('dataValida rejeita datas inexistentes', () => {
  assert.strictEqual(dataValida('2026-12-03'), true);
  assert.strictEqual(dataValida('2026-02-30'), false);
  assert.strictEqual(dataValida('03/12/2026'), false);
});
test('mesValido', () => {
  assert.strictEqual(mesValido('2026-12'), true);
  assert.strictEqual(mesValido('2026-13'), false);
});
```

- [ ] **Step 2:** Run: `cd web-data-viz && npm test`. Expected: FAIL com `Cannot find module '../src/utils/validacao'`.
- [ ] **Step 3:** Implementar `src/utils/validacao.js` conforme a seção Interfaces.
- [ ] **Step 4:** Run: `npm test`. Expected: PASS (3 testes).
- [ ] **Step 5:** Implementar:
  - `transacao` em `config.js`, seguindo a mesma verificação de `AMBIENTE_PROCESSO` que `executar` já faz;
  - `enderecoModel`, `enderecoController` e `routes/enderecos.js`, montada em `app.use("/enderecos", ...)`;
  - `sensorModel.listarPorEndereco`;
  - as mudanças em `usuarioModel` e `usuarioController`. O controller chama `enderecoModel.validarCodigo` antes de `cadastrar`, e o `autenticar` usa `sensorModel.listarPorEndereco(usuario.idEndereco)`.

  Depois, apagar `aquarioModel.js`.
- [ ] **Step 6:** Verificar com o servidor rodando (`npm start` em outro terminal).
  Run: `curl -s localhost:3333/enderecos/empresa/1`
  Expected: `[{"id":3,"nome":"Unidade Paulista"},{"id":1,"nome":"Unidade Zona Leste"}]` (sem `codigoAcesso`).
- [ ] **Step 7:** Verificar o Review Focus 1, código de outra unidade.
  Run: `curl -s -w ' %{http_code}' -H 'Content-Type: application/json' -d '{"nomeServer":"Teste","documentoServer":"111","telefoneServer":"11","emailServer":"t@t.com","dtNascServer":"2000-01-01","senhaServer":"Senha123","idEnderecoServer":1,"codigoAcessoServer":"PA2026"}' localhost:3333/usuarios/cadastrar`
  Expected: `Código de acesso inválido. 403`. Em seguida, `$MYSQL -e "SELECT COUNT(*) FROM Usuario WHERE documento='111'"` deve mostrar `0`.
- [ ] **Step 8:** Repetir o comando com `"codigoAcessoServer":"ZL2026"`. Expected: `{"id":<número>} 201`.
- [ ] **Step 9:** Verificar o Review Focus 2, e-mail repetido. Repetir o comando com `"documentoServer":"222"` e o mesmo e-mail.
  Expected: `Já existe um usuário com esse documento ou e-mail. 409`. Em seguida, `$MYSQL -e "SELECT COUNT(*) FROM Usuario WHERE documento='222'"` deve mostrar `0` (o rollback funcionou).
- [ ] **Step 10:** Testar o login.
  Run: `curl -s -H 'Content-Type: application/json' -d '{"emailServer":"carlos@email.com","senhaServer":"Carlos/123456"}' localhost:3333/usuarios/autenticar`
  Expected: um JSON com `"idEndereco":1`, `"nomeUnidade":"Unidade Zona Leste"` e `sensores` com 6 itens.
- [ ] **Step 11:** Limpar os dados de teste: `$MYSQL -e "DELETE FROM Login WHERE email='t@t.com'; DELETE FROM Usuario WHERE documento='111';"`.
- [ ] **Step 12:** Commit: `feat(api): cadastro por unidade com codigo de acesso e login por unidade`.

---

### Task 5: Front — cadastro com empresa, unidade e código; sessão por unidade (Parte 2, front)

**Files:**
- Modify:
  - `web-data-viz/public/pagina-cadastro.html:76-214`
  - `web-data-viz/public/pagina-login.html:106-111`
  - `web-data-viz/public/js/dashboard-navigation.js:86`

**Interfaces:**
- Consumes (Task 4): `GET /empresas/listar`, `GET /enderecos/empresa/:idEmpresa`, `POST /usuarios/cadastrar`, `POST /usuarios/autenticar`.
- Produces, para as Tasks 7–11: chaves no `sessionStorage`:
  - `ID_USUARIO`, `NOME_USUARIO`, `EMAIL_USUARIO` (já existentes);
  - `ID_ENDERECO` (string do id);
  - `NOME_UNIDADE`;
  - `SENSORES` (JSON `[{ idSensor, evaporador }]`).

  A chave `AQUARIOS` deixa de existir.

- [ ] **Step 1:** Mudanças no cadastro:
  - no `<select id="input_empresa">`, a primeira opção passa a ser "Selecione sua empresa" e sai o `seletorEmpresa.value = "2"`;
  - logo abaixo, adicionar `<h2>UNIDADE</h2><select id="input_unidade" disabled><option value="">Selecione a empresa primeiro</option></select>` e `<h2>CÓDIGO DE ACESSO</h2><input type="text" id="input_codigo" placeholder="Código fornecido pela sua unidade" autocomplete="off">`;
  - no `change` da empresa, buscar `/enderecos/empresa/:id`, preencher o select de unidades (primeira opção "Selecione sua unidade") e habilitá-lo. Se nenhuma empresa estiver escolhida, desabilitar e limpar o select;
  - `Criar()` passa a exigir unidade e código e envia `idEnderecoServer` e `codigoAcessoServer` no lugar de `idEmpresaVincularServer`;
  - remover os `value="..."` fixos dos inputs (nome, telefone, nascimento e documento).
- [ ] **Step 2:** No login, gravar `ID_ENDERECO`, `NOME_UNIDADE` e `SENSORES` (`JSON.stringify(usuario.sensores || [])`) e remover a gravação de `AQUARIOS`.
- [ ] **Step 3:** No logout, a lista de chaves a remover passa a ser `['EMAIL_USUARIO', 'NOME_USUARIO', 'ID_USUARIO', 'ID_ENDERECO', 'NOME_UNIDADE', 'SENSORES']`.
- [ ] **Step 4:** Verificar no navegador (`http://localhost:3333/pagina-cadastro.html`):
  - escolher "Frigorífico Curitiba" → o select de unidades mostra "Unidade Centro" e "Unidade Industrial";
  - cadastrar com o código `XXXX` → aparece "Código de acesso inválido.";
  - cadastrar com `CT2026` → redireciona para o login;
  - entrar com a conta nova → no DevTools, Application > Session Storage mostra `ID_ENDERECO = 2`, `NOME_UNIDADE = Unidade Industrial` e `SENSORES` com 3 itens;
  - clicar em "Sair" → as seis chaves somem.

  Apagar o usuário de teste no fim.
- [ ] **Step 5:** Commit: `feat(front): cadastro com empresa, unidade e codigo de acesso`.

---

### Task 6: API do Arduino — classificação, registro de leitura com alertas e simulador (Parte 5, backend)

**Files:**
- Create:
  - `apiDataquino/src/classificacao.js`
  - `apiDataquino/src/leituras.js`
  - `apiDataquino/src/simulador.js`
  - `apiDataquino/test/classificacao.test.js`
  - `apiDataquino/test/leituras.test.js`
  - `apiDataquino/test/simulador.test.js`
- Modify: `apiDataquino/main.js` (o handler serial passa a usar `registrarLeitura(1, ppm)`; o simulador é iniciado fora de `serial()`)

**Interfaces:**
- Consumes (Task 1): `pool` de `src/banco.js`. O teste usa um pool falso com a mesma forma: `execute(sql, params) → Promise<[resultado]>`.
- Produces:
  - `classificacao.LIMITE_ALERTA = 1` e `classificacao.LIMITE_CRITICO = 20`.
  - `classificacao.classificar(ppm: number) → 'estavel' | 'alerta' | 'critico'`.
  - `classificacao.deveGerarAlerta(anterior, atual) → boolean`: verdadeiro só quando o nível sobe (`estavel < alerta < critico`).
  - `classificacao.rotulo(classe) → 'Alerta' | 'Alerta crítico'`: é o valor gravado em `Alerta.classificacao`.
  - `leituras.criarRegistrador(pool) → { registrarLeitura(idSensor: number, ppm: number): Promise<void> }`.
    - Guarda a última classificação de cada sensor num `Map`, começando em `'estavel'`.
    - **Nunca rejeita**: os erros vão para `console.error`.
  - `simulador.criarGeradorPpm(aleatorio = Math.random) → () => number`.
  - `simulador.iniciarSimulador(pool, registrarLeitura, intervaloMs = 2000) → Promise<void>`: busca `SELECT idSensor FROM Sensor WHERE idSensor <> 1`, cria um gerador por sensor e, a cada `intervaloMs`, chama `registrarLeitura(idSensor, gerador())` para cada um.

- [ ] **Step 1: Testes de classificação (devem falhar)**

```js
// test/classificacao.test.js
const test = require('node:test');
const assert = require('node:assert');
const { classificar, deveGerarAlerta, rotulo } = require('../src/classificacao');

test('classificar usa os limites 1 e 20 (inclusivos na faixa de baixo)', () => {
  assert.strictEqual(classificar(0), 'estavel');
  assert.strictEqual(classificar(1), 'estavel');
  assert.strictEqual(classificar(1.01), 'alerta');
  assert.strictEqual(classificar(20), 'alerta');
  assert.strictEqual(classificar(20.01), 'critico');
});
test('deveGerarAlerta só quando o nível sobe', () => {
  assert.strictEqual(deveGerarAlerta('estavel', 'alerta'), true);
  assert.strictEqual(deveGerarAlerta('estavel', 'critico'), true);
  assert.strictEqual(deveGerarAlerta('alerta', 'critico'), true);
  assert.strictEqual(deveGerarAlerta('alerta', 'alerta'), false);
  assert.strictEqual(deveGerarAlerta('critico', 'alerta'), false);
  assert.strictEqual(deveGerarAlerta('alerta', 'estavel'), false);
});
test('rotulo', () => {
  assert.strictEqual(rotulo('alerta'), 'Alerta');
  assert.strictEqual(rotulo('critico'), 'Alerta crítico');
});
```

- [ ] **Step 2: Testes do registrador (devem falhar).** O pool falso guarda cada `execute` e responde `[{ insertId: 42 }]` para INSERT e `[[{ evaporador: '3' }]]` para o `SELECT evaporador`.

```js
// test/leituras.test.js
const test = require('node:test');
const assert = require('node:assert');
const { criarRegistrador } = require('../src/leituras');

function poolFalso({ falhar = false } = {}) {
  const chamadas = [];
  return {
    chamadas,
    async execute(sql, params) {
      chamadas.push({ sql, params });
      if (falhar) throw new Error('ECONNREFUSED');
      if (/^\s*SELECT\s+evaporador/i.test(sql)) return [[{ evaporador: '3' }]];
      return [{ insertId: 42, affectedRows: 1 }];
    }
  };
}
const contar = (pool, re) => pool.chamadas.filter(c => re.test(c.sql)).length;

test('leitura estável só grava o dado', async () => {
  const pool = poolFalso();
  await criarRegistrador(pool).registrarLeitura(3, 0.5);
  assert.strictEqual(contar(pool, /INSERT INTO Dado_captado/i), 1);
  assert.strictEqual(contar(pool, /INSERT INTO Alerta/i), 0);
});
test('alerta só quando a classificação sobe', async () => {
  const pool = poolFalso();
  const { registrarLeitura } = criarRegistrador(pool);
  for (const ppm of [0.5, 4.52, 5, 6, 25, 3, 0.2, 2]) await registrarLeitura(3, ppm);
  assert.strictEqual(contar(pool, /INSERT INTO Alerta\b/i), 3); // 4.52, 25, 2
  assert.strictEqual(contar(pool, /INSERT INTO UsuarioAlerta/i), 3);
});
test('descrição e classificação do alerta', async () => {
  const pool = poolFalso();
  await criarRegistrador(pool).registrarLeitura(3, 4.52);
  const alerta = pool.chamadas.find(c => /INSERT INTO Alerta\b/i.test(c.sql));
  assert.deepStrictEqual(alerta.params, ['Alerta', 'Evaporador 3 · 4,52 ppm', 42, 3]);
});
test('banco fora do ar não derruba o processo', async () => {
  await assert.doesNotReject(criarRegistrador(poolFalso({ falhar: true })).registrarLeitura(1, 30));
});
```

- [ ] **Step 3: Testes do gerador (devem falhar)**

```js
// test/simulador.test.js
const test = require('node:test');
const assert = require('node:assert');
const { criarGeradorPpm } = require('../src/simulador');

const sequencia = (...valores) => () => (valores.length ? valores.shift() : 0.5);

test('sem vazamento, os valores ficam abaixo de 1', () => {
  const gerar = criarGeradorPpm(() => 0.5);
  for (let i = 0; i < 100; i++) { const v = gerar(); assert.ok(v >= 0 && v < 1, v); }
});
test('vazamento de alerta dura DURACAO_MIN leituras e fica entre 1 e 8', () => {
  // início (0.001 < 0.002), duração (0 → 15), não crítico (0.9), depois 0.5 para o resto
  const gerar = criarGeradorPpm(sequencia(0.001, 0, 0.9));
  const valores = Array.from({ length: 20 }, gerar);
  assert.ok(valores.slice(0, 15).every(v => v > 1 && v <= 8));
  assert.ok(valores.slice(15).every(v => v < 1));
});
test('vazamento crítico fica acima de 20 e até 30', () => {
  const gerar = criarGeradorPpm(sequencia(0.001, 0, 0.1));
  assert.ok(Array.from({ length: 15 }, gerar).every(v => v > 20 && v <= 30));
});
```

- [ ] **Step 4:** Run: `cd apiDataquino && npm test`. Expected: FAIL, com os três módulos não encontrados.
- [ ] **Step 5:** Implementar `src/classificacao.js` conforme a seção Interfaces.
- [ ] **Step 6:** Implementar `src/leituras.js`. Para cada leitura:
  1. `INSERT INTO Dado_captado (fkSensor, concentracaoAmonia) VALUES (?, ?)` e guardar o `insertId`.
  2. Se `deveGerarAlerta(anterior, atual)`:
     - `SELECT evaporador FROM Sensor WHERE idSensor = ?`;
     - `INSERT INTO Alerta (classificacao, descricao, fkDado, fkSensor) VALUES (?, ?, ?, ?)`, com a descrição `` `Evaporador ${evaporador} · ${ppm.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ppm` ``;
     - `INSERT INTO UsuarioAlerta (fkUsuario, fkAlerta) SELECT u.idUsuario, ? FROM Usuario u JOIN Sensor s ON s.fkEndereco = u.fkEndereco WHERE s.idSensor = ?`.
  3. Atualizar o `Map` com a classificação atual, inclusive quando ela desce.

  Tudo fica dentro de um `try/catch` que só registra o erro no log.
- [ ] **Step 7:** Implementar `src/simulador.js` com as constantes `CHANCE_VAZAMENTO = 0.002`, `DURACAO_MIN = 15`, `DURACAO_MAX = 60`, `CHANCE_CRITICO = 0.2`, `FAIXA_NORMAL = [0, 0.99]`, `FAIXA_ALERTA = [1.5, 8]` e `FAIXA_CRITICO = [21, 30]`. A ordem dos sorteios é fixa, porque os testes dependem dela:

```js
function proxima() {
  if (restantes === 0 && aleatorio() < CHANCE_VAZAMENTO) {
    restantes = DURACAO_MIN + Math.floor(aleatorio() * (DURACAO_MAX - DURACAO_MIN + 1));
    critico = aleatorio() < CHANCE_CRITICO;
  }
  const faixa = restantes > 0 ? (critico ? FAIXA_CRITICO : FAIXA_ALERTA) : FAIXA_NORMAL;
  if (restantes > 0) restantes--;
  return Math.round((faixa[0] + aleatorio() * (faixa[1] - faixa[0])) * 100) / 100;
}
```

  `iniciarSimulador` registra no log quantos sensores vai simular. Se o `SELECT` falhar, registra o erro e não inicia o intervalo.
- [ ] **Step 8:** Run: `npm test`. Expected: PASS em todos os testes (classificação, registrador e gerador).
- [ ] **Step 9:** Mudanças em `main.js`:
  - `const HABILITAR_SIMULADOR = true;`;
  - criar o registrador com `criarRegistrador(pool)`;
  - no handler serial, trocar o INSERT direto por `await registrarLeitura(1, sensorGas)` quando `HABILITAR_OPERACAO_INSERIR` estiver ligado (o `try/catch` da Task 1 sai, porque `registrarLeitura` já trata os erros);
  - no bloco principal, chamar `iniciarSimulador(pool, registrarLeitura)` **antes** do `try { await serial(...) }`, quando `HABILITAR_SIMULADOR` estiver ligado.
- [ ] **Step 10:** Verificar com o processo rodando, sem Arduino.
  Run: `cd apiDataquino && timeout 20 node main.js; $MYSQL -e "SELECT fkSensor, COUNT(*) FROM Dado_captado GROUP BY fkSensor;"`
  Expected:
  - o log mostra "Arduino não encontrado" e também "simulando 14 sensores" (ou mensagem equivalente);
  - o SQL mostra os sensores 2 a 15, cada um com cerca de 9 a 10 linhas, e nenhuma linha para o sensor 1.
- [ ] **Step 11:** Forçar um alerta. Para gerar um alerta na hora, rodar `node -e "const {pool}=require('./src/banco');const {criarRegistrador}=require('./src/leituras');const r=criarRegistrador(pool);(async()=>{await r.registrarLeitura(2,0.3);await r.registrarLeitura(2,5);await r.registrarLeitura(2,6);process.exit(0)})()"` e depois `$MYSQL -e "SELECT a.classificacao, a.descricao, ua.fkUsuario FROM Alerta a JOIN UsuarioAlerta ua ON ua.fkAlerta = a.idAlerta ORDER BY a.idAlerta DESC LIMIT 3;"`.
  Expected: uma única linha nova, `Alerta | Evaporador 2 · 5,00 ppm | 1` (o Carlos é o único usuário da unidade 1).
- [ ] **Step 12:** Commit: `feat(api-arduino): simulador e alertas gravados no banco`.

---

### Task 7: API do site — medidas por unidade e por sensor (Parte 3)

**Files:**
- Modify:
  - `web-data-viz/src/models/sensorModel.js` (adicionar status);
  - `web-data-viz/src/models/medidaModel.js` (generalizar);
  - `web-data-viz/src/routes/medidas.js` (substituir a rota `/evaporador-1`);
  - `web-data-viz/app.js` (montar `/sensores`).
- Create:
  - `web-data-viz/src/routes/sensores.js`
  - `web-data-viz/src/controllers/medidaController.js` (recriado, com as novas rotas)

**Interfaces:**
- Consumes (Task 4): `validacao.idValido` e `validacao.dataValida`.
- Produces:
  - `sensorModel.listarComStatus(idEndereco) → Promise<[{ idSensor, evaporador, ultimaPpm: number | null, ativo: 0 | 1 }]>`. O `ultimaPpm` vem de uma subconsulta `ORDER BY dataHora DESC, idDado DESC LIMIT 1`, e o `ativo` é a regra dos 10 s.
  - `sensorModel.buscarStatus(idSensor) → Promise<[{ idSensor, evaporador, ultimaPpm, ativo }]>`, com o mesmo SQL filtrado por sensor.
  - `medidaModel.buscarHorasSensor(idSensor, data) → [{ hora, pico, ultima }]`: é a consulta atual de `buscarLeiturasEvaporador1` com `fkSensor = ?`.
  - `medidaModel.buscarRecentesSensor(idSensor, data) → [{ id, horario, timestamp, ppm }]`: é a consulta atual de `buscarLeiturasRecentesEvaporador1` com `fkSensor = ?`.
  - `medidaModel.buscarHorasEndereco(idEndereco, data) → [{ idSensor, hora, pico, ultima }]`: a mesma lógica de horas, agrupada por `fkSensor` e `HOUR(dataHora)`, só para os sensores do endereço.
  - Rota `GET /sensores/endereco/:idEndereco` → `listarComStatus`, com `ativo` como booleano.
  - Rota `GET /medidas/sensor/:idSensor/:data[?tempoReal=1]` → `{ horas, recentes, atual, ativo }`:
    - `recentes` é `[]` sem `tempoReal=1`, e em ordem cronológica com ele;
    - `ativo` e `atual` são o status **ao vivo**, com `atual = ativo ? ultimaPpm : null`.
  - Rota `GET /medidas/endereco/:idEndereco/:data` → `[{ idSensor, evaporador, horas: [{ hora, pico, ultima }], atual, ativo }]`, um item por sensor da unidade, inclusive os que não têm nenhuma leitura (com `horas: []`).
  - Todas essas rotas respondem 400 para id ou data inválidos e mandam o cabeçalho `Cache-Control: no-store`.
  - A rota `/medidas/evaporador-1/:data` e as funções `*Evaporador1` são removidas.

- [ ] **Step 1:** Implementar os models, o controller e as rotas conforme a seção Interfaces.
- [ ] **Step 2:** Verificar com o simulador rodando (Task 6) e o site rodando.
  Run: `curl -s localhost:3333/sensores/endereco/1`
  Expected: 6 itens; o sensor 1 com `"ativo":false` e os sensores 2–6 com `"ativo":true` e `ultimaPpm` numérico.
- [ ] **Step 3:** Run: `curl -s "localhost:3333/medidas/sensor/3/$(date +%F)?tempoReal=1"`
  Expected: `horas` com pelo menos 1 item, `recentes` com até 60 itens em ordem cronológica, `ativo: true` e `atual` numérico.
- [ ] **Step 4:** Run: `curl -s localhost:3333/medidas/endereco/2/$(date +%F)`
  Expected: 3 itens (sensores 7, 8 e 9). Depois, `curl -s -o /dev/null -w '%{http_code}' localhost:3333/medidas/sensor/abc/2026-02-30` deve dar `400`.
- [ ] **Step 5:** Commit: `feat(api): medidas por unidade e por sensor`.

---

### Task 8: Dashboard diário e página do evaporador com dados do banco (Parte 4)

**Files:**
- Modify:
  - `web-data-viz/public/js/dados-evaporadores.js`
  - `web-data-viz/public/dashboard/dashboard.html:53,65,105,161-307`
  - `web-data-viz/public/dashboard/evaporador.html:225-246,513-520`
  - `web-data-viz/public/js/relatorio_vazamentos.js:18-53,100-117` (só para remover a dependência de `obterLeituras`)

**Interfaces:**
- Consumes:
  - da Task 5: `sessionStorage.SENSORES`, `ID_ENDERECO` e `NOME_UNIDADE`;
  - da Task 7: as rotas `/medidas/endereco/...` e `/medidas/sensor/...`.
- Produces (`window.DadosEvaporadores`):
  - `evaporadores`: montado a partir de `SENSORES`, com cada item no formato `{ id: idSensor, nome: 'Evaporador ' + evaporador, sensor: 'Sensor ' + idSensor }`. É lista vazia se `SENSORES` não existir.
  - `acompanharEndereco(idEndereco, data, renderizar)`: chama `renderizar([{ idSensor, leituras: number[24], picos: number[24], atual, ativo }])` e repete a cada 2 s enquanto `data` for hoje.
  - `acompanharSensor(idSensor, data, renderizar, tempoReal)`: chama `renderizar({ leituras, picos, recentes, ativo, atual })` e repete a cada 2 s enquanto `data` for hoje.
  - Nos dois casos, quando `data` não é hoje: `ativo` = existe alguma leitura no dia e `atual` = última hora com leitura. É a regra atual de `acompanharEvaporador1`, só que mudada de lugar.
  - `obterResumo(evaporador, dataISO, capturas)`: `capturas` passa a ser obrigatório, e a condição de inativo passa a ser `capturas.ativo === false || atual === null` para todos os sensores.
  - Saem: `gerarPpmSimulado`, `atualizarSimulacoes`, `acompanharSimulacao`, `acompanharEvaporador1`, `obterLeituras`, `obterEstadoDoDia`, o campo `leiturasHoje` e qualquer referência a `localhost:3300`.

- [ ] **Step 1:** Reescrever `dados-evaporadores.js` conforme a seção Interfaces.
  - Em `obterEstado`, os limites passam a ser `valor <= 1` (estável) e `valor <= 20` (alerta).
  - Em `evaporador.html`, a função `pointBorderColor` passa a usar `valor > 20` (crítico) e `valor > 1` (alerta).
  - Os formatadores, `mesAtual` e as funções de data não mudam.
- [ ] **Step 2:** Mudanças em `dashboard.html`:
  - o `<p>Sala de carnes bovinas</p>` vira `<p id="nomeUnidade"></p>`, preenchido com `NOME_UNIDADE`;
  - os textos fixos `6/6` viram `–`;
  - `renderizar(capturasPorSensor)` cruza cada evaporador com o seu item pelo `idSensor` (sensor sem item → `{ leituras: Array(24).fill(null), picos: Array(24).fill(null), atual: null, ativo: false }`);
  - a inicialização passa a ser `DadosEvaporadores.acompanharEndereco(sessionStorage.ID_ENDERECO, hoje, renderizar)`.
- [ ] **Step 3:** Mudanças em `evaporador.html`:
  - o `Number(parametros.get('id')) || 1` passa a cair em `DadosEvaporadores.evaporadores[0]` quando o id não pertencer à unidade;
  - a cadeia `if (evaporador.id === 1) ... else if ...` vira uma única chamada: `DadosEvaporadores.acompanharSensor(evaporador.id, hoje, renderizar, tempoReal)`.
- [ ] **Step 4:** Em `relatorio_vazamentos.js`, remover `criarVazamentosDoDia` e o bloco `if (global.DadosEvaporadores) {...}` de `criarMes`. O mês volta a usar só o gerador antigo até a Task 11.
- [ ] **Step 5:** Verificar no navegador, com o simulador e o site rodando.
  - Login como Carlos → `dashboard.html`:
    - "Unidade Zona Leste" no cabeçalho;
    - 6 cards, com o Evaporador 1 "Inativo" e os outros com ppm mudando a cada 2 s;
    - "5/6" ativos.
  - Clicar no Evaporador 3 → o gráfico e a lista "Leituras em tempo real" atualizam, e o seletor lista só os 6 sensores da unidade.
  - Sair e entrar como João → 3 cards, "Unidade Industrial".
  - Parar a API do Arduino → em até 10 s, todos os cards ficam "Inativo", sem erro no console.
- [ ] **Step 6:** Commit: `feat(front): dashboard e evaporador com dados do banco`.

---

### Task 9: Alertas no site (Parte 5, front e API)

**Files:**
- Create:
  - `web-data-viz/src/models/alertaModel.js`
  - `web-data-viz/src/controllers/alertaController.js`
  - `web-data-viz/src/routes/alertas.js`
- Modify:
  - `web-data-viz/app.js` (montar `/alertas`);
  - `web-data-viz/public/dashboard/dashboard.html` (nova seção depois de `.evaporadores-section`, mais o script);
  - `web-data-viz/public/css/dashboards.css` (estilo da seção).

**Interfaces:**
- Consumes:
  - da Task 6: as linhas em `Alerta` e `UsuarioAlerta`;
  - da Task 4: `validacao.idValido`.
- Produces:
  - `alertaModel.listarPorUsuario(idUsuario) → [{ idAlerta, classificacao, descricao, dataHora, statusLeitura, evaporador }]`, ordenado por `a.dataHora DESC, a.idAlerta DESC`, com limite de 50.
  - `alertaModel.marcarVisualizado(idAlerta, idUsuario) → { affectedRows }`: faz `statusLeitura = 'Visualizado'` e `dataVisualizacao = NOW()`.
  - Rota `GET /alertas/usuario/:idUsuario` → 200 com a lista.
  - Rota `PUT /alertas/:idAlerta/usuario/:idUsuario/visualizar` → 204, ou 404 se `affectedRows` for 0.

- [ ] **Step 1:** Implementar o model, o controller e as rotas.
- [ ] **Step 2:** Mudanças em `dashboard.html`:
  - adicionar `<section class="alertas-section" aria-labelledby="tituloAlertas"><h2 id="tituloAlertas">Alertas</h2><ul id="listaAlertas"></ul></section>`;
  - mostrar só os itens com `statusLeitura === 'Não visualizado'`. Cada item tem: horário (`dd/mm HH:MM:SS`), a `descricao`, um selo com a classificação (classe `sensor-badge critical` para "Alerta crítico" e `sensor-badge attention` para "Alerta") e o botão "Marcar como visto", que faz o PUT e recarrega a lista;
  - sem itens, mostrar `"Nenhum alerta pendente."`;
  - atualizar a lista a cada 5 s;
  - montar os elementos com `textContent`, como o resto da página faz, e não com `innerHTML`.
- [ ] **Step 3:** Verificar com o simulador rodando:
  - forçar um alerta como no Step 11 da Task 6 (sensor 2);
  - em até 5 s, o alerta "Evaporador 2 · 5,00 ppm" aparece no dashboard do Carlos;
  - clicar em "Marcar como visto" → o alerta some, e `$MYSQL -e "SELECT statusLeitura, dataVisualizacao FROM UsuarioAlerta ORDER BY fkAlerta DESC LIMIT 1"` mostra `Visualizado` e a data;
  - o João não vê esse alerta.
- [ ] **Step 4:** Commit: `feat: alertas por usuario no dashboard`.

---

### Task 10: API de relatórios de vazamento (Parte 6, backend)

**Files:**
- Create:
  - `web-data-viz/src/utils/vazamentos.js`
  - `web-data-viz/test/vazamentos.test.js`
  - `web-data-viz/src/models/relatorioModel.js`
  - `web-data-viz/src/controllers/relatorioController.js`
  - `web-data-viz/src/routes/relatorios.js`
- Modify: `web-data-viz/app.js` (montar `/relatorios`)

**Interfaces:**
- Consumes (Task 4): `validacao.idValido`, `dataValida` e `mesValido`.
- Produces:
  - `relatorioModel.buscarMinutosComVazamento(idEndereco, inicio: 'AAAA-MM-DD', fimExclusivo: 'AAAA-MM-DD') → [{ idSensor, evaporador, minuto: 'AAAA-MM-DD HH:MM' }]`:

```sql
SELECT s.idSensor, s.evaporador, DATE_FORMAT(d.dataHora, '%Y-%m-%d %H:%i') AS minuto
FROM Dado_captado d JOIN Sensor s ON s.idSensor = d.fkSensor
WHERE s.fkEndereco = ? AND d.dataHora >= ? AND d.dataHora < ?
GROUP BY s.idSensor, s.evaporador, minuto
HAVING MAX(d.concentracaoAmonia) > 1
ORDER BY s.idSensor, minuto
```

  - `vazamentos.agruparVazamentos(minutos) → [{ sensor: 'Sensor N', evaporador: 'Evaporador X', inicio: 'HH:MM', fim: 'HH:MM', duracaoMinutos }]`:
    - junta minutos consecutivos do mesmo sensor;
    - `fim` é o último minuto mais 1, e `'00:00 (+1 dia)'` quando o último minuto é 23:59;
    - o resultado sai ordenado por `inicio` e depois por `sensor`.
  - `vazamentos.montarMes(minutos, ano, mes) → [{ dia, dataISO, duracaoTotalMinutos, quantidadeVazamentos }]`, com um item para cada dia do mês.
  - `vazamentos.montarDia(minutos, dataISO) → { dataISO, duracaoTotalMinutos, vazamentos }`.
  - Rota `GET /relatorios/endereco/:idEndereco/mes/:mes` → `montarMes`.
  - Rota `GET /relatorios/endereco/:idEndereco/dia/:data` → `montarDia`.
  - As duas rotas respondem 400 para parâmetros inválidos.

- [ ] **Step 1: Testes (devem falhar)** em `test/vazamentos.test.js`:

```js
const test = require('node:test');
const assert = require('node:assert');
const { agruparVazamentos, montarMes, montarDia } = require('../src/utils/vazamentos');
const m = (idSensor, minuto) => ({ idSensor, evaporador: String(idSensor), minuto });

test('lista vazia', () => assert.deepStrictEqual(agruparVazamentos([]), []));
test('minutos seguidos viram um vazamento', () => {
  assert.deepStrictEqual(agruparVazamentos([m(3, '2026-12-03 10:00'), m(3, '2026-12-03 10:01'), m(3, '2026-12-03 10:02')]),
    [{ sensor: 'Sensor 3', evaporador: 'Evaporador 3', inicio: '10:00', fim: '10:03', duracaoMinutos: 3 }]);
});
test('intervalo de um minuto separa vazamentos', () => {
  assert.strictEqual(agruparVazamentos([m(3, '2026-12-03 10:00'), m(3, '2026-12-03 10:02')]).length, 2);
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
  assert.strictEqual(dia.duracaoTotalMinutos, 1);
  assert.strictEqual(dia.vazamentos.length, 1);
});
```

- [ ] **Step 2:** Run: `cd web-data-viz && npm test`. Expected: FAIL com `Cannot find module '../src/utils/vazamentos'`.
- [ ] **Step 3:** Implementar `src/utils/vazamentos.js`.
- [ ] **Step 4:** Run: `npm test`. Expected: PASS (os testes de validação e de vazamentos).
- [ ] **Step 5:** Implementar o model, o controller e as rotas.
  - Mês: `inicio = AAAA-MM-01` e `fimExclusivo` = primeiro dia do mês seguinte.
  - Dia: `fimExclusivo` = o dia seguinte.
- [ ] **Step 6:** Verificar, depois de forçar um vazamento (Task 6, Step 11, com leituras acima de 1 ppm, ou deixando o simulador rodar alguns minutos).
  Run: `curl -s localhost:3333/relatorios/endereco/1/mes/$(date +%Y-%m)` e `curl -s localhost:3333/relatorios/endereco/1/dia/$(date +%F)`
  Expected:
  - o mês tem 28 a 31 itens, e o dia de hoje tem `quantidadeVazamentos ≥ 1`;
  - o dia lista os vazamentos com `inicio` e `fim`;
  - `.../mes/2026-13` responde 400.
- [ ] **Step 7:** Commit: `feat(api): relatorios de vazamento a partir do banco`.

---

### Task 11: Relatórios no front com dados do banco (Parte 6, front)

**Files:**
- Modify:
  - `web-data-viz/public/js/relatorio_vazamentos.js` (o arquivo inteiro)
  - `web-data-viz/public/js/dashboard-mensal.js:40-50,82-87,126-131,184-196`
  - `web-data-viz/public/dashboard/relatorio_vazamento.html:421-536`

**Interfaces:**
- Consumes:
  - da Task 10: as rotas `/relatorios/...`;
  - da Task 5: `sessionStorage.ID_ENDERECO` e `NOME_UNIDADE`.
- Produces (`window.RelatoriosVazamentos`):
  - `criarMes(ano, mes) → Promise<[{ dia, dataISO, duracaoTotalMinutos, quantidadeVazamentos }]>`.
  - `obterDia(dataISO) → Promise<{ dataISO, duracaoTotalMinutos, vazamentos: [{ sensor, evaporador, sala, inicio, fim, duracaoMinutos }] } | null>`:
    - devolve `null` para data inválida ou erro de HTTP;
    - preenche `sala` com `NOME_UNIDADE`.
  - `formatarDuracao`: não muda.
  - Sai: o gerador baseado em "semente".

- [ ] **Step 1:** Reescrever `relatorio_vazamentos.js` conforme a seção Interfaces.
- [ ] **Step 2:** Mudanças em `dashboard-mensal.js`:
  - `atualizarGrafico` vira `async` e espera `criarMes`;
  - **Review Focus 5:** guardar o mês pedido e, quando a resposta chegar, só aplicar se `seletorMes.value` ainda for esse mês;
  - trocar `registro.vazamentos.length` por `registro.quantidadeVazamentos` nos quatro usos (filtro do resumo, `coresBarras`, `coresHover` e tooltip);
  - se der erro, mostrar o estado vazio e registrar no `console.error`.
- [ ] **Step 3:** Mudanças em `relatorio_vazamento.html`:
  - o script vira `(async function () { var relatorio = await RelatoriosVazamentos.obterDia(dataISO); ... })();`;
  - o título de cada ocorrência passa a ser `vazamento.evaporador + ' · ' + vazamento.sensor`.
- [ ] **Step 4:** Verificar no navegador, logado como Carlos:
  - o relatório mensal mostra barras só nos dias com vazamento gravado;
  - clicar no dia de hoje → `relatorio_vazamento.html` lista as ocorrências, com "Unidade Zona Leste" como local;
  - clicar várias vezes seguidas em "mês anterior"/"próximo" → o gráfico termina no mês que aparece no seletor;
  - um mês sem dados mostra o estado vazio.
- [ ] **Step 5:** Commit: `feat(front): relatorios mensais e diarios com dados do banco`.

---

### Task 12: README (Parte 7)

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** Atualizar o README:
  - **componentes**: caminhos reais (`web-data-viz/`, `apiDataquino/main.js`, `Banco-de-Dados/tabelas_v2.sql`, `arduíno/codigo.c`);
  - **como executar**:
    1. rodar `tabelas_v2.sql`, com o aviso de que ele apaga o banco `amonia_sense`;
    2. `npm start` em `apiDataquino` (leitura serial + simulador);
    3. `npm start` em `web-data-viz` (`http://localhost:3333`);
  - **contas e códigos de teste**: a tabela com as 4 unidades e seus códigos, mais os logins do Carlos e do João;
  - **o que muda**: login e cadastro passam a funcionar de verdade, sem o aviso de "demonstrativos"; o sensor 1 é o Arduino e os outros são simulados; limites 1 e 20 ppm;
  - **testes**: `npm test` nas duas pastas.

  Tirar do README a afirmação de que não existe sketch do Arduino e a referência a `banco-de-dados/tabelas.sql`.
- [ ] **Step 2:** Run: `grep -nE "tabelas\.sql|dat-acqu-ino|projeto/web|não há atualmente um sketch" README.md`. Expected: nenhuma linha.
- [ ] **Step 3:** Commit: `docs: README atualizado com unidades, simulador e execucao`.
