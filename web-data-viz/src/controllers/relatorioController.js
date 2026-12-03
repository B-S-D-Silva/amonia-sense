var relatorioModel = require("../models/relatorioModel");
var { idValido, dataValida, mesValido } = require("../utils/validacao");
var { montarMes, montarDia } = require("../utils/vazamentos");

function formatarISO(data) {
    return data.toISOString().slice(0, 10);
}

// GET /relatorios/endereco/:idEndereco/mes/:mes  (mes = AAAA-MM)
async function mes(req, res) {
    var idEndereco = idValido(req.params.idEndereco);
    if (idEndereco === null || !mesValido(req.params.mes)) {
        return res.sendStatus(400);
    }

    var partes = req.params.mes.split("-").map(Number);
    var inicio = formatarISO(new Date(Date.UTC(partes[0], partes[1] - 1, 1)));
    var fimExclusivo = formatarISO(new Date(Date.UTC(partes[0], partes[1], 1)));

    try {
        var minutos = await relatorioModel.buscarMinutosComVazamento(idEndereco, inicio, fimExclusivo);
        res.set("Cache-Control", "no-store");
        return res.status(200).json(montarMes(minutos, partes[0], partes[1]));
    } catch (erro) {
        console.error("Erro ao montar o relatório mensal:", erro.message);
        return res.sendStatus(500);
    }
}

// GET /relatorios/endereco/:idEndereco/dia/:data  (data = AAAA-MM-DD)
async function dia(req, res) {
    var idEndereco = idValido(req.params.idEndereco);
    var data = req.params.data;
    if (idEndereco === null || !dataValida(data)) {
        return res.sendStatus(400);
    }

    var partes = data.split("-").map(Number);
    var fimExclusivo = formatarISO(new Date(Date.UTC(partes[0], partes[1] - 1, partes[2] + 1)));

    try {
        var minutos = await relatorioModel.buscarMinutosComVazamento(idEndereco, data, fimExclusivo);
        res.set("Cache-Control", "no-store");
        return res.status(200).json(montarDia(minutos, data));
    } catch (erro) {
        console.error("Erro ao montar o relatório do dia:", erro.message);
        return res.sendStatus(500);
    }
}

module.exports = {
    mes,
    dia
};
