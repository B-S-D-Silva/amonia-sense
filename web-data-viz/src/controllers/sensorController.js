var sensorModel = require("../models/sensorModel");
var { idValido } = require("../utils/validacao");
var { statusAoVivo } = require("../utils/medidas");

// GET /sensores/endereco/:idEndereco
async function listarComStatus(req, res) {
    var idEndereco = idValido(req.params.idEndereco);
    if (idEndereco === null) {
        return res.sendStatus(400);
    }

    try {
        var sensores = await sensorModel.listarComStatus(idEndereco);
        res.set("Cache-Control", "no-store");
        return res.status(200).json(sensores.map(function (sensor) {
            var aoVivo = statusAoVivo(sensor);
            return {
                idSensor: sensor.idSensor,
                evaporador: sensor.evaporador,
                ultimaPpm: sensor.ultimaPpm === null ? null : Number(sensor.ultimaPpm),
                ativo: aoVivo.ativo
            };
        }));
    } catch (erro) {
        console.error("Erro ao listar os sensores:", erro.message);
        return res.sendStatus(500);
    }
}

module.exports = {
    listarComStatus
};
