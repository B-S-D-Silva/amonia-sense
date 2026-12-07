function criarRepositorio(pool) {
    async function inserirLeitura(idSensor, ppm) {
        const [resultado] = await pool.execute(
            'INSERT INTO Dado_captado (fkSensor, concentracaoAmonia) VALUES (?, ?)',
            [idSensor, ppm]
        );
        return resultado.insertId;
    }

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
