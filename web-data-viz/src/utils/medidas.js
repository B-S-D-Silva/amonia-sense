function numeroOuNulo(valor) {
    return valor === null || valor === undefined ? null : Number(valor);
}

function converterHora(linha) {
    return { hora: Number(linha.hora), pico: numeroOuNulo(linha.pico), ultima: numeroOuNulo(linha.ultima) };
}

function statusAoVivo(linha) {
    var ativo = Boolean(Number(linha.ativo));
    return { atual: ativo ? numeroOuNulo(linha.ultimaPpm) : null, ativo: ativo };
}

function montarMedidasEndereco(sensores, horas) {
    return sensores.map(function (sensor) {
        var status = statusAoVivo(sensor);
        return {
            idSensor: sensor.idSensor,
            evaporador: sensor.evaporador,
            horas: horas
                .filter(function (linha) { return linha.idSensor === sensor.idSensor; })
                .map(converterHora),
            atual: status.atual,
            ativo: status.ativo
        };
    });
}

module.exports = { numeroOuNulo, converterHora, statusAoVivo, montarMedidasEndereco };
