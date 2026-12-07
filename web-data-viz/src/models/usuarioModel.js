var database = require("../database/config");

function autenticar(email, senha) {
    var instrucaoSql = `
        SELECT u.idUsuario AS id, u.nome, l.email,
               e.idEndereco, e.nome AS nomeUnidade,
               emp.nomeFantasia AS nomeEmpresa
        FROM Usuario u
        INNER JOIN Login l ON l.fkUsuario = u.idUsuario
        INNER JOIN Endereco e ON e.idEndereco = u.fkEndereco
        INNER JOIN Empresa emp ON emp.idEmpresa = e.fkEmpresa
        WHERE l.email = ? AND l.senha = ?;
    `;

    return database.executar(instrucaoSql, [email, senha]);
}

// Grava o usuário e o login juntos: se o login falhar (ex.: e-mail repetido),
// o usuário também não fica gravado.
function cadastrar(nome, documento, telefone, email, dtNasc, senha, idEndereco) {
    return database.transacao(async function (executar) {
        var resultadoUsuario = await executar(`
            INSERT INTO Usuario (nome, documento, telefone, dtNasc, fkEndereco)
            VALUES (?, ?, ?, ?, ?);
        `, [nome, documento, telefone, dtNasc, idEndereco]);

        await executar(`
            INSERT INTO Login (email, senha, fkUsuario)
            VALUES (?, ?, ?);
        `, [email, senha, resultadoUsuario.insertId]);

        return resultadoUsuario;
    });
}

module.exports = {
    autenticar,
    cadastrar
};
