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
