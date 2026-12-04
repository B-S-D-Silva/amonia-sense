// SQL das leituras e dos alertas usado por leituras.js.
// Um alerta por vazamento: fkDado = leitura inicial, fkDadoPico = leitura do pico,
// dataHoraFim NULL = vazamento em andamento (ver Banco-de-Dados/tabelas_v2.sql).

function criarRepositorio(pool) {
    async function inserirLeitura(idSensor, ppm) {
        const [resultado] = await pool.execute(
            'INSERT INTO Dado_captado (fkSensor, concentracaoAmonia) VALUES (?, ?)',
            [idSensor, ppm]
        );
        return resultado.insertId;
    }

    // { idAlerta, classificacao, ppmPico } do vazamento em andamento do sensor, ou null.
    async function buscarAlertaAberto(idSensor) {
        const [linhas] = await pool.execute(
            `SELECT a.idAlerta, a.classificacao, d.concentracaoAmonia AS ppmPico
             FROM Alerta a
             JOIN Dado_captado d ON d.idDado = a.fkDadoPico AND d.fkSensor = a.fkSensor
             WHERE a.fkSensor = ? AND a.dataHoraFim IS NULL
             ORDER BY a.idAlerta DESC
             LIMIT 1`,
            [idSensor]
        );
        if (linhas.length === 0) return null;
        const { idAlerta, classificacao, ppmPico } = linhas[0];
        return { idAlerta, classificacao, ppmPico: Number(ppmPico) };
    }

    async function abrirAlerta(idSensor, idDado, classificacao) {
        const [resultado] = await pool.execute(
            'INSERT INTO Alerta (classificacao, fkDado, fkDadoPico, fkSensor) VALUES (?, ?, ?, ?)',
            [classificacao, idDado, idDado, idSensor]
        );
        return resultado.insertId;
    }

    async function atualizarPico(idAlerta, idDado, classificacao) {
        await pool.execute(
            'UPDATE Alerta SET fkDadoPico = ?, classificacao = ? WHERE idAlerta = ?',
            [idDado, classificacao, idAlerta]
        );
    }

    // Entrega o alerta a todos os usuários da unidade do sensor. Quem ainda o tem pendente
    // só tem a data de envio renovada (o alerta sobe na lista).
    async function entregarAosUsuarios(idAlerta, idSensor) {
        await pool.execute(
            `INSERT INTO UsuarioAlerta (fkUsuario, fkAlerta)
             SELECT u.idUsuario, ? FROM Usuario u
             JOIN Sensor s ON s.fkEndereco = u.fkEndereco
             WHERE s.idSensor = ?
             ON DUPLICATE KEY UPDATE dataEnvio = CURRENT_TIMESTAMP`,
            [idAlerta, idSensor]
        );
    }

    // PPM das últimas leituras do sensor, mais recentes primeiro.
    // O LIMIT vai no texto: prepared statements do mysql2 não aceitam LIMIT ? de forma confiável.
    async function ultimasLeituras(idSensor, quantidade) {
        const limite = Math.max(1, Math.floor(Number(quantidade)));
        const [linhas] = await pool.execute(
            `SELECT concentracaoAmonia AS ppm FROM Dado_captado
             WHERE fkSensor = ?
             ORDER BY dataHora DESC, idDado DESC LIMIT ${limite}`,
            [idSensor]
        );
        return linhas.map((linha) => Number(linha.ppm));
    }

    // { idDado, segundosDesde } da última leitura do sensor (relógio do banco), ou null.
    async function ultimaLeitura(idSensor) {
        const [linhas] = await pool.execute(
            `SELECT idDado, TIMESTAMPDIFF(SECOND, dataHora, NOW()) AS segundosDesde
             FROM Dado_captado
             WHERE fkSensor = ?
             ORDER BY dataHora DESC, idDado DESC LIMIT 1`,
            [idSensor]
        );
        if (linhas.length === 0) return null;
        return { idDado: linhas[0].idDado, segundosDesde: Number(linhas[0].segundosDesde) };
    }

    // Encerra todos os vazamentos em andamento do sensor no horário da leitura idDado.
    // Fecha todos, e não só um, para nenhum alerta ficar "em andamento" para sempre
    // se dois processos da API tiverem aberto alertas para o mesmo sensor.
    async function fecharAlertasAbertos(idSensor, idDado) {
        await pool.execute(
            `UPDATE Alerta a
             JOIN Dado_captado d ON d.idDado = ? AND d.fkSensor = a.fkSensor
             SET a.dataHoraFim = d.dataHora
             WHERE a.fkSensor = ? AND a.dataHoraFim IS NULL`,
            [idDado, idSensor]
        );
    }

    return { inserirLeitura, ultimaLeitura, buscarAlertaAberto, abrirAlerta, atualizarPico, entregarAosUsuarios, ultimasLeituras, fecharAlertasAbertos };
}

module.exports = { criarRepositorio };
