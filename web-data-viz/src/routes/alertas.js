var express = require("express");
var router = express.Router();

var alertaController = require("../controllers/alertaController");

router.get("/usuario/:idUsuario", function (req, res) {
    alertaController.listarPorUsuario(req, res);
});

router.delete("/:idAlerta/usuario/:idUsuario", function (req, res) {
    alertaController.marcarVisualizado(req, res);
});

module.exports = router;
