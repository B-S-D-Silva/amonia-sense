var database = require("../database/config");

// Para cada hora do dia: o pico e a última leitura do sensor.
function buscarHorasSensor(idSensor, data) {
    return database.executar(`
        SELECT horas.hora, horas.pico, leitura.concentracaoAmonia AS ultima
        FROM (
            SELECT HOUR(dataHora) AS hora, MAX(concentracaoAmonia) AS pico, MAX(idDado) AS ultimaId
            FROM Dado_captado
            WHERE fkSensor = ? AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
              AND concentracaoAmonia IS NOT NULL
            GROUP BY HOUR(dataHora)
        ) AS horas
        JOIN Dado_captado AS leitura ON leitura.idDado = horas.ultimaId AND leitura.fkSensor = ?
        ORDER BY horas.hora
    `, [idSensor, data, data, idSensor]);
}

// Últimas 60 leituras do sensor no dia (mais recentes primeiro).
function buscarRecentesSensor(idSensor, data) {
    return database.executar(`
        SELECT idDado AS id,
               DATE_FORMAT(dataHora, '%H:%i:%s') AS horario,
               UNIX_TIMESTAMP(dataHora) * 1000 AS timestamp,
               concentracaoAmonia AS ppm
        FROM Dado_captado
        WHERE fkSensor = ? AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
          AND concentracaoAmonia IS NOT NULL
        ORDER BY dataHora DESC, idDado DESC
        LIMIT 60
    `, [idSensor, data, data]);
}

// Mesma lógica de buscarHorasSensor, para todos os sensores de uma unidade.
function buscarHorasEndereco(idEndereco, data) {
    return database.executar(`
        SELECT horas.idSensor, horas.hora, horas.pico, leitura.concentracaoAmonia AS ultima
        FROM (
            SELECT d.fkSensor AS idSensor, HOUR(d.dataHora) AS hora,
                   MAX(d.concentracaoAmonia) AS pico, MAX(d.idDado) AS ultimaId
            FROM Dado_captado d
            JOIN Sensor s ON s.idSensor = d.fkSensor
            WHERE s.fkEndereco = ? AND d.dataHora >= ? AND d.dataHora < DATE_ADD(?, INTERVAL 1 DAY)
              AND d.concentracaoAmonia IS NOT NULL
            GROUP BY d.fkSensor, HOUR(d.dataHora)
        ) AS horas
        JOIN Dado_captado AS leitura ON leitura.idDado = horas.ultimaId AND leitura.fkSensor = horas.idSensor
        ORDER BY horas.idSensor, horas.hora
    `, [idEndereco, data, data]);
}

module.exports = {
    buscarHorasSensor,
    buscarRecentesSensor,
    buscarHorasEndereco
};
