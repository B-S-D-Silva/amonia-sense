var database = require("../database/config");

// Alertas pendentes do usuário (os que ainda estão em UsuarioAlerta), mais recentes primeiro.
function listarPorUsuario(idUsuario) {
    return database.executar(`
        SELECT a.idAlerta, a.classificacao, a.dataHora,
               s.evaporador, d.concentracaoAmonia AS ppm
        FROM UsuarioAlerta ua
        JOIN Alerta a ON a.idAlerta = ua.fkAlerta
        JOIN Sensor s ON s.idSensor = a.fkSensor
        JOIN Dado_captado d ON d.idDado = a.fkDado AND d.fkSensor = a.fkSensor
        WHERE ua.fkUsuario = ?
        ORDER BY a.dataHora DESC, a.idAlerta DESC
        LIMIT 50;
    `, [idUsuario]);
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
    marcarVisualizado
};
