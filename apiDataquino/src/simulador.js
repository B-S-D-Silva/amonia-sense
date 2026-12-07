// Simula leituras para os sensores que não têm Arduino (todos menos o sensor 1)
// e grava no banco pela mesma função usada pela leitura real.

const CHANCE_VAZAMENTO = 0.002;   // por leitura: ~1 vazamento a cada 17 min por sensor (leituras a cada 2 s)
const DURACAO_MIN = 15;           // leituras (30 s)
const DURACAO_MAX = 60;           // leituras (2 min)
const CHANCE_CRITICO = 0.2;       // 1 em cada 5 vazamentos é crítico
const FAIXA_NORMAL = [0, 0.99];
const FAIXA_ALERTA = [11, 19];
const FAIXA_CRITICO = [21, 30];

function criarGeradorPpm(aleatorio = Math.random) {
    let restantes = 0;
    let critico = false;

    return function proxima() {
        if (restantes === 0 && aleatorio() < CHANCE_VAZAMENTO) {
            restantes = DURACAO_MIN + Math.floor(aleatorio() * (DURACAO_MAX - DURACAO_MIN + 1));
            critico = aleatorio() < CHANCE_CRITICO;
        }
        const faixa = restantes > 0 ? (critico ? FAIXA_CRITICO : FAIXA_ALERTA) : FAIXA_NORMAL;
        if (restantes > 0) restantes--;
        return Math.round((faixa[0] + aleatorio() * (faixa[1] - faixa[0])) * 100) / 100;
    };
}

// Se o banco ainda não estiver no ar, tenta de novo a cada esperaRetentativaMs.
async function iniciarSimulador(pool, registrarLeitura, intervaloMs = 2000, esperaRetentativaMs = 5000) {
    let sensores;
    try {
        [sensores] = await pool.execute('SELECT idSensor FROM Sensor WHERE idSensor <> 1');
    } catch (erro) {
        console.error(`Simulador aguardando o banco (${erro.message || erro.code}); nova tentativa em ${esperaRetentativaMs / 1000} s`);
        setTimeout(() => iniciarSimulador(pool, registrarLeitura, intervaloMs, esperaRetentativaMs), esperaRetentativaMs);
        return;
    }

    const geradores = sensores.map((sensor) => ({ idSensor: sensor.idSensor, gerar: criarGeradorPpm() }));
    console.log(`Simulador iniciado: simulando ${geradores.length} sensores a cada ${intervaloMs / 1000} s`);

    setInterval(() => {
        geradores.forEach(({ idSensor, gerar }) => {
            registrarLeitura(idSensor, gerar());
        });
    }, intervaloMs);
}

module.exports = { criarGeradorPpm, iniciarSimulador };
