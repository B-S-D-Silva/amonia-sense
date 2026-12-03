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

// Última leitura de cada sensor e se ele está ativo (leitura há no máximo 10 s).
var colunasStatus = `
    s.idSensor, s.evaporador,
    (SELECT d.concentracaoAmonia FROM Dado_captado d
      WHERE d.fkSensor = s.idSensor
      ORDER BY d.dataHora DESC, d.idDado DESC LIMIT 1) AS ultimaPpm,
    (SELECT TIMESTAMPDIFF(SECOND, MAX(d.dataHora), NOW()) <= 10 FROM Dado_captado d
      WHERE d.fkSensor = s.idSensor) AS ativo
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
