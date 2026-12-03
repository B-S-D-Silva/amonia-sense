var express = require("express");
var router = express.Router();

var medidaController = require("../controllers/medidaController");

router.get("/sensor/:idSensor/:data", function (req, res) {
    medidaController.porSensor(req, res);
});

router.get("/endereco/:idEndereco/:data", function (req, res) {
    medidaController.porEndereco(req, res);
});

module.exports = router;
