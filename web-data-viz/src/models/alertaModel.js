var database = require("../database/config");

// Alertas pendentes do usuário (os que ainda estão em UsuarioAlerta). A ordem segue a data de
// envio: um alerta que acabou de virar crítico é reenviado e sobe para o topo.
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

// Vazamentos (alertas) que estiveram ativos no dia, em ordem cronológica ("Alertas do dia" do
// evaporador): abertos antes do fim do dia e ainda abertos ou encerrados depois do início dele.
// Assim um vazamento que atravessa a meia-noite aparece nos dois dias.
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
