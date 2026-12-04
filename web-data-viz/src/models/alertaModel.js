var database = require("../database/config");

// Alertas pendentes do usuário (os que ainda estão em UsuarioAlerta), mais recentes primeiro.
function listarPorUsuario(idUsuario) {
    return database.executar(`
        SELECT a.idAlerta, a.classificacao, a.dataHora,
               a.evaporador, a.ppm
        FROM UsuarioAlerta ua
        JOIN vw_alertas_sensor a ON a.idAlerta = ua.fkAlerta
        WHERE ua.fkUsuario = ?
        ORDER BY a.dataHora DESC, a.idAlerta DESC
        LIMIT 50;
    `, [idUsuario]);
}

// Alertas gravados para um sensor em um dia, em ordem cronológica ("Alertas do dia" do evaporador).
function listarPorSensorDia(idSensor, data) {
    return database.executar(`
        SELECT idAlerta, classificacao, DATE_FORMAT(dataHora, '%H:%i:%s') AS horario, ppm
        FROM vw_alertas_sensor
        WHERE idSensor = ? AND dataHora >= ? AND dataHora < DATE_ADD(?, INTERVAL 1 DAY)
        ORDER BY dataHora, idAlerta;
    `, [idSensor, data, data]);
}

// "Marcar como visto": tira o alerta da lista de pendentes do usuário.
// O alerta continua gravado em Alerta para os relatórios.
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
