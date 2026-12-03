var enderecoModel = require("../models/enderecoModel");
var { idValido } = require("../utils/validacao");

async function listarPorEmpresa(req, res) {
    var idEmpresa = idValido(req.params.idEmpresa);
    if (idEmpresa === null) {
        return res.status(400).send("Empresa inválida.");
    }

    try {
        var unidades = await enderecoModel.listarPorEmpresa(idEmpresa);
        return res.status(200).json(unidades);
    } catch (erro) {
        console.error("Houve um erro ao listar as unidades:", erro);
        return res.status(500).send("Não foi possível carregar as unidades.");
    }
}

module.exports = {
    listarPorEmpresa
};
