// Resposta falsa do Express para testar controllers sem servidor.
function respostaFalsa() {
  return {
    statusCode: 200, corpo: undefined,
    status(codigo) { this.statusCode = codigo; return this; },
    json(corpo) { this.corpo = corpo; return this; },
    send(corpo) { this.corpo = corpo; return this; },
    sendStatus(codigo) { this.statusCode = codigo; return this; },
    set() { return this; }
  };
}
module.exports = { respostaFalsa };
