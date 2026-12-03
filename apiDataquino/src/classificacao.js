// Limites de amônia definidos pela equipe:
// até 1 ppm = estável; acima de 1 até 20 ppm = alerta; acima de 20 ppm = alerta crítico.
const LIMITE_ALERTA = 1;
const LIMITE_CRITICO = 20;

const NIVEL = { estavel: 0, alerta: 1, critico: 2 };

function classificar(ppm) {
    if (ppm > LIMITE_CRITICO) return 'critico';
    if (ppm > LIMITE_ALERTA) return 'alerta';
    return 'estavel';
}

// Só gera alerta quando a situação piora (estável → alerta, estável/alerta → crítico).
function deveGerarAlerta(anterior, atual) {
    return NIVEL[atual] > NIVEL[anterior];
}

// Valor gravado em Alerta.classificacao (deve bater com o CHECK da tabela).
function rotulo(classe) {
    return classe === 'critico' ? 'Alerta Crítico' : 'Alerta';
}

module.exports = { LIMITE_ALERTA, LIMITE_CRITICO, classificar, deveGerarAlerta, rotulo };
