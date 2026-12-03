// Conexão com o MySQL compartilhada pela leitura serial e pelo simulador.
// As credenciais vêm do mesmo arquivo usado pelo site: web-data-viz/.env.dev
const path = require('path');
const mysql = require('mysql2');

require('dotenv').config({
    path: path.resolve(__dirname, '..', '..', 'web-data-viz', '.env.dev'),
    quiet: true
});

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    port: Number(process.env.DB_PORT)
}).promise();

module.exports = { pool };
