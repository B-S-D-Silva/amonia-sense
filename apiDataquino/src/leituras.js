const { LIMITE_ALERTA, classificar, rotulo } = require('./classificacao');
const { criarRepositorio } = require('./repositorioAlertas');

// Quantas leituras seguidas abaixo de 10 ppm encerram um vazamento.
// Evita fechar e reabrir o alerta a cada oscilação em volta do limite (ex.: 9,98 → 10,03 → 9,97 ppm).
const LEITURAS_PARA_BAIXAR = 5;

// Sem leituras do sensor por mais que isso (API parada, Arduino desligado), o vazamento em
// andamento é encerrado na última leitura antes da pausa: o alerta não pode ficar "em andamento"
// enquanto ninguém mede, nem absorver um vazamento novo dias depois. As leituras chegam a cada
// 1 a 2 s, então um reinício rápido da API continua o mesmo alerta.
const PAUSA_MAXIMA_SEGUNDOS = 60;

// Cria a função que grava cada leitura e mantém um alerta por vazamento:
// - primeira leitura a partir de 10 ppm: abre o alerta (PPM inicial = PPM pico) e o entrega
//   a todos os usuários da unidade;
// - leitura maior que o pico: atualiza o pico; se o alerta passar a crítico, entrega de novo;
// - LEITURAS_PARA_BAIXAR leituras seguidas abaixo de 10 ppm, ou uma pausa maior que
//   PAUSA_MAXIMA_SEGUNDOS sem leituras: fecha o alerta.
// O alerta aberto fica no banco, então um reinício da API continua o mesmo vazamento.
function criarRegistrador(pool, repositorio = criarRepositorio(pool)) {
    // Leituras do mesmo sensor são processadas uma de cada vez, para duas leituras
    // quase simultâneas não abrirem dois alertas para o mesmo vazamento.
    const filas = new Map();

    async function processar(idSensor, ppm) {
        let aberto = await repositorio.buscarAlertaAberto(idSensor);
        if (aberto) {
            const ultima = await repositorio.ultimaLeitura(idSensor);
            if (ultima && ultima.segundosDesde > PAUSA_MAXIMA_SEGUNDOS) {
                await repositorio.fecharAlertasAbertos(idSensor, ultima.idDado);
                console.log(`Vazamento encerrado no sensor ${idSensor} por falta de leituras (${ultima.segundosDesde} s)`);
                aberto = null;
            }
        }

        const idDado = await repositorio.inserirLeitura(idSensor, ppm);

        if (ppm >= LIMITE_ALERTA) {
            const classificacao = rotulo(classificar(ppm));

            if (!aberto) {
                const idAlerta = await repositorio.abrirAlerta(idSensor, idDado, classificacao);
                await repositorio.entregarAosUsuarios(idAlerta, idSensor);
                console.log(`${classificacao} no sensor ${idSensor}: ${ppm} ppm`);
            } else if (ppm > aberto.ppmPico) {
                // O pico só sobe, então a classificação nunca desce dentro do alerta.
                await repositorio.atualizarPico(aberto.idAlerta, idDado, classificacao);
                if (classificacao !== aberto.classificacao) {
                    await repositorio.entregarAosUsuarios(aberto.idAlerta, idSensor);
                    console.log(`${classificacao} no sensor ${idSensor}: ${ppm} ppm (alerta ${aberto.idAlerta})`);
                }
            }
            return;
        }

        if (aberto) {
            const ultimas = await repositorio.ultimasLeituras(idSensor, LEITURAS_PARA_BAIXAR);
            const estavel = ultimas.length === LEITURAS_PARA_BAIXAR && ultimas.every((valor) => valor < LIMITE_ALERTA);
            if (estavel) {
                await repositorio.fecharAlertasAbertos(idSensor, idDado);
                console.log(`Vazamento encerrado no sensor ${idSensor} (alerta ${aberto.idAlerta})`);
            }
        }
    }

    function registrarLeitura(idSensor, ppm) {
        const anterior = filas.get(idSensor) || Promise.resolve();
        const atual = anterior.then(() => processar(idSensor, ppm)).catch((erro) => {
            console.error(`Erro ao registrar leitura do sensor ${idSensor}:`, erro.message || erro.code);
        });
        filas.set(idSensor, atual);
        return atual;
    }

    return { registrarLeitura };
}

module.exports = { criarRegistrador, LEITURAS_PARA_BAIXAR, PAUSA_MAXIMA_SEGUNDOS };
