var medidaModel = require("../models/medidaModel");
var sensorModel = require("../models/sensorModel");
var alertaModel = require("../models/alertaModel");
var { idValido, dataValida } = require("../utils/validacao");
var { converterHora, numeroOuNulo, statusAoVivo, montarMedidasEndereco } = require("../utils/medidas");

// GET /medidas/sensor/:idSensor/:data[?tempoReal=1]
// Devolve também os vazamentos (alertas) ativos no dia, com PPM inicial e pico (vw_alertas_sensor).
async function porSensor(req, res) {
    var idSensor = idValido(req.params.idSensor);
    var data = req.params.data;
    if (idSensor === null || !dataValida(data)) {
        return res.sendStatus(400);
    }

    try {
        var horas = await medidaModel.buscarHorasSensor(idSensor, data);
        var recentes = req.query.tempoReal === "1"
            ? await medidaModel.buscarRecentesSensor(idSensor, data)
            : [];
        var alertas = await alertaModel.listarPorSensorDia(idSensor, data);
        var status = await sensorModel.buscarStatus(idSensor);
        if (status.length === 0) {
            return res.sendStatus(404);
        }

        res.set("Cache-Control", "no-store");
        var aoVivo = statusAoVivo(status[0]);
        return res.status(200).json({
            horas: horas.map(converterHora),
            recentes: recentes.reverse().map(function (leitura) {
                return Object.assign({}, leitura, { ppm: numeroOuNulo(leitura.ppm) });
            }),
            alertas: alertas.map(function (alerta) {
                return Object.assign({}, alerta, {
                    ppmInicial: numeroOuNulo(alerta.ppmInicial),
                    ppmPico: numeroOuNulo(alerta.ppmPico)
                });
            }),
            atual: aoVivo.atual,
            ativo: aoVivo.ativo
        });
    } catch (erro) {
        console.error("Erro ao consultar as medidas do sensor:", erro.message);
        return res.sendStatus(500);
    }
}

// GET /medidas/endereco/:idEndereco/:data
async function porEndereco(req, res) {
    var idEndereco = idValido(req.params.idEndereco);
    var data = req.params.data;
    if (idEndereco === null || !dataValida(data)) {
        return res.sendStatus(400);
    }

    try {
        var sensores = await sensorModel.listarComStatus(idEndereco);
        var horas = await medidaModel.buscarHorasEndereco(idEndereco, data);
        res.set("Cache-Control", "no-store");
        return res.status(200).json(montarMedidasEndereco(sensores, horas));
    } catch (erro) {
        console.error("Erro ao consultar as medidas da unidade:", erro.message);
        return res.sendStatus(500);
    }
}

module.exports = {
    porSensor,
    porEndereco
};
