var database = require("../database/config");

// Sensores de uma unidade, na ordem dos evaporadores.
function listarPorEndereco(idEndereco) {
    return database.executar(`
        SELECT idSensor, evaporador
        FROM Sensor
        WHERE fkEndereco = ?
        ORDER BY CAST(evaporador AS UNSIGNED), idSensor;
    `, [idEndereco]);
}

// Última leitura de cada sensor (vw_medidas_dashboard) e se ele está ativo (leitura há no máximo 10 s).
var colunasStatus = `
    s.idSensor, s.evaporador,
    (SELECT v.ppm FROM vw_medidas_dashboard v
      WHERE v.idSensor = s.idSensor
      ORDER BY v.dataHora DESC, v.idDado DESC LIMIT 1) AS ultimaPpm,
    (SELECT MAX(v.dataHora) >= DATE_SUB(NOW(), INTERVAL 10 SECOND) FROM vw_medidas_dashboard v
      WHERE v.idSensor = s.idSensor) AS ativo
`;

function listarComStatus(idEndereco) {
    return database.executar(`
        SELECT ${colunasStatus}
        FROM Sensor s
        WHERE s.fkEndereco = ?
        ORDER BY CAST(s.evaporador AS UNSIGNED), s.idSensor;
    `, [idEndereco]);
}

function buscarStatus(idSensor) {
    return database.executar(`
        SELECT ${colunasStatus}
        FROM Sensor s
        WHERE s.idSensor = ?;
    `, [idSensor]);
}

module.exports = {
    listarPorEndereco,
    listarComStatus,
    buscarStatus
};
