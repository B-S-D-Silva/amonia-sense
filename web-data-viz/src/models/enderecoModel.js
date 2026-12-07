var database = require("../database/config");

function listarPorEmpresa(idEmpresa) {
    return database.executar(`
        SELECT idEndereco AS id, nome
        FROM Endereco
        WHERE fkEmpresa = ?
        ORDER BY nome;
    `, [idEmpresa]);
}

function validarCodigo(idEndereco, codigoAcesso) {
    return database.executar(`
        SELECT idEndereco
        FROM Endereco
        WHERE idEndereco = ? AND codigoAcesso = ?;
    `, [idEndereco, codigoAcesso]);
}

module.exports = {
    listarPorEmpresa,
    validarCodigo
};
