var database = require("../database/config");

// Unidades (endereços) de uma empresa, para o select do cadastro.
// Nunca devolve o código de acesso.
function listarPorEmpresa(idEmpresa) {
    return database.executar(`
        SELECT idEndereco AS id, nome
        FROM Endereco
        WHERE fkEmpresa = ?
        ORDER BY nome;
    `, [idEmpresa]);
}

// Devolve [{ idEndereco }] se o código for o daquela unidade, ou [] se não for.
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
