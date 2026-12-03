// Validação dos parâmetros recebidos nas rotas.

// Devolve o id como número inteiro positivo, ou null se não for válido.
function idValido(valor) {
    if (!/^[1-9]\d*$/.test(String(valor ?? ''))) return null;
    return Number(valor);
}

// Aceita datas no formato AAAA-MM-DD que existam no calendário.
function dataValida(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor || '')) return false;
    var dia = new Date(valor + 'T00:00:00Z');
    return !Number.isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === valor;
}

// Aceita meses no formato AAAA-MM.
function mesValido(valor) {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(valor || '');
}

module.exports = { idValido, dataValida, mesValido };
