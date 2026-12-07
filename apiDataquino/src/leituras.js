const { LIMITE_ALERTA, classificar, rotulo } = require('./classificacao');
const { criarRepositorio } = require('./repositorioAlertas');

const LEITURAS_PARA_BAIXAR = 5;

const PAUSA_MAXIMA_SEGUNDOS = 60;

function criarRegistrador(pool, repositorio = criarRepositorio(pool)) {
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
