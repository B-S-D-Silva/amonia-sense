var alertaModel = require("../models/alertaModel");
var { idValido } = require("../utils/validacao");

function formatarPpm(ppm) {
    return ppm.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ppm";
}

function descreverAlerta(evaporador, ppmInicial, ppmPico, emAndamento) {
    return "Evaporador " + evaporador +
        " · inicial " + formatarPpm(ppmInicial) +
        " · pico " + formatarPpm(ppmPico) +
        (emAndamento ? " · em andamento" : "");
}

// GET /alertas/usuario/:idUsuario
async function listarPorUsuario(req, res) {
    var idUsuario = idValido(req.params.idUsuario);
    if (idUsuario === null) {
        return res.sendStatus(400);
    }

    try {
        var alertas = await alertaModel.listarPorUsuario(idUsuario);
        res.set("Cache-Control", "no-store");
        return res.status(200).json(alertas.map(function (alerta) {
            var ppmInicial = Number(alerta.ppmInicial);
            var ppmPico = Number(alerta.ppmPico);
            var emAndamento = alerta.dataHoraFim === null || alerta.dataHoraFim === undefined;
            return {
                idAlerta: alerta.idAlerta,
                classificacao: alerta.classificacao,
                dataHora: alerta.dataHora,
                dataHoraFim: alerta.dataHoraFim === undefined ? null : alerta.dataHoraFim,
                dataEnvio: alerta.dataEnvio,
                evaporador: alerta.evaporador,
                ppmInicial: ppmInicial,
                ppmPico: ppmPico,
                emAndamento: emAndamento,
                descricao: descreverAlerta(alerta.evaporador, ppmInicial, ppmPico, emAndamento)
            };
        }));
    } catch (erro) {
        console.error("Erro ao listar os alertas:", erro.message);
        return res.sendStatus(500);
    }
}

// DELETE /alertas/:idAlerta/usuario/:idUsuario
async function marcarVisualizado(req, res) {
    var idAlerta = idValido(req.params.idAlerta);
    var idUsuario = idValido(req.params.idUsuario);
    if (idAlerta === null || idUsuario === null) {
        return res.sendStatus(400);
    }

    try {
        var resultado = await alertaModel.marcarVisualizado(idAlerta, idUsuario);
        return res.sendStatus(resultado.affectedRows > 0 ? 204 : 404);
    } catch (erro) {
        console.error("Erro ao marcar o alerta como visto:", erro.message);
        return res.sendStatus(500);
    }
}

module.exports = {
    listarPorUsuario,
    marcarVisualizado
};
