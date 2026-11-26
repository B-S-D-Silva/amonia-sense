var database = require("../database/config");

function buscarUltimasMedidas(idAquario, limite_linhas) {

    var instrucaoSql = `SELECT 
                        temperatura,
                        momento,
                        DATE_FORMAT(momento,'%H:%i:%s') as momento_grafico
                    FROM medida
                    WHERE fk_aquario = ${idAquario}
                    ORDER BY id DESC LIMIT ${limite_linhas}`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}

function buscarMedidasEmTempoReal(idAquario) {

    var instrucaoSql = `SELECT 
                        temperatura,
                        DATE_FORMAT(momento,'%H:%i:%s') as momento_grafico, 
                        fk_aquario 
                        FROM medida WHERE fk_aquario = ${idAquario} 
                    ORDER BY id DESC LIMIT 1`;

    console.log("Executando a instrução SQL: \n" + instrucaoSql);
    return database.executar(instrucaoSql);
}

function buscarLeiturasEvaporador1(data) {
    return database.executar(`
        SELECT horas.hora, horas.pico, leitura.concentracaoAmonia AS ultima
        FROM (
            SELECT HOUR(dataHora) AS hora, MAX(concentracaoAmonia) AS pico, MAX(idDado) AS ultimaId
            FROM Dado_captado
            WHERE fkSensor = 1 AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
              AND concentracaoAmonia IS NOT NULL
            GROUP BY HOUR(dataHora)
        ) AS horas
        JOIN Dado_captado AS leitura ON leitura.idDado = horas.ultimaId AND leitura.fkSensor = 1
        ORDER BY horas.hora
    `, [data, data]);
}

function buscarLeiturasRecentesEvaporador1(data) {
    return database.executar(`
         SELECT idDado AS id,
             DATE_FORMAT(dataHora, '%H:%i:%s') AS horario,
             UNIX_TIMESTAMP(dataHora) * 1000 AS timestamp,
             concentracaoAmonia AS ppm
        FROM Dado_captado
        WHERE fkSensor = 1 AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
          AND concentracaoAmonia IS NOT NULL
        ORDER BY dataHora DESC, idDado DESC
        LIMIT 60
    `, [data, data]);
}

module.exports = {
    buscarLeiturasRecentesEvaporador1,
    buscarLeiturasEvaporador1,
    buscarUltimasMedidas,
    buscarMedidasEmTempoReal
}
