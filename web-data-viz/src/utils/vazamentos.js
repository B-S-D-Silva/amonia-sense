// Um vazamento é uma sequência de minutos seguidos em que o sensor teve leitura de alerta (a partir de 10 ppm).
// Recebe as linhas { idSensor, evaporador, minuto: 'AAAA-MM-DD HH:MM' } (só minutos com vazamento).

function minutoAbsoluto(minuto) {
    var partes = minuto.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/).slice(1).map(Number);
    return Date.UTC(partes[0], partes[1] - 1, partes[2], partes[3], partes[4]) / 60000;
}

function horaDoMinuto(minuto) {
    return minuto.slice(11, 16);
}

function formatarFim(ultimoMinuto) {
    if (horaDoMinuto(ultimoMinuto) === '23:59') return '00:00 (+1 dia)';
    var depois = new Date((minutoAbsoluto(ultimoMinuto) + 1) * 60000);
    return String(depois.getUTCHours()).padStart(2, '0') + ':' + String(depois.getUTCMinutes()).padStart(2, '0');
}

function agruparVazamentos(minutos) {
    var ordenados = minutos.slice().sort(function (a, b) {
        return a.idSensor - b.idSensor || a.minuto.localeCompare(b.minuto);
    });
    var vazamentos = [];
    var atual = null;

    function fechar() {
        if (!atual) return;
        vazamentos.push({
            sensor: 'Sensor ' + atual.idSensor,
            evaporador: 'Evaporador ' + atual.evaporador,
            inicio: horaDoMinuto(atual.primeiro),
            fim: formatarFim(atual.ultimo),
            duracaoMinutos: atual.duracao
        });
        atual = null;
    }

    ordenados.forEach(function (linha) {
        var continua = atual && atual.idSensor === linha.idSensor &&
            minutoAbsoluto(linha.minuto) - minutoAbsoluto(atual.ultimo) === 1;
        if (continua) {
            atual.ultimo = linha.minuto;
            atual.duracao++;
        } else {
            fechar();
            atual = { idSensor: linha.idSensor, evaporador: linha.evaporador, primeiro: linha.minuto, ultimo: linha.minuto, duracao: 1 };
        }
    });
    fechar();

    return vazamentos.sort(function (a, b) {
        return a.inicio.localeCompare(b.inicio) || a.sensor.localeCompare(b.sensor);
    });
}

function montarDia(minutos, dataISO) {
    var vazamentos = agruparVazamentos(minutos.filter(function (linha) {
        return linha.minuto.slice(0, 10) === dataISO;
    }));
    return {
        dataISO: dataISO,
        duracaoTotalMinutos: vazamentos.reduce(function (total, v) { return total + v.duracaoMinutos; }, 0),
        vazamentos: vazamentos
    };
}

function montarMes(minutos, ano, mes) {
    var totalDias = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    var dias = [];
    for (var dia = 1; dia <= totalDias; dia++) {
        var dataISO = ano + '-' + String(mes).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
        var resumo = montarDia(minutos, dataISO);
        dias.push({
            dia: dia,
            dataISO: dataISO,
            duracaoTotalMinutos: resumo.duracaoTotalMinutos,
            quantidadeVazamentos: resumo.vazamentos.length
        });
    }
    return dias;
}

module.exports = { agruparVazamentos, montarDia, montarMes };
