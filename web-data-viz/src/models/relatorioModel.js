var database = require("../database/config");

function buscarMinutosComVazamento(idEndereco, inicio, fimExclusivo) {
    return database.executar(`
        SELECT idSensor, evaporador, DATE_FORMAT(dataHora, '%Y-%m-%d %H:%i') AS minuto
        FROM vw_leituras_vazamento
        WHERE idEndereco = ? AND dataHora >= ? AND dataHora < ?
        GROUP BY idSensor, evaporador, minuto
        ORDER BY idSensor, minuto
    `, [idEndereco, inicio, fimExclusivo]);
}

module.exports = {
    buscarMinutosComVazamento
};
