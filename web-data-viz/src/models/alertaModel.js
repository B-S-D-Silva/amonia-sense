var database = require("../database/config");

function listarPorUsuario(idUsuario) {
    return database.executar(`
        SELECT a.idAlerta, a.classificacao, a.dataHora, a.dataHoraFim, ua.dataEnvio,
               a.evaporador, a.ppmInicial, a.ppmPico
        FROM UsuarioAlerta ua
        JOIN vw_alertas_sensor a ON a.idAlerta = ua.fkAlerta
        WHERE ua.fkUsuario = ?
        ORDER BY ua.dataEnvio DESC, a.idAlerta DESC
        LIMIT 50;
    `, [idUsuario]);
}

function listarPorSensorDia(idSensor, data) {
    return database.executar(`
        SELECT idAlerta, classificacao,
               DATE_FORMAT(dataHora, '%H:%i:%s') AS inicio,
               DATE_FORMAT(dataHoraFim, '%H:%i:%s') AS fim,
               ppmInicial, ppmPico
        FROM vw_alertas_sensor
        WHERE idSensor = ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY) AND (dataHoraFim IS NULL OR dataHoraFim >= ?)
        ORDER BY dataHora, idAlerta;
    `, [idSensor, data, data]);
}

function marcarVisualizado(idAlerta, idUsuario) {
    return database.executar(`
        DELETE FROM UsuarioAlerta
        WHERE fkAlerta = ? AND fkUsuario = ?;
    `, [idAlerta, idUsuario]);
}

module.exports = {
    listarPorUsuario,
    listarPorSensorDia,
    marcarVisualizado
};
