function idValido(valor) {
    if (!/^[1-9]\d*$/.test(String(valor ?? ''))) return null;
    return Number(valor);
}

function dataValida(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor || '')) return false;
    var dia = new Date(valor + 'T00:00:00Z');
    return !Number.isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === valor;
}

function mesValido(valor) {
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(valor || '');
}

module.exports = { idValido, dataValida, mesValido };
