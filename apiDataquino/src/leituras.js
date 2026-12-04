const { classificar, deveGerarAlerta, rotulo } = require('./classificacao');

// Quantas leituras seguidas abaixo do nível atual são necessárias para o sensor "baixar" de nível.
// Evita um alerta novo a cada oscilação em volta de um limite (ex.: 9,98 → 10,03 → 9,97 ppm).
const LEITURAS_PARA_BAIXAR = 5;
const NIVEL = { estavel: 0, alerta: 1, critico: 2 };

// Cria a função que grava uma leitura e, quando a situação do sensor piora,
// grava o alerta e o entrega a todos os usuários da unidade do sensor.
function criarRegistrador(pool) {
    // Por sensor: nível atual, quantas leituras seguidas vieram abaixo dele e o maior nível entre elas.
    const estados = new Map();

    // Atualiza o nível do sensor e devolve o nível anterior.
    function atualizarNivel(idSensor, classe) {
        const estado = estados.get(idSensor) || { nivel: 'estavel', abaixo: 0, maiorAbaixo: 'estavel' };
        const anterior = estado.nivel;

        if (NIVEL[classe] >= NIVEL[estado.nivel]) {
            estado.nivel = classe;
            estado.abaixo = 0;
            estado.maiorAbaixo = 'estavel';
        } else {
            estado.abaixo++;
            if (NIVEL[classe] > NIVEL[estado.maiorAbaixo]) estado.maiorAbaixo = classe;
            if (estado.abaixo >= LEITURAS_PARA_BAIXAR) {
                estado.nivel = estado.maiorAbaixo;
                estado.abaixo = 0;
                estado.maiorAbaixo = 'estavel';
            }
        }

        estados.set(idSensor, estado);
        return anterior;
    }

    async function registrarLeitura(idSensor, ppm) {
        try {
            const [dado] = await pool.execute(
                'INSERT INTO Dado_captado (fkSensor, concentracaoAmonia) VALUES (?, ?)',
                [idSensor, ppm]
            );

            const atual = classificar(ppm);
            const anterior = atualizarNivel(idSensor, atual);

            if (!deveGerarAlerta(anterior, atual)) return;

            const [alerta] = await pool.execute(
                'INSERT INTO Alerta (classificacao, fkDado, fkSensor) VALUES (?, ?, ?)',
                [rotulo(atual), dado.insertId, idSensor]
            );

            await pool.execute(
                `INSERT INTO UsuarioAlerta (fkUsuario, fkAlerta)
                 SELECT u.idUsuario, ? FROM Usuario u
                 JOIN Sensor s ON s.fkEndereco = u.fkEndereco
                 WHERE s.idSensor = ?`,
                [alerta.insertId, idSensor]
            );

            console.log(`${rotulo(atual)} no sensor ${idSensor}: ${ppm} ppm`);
        } catch (erro) {
            console.error(`Erro ao registrar leitura do sensor ${idSensor}:`, erro.message || erro.code);
        }
    }

    return { registrarLeitura };
}

module.exports = { criarRegistrador, LEITURAS_PARA_BAIXAR };
