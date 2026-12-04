var database = require("../database/config");

// Minutos em que algum sensor da unidade teve leitura acima do limite de alerta,
// entre inicio (inclusive) e fimExclusivo. O limite fica na view vw_leituras_vazamento.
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
