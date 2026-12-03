# Atualização do banco, da API e do dashboard — AmoniaSense

Data: 2026-12-03

## Intenção

O site institucional promete instalação de sensores, alertas instantâneos, relatórios para auditoria, métricas históricas e monitoramento em tempo real (leitura a cada 2 s, limite de 20 ppm pela NR-15). Hoje só o Evaporador 1 (sensor físico) usa dados reais; os outros evaporadores, os alertas e os relatórios são gerados no navegador. O objetivo é que **tudo o que o dashboard mostra venha do banco**, e que cada usuário enxergue apenas a **unidade** (Endereço) a que pertence, escolhida no cadastro por meio de um código de acesso.

É um projeto acadêmico de demonstração (SPTech). Simplicidade e clareza para a apresentação pesam mais do que robustez de produção.

## Objetivos

- Cadastro com seleção de **empresa → unidade** e validação por **código de acesso da unidade**.
- Usuário vinculado a uma unidade; o dashboard abre direto nela.
- Leituras de todos os sensores no banco: o sensor 1 pelo Arduino, os demais por um **simulador** que grava em `Dado_captado`.
- Alertas gravados em `Alerta` e entregues em `UsuarioAlerta` pela API do Arduino.
- Relatório mensal e de vazamentos calculados a partir do banco.
- Remover o código herdado do template "aquário".

## Não-objetivos

- Hash de senha (decisão da equipe: projeto de demonstração).
- Tabela de limites de PPM, tabela de salas/locais, coluna de status do sensor ou mudança da chave de `Dado_captado` (decisão da equipe: manter o modelo atual).
- Autenticação das rotas no servidor (token/sessão). O front continua usando `sessionStorage`. *(Chamada minha, pelo mesmo motivo do hash.)*
- Migração de dados: as leituras atuais podem ser perdidas.

## Restrições

- MySQL local na porta 3307, banco `amonia_sense`, usuário `amoniasense` (`web-data-viz/.env.dev`).
- Duas aplicações Node: `web-data-viz` (site + API, porta 3333) e `apiDataquino` (serial + simulador, porta 3300).
- Front em HTML/CSS/JS puro, sem framework; Chart.js via CDN.
- Um único Arduino físico, ligado ao sensor 1.

## Limites de PPM (constantes no código, iguais em todo o sistema)

| Faixa | Classificação |
|---|---|
| até 1 ppm (≤ 1) | Estável |
| acima de 1 até 20 ppm (> 1 e ≤ 20) | Alerta |
| acima de 20 ppm (> 20) | Alerta crítico |

Definidos pela equipe em 2026-12-03. As fronteiras mudam em relação ao `obterEstado` atual (que usava `< 1` e `< 20`): 1 ppm passa a ser estável e 20 ppm passa a ser alerta. O `CASE` do `tabelas_v2.sql`, a API do Arduino e o front usam os mesmos valores.

## Abordagens consideradas

**Onde fica o "local" escolhido pelo usuário**
- *Nova tabela Local entre Endereco e Sensor* — permitiria várias salas por endereço. Descartada: a equipe prefere manter o modelo, e o `Endereco` já cumpre o papel de unidade.
- **Escolhida: Endereco = unidade**, com `nome` e `codigoAcesso`.

**O que o usuário enxerga**
- *Todas as unidades da empresa, com seletor no dashboard* — descartada: tornaria inútil o código por unidade.
- **Escolhida: só a unidade cujo código usou** (`Usuario.fkEndereco`).

**Onde nascem os alertas**
- *Trigger `AFTER INSERT` no MySQL* — gera alerta para qualquer INSERT, mas deixa os limites dentro do trigger e é mais difícil de depurar.
- **Escolhida: na API do Arduino (Node)**, numa função única usada pela leitura real e pelo simulador.

---

## Parte 0 — Correções rápidas

1. `usuarioModel.cadastrar`: o parâmetro `docFumento` passa a ser `documento` (hoje todo cadastro dá erro 500). Essa função é reescrita na Parte 2; a correção vale para quem fizer a Parte 0 isoladamente.
2. `tabelas_v2.sql`: `DROP DATABASE IF EXISTS amonia_sense;` e `INSERT IGNORE` em todos os seeds, para o script poder rodar várias vezes.
3. `apiDataquino/main.js`: o INSERT fica dentro de `try/catch`. Se o MySQL cair, a API registra o erro e continua.
4. `apiDataquino` passa a ler as credenciais do banco de `web-data-viz/.env.dev` via `dotenv` (nova dependência), em vez de tê-las escritas no código. *(Chamada minha: um único lugar para configurar. O `.env.dev` continua versionado, porque é uma credencial local de demonstração.)*

## Parte 1 — Remover o legado do template "aquário"

Nada muda na tela. Serão removidos:
- `src/models/avisoModel.js`, `src/controllers/avisoController.js`, `src/routes/avisos.js` e o `app.use("/avisos")`: a tabela `aviso` não existe.
- `medidaModel.buscarUltimasMedidas` e `buscarMedidasEmTempoReal`, com as rotas `/medidas/ultimas` e `/medidas/tempo-real`: as tabelas `medida` e `fk_aquario` não existem.
- `aquarioModel`, `aquarioController` e `routes/aquarios.js`: o que ainda for útil (listar sensores) passa para um `sensorModel` na Parte 3.
- `src/database/script-tabelas.sql`: o script oficial passa a ser só o `Banco-de-Dados/tabelas_v2.sql`.
- Arquivos do front que nenhuma página carrega: `public/js/alerta.js`, `public/js/sessao.js`, `public/js/dashboard-auth.js` e `public/dashboard/dashboard_mensal2.html` (este só aponta para si mesmo).
- A chave `AQUARIOS` do `sessionStorage`, substituída na Parte 3.

## Parte 2 — Banco de dados e cadastro por código da unidade

### Mudanças no `tabelas_v2.sql`

```sql
CREATE TABLE IF NOT EXISTS Endereco (
    idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(45) NOT NULL,                    -- novo: "Unidade Paulista"
    codigoAcesso VARCHAR(10) NOT NULL UNIQUE,     -- novo
    UF CHAR(2) NOT NULL,
    cidade VARCHAR(50) NOT NULL,
    logradouro VARCHAR(100) NOT NULL,
    cep VARCHAR(8),
    fkEmpresa INT NOT NULL,
    CONSTRAINT fkEmpresaLocal FOREIGN KEY (fkEmpresa) REFERENCES Empresa (idEmpresa)
);
```

- `Endereco` é criada **antes** de `Usuario`, por causa da nova FK.
- `Usuario`: sai `fkEmpresa` e entra `fkEndereco INT NOT NULL` com FK para `Endereco`. A empresa do usuário é obtida pelo endereço.
- `Dado_captado`: novo índice `INDEX idxSensorDataHora (fkSensor, dataHora)`. A chave primária não muda. *(Chamada minha: sem esse índice, as consultas por sensor e data ficam lentas, porque o simulador grava centenas de milhares de linhas por dia.)*
- As consultas de exemplo no fim do script passam a usar os limites 1 e 20.

### Dados de teste

| Endereço | Empresa | Nome | Código | Sensores (evaporador) |
|---|---|---|---|---|
| 1 | 1 – Frigorífico São Paulo | Unidade Zona Leste | `ZL2026` | 1–6 (evap. 1–6) — **sensor 1 = Arduino** |
| 2 | 2 – Frigorífico Curitiba | Unidade Industrial | `CT2026` | 7–9 (evap. 1–3) |
| 3 | 1 – Frigorífico São Paulo | Unidade Paulista | `PA2026` | 10–12 (evap. 1–3) |
| 4 | 2 – Frigorífico Curitiba | Unidade Centro | `CC2026` | 13–15 (evap. 1–3) |

Usuários: Carlos → Endereço 1 e João → Endereço 2, com os logins atuais. *(Nomes, códigos e quantidade de sensores são chamada minha; podem ser trocados à vontade.)*

### Cadastro (`pagina-cadastro.html`)

```
Empresa:            [ Frigorífico São Paulo ▾ ]   ← GET /empresas/listar
Unidade:            [ Unidade Paulista      ▾ ]   ← GET /enderecos/empresa/:idEmpresa (habilitado após escolher a empresa)
Código de acesso:   [ ______ ]
```

- `GET /enderecos/empresa/:idEmpresa` devolve `{ id, nome }` e **nunca** o código.
- `POST /usuarios/cadastrar` recebe `idEnderecoServer` e `codigoAcessoServer`, no lugar de `idEmpresaVincularServer`.
- O model confere `SELECT idEndereco FROM Endereco WHERE idEndereco = ? AND codigoAcesso = ?`. Se não houver resultado, responde **403 "Código de acesso inválido."** e não insere nada.
- Grava `Usuario` (com `fkEndereco`) e `Login`. Se o `Login` falhar (e-mail duplicado), o `Usuario` não pode ficar sem login: as duas gravações vão numa transação ou o `Usuario` é apagado. *(O builder escolhe; o `config.js` atual abre uma conexão por consulta, então a transação exige usar uma conexão dedicada.)*
- Os valores fixos de exemplo nos campos (`value="Laura"`, a empresa 2 pré-selecionada etc.) saem do formulário.

### Login

`POST /usuarios/autenticar` devolve `{ id, nome, email, idEndereco, nomeUnidade, sensores: [{ idSensor, evaporador }] }`. O front grava no `sessionStorage` as chaves `ID_ENDERECO`, `NOME_UNIDADE` e `SENSORES`, além das que já existem. O logout em `dashboard-navigation.js` passa a remover essas chaves também.

## Parte 3 — API do site por unidade e sensor

| Rota | Devolve |
|---|---|
| `GET /sensores/endereco/:idEndereco` | `[{ idSensor, evaporador, ultimaPpm, ativo }]`, em que `ativo` = última leitura há ≤ 10 s (`TIMESTAMPDIFF(SECOND, MAX(dataHora), NOW()) <= 10`) |
| `GET /medidas/endereco/:idEndereco/:data` | Para cada sensor da unidade: `{ idSensor, evaporador, horas: [{ hora, pico, ultima }], atual, ativo }`. Alimenta o `dashboard.html` com **uma** requisição. |
| `GET /medidas/sensor/:idSensor/:data[?tempoReal=1]` | Generaliza a rota `/medidas/evaporador-1/:data` atual (mesmas consultas, com `fkSensor = ?`). A rota antiga é removida. |

As rotas mantêm a validação de data que existe hoje e usam consultas parametrizadas (`?`).

## Parte 4 — Dashboard com dados do banco

- `dados-evaporadores.js`:
  - sai a lista fixa de 6 evaporadores, que passa a vir de `SENSORES`;
  - saem `gerarPpmSimulado`, `atualizarSimulacoes` e `acompanharSimulacao`;
  - sai a chamada direta a `http://localhost:3300`;
  - `acompanharEvaporador1` vira `acompanharSensor(idSensor, data, renderizar)`.
- `dashboard.html`:
  - o texto fixo "Sala de carnes bovinas" passa a mostrar `NOME_UNIDADE`;
  - "6/6" passa a mostrar `ativos/total` da unidade;
  - consulta `/medidas/endereco/...` a cada 2 s;
  - os cards apontam para `evaporador.html?id=<idSensor>`.
- `evaporador.html`: o seletor lista só os sensores da unidade e usa `/medidas/sensor/...` para qualquer sensor (some o caso especial do sensor 1).
- Sensor sem leitura nos últimos 10 s aparece como "Inativo", que é a regra atual do sensor 1, agora valendo para todos.

## Parte 5 — Simulador e alertas (API do Arduino)

### Função única de gravação

`registrarLeitura(idSensor, ppm)`:
1. `INSERT INTO Dado_captado (fkSensor, concentracaoAmonia) VALUES (?, ?)` e guarda o `insertId` (`idDado`).
2. Classifica o valor com os limites (1 e 20).
3. **Só gera alerta quando a classificação do sensor sobe**: de estável para alerta, ou de estável/alerta para crítico. A última classificação de cada sensor fica em memória e começa como "estável". *(Chamada minha: sem isso, um vazamento de 1 minuto geraria 30 alertas por usuário.)*
4. Ao gerar o alerta: `INSERT INTO Alerta (classificacao, descricao, fkDado, fkSensor)`, com descrição no formato `"Evaporador 3 · 4,52 ppm"`, e depois
   `INSERT INTO UsuarioAlerta (fkUsuario, fkAlerta) SELECT u.idUsuario, ? FROM Usuario u JOIN Sensor s ON s.fkEndereco = u.fkEndereco WHERE s.idSensor = ?`.
5. Erros são registrados no log e não derrubam o processo.

O leitor serial chama `registrarLeitura(1, ppm)`.

### Simulador

- Roda no mesmo processo (`npm start`) e começa mesmo que o Arduino não seja encontrado. A função `serial` hoje faz `return` cedo nesse caso, então o simulador precisa ser iniciado fora dela.
- No início, busca os sensores com `SELECT idSensor FROM Sensor WHERE idSensor <> 1`.
- A cada 2 s chama `registrarLeitura` para cada um desses sensores.
- Comportamento (constantes ajustáveis no topo do arquivo, *chamada minha*):
  - normalmente grava de 0,00 a 0,99 ppm;
  - a cada leitura, um sensor tem 0,2% de chance de começar um vazamento (≈ 1 a cada 17 min);
  - o vazamento dura de 15 a 60 leituras (30 s a 2 min), com valores de 1 a 8 ppm;
  - 1 em cada 5 vazamentos chega a 20–30 ppm (crítico).
- Uma constante `HABILITAR_SIMULADOR` permite desligá-lo.

### Alertas no site

| Rota | Função |
|---|---|
| `GET /alertas/usuario/:idUsuario` | Alertas do usuário (mais recentes primeiro, limite de 50), com `statusLeitura` e o evaporador |
| `PUT /alertas/:idAlerta/usuario/:idUsuario/visualizar` | `statusLeitura = 'Visualizado'`, `dataVisualizacao = NOW()` |

No `dashboard.html` entra uma seção "Alertas" abaixo dos evaporadores, com os alertas não visualizados (horário, evaporador, ppm, classificação) e um botão "Marcar como visto". A seção é atualizada a cada 5 s. *(O lugar na tela é chamada minha.)*

## Parte 6 — Relatórios com dados do banco

Definição de vazamento (a mesma lógica do `relatorio_vazamentos.js` atual, só que por minuto em vez de por hora): **um vazamento é uma sequência de minutos seguidos em que o pico do sensor ficou acima de 1 ppm**.

| Rota | Devolve |
|---|---|
| `GET /relatorios/endereco/:idEndereco/mes/:aaaa-mm` | Para cada dia do mês: `{ dataISO, duracaoTotalMinutos, quantidadeVazamentos }` |
| `GET /relatorios/endereco/:idEndereco/dia/:aaaa-mm-dd` | `[{ sensor, evaporador, inicio, fim, duracaoMinutos }]` |

- O SQL agrupa por sensor e minuto (`DATE_FORMAT(dataHora, '%Y-%m-%d %H:%i')`, `MAX(concentracaoAmonia) > 1`). O Node junta os minutos seguidos em vazamentos.
- `relatorio_vazamentos.js`: `criarMes` e `obterDia` passam a buscar dessas rotas (ficam assíncronos), e sai o gerador baseado em "semente". Os campos devolvidos são os mesmos que `dashboard-mensal.js` e `relatorio_vazamento.html` já usam (`vazamentos`, `duracaoTotalMinutos`, `sensor`, `sala`, `inicio`, `fim`, `duracaoMinutos`). O campo `sala` passa a ser o nome da unidade.

## Parte 7 — Documentação

- O README passa a descrever:
  - o fluxo real, com login e cadastro funcionando;
  - o código de acesso por unidade;
  - o simulador;
  - os caminhos corretos (`Banco-de-Dados/tabelas_v2.sql`, `apiDataquino/main.js`);
  - a existência do `arduíno/codigo.c`.
- O README remove a afirmação de que login e cadastro são só demonstrativos.

## Ordem

0 → 1 → 2 → 3 → 4 → 5 → 6 → 7. As partes 0 e 1 não dependem de nada. As partes 3 a 6 dependem da 2. Os relatórios (Parte 6) só mostram algo depois que o simulador (Parte 5) gravar dados.

## Fica a critério de quem implementar

- Nomes internos de funções e arquivos novos (`sensorModel`, `enderecoModel`, `alertaModel`, `relatorioModel` etc.).
- Trocar `createConnection` por um pool em `config.js`. Recomendado, por causa das consultas a cada 2 s, mas opcional.
- Estilo visual da seção de alertas, seguindo o CSS existente (`dashboards.css`).
- Como garantir a gravação de `Usuario` e `Login` juntos (transação ou desfazer manualmente).

## Como verificar

- Rodar `tabelas_v2.sql` duas vezes seguidas sem erro.
- Cadastro: com código errado, aparece "Código de acesso inválido" e nada é gravado; com código certo, o login funciona e o dashboard mostra a unidade certa.
- Carlos vê os 6 evaporadores da Unidade Zona Leste; João vê os 3 da Unidade Industrial.
- Com a API do Arduino rodando sem Arduino, os sensores simulados aparecem ativos e o sensor 1 aparece inativo.
- Um vazamento simulado gera um único `Alerta` por subida de classificação, e um `UsuarioAlerta` para cada usuário da unidade.
- O relatório mensal mostra os dias com vazamento gravados no banco.
