var express = require("express");
var router = express.Router();

var relatorioController = require("../controllers/relatorioController");

router.get("/endereco/:idEndereco/mes/:mes", function (req, res) {
    relatorioController.mes(req, res);
});

router.get("/endereco/:idEndereco/dia/:data", function (req, res) {
    relatorioController.dia(req, res);
});

module.exports = router;
