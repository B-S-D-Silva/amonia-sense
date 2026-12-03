// Monta as respostas das rotas de medidas a partir das linhas do banco.
// O mysql2 devolve DECIMAL como texto, então os valores são convertidos para número.

function numeroOuNulo(valor) {
    return valor === null || valor === undefined ? null : Number(valor);
}

function converterHora(linha) {
    return { hora: Number(linha.hora), pico: numeroOuNulo(linha.pico), ultima: numeroOuNulo(linha.ultima) };
}

// Status ao vivo de um sensor: ativo = última leitura há no máximo 10 s.
function statusAoVivo(linha) {
    var ativo = Boolean(Number(linha.ativo));
    return { atual: ativo ? numeroOuNulo(linha.ultimaPpm) : null, ativo: ativo };
}

// Um item por sensor da unidade, inclusive os que ainda não têm leituras no dia.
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
