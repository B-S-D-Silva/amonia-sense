var express = require("express");
var router = express.Router();

var medidaModel = require("../models/medidaModel");
var medidaController = require("../controllers/medidaController");

router.get("/ultimas/:idAquario", function (req, res) {
    medidaController.buscarUltimasMedidas(req, res);
});

router.get("/tempo-real/:idAquario", function (req, res) {
    medidaController.buscarMedidasEmTempoReal(req, res);
})

router.get("/evaporador-1/:data", async function (req, res) {
    const data = req.params.data;
    const dia = new Date(data + "T00:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(dia.getTime()) ||
        dia.toISOString().slice(0, 10) !== data) {
        return res.sendStatus(400);
    }

    try {
        const leituras = await medidaModel.buscarLeiturasEvaporador1(data);
        res.set("Cache-Control", "no-store");
        if (req.query.tempoReal === "1") {
            const recentes = await medidaModel.buscarLeiturasRecentesEvaporador1(data);
            return res.json({ horas: leituras, recentes: recentes.reverse() });
        }
        res.json(leituras);
    } catch (erro) {
        console.error("Erro ao consultar o Evaporador 1:", erro.message);
        res.sendStatus(500);
    }
});

module.exports = router;