# Um alerta por vazamento — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cada vazamento vira um único alerta com PPM inicial e PPM pico; o pico é atualizado a cada leitura maior e o alerta sobe de "Alerta" para "Alerta Crítico" (voltando aos pendentes de todos) quando o pico chega a 20 ppm.

**Architecture:** o estado do vazamento fica no banco (`Alerta.dataHoraFim IS NULL` = aberto). A API de captura separa a regra (`leituras.js`) do SQL (`repositorioAlertas.js`), para a regra ser testada com um repositório em memória. A API do site e o front só leem `vw_alertas_sensor`.

**Tech Stack:** Node.js (`node:test`), mysql2, MySQL 8, HTML/JS puro no front.

**Spec:** `docs/superpowers/specs/2026-12-04-alertas-por-vazamento-design.md`

## Global Constraints

- Limites: estável < 10 ppm; alerta de 10 a < 20 ppm; crítico a partir de 20 ppm (`LIMITE_ALERTA = 10`, `LIMITE_CRITICO = 20` em `apiDataquino/src/classificacao.js`).
- Rótulos gravados em `Alerta.classificacao`: `'Alerta'` e `'Alerta Crítico'` (CHECK da tabela).
- O alerta fecha após `LEITURAS_PARA_BAIXAR = 5` leituras seguidas abaixo de 10 ppm.
- O nível nunca desce dentro de um alerta aberto.
- Nunca rodar `git commit`: a equipe faz os commits. As etapas "Commit" deste plano viram "deixar as mudanças para a equipe".
- Textos da interface em português do Brasil; PPM com 2 casas e vírgula (`toLocaleString('pt-BR')`).

## Review Focus

1. **API reiniciada com alerta aberto**: o próximo pico atualiza o mesmo alerta, sem abrir outro → teste na Tarefa 2 (dois registradores sobre o mesmo repositório em memória).
2. **Duas leituras do mesmo sensor quase simultâneas** (simulador não espera a anterior): um único alerta aberto → teste na Tarefa 2 (duas chamadas sem `await` entre elas, repositório com atraso).
3. **Oscilação em volta de 10 ppm** (9,98 → 10,03 → 9,97…): um único alerta, sem fechar no meio → teste na Tarefa 2.
4. **Escalada de quem já marcou como visto**: o alerta volta aos pendentes, e quem ainda o tinha pendente não gera erro de chave duplicada → teste do SQL `ON DUPLICATE KEY UPDATE` na Tarefa 2 e conferência no MySQL na Tarefa 5.
5. **Vazamento que atravessa a meia-noite**: aparece em "Alertas do dia" dos dois dias → teste do `WHERE` na Tarefa 3 e conferência no MySQL na Tarefa 5.

---

### Task 1: Banco — colunas do vazamento e view de alertas

**Files:**
- Modify: `Banco-de-Dados/tabelas_v2.sql` (tabela `Alerta` e `vw_alertas_sensor`)

**Interfaces:**
- Produces: `Alerta(idAlerta, classificacao, dataHora, fkDado, fkSensor, fkDadoPico, dataHoraFim)`; `vw_alertas_sensor(idAlerta, classificacao, dataHora, dataHoraFim, idSensor, evaporador, idEndereco, ppmInicial, ppmPico, dataHoraPico)`.

- [ ] **Passo 1: tabela `Alerta`**: adicionar `fkDadoPico INT NOT NULL`, `dataHoraFim DATETIME NULL`, `CONSTRAINT fkDadoPicoAlerta FOREIGN KEY (fkDadoPico, fkSensor) REFERENCES Dado_captado(idDado, fkSensor)` e `INDEX idxAlertaAberto (fkSensor, dataHoraFim)`. Comentário: `fkDado` = leitura inicial, `fkDadoPico` = leitura do pico, `dataHoraFim NULL` = vazamento em andamento.
- [ ] **Passo 2: `vw_alertas_sensor`**: juntar `Dado_captado` duas vezes (`di` pela leitura inicial, `dp` pelo pico, ambas também por `fkSensor`) e `Sensor`; colunas exatamente as do Produces (`ppmInicial = di.concentracaoAmonia`, `ppmPico = dp.concentracaoAmonia`, `dataHoraPico = dp.dataHora`, `idSensor = a.fkSensor`). Atualizar o comentário dos KPIs.
- [ ] **Passo 3: verificação** fica na Tarefa 5 (MySQL). Aqui: `grep -n "fkDadoPico\|dataHoraFim\|ppmPico" Banco-de-Dados/tabelas_v2.sql` mostra a tabela e a view.

### Task 2: API de captura — alerta por vazamento

**Files:**
- Create: `apiDataquino/src/repositorioAlertas.js`
- Modify: `apiDataquino/src/leituras.js` (reescrever `criarRegistrador`; manter `LEITURAS_PARA_BAIXAR`)
- Create: `apiDataquino/test/repositorioAlertas.test.js`
- Modify: `apiDataquino/test/leituras.test.js` (trocar os testes de nível em memória pelos novos)
- Modify: `README.md` (linha "Alertas:" em Funcionalidades)

**Interfaces:**
- Consumes: Tarefa 1 (colunas de `Alerta`); `classificar`, `rotulo`, `LIMITE_ALERTA` de `classificacao.js`.
- Produces: `criarRepositorio(pool)` → objeto com:
  - `inserirLeitura(idSensor, ppm) → Promise<number>` (idDado)
  - `buscarAlertaAberto(idSensor) → Promise<{ idAlerta, classificacao, ppmPico: number } | null>`
  - `abrirAlerta(idSensor, idDado, classificacao) → Promise<number>` (idAlerta; inicial = pico = idDado)
  - `atualizarPico(idAlerta, idDado, classificacao) → Promise<void>`
  - `entregarAosUsuarios(idAlerta, idSensor) → Promise<void>`
  - `ultimasLeituras(idSensor, quantidade) → Promise<number[]>` (mais recente primeiro)
  - `fecharAlerta(idAlerta, idDado) → Promise<void>` (`dataHoraFim` = `dataHora` da leitura `idDado`)
- Produces: `criarRegistrador(pool, repositorio = criarRepositorio(pool))` → `{ registrarLeitura(idSensor, ppm) → Promise<void> }` (assinatura usada por `main.js` não muda).

- [ ] **Passo 1: testes da regra** em `leituras.test.js`, com um `repositorioFalso()` em memória (guarda leituras por sensor, alertas com `{ idAlerta, idSensor, classificacao, fkDado, fkDadoPico, ppmPico, fechado }` e um registro de `entregas`; opção `atraso` em ms para cada método). Testes e asserções:
  - `leitura estável sem alerta aberto só grava o dado` → 0 alertas, 0 entregas.
  - `primeira leitura a partir de 10 abre o alerta com inicial = pico` → após `[5, 12.4]`: 1 alerta `'Alerta'`, `fkDado === fkDadoPico` (id da leitura de 12.4), 1 entrega.
  - `leitura maior atualiza o pico sem abrir outro alerta` → `[12.4, 15, 13]`: 1 alerta, `ppmPico === 15`, 1 entrega.
  - `pico chegando a 20 vira crítico e entrega de novo` → `[15, 21]`: 1 alerta `'Alerta Crítico'`, `ppmPico === 21`, 2 entregas.
  - `pico que sobe sem cruzar 20 não entrega de novo` → `[11, 18]`: 1 entrega.
  - `leitura de 20 já abre como crítico` → `[20]`: `'Alerta Crítico'`.
  - `crítico não volta a alerta` → `[25, 12, 13]`: classificação continua `'Alerta Crítico'`, `ppmPico === 25`.
  - `fecha após LEITURAS_PARA_BAIXAR leituras abaixo de 10` → `[15, 3, 3, 3, 3]` aberto; mais um `3` → fechado; depois `[12]` → 2 alertas, 2 entregas.
  - `oscilação em volta de 10 não fecha nem abre outro` → `[10.03, 9.98, 10.05, 9.97, 10.02, 9.99, 10.04]`: 1 alerta, aberto.
  - `API reiniciada continua o alerta aberto` → registrador A grava `[12]`, registrador B (mesmo repositório) grava `[16]`: 1 alerta, `ppmPico === 16`.
  - `leituras simultâneas do mesmo sensor abrem um só alerta` → `repositorioFalso({ atraso: 5 })`, `Promise.all([registrarLeitura(1, 12), registrarLeitura(1, 14)])`: 1 alerta, `ppmPico === 14`.
  - Manter `banco fora do ar não derruba o processo` (repositório que rejeita).
- [ ] **Passo 2: testes do SQL** em `repositorioAlertas.test.js`, com o `poolFalso` (captura `sql` e `params`; `execute` devolve `[{ insertId: 42 }]` ou linhas configuráveis):
  - `buscarAlertaAberto` filtra `fkSensor = ?` e `dataHoraFim IS NULL`, junta o pico por `fkDadoPico`, e converte `ppmPico` `'15.20'` → `15.2`; devolve `null` sem linhas.
  - `abrirAlerta(3, 42, 'Alerta')` → `INSERT INTO Alerta (classificacao, fkDado, fkDadoPico, fkSensor)` com `['Alerta', 42, 42, 3]`.
  - `atualizarPico(7, 50, 'Alerta Crítico')` → `UPDATE Alerta SET fkDadoPico = ?, classificacao = ?` com `[50, 'Alerta Crítico', 7]`.
  - `entregarAosUsuarios(7, 3)` → `INSERT INTO UsuarioAlerta`, `s.fkEndereco = u.fkEndereco`, `ON DUPLICATE KEY UPDATE dataEnvio = CURRENT_TIMESTAMP`, params `[7, 3]`.
  - `ultimasLeituras(3, 5)` → `ORDER BY dataHora DESC, idDado DESC LIMIT 5`, params `[3]`, converte para números.
  - `fecharAlerta(7, 50)` → atribui `dataHoraFim` a partir da `dataHora` da leitura 50, params `[50, 7]`.
- [ ] **Passo 3: rodar** `cd apiDataquino && node --test` → os testes novos falham.
- [ ] **Passo 4: implementar `repositorioAlertas.js`** com as assinaturas do Produces. `LIMIT` com o número embutido na string (prepared statement do mysql2 não aceita `LIMIT ?` de forma confiável).
- [ ] **Passo 5: implementar `registrarLeitura`** em `leituras.js`:
  1. encadear as chamadas do mesmo sensor numa fila (`Map` idSensor → última promessa) para processar uma leitura de cada vez;
  2. gravar a leitura e buscar o alerta aberto;
  3. leitura ≥ `LIMITE_ALERTA`: sem alerta aberto → `abrirAlerta(rotulo(classificar(ppm)))` + `entregarAosUsuarios`; com alerta aberto e `ppm > ppmPico` → `atualizarPico` com `rotulo(classificar(ppm))`, e `entregarAosUsuarios` só se a classificação mudou;
  4. leitura < `LIMITE_ALERTA` com alerta aberto → se `ultimasLeituras(idSensor, LEITURAS_PARA_BAIXAR)` tem `LEITURAS_PARA_BAIXAR` valores e todos < `LIMITE_ALERTA`, `fecharAlerta`;
  5. erros continuam capturados e só registrados no console. `deveGerarAlerta` deixa de ser usado; remover de `classificacao.js` e do seu teste.
- [ ] **Passo 6: README**: a linha "Alertas" passa a dizer que cada vazamento gera um alerta com PPM inicial e pico, que sobe para crítico (e volta aos pendentes) quando o pico chega a 20 ppm.
- [ ] **Passo 7: rodar** `cd apiDataquino && node --test` → todos passam.
- [ ] **Passo 8:** deixar as mudanças para a equipe (sem commit).

### Task 3: API do site — campos novos dos alertas

**Files:**
- Modify: `web-data-viz/src/models/alertaModel.js` (`listarPorUsuario`, `listarPorSensorDia`)
- Modify: `web-data-viz/src/controllers/alertaController.js` (`listarPorUsuario`, `descreverAlerta`)
- Modify: `web-data-viz/src/controllers/medidaController.js` (mapeamento de `alertas`)
- Modify: `web-data-viz/test/viewsKpis.test.js`, `web-data-viz/test/alertas.test.js`, `web-data-viz/test/medidas.test.js`

**Interfaces:**
- Consumes: `vw_alertas_sensor` da Tarefa 1.
- Produces: `GET /alertas/usuario/:id` → `[{ idAlerta, classificacao, dataHora, dataHoraFim, dataEnvio, evaporador, ppmInicial: number, ppmPico: number, emAndamento: boolean, descricao }]`.
- Produces: `GET /medidas/sensor/:id/:data` → `alertas: [{ idAlerta, classificacao, inicio: 'HH:MM:SS', fim: 'HH:MM:SS' | null, ppmInicial: number, ppmPico: number }]`.

- [ ] **Passo 1: testes**
  - `viewsKpis`: `listarPorUsuario(7)` seleciona `a.ppmInicial, a.ppmPico`, `a.dataHoraFim`, `ua.dataEnvio`, e ordena `ORDER BY ua.dataEnvio DESC`; params `[7]`.
  - `viewsKpis`: `listarPorSensorDia(3, '2026-12-03')` usa `WHERE idSensor = ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY) AND (dataHoraFim IS NULL OR dataHoraFim >= ?)`, devolve `inicio` e `fim` com `DATE_FORMAT(..., '%H:%i:%s')`, params `[3, '2026-12-03', '2026-12-03']`.
  - `alertas.test`: modelo devolve `{ idAlerta: 5, classificacao: 'Alerta Crítico', dataHora, dataHoraFim: null, dataEnvio, evaporador: '3', ppmInicial: '10.40', ppmPico: '23.10' }` → resposta com `ppmInicial: 10.4`, `ppmPico: 23.1`, `emAndamento: true`, `descricao: 'Evaporador 3 · inicial 10,40 ppm · pico 23,10 ppm · em andamento'`; com `dataHoraFim` preenchida → `emAndamento: false` e descrição sem `' · em andamento'`.
  - `medidas.test`: alertas do modelo com `ppmInicial: '10.40'`, `ppmPico: '23.10'`, `inicio`, `fim: null` → números na resposta.
- [ ] **Passo 2: rodar** `cd web-data-viz && npm test` → falham.
- [ ] **Passo 3: implementar** os models, `descreverAlerta(evaporador, ppmInicial, ppmPico, emAndamento)` e os mapeamentos.
- [ ] **Passo 4: rodar** `npm test` → todos passam.
- [ ] **Passo 5:** deixar as mudanças para a equipe (sem commit).

### Task 4: Front — inicial e pico nos alertas do evaporador

**Files:**
- Modify: `web-data-viz/public/js/dados-evaporadores.js` (`obterResumo`, mapeamento dos alertas)
- Modify: `web-data-viz/public/dashboard/evaporador.html` (`renderizarEventos`)
- Modify: `web-data-viz/test/dadosEvaporadores.test.js`

**Interfaces:**
- Consumes: `alertas` de `/medidas/sensor` (Tarefa 3).
- Produces: `resumo.alertas: [{ inicio, fim, ppmInicial, ppmPico, chave: 'attention' | 'critical', rotulo: 'Alerta' | 'Alerta crítico' }]`.

- [ ] **Passo 1: teste** `alertas do dia vêm da API...` passa a enviar `{ classificacao: 'Alerta Crítico', inicio: '14:32:10', fim: '14:35:40', ppmInicial: 10.4, ppmPico: 23.1 }` e esperar `{ inicio: '14:32:10', fim: '14:35:40', ppmInicial: 10.4, ppmPico: 23.1, chave: 'critical', rotulo: 'Alerta crítico' }`; outro item com `fim: null` mantém `fim: null`.
- [ ] **Passo 2: rodar** `npm test` → falha.
- [ ] **Passo 3: implementar** o mapeamento e `renderizarEventos`, conforme o esboço do spec: título = rótulo; linha de baixo = `inicio(HH:MM) – fim(HH:MM)` ou `inicio(HH:MM) – em andamento`, seguido de ` · inicial X ppm`; valor à direita = `pico Y ppm`. A lista de pendentes da dashboard não muda (usa `descricao` da API).
- [ ] **Passo 4: rodar** `npm test` → todos passam.
- [ ] **Passo 5:** deixar as mudanças para a equipe (sem commit).

### Task 5: Conferência no MySQL

**Files:**
- Modify: `C:\Users\aleso\AppData\Local\Temp\claude\s\782878603436\scratchpad\verificar_views.js` (fora do repositório)

- [ ] **Passo 1:** trocar os `INSERT INTO Alerta` do script pelas colunas novas e acrescentar um bloco que usa o `criarRegistrador` real com um pool mysql2 do banco temporário: sensor 1 recebe `[12, 15, 21, 3, 3, 3, 3, 3]` e depois `[11]`; imprimir `vw_alertas_sensor` (esperado: alerta 1 `'Alerta Crítico'`, inicial 12, pico 21, fechado; alerta 2 `'Alerta'`, inicial 11, aberto) e `UsuarioAlerta` dos usuários 1 e 3 (unidade 1) sem erro de chave duplicada.
- [ ] **Passo 2:** um alerta com `dataHora` em `2026-12-01 23:58` e `dataHoraFim` em `2026-12-02 00:03` aparece em `listarPorSensorDia` dos dias 1 e 2.
- [ ] **Passo 3: rodar** o script contra o MySQL da equipe (porta do `.env.dev`). Se o banco não estiver acessível, entregar o comando para a equipe rodar e dizer que a conferência ficou pendente.
