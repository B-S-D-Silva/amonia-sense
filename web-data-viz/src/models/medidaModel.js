var database = require("../database/config");

// As consultas usam vw_medidas_dashboard (leitura + sensor + unidade + estado).
// A última leitura de cada hora é buscada só dentro daquela hora, pelo índice (fkSensor, dataHora).

// Para cada hora do dia: o pico e a última leitura do sensor.
function buscarHorasSensor(idSensor, data) {
    return database.executar(`
        SELECT horas.hora, horas.pico,
               (SELECT leitura.ppm
                  FROM vw_medidas_dashboard AS leitura
                 WHERE leitura.idSensor = ?
                   AND leitura.dataHora >= DATE_ADD(?, INTERVAL horas.hora HOUR)
                   AND leitura.dataHora < DATE_ADD(?, INTERVAL (horas.hora + 1) HOUR)
                   AND leitura.ppm IS NOT NULL
                 ORDER BY leitura.dataHora DESC, leitura.idDado DESC
                 LIMIT 1) AS ultima
        FROM (
            SELECT HOUR(dataHora) AS hora, MAX(ppm) AS pico
            FROM vw_medidas_dashboard
            WHERE idSensor = ? AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
              AND ppm IS NOT NULL
            GROUP BY HOUR(dataHora)
        ) AS horas
        ORDER BY horas.hora
    `, [idSensor, data, data, idSensor, data, data]);
}

// Últimas 60 leituras do sensor no dia (mais recentes primeiro).
function buscarRecentesSensor(idSensor, data) {
    return database.executar(`
        SELECT idDado AS id,
               DATE_FORMAT(dataHora, '%H:%i:%s') AS horario,
               UNIX_TIMESTAMP(dataHora) * 1000 AS timestamp,
               ppm
        FROM vw_medidas_dashboard
        WHERE idSensor = ? AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
          AND ppm IS NOT NULL
        ORDER BY dataHora DESC, idDado DESC
        LIMIT 60
    `, [idSensor, data, data]);
}

// Últimas 60 leituras do sensor, independente da data do computador do usuário.
function buscarUltimasSensor(idSensor) {
    return database.executar(`
        SELECT idDado AS id,
               DATE_FORMAT(dataHora, '%H:%i:%s') AS horario,
               UNIX_TIMESTAMP(dataHora) * 1000 AS timestamp,
               ppm
        FROM vw_medidas_dashboard
        WHERE idSensor = ? AND ppm IS NOT NULL
        ORDER BY dataHora DESC, idDado DESC
        LIMIT 60
    `, [idSensor]);
}

// Mesma lógica de buscarHorasSensor, para todos os sensores de uma unidade.
function buscarHorasEndereco(idEndereco, data) {
    return database.executar(`
        SELECT horas.idSensor, horas.hora, horas.pico,
               (SELECT leitura.ppm
                  FROM vw_medidas_dashboard AS leitura
                 WHERE leitura.idSensor = horas.idSensor
                   AND leitura.dataHora >= DATE_ADD(?, INTERVAL horas.hora HOUR)
                   AND leitura.dataHora < DATE_ADD(?, INTERVAL (horas.hora + 1) HOUR)
                   AND leitura.ppm IS NOT NULL
                 ORDER BY leitura.dataHora DESC, leitura.idDado DESC
                 LIMIT 1) AS ultima
        FROM (
            SELECT idSensor, HOUR(dataHora) AS hora, MAX(ppm) AS pico
            FROM vw_medidas_dashboard
            WHERE idEndereco = ? AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
              AND ppm IS NOT NULL
            GROUP BY idSensor, HOUR(dataHora)
        ) AS horas
        ORDER BY horas.idSensor, horas.hora
    `, [data, data, idEndereco, data, data]);
}

module.exports = {
    buscarHorasSensor,
    buscarRecentesSensor,
    buscarUltimasSensor,
    buscarHorasEndereco
};
