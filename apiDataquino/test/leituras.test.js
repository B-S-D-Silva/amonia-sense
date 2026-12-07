const test = require('node:test');
const assert = require('node:assert');
const { criarRegistrador, LEITURAS_PARA_BAIXAR, PAUSA_MAXIMA_SEGUNDOS } = require('../src/leituras');

// Repositório em memória com a mesma interface de src/repositorioAlertas.js.
// `atraso` (ms) faz cada método esperar, para simular o banco respondendo devagar.
// `relogio.agora` (segundos) é o horário do "banco"; os testes o avançam para simular pausas.
function repositorioFalso({ atraso = 0, falhar = false } = {}) {
  const relogio = { agora: 0 };
  const leituras = []; // { idDado, idSensor, ppm, instante }
  const alertas = [];  // { idAlerta, idSensor, classificacao, fkDado, fkDadoPico, fechado, fkDadoFim }
  const entregas = []; // { idAlerta, idSensor }
  const esperar = () => new Promise((r) => setTimeout(r, atraso));
  const ppmDe = (idDado) => leituras.find((l) => l.idDado === idDado).ppm;
  const metodo = (fn) => async (...args) => {
    if (atraso) await esperar();
    if (falhar) throw new Error('ECONNREFUSED');
    return fn(...args);
  };

  return {
    relogio, leituras, alertas, entregas,
    ppmPico: (alerta) => ppmDe(alerta.fkDadoPico),
    inserirLeitura: metodo((idSensor, ppm) => {
      const idDado = leituras.length + 1;
      leituras.push({ idDado, idSensor, ppm, instante: relogio.agora });
      return idDado;
    }),
    ultimaLeitura: metodo((idSensor) => {
      const ultima = leituras.filter((l) => l.idSensor === idSensor).pop();
      return ultima ? { idDado: ultima.idDado, segundosDesde: relogio.agora - ultima.instante } : null;
    }),
    buscarAlertaAberto: metodo((idSensor) => {
      const a = alertas.find((x) => x.idSensor === idSensor && !x.fechado);
      return a ? { idAlerta: a.idAlerta, classificacao: a.classificacao, ppmPico: ppmDe(a.fkDadoPico) } : null;
    }),
    abrirAlerta: metodo((idSensor, idDado, classificacao) => {
      const idAlerta = alertas.length + 1;
      alertas.push({ idAlerta, idSensor, classificacao, fkDado: idDado, fkDadoPico: idDado, fechado: false });
      return idAlerta;
    }),
    atualizarPico: metodo((idAlerta, idDado, classificacao) => {
      const a = alertas.find((x) => x.idAlerta === idAlerta);
      a.fkDadoPico = idDado;
      a.classificacao = classificacao;
    }),
    entregarAosUsuarios: metodo((idAlerta, idSensor) => { entregas.push({ idAlerta, idSensor }); }),
    ultimasLeituras: metodo((idSensor, quantidade) => leituras
      .filter((l) => l.idSensor === idSensor).reverse().slice(0, quantidade).map((l) => l.ppm)),
    fecharAlertasAbertos: metodo((idSensor, idDado) => {
      alertas.filter((x) => x.idSensor === idSensor && !x.fechado).forEach((x) => { x.fechado = true; x.fkDadoFim = idDado; });
    })
  };
}

async function gravar(registrador, idSensor, valores) {
  for (const ppm of valores) await registrador.registrarLeitura(idSensor, ppm);
}

test('leitura estável sem alerta aberto só grava o dado', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [0.5, 9.99]);
  assert.strictEqual(repo.leituras.length, 2);
  assert.strictEqual(repo.alertas.length, 0);
  assert.strictEqual(repo.entregas.length, 0);
});

test('primeira leitura a partir de 10 abre o alerta com inicial = pico', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [5, 12.4]);
  assert.strictEqual(repo.alertas.length, 1);
  const [alerta] = repo.alertas;
  assert.strictEqual(alerta.classificacao, 'Alerta');
  assert.strictEqual(alerta.fkDado, 2);
  assert.strictEqual(alerta.fkDadoPico, 2);
  assert.deepStrictEqual(repo.entregas, [{ idAlerta: 1, idSensor: 3 }]);
});

test('leitura maior atualiza o pico sem abrir outro alerta', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [12.4, 15, 13]);
  assert.strictEqual(repo.alertas.length, 1);
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 15);
  assert.strictEqual(repo.alertas[0].fkDado, 1);
  assert.strictEqual(repo.entregas.length, 1);
});

test('pico chegando a 20 vira crítico e entrega de novo', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [15, 21]);
  assert.strictEqual(repo.alertas.length, 1);
  assert.strictEqual(repo.alertas[0].classificacao, 'Alerta Crítico');
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 21);
  assert.strictEqual(repo.entregas.length, 2);
});

test('pico que sobe sem cruzar 20 não entrega de novo', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [11, 18]);
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 18);
  assert.strictEqual(repo.entregas.length, 1);
});

test('leitura de 20 já abre como crítico', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [20]);
  assert.strictEqual(repo.alertas[0].classificacao, 'Alerta Crítico');
});

test('crítico não volta a alerta', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [25, 12, 13]);
  assert.strictEqual(repo.alertas.length, 1);
  assert.strictEqual(repo.alertas[0].classificacao, 'Alerta Crítico');
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 25);
});

test('fecha após LEITURAS_PARA_BAIXAR leituras abaixo de 10; a próxima subida abre outro alerta', async () => {
  const repo = repositorioFalso();
  const registrador = criarRegistrador(null, repo);
  await gravar(registrador, 3, [15, ...Array(LEITURAS_PARA_BAIXAR - 1).fill(3)]);
  assert.strictEqual(repo.alertas[0].fechado, false);
  await gravar(registrador, 3, [3]);
  assert.strictEqual(repo.alertas[0].fechado, true);
  await gravar(registrador, 3, [12]);
  assert.strictEqual(repo.alertas.length, 2);
  assert.strictEqual(repo.entregas.length, 2);
});

test('oscilação em volta de 10 não fecha nem abre outro alerta', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 1, [10.03, 9.98, 10.05, 9.97, 10.02, 9.99, 10.04]);
  assert.strictEqual(repo.alertas.length, 1);
  assert.strictEqual(repo.alertas[0].fechado, false);
});

test('API reiniciada continua o alerta aberto', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [12]);
  await gravar(criarRegistrador(null, repo), 3, [16]);
  assert.strictEqual(repo.alertas.length, 1);
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 16);
});

test('pausa sem leituras maior que PAUSA_MAXIMA_SEGUNDOS encerra o vazamento na última leitura antes dela', async () => {
  const repo = repositorioFalso();
  const registrador = criarRegistrador(null, repo);
  await gravar(registrador, 3, [12, 15]);
  repo.relogio.agora += PAUSA_MAXIMA_SEGUNDOS + 1;
  await gravar(registrador, 3, [14]);
  assert.strictEqual(repo.alertas.length, 2);
  assert.strictEqual(repo.alertas[0].fechado, true);
  assert.strictEqual(repo.alertas[0].fkDadoFim, 2);
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 15);
  assert.strictEqual(repo.alertas[1].fechado, false);
  assert.strictEqual(repo.alertas[1].fkDado, 3);
  assert.strictEqual(repo.entregas.length, 2);
});

test('pausa curta (reinício rápido da API) continua o mesmo alerta', async () => {
  const repo = repositorioFalso();
  await gravar(criarRegistrador(null, repo), 3, [12]);
  repo.relogio.agora += PAUSA_MAXIMA_SEGUNDOS;
  await gravar(criarRegistrador(null, repo), 3, [16]);
  assert.strictEqual(repo.alertas.length, 1);
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 16);
});

test('leitura estável depois de uma pausa longa também encerra o vazamento', async () => {
  const repo = repositorioFalso();
  const registrador = criarRegistrador(null, repo);
  await gravar(registrador, 3, [12]);
  repo.relogio.agora += PAUSA_MAXIMA_SEGUNDOS + 1;
  await gravar(registrador, 3, [2]);
  assert.strictEqual(repo.alertas[0].fechado, true);
  assert.strictEqual(repo.alertas[0].fkDadoFim, 1);
});

test('fechar encerra todos os alertas abertos do sensor (ex.: duas APIs rodando)', async () => {
  const repo = repositorioFalso();
  const registrador = criarRegistrador(null, repo);
  await gravar(registrador, 3, [12]);
  repo.alertas.push({ idAlerta: 2, idSensor: 3, classificacao: 'Alerta', fkDado: 1, fkDadoPico: 1, fechado: false });
  await gravar(registrador, 3, Array(LEITURAS_PARA_BAIXAR).fill(3));
  assert.deepStrictEqual(repo.alertas.map((a) => a.fechado), [true, true]);
});

test('leituras simultâneas do mesmo sensor abrem um só alerta', async () => {
  const repo = repositorioFalso({ atraso: 5 });
  const { registrarLeitura } = criarRegistrador(null, repo);
  await Promise.all([registrarLeitura(1, 12), registrarLeitura(1, 14)]);
  assert.strictEqual(repo.alertas.length, 1);
  assert.strictEqual(repo.ppmPico(repo.alertas[0]), 14);
});

test('cada sensor tem seu próprio alerta', async () => {
  const repo = repositorioFalso();
  const registrador = criarRegistrador(null, repo);
  await gravar(registrador, 3, [15]);
  await gravar(registrador, 4, [15]);
  assert.strictEqual(repo.alertas.length, 2);
});

test('banco fora do ar não derruba o processo', async () => {
  await assert.doesNotReject(criarRegistrador(null, repositorioFalso({ falhar: true })).registrarLeitura(1, 30));
});
