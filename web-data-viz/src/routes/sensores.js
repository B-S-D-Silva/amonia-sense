var express = require("express");
var router = express.Router();

var sensorController = require("../controllers/sensorController");

router.get("/endereco/:idEndereco", function (req, res) {
    sensorController.listarComStatus(req, res);
});

module.exports = router;
