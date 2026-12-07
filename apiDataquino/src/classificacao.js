const LIMITE_ALERTA = 10;
const LIMITE_CRITICO = 20;

function classificar(ppm) {
    if (ppm >= LIMITE_CRITICO) return 'critico';
    if (ppm >= LIMITE_ALERTA) return 'alerta';
    return 'estavel';
}

function rotulo(classe) {
    return classe === 'critico' ? 'Alerta Crítico' : 'Alerta';
}

module.exports = { LIMITE_ALERTA, LIMITE_CRITICO, classificar, rotulo };
