// Limites de amônia definidos pela equipe, seguindo as normas brasileiras:
// 0 <= estável < 10 ppm; 10 <= alerta < 20 ppm (nível de ação, NR-9);
// a partir de 20 ppm = alerta crítico (limite de tolerância da NR-15, evacuação).
const LIMITE_ALERTA = 10;
const LIMITE_CRITICO = 20;

function classificar(ppm) {
    if (ppm >= LIMITE_CRITICO) return 'critico';
    if (ppm >= LIMITE_ALERTA) return 'alerta';
    return 'estavel';
}

// Valor gravado em Alerta.classificacao (deve bater com o CHECK da tabela).
function rotulo(classe) {
    return classe === 'critico' ? 'Alerta Crítico' : 'Alerta';
}

module.exports = { LIMITE_ALERTA, LIMITE_CRITICO, classificar, rotulo };
