# Um alerta por vazamento, com PPM inicial e pico

Data: 2026-12-04

## Intenção

Hoje cada piora de nível grava um alerta novo (estável→alerta é um, alerta→crítico é outro), com o PPM da leitura que o disparou. A equipe quer que o alerta represente o **vazamento inteiro**:

- **PPM inicial**: a primeira leitura acima do estável (a partir de 10 ppm).
- **PPM pico**: a maior leitura do vazamento, atualizada sempre que chegar uma maior.
- **Nível que sobe no mesmo alerta**: um alerta de ação (10 a < 20 ppm) vira crítico quando o pico chega a 20 ppm, em vez de gerar um alerta novo.
- **Escalada avisa de novo (decisão da equipe, opção A)**: quando o alerta vira crítico, ele volta para os pendentes de todos os usuários da unidade, mesmo de quem já tinha marcado como visto.

Limites: estável < 10 ppm; alerta de 10 a < 20 ppm; crítico a partir de 20 ppm.

## Fora do escopo

- Relatórios mensal e do dia: continuam calculados a partir das leituras (`vw_leituras_vazamento`).
- O nível nunca desce dentro de um alerta: um alerta que chegou a crítico continua crítico até o vazamento terminar.
- Histórico das escaladas (quando abriu, quando virou crítico) não é guardado; só a abertura, o pico e o fim.

## Abordagens consideradas

1. **Alerta atualizado no próprio registro, estado no banco** (escolhida): a API procura o alerta aberto do sensor no banco e o atualiza. Sobrevive a reinícios da API.
2. Igual à 1, com o estado na memória da API (como hoje): menos código, mas um reinício no meio de um vazamento duplica o alerta e congela o pico do primeiro.
3. Tabela nova `Vazamento` com os alertas como eventos: guarda o histórico das escaladas, mas exige mais tabelas, junções e mudança no DER para algo que a tela não mostra.

## Desenho

### Banco (`tabelas_v2.sql`)

Tabela `Alerta`:

- `fkDado` (já existe) passa a ser a **leitura inicial**.
- Nova `fkDadoPico INT NOT NULL`, com FK `(fkDadoPico, fkSensor)` → `Dado_captado`: a **leitura do pico** (valor e horário).
- Nova `dataHoraFim DATETIME NULL`: preenchida quando o vazamento termina. `NULL` = alerta aberto (vazamento em andamento).
- `classificacao` reflete o pico: `'Alerta'` se o pico < 20, `'Alerta Crítico'` se ≥ 20.
- Índice `(fkSensor, dataHoraFim)` para achar o alerta aberto do sensor.

`vw_alertas_sensor` passa a expor: `idAlerta`, `classificacao`, `dataHora` (abertura), `dataHoraFim`, `idSensor`, `evaporador`, `idEndereco`, `ppmInicial`, `ppmPico`, `dataHoraPico`. Deixam de existir `idDado` e `ppm`.

O banco precisa ser recriado com o script (apaga os dados).

### API de captura (`apiDataquino/src/leituras.js`)

A cada leitura do sensor:

1. Grava a leitura em `Dado_captado` (como hoje).
2. Busca o alerta aberto do sensor (`dataHoraFim IS NULL`).
3. **Leitura a partir de 10 ppm**
   - sem alerta aberto: cria o alerta (inicial = pico = esta leitura; classificação pela leitura) e o entrega a todos os usuários da unidade;
   - com alerta aberto e leitura maior que o pico: atualiza o pico. Se a classificação passar de `Alerta` para `Alerta Crítico`, atualiza a classificação e devolve o alerta aos pendentes de todos os usuários da unidade (quem ainda o tinha pendente só tem a data de envio renovada).
4. **Leitura abaixo de 10 ppm com alerta aberto**: se as 5 últimas leituras do sensor estão todas abaixo de 10 ppm, fecha o alerta (`dataHoraFim` = horário desta leitura). As 5 leituras são a mesma regra de hoje contra oscilação em volta do limite (`LEITURAS_PARA_BAIXAR`), agora conferida no banco.

Some o controle de nível em memória (`estados`).

**Adicionado após a revisão:** se o sensor fica mais de 60 s sem leituras (API parada, Arduino desligado), o vazamento em andamento é encerrado na última leitura antes da pausa, e a próxima leitura alta abre um alerta novo. O fechamento encerra todos os alertas abertos do sensor, para nenhum ficar "em andamento" para sempre se dois processos da API rodarem ao mesmo tempo.

**Minha decisão:** as leituras de um mesmo sensor são processadas uma de cada vez (fila por sensor na memória), para duas leituras seguidas não criarem dois alertas abertos.

### API do site

- `alertaModel.listarPorUsuario`: devolve `ppmInicial`, `ppmPico`, `dataHoraFim` e `dataEnvio`. **Minha decisão:** a lista passa a ser ordenada por `dataEnvio` (mais recente primeiro), para um alerta que acabou de virar crítico subir para o topo.
- `alertaModel.listarPorSensorDia`: **minha decisão:** devolve os alertas que estiveram ativos no dia (abertos antes do fim do dia e ainda abertos ou fechados depois do início do dia), para um vazamento que atravessa a meia-noite aparecer nos dois dias.
- `/alertas/usuario/:id` e `/medidas/sensor/:id/:data` repassam os campos novos.

### Front

Lista de pendentes (dashboard):

```
┌──────────────────────────────────────────────────────────────┐
│ [Alerta Crítico]  Evaporador 3 · inicial 10,40 ppm ·          │
│                   pico 23,10 ppm · em andamento               │
│                   04/12 14:32                [Marcar visto]   │
└──────────────────────────────────────────────────────────────┘
```

"Alertas do dia" (evaporador):

```
┌──────────────────────────────────────────────────────────────┐
│ Alerta crítico                                pico 23,10 ppm │
│ 14:32 – 14:35 · inicial 10,40 ppm                            │
├──────────────────────────────────────────────────────────────┤
│ Alerta                                        pico 15,80 ppm │
│ 16:02 – em andamento · inicial 10,10 ppm                     │
└──────────────────────────────────────────────────────────────┘
```

O card "Alertas do dia" conta os vazamentos (alertas) do dia.

## Para quem implementar

- Testes da API de captura com o `poolFalso` atual, cobrindo: abrir, atualizar o pico, escalar para crítico (com reenvio aos pendentes), não escalar quando o pico sobe sem cruzar 20, fechar após 5 leituras estáveis, oscilação em volta de 10 sem abrir alerta novo e reinício da API com alerta aberto.
- Rodar o script de verificação no MySQL antes de entregar.
