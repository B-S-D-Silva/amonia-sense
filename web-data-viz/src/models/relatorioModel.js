var database = require("../database/config");

// Minutos em que algum sensor da unidade teve pico acima de 1 ppm (limite de alerta),
// entre inicio (inclusive) e fimExclusivo.
function buscarMinutosComVazamento(idEndereco, inicio, fimExclusivo) {
    return database.executar(`
        SELECT s.idSensor, s.evaporador, DATE_FORMAT(d.dataHora, '%Y-%m-%d %H:%i') AS minuto
        FROM Dado_captado d
        JOIN Sensor s ON s.idSensor = d.fkSensor
        WHERE s.fkEndereco = ? AND d.dataHora >= ? AND d.dataHora < ?
        GROUP BY s.idSensor, s.evaporador, minuto
        HAVING MAX(d.concentracaoAmonia) > 1
        ORDER BY s.idSensor, minuto
    `, [idEndereco, inicio, fimExclusivo]);
}

module.exports = {
    buscarMinutosComVazamento
};
