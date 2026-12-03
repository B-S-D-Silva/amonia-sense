var mysql = require("mysql2");

// CONEXÃO DO BANCO MYSQL SERVER
var mySqlConfig = {
    host: process.env.DB_HOST,
    database: process.env.DB_DATABASE,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT
};

function executar(instrucao, valores = []) {

    if (process.env.AMBIENTE_PROCESSO !== "producao" && process.env.AMBIENTE_PROCESSO !== "desenvolvimento") {
        return Promise.reject(new Error("AMBIENTE NÃO CONFIGURADO EM .env"));
    }

    return new Promise(function (resolve, reject) {
        var conexao = mysql.createConnection(mySqlConfig);

        conexao.connect(function (erroConexao) {
            if (erroConexao) {
                conexao.destroy();
                reject(erroConexao);
                return;
            }

            conexao.query(instrucao, valores, function (erro, resultados) {
                conexao.end(function (erroEncerramento) {
                    if (erro) {
                        reject(erro);
                    } else if (erroEncerramento) {
                        reject(erroEncerramento);
                    } else {
                        resolve(resultados);
                    }
                });
            });
        });
    });
}

// Executa várias instruções na mesma conexão, dentro de uma transação.
// O callback recebe executar(instrucao, valores). Se ele terminar sem erro, faz commit;
// se der erro, faz rollback e repassa o erro.
function transacao(callback) {

    if (process.env.AMBIENTE_PROCESSO !== "producao" && process.env.AMBIENTE_PROCESSO !== "desenvolvimento") {
        return Promise.reject(new Error("AMBIENTE NÃO CONFIGURADO EM .env"));
    }

    var conexao = mysql.createConnection(mySqlConfig).promise();

    function executarNaTransacao(instrucao, valores = []) {
        return conexao.query(instrucao, valores).then(function (resposta) {
            return resposta[0];
        });
    }

    return conexao.connect()
        .then(function () { return conexao.beginTransaction(); })
        .then(function () { return callback(executarNaTransacao); })
        .then(function (resultado) {
            return conexao.commit().then(function () { return resultado; });
        })
        .catch(function (erro) {
            return conexao.rollback().catch(function () { }).then(function () { throw erro; });
        })
        .finally(function () {
            return conexao.end().catch(function () { conexao.destroy(); });
        });
}

module.exports = {
    executar,
    transacao
};