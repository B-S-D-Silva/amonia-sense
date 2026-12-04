(function (global) {
    'use strict';

    var horarios = Array.from({ length: 24 }, function (_, hora) {
        return String(hora).padStart(2, '0') + ':00';
    });

    var nomesMes = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    // Os evaporadores são os sensores da unidade do usuário, gravados na sessão pelo login.
    function lerSensoresDaSessao() {
        try {
            var sensores = JSON.parse(global.sessionStorage.getItem('SENSORES') || '[]');
            return Array.isArray(sensores) ? sensores : [];
        } catch (_) {
            return [];
        }
    }

    var evaporadores = lerSensoresDaSessao().map(function (sensor) {
        return {
            id: Number(sensor.idSensor),
            nome: 'Evaporador ' + sensor.evaporador,
            sensor: 'Sensor ' + sensor.idSensor
        };
    });

    var INTERVALO_ATUALIZACAO_MS = 2000;

    function formatarISO(data) {
        return data.getFullYear() + '-' +
            String(data.getMonth() + 1).padStart(2, '0') + '-' +
            String(data.getDate()).padStart(2, '0');
    }

    function dataHojeISO() {
        return formatarISO(new Date());
    }

    function adicionarDias(dataISO, quantidade) {
        var partes = dataISO.split('-').map(Number);
        var data = new Date(partes[0], partes[1] - 1, partes[2] + quantidade);
        return formatarISO(data);
    }

    function formatarDataBR(dataISO) {
        var partes = dataISO.split('-');
        return partes[2] + '/' + partes[1] + '/' + partes[0];
    }

    function rotuloData(dataISO) {
        var hoje = dataHojeISO();

        if (dataISO === hoje) return 'Hoje';
        if (dataISO === adicionarDias(hoje, -1)) return 'Ontem';
        return formatarDataBR(dataISO);
    }

    function formatarDataLonga(dataISO) {
        var partes = dataISO.split('-').map(Number);
        var data = new Date(partes[0], partes[1] - 1, partes[2]);
        var semana = [
            'domingo', 'segunda-feira', 'terça-feira', 'quarta-feira',
            'quinta-feira', 'sexta-feira', 'sábado'
        ];

        return formatarDataBR(dataISO) + ' · ' + semana[data.getDay()];
    }

    function formatarPpm(valor) {
        return Number.isFinite(valor) ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '—';
    }

    function mesAtual() {
        var hoje = dataHojeISO();
        var partes = hoje.split('-').map(Number);
        var ano = partes[0];
        var mes = partes[1];
        var totalDias = new Date(ano, mes, 0).getDate();
        var primeiroDiaSemana = new Date(ano, mes - 1, 1).getDay();
        var dias = [];

        for (var dia = 1; dia <= totalDias; dia++) {
            var iso = ano + '-' +
                String(mes).padStart(2, '0') + '-' +
                String(dia).padStart(2, '0');

            dias.push({
                dia: dia,
                iso: iso,
                futuro: iso > hoje,
                hoje: iso === hoje
            });
        }

        return {
            ano: ano,
            mes: mes,
            nome: nomesMes[mes - 1],
            inicio: dias[0].iso,
            primeiroDiaSemana: primeiroDiaSemana,
            dias: dias
        };
    }

    function obterEstado(valor) {
        if (!Number.isFinite(valor)) {
            return { rotulo: 'Inativo', acao: 'Sem captação de dados', chave: 'inactive' };
        }

        // Limites da equipe (NR-9 e NR-15): estável abaixo de 10 ppm; alerta de 10 até
        // menos de 20; crítico a partir de 20.
        if (valor < 10) {
            return { rotulo: 'Estável', acao: 'Manter rotina', chave: 'stable' };
        }

        if (valor < 20) {
            return { rotulo: 'Alerta', acao: 'Verificar área', chave: 'attention' };
        }

        return { rotulo: 'Alerta crítico', acao: 'Evacuar área', chave: 'critical' };
    }

    // Converte as horas devolvidas pela API em vetores de 24 posições.
    function capturasDasHoras(horas) {
        var leituras = Array(24).fill(null);
        var picos = Array(24).fill(null);
        (horas || []).forEach(function (hora) {
            leituras[hora.hora] = Number(hora.ultima);
            picos[hora.hora] = Number(hora.pico);
        });
        return { leituras: leituras, picos: picos };
    }

    // Hoje: status ao vivo da API. Outro dia: ativo se houve leitura, atual = última hora com leitura.
    function definirStatus(capturas, item, dataISO) {
        if (dataISO === dataHojeISO()) {
            capturas.ativo = item.ativo === true;
            capturas.atual = capturas.ativo && Number.isFinite(item.atual) ? item.atual : null;
        } else {
            var validas = capturas.leituras.filter(Number.isFinite);
            capturas.ativo = validas.length > 0;
            capturas.atual = capturas.ativo ? validas[validas.length - 1] : null;
        }
        return capturas;
    }

    function capturasVazias() {
        return { leituras: Array(24).fill(null), picos: Array(24).fill(null), recentes: [], alertas: [], ativo: false, atual: null };
    }

    // Leituras de todos os sensores da unidade; repete a cada 2 s enquanto a data for hoje.
    async function acompanharEndereco(idEndereco, data, renderizar) {
        var capturasPorSensor = [];

        try {
            var resposta = await fetch('/medidas/endereco/' + encodeURIComponent(idEndereco) + '/' + encodeURIComponent(data), { cache: 'no-store' });
            if (!resposta.ok) throw new Error('HTTP ' + resposta.status);

            var dados = await resposta.json();
            capturasPorSensor = dados.map(function (item) {
                var capturas = definirStatus(capturasDasHoras(item.horas), item, data);
                capturas.idSensor = item.idSensor;
                return capturas;
            });
        } catch (erro) {
            console.error('Erro ao consultar as leituras da unidade:', erro);
        }

        renderizar(capturasPorSensor);

        if (data === dataHojeISO()) {
            global.setTimeout(function () { acompanharEndereco(idEndereco, data, renderizar); }, INTERVALO_ATUALIZACAO_MS);
        }
    }

    // Leituras de um sensor; repete a cada 2 s enquanto a data for hoje.
    async function acompanharSensor(idSensor, data, renderizar, tempoReal) {
        var consultarTempoReal = tempoReal || data === dataHojeISO();
        var capturas = capturasVazias();

        try {
            var resposta = await fetch('/medidas/sensor/' + encodeURIComponent(idSensor) + '/' + encodeURIComponent(data) +
                (consultarTempoReal ? '?tempoReal=1' : ''), { cache: 'no-store' });
            if (!resposta.ok) throw new Error('HTTP ' + resposta.status);

            var dados = await resposta.json();
            capturas = definirStatus(capturasDasHoras(dados.horas), dados, data);
            capturas.recentes = dados.recentes || [];
            capturas.alertas = dados.alertas || [];
        } catch (erro) {
            console.error('Erro ao consultar as leituras do sensor:', erro);
        }

        renderizar(capturas);

        if (data === dataHojeISO()) {
            global.setTimeout(function () { acompanharSensor(idSensor, data, renderizar, tempoReal); }, INTERVALO_ATUALIZACAO_MS);
        }
    }

    function obterResumo(evaporador, dataISO, capturas) {
        capturas = capturas || capturasVazias();
        var leituras = capturas.leituras;
        var validas = leituras.filter(Number.isFinite);
        var atual = Object.prototype.hasOwnProperty.call(capturas, 'atual')
            ? capturas.atual
            : (validas.length ? validas[validas.length - 1] : null);
        var picos = capturas.picos ? capturas.picos : leituras;
        var pico = validas.length ? Math.max.apply(null, picos.filter(Number.isFinite)) : null;
        var captacaoInativa = capturas.ativo === false || atual === null;
        var estado = captacaoInativa ? obterEstado(null) : obterEstado(atual);
        // Alertas gravados pela API de captura (vw_alertas_sensor): um por vazamento, com o PPM
        // da primeira leitura (inicial) e o maior PPM do vazamento (pico). fim = null: em andamento.
        var alertas = (capturas.alertas || []).map(function (alerta) {
            var critico = alerta.classificacao === 'Alerta Crítico';
            return {
                inicio: alerta.inicio,
                fim: alerta.fim === undefined ? null : alerta.fim,
                ppmInicial: Number(alerta.ppmInicial),
                ppmPico: Number(alerta.ppmPico),
                chave: critico ? 'critical' : 'attention',
                rotulo: critico ? 'Alerta crítico' : 'Alerta'
            };
        });

        return {
            leituras: leituras,
            atual: atual,
            pico: pico,
            estado: estado,
            alertas: alertas
        };
    }

    function obterEvaporador(id) {
        var idNumerico = Number(id);

        return evaporadores.find(function (evaporador) {
            return evaporador.id === idNumerico;
        });
    }

    global.DadosEvaporadores = {
        evaporadores: evaporadores,
        horarios: horarios,
        obterEvaporador: obterEvaporador,
        obterResumo: obterResumo,
        capturasDasHoras: capturasDasHoras,
        capturasVazias: capturasVazias,
        acompanharEndereco: acompanharEndereco,
        acompanharSensor: acompanharSensor,
        obterEstado: obterEstado,
        mesAtual: mesAtual,
        dataHojeISO: dataHojeISO,
        adicionarDias: adicionarDias,
        formatarISO: formatarISO,
        formatarDataBR: formatarDataBR,
        formatarDataLonga: formatarDataLonga,
        formatarPpm: formatarPpm,
        rotuloData: rotuloData
    };
})(window);
