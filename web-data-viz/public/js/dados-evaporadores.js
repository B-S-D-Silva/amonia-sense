(function (global) {
    'use strict';

    var horarios = Array.from({ length: 24 }, function (_, hora) {
        return String(hora).padStart(2, '0') + ':00';
    });

    var nomesMes = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    var evaporadores = [
        {
            id: 1,
            nome: 'Evaporador 1',
            sensor: 'Sensor 1',
            leiturasHoje: Array(24).fill(0)
        },
        {
            id: 2,
            nome: 'Evaporador 2',
            sensor: 'Sensor 2',
            leiturasHoje: Array(24).fill(null)
        },
        {
            id: 3,
            nome: 'Evaporador 3',
            sensor: 'Sensor 3',
            leiturasHoje: Array(24).fill(null)
        },
        {
            id: 4,
            nome: 'Evaporador 4',
            sensor: 'Sensor 4',
            leiturasHoje: Array(24).fill(null)
        },
        {
            id: 5,
            nome: 'Evaporador 5',
            sensor: 'Sensor 5',
            leiturasHoje: Array(24).fill(null)
        },
        {
            id: 6,
            nome: 'Evaporador 6',
            sensor: 'Sensor 6',
            leiturasHoje: Array(24).fill(null)
        }
    ];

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

    function gerarPpmSimulado(evaporador) {
        var restantes = evaporador.amostrasEmAlerta || 0;
        if (restantes === 0 && Math.random() < 0.02) restantes = 5;

        evaporador.amostrasEmAlerta = Math.max(0, restantes - 1);
        var centesimos = restantes > 0 ? 100 + Math.floor(Math.random() * 700) : Math.floor(Math.random() * 100);
        return centesimos / 100;
    }

    function atualizarSimulacoes() {
        var hora = new Date().getHours();
        evaporadores.slice(1).forEach(function (evaporador) {
            evaporador.leiturasHoje[hora] = gerarPpmSimulado(evaporador);
        });
    }

    function acompanharSimulacao(evaporador, renderizar) {
        var recentes = [];
        function atualizar() {
            var agora = new Date();
            var ppm = gerarPpmSimulado(evaporador);
            evaporador.leiturasHoje[agora.getHours()] = ppm;
            recentes.push({ horario: agora.toLocaleTimeString("pt-BR"), ppm: ppm });
            if (recentes.length > 60) recentes.shift();
            renderizar({ leituras: evaporador.leiturasHoje.slice(), recentes: recentes });
            setTimeout(atualizar, 1000);
        }
        atualizar();
    }

    function obterLeituras(evaporador, dataISO) {
        if (dataISO === dataHojeISO()) return evaporador.leiturasHoje.slice();
        return Array(24).fill(evaporador.id === 1 ? 0 : null);
    }

    function obterEstado(valor) {
        if (valor < 1) {
            return { rotulo: 'Estável', acao: 'Manter rotina', chave: 'stable' };
        }

        if (valor < 20) {
            return { rotulo: 'Alerta', acao: 'Verificar área', chave: 'attention' };
        }

        return { rotulo: 'Alerta crítico', acao: 'Evacuar área', chave: 'critical' };
    }

    async function acompanharEvaporador1(data, renderizar, tempoReal = false) {
        try {
            var resposta = await fetch('/medidas/evaporador-1/' + encodeURIComponent(data) + (tempoReal ? '?tempoReal=1' : ''));
            if (!resposta.ok) throw new Error('HTTP ' + resposta.status);

            var dados = await resposta.json();
            var horas = tempoReal ? dados.horas : dados;
            var leituras = Array(24).fill(null);
            var picos = Array(24).fill(null);
            horas.forEach(function (hora) {
                leituras[hora.hora] = Number(hora.ultima);
                picos[hora.hora] = Number(hora.pico);
            });
            renderizar({ leituras: leituras, picos: picos, recentes: tempoReal ? dados.recentes : [] });
        } catch (erro) {
            console.error('Erro ao atualizar o Evaporador 1:', erro);
            renderizar({ leituras: Array(24).fill(null), erro: true });
        } finally {
            if (data === dataHojeISO()) {
                setTimeout(function () { acompanharEvaporador1(data, renderizar, tempoReal); }, 1000);
            }
        }
    }

    function obterResumo(evaporador, dataISO, capturas) {
        var leituras = capturas ? capturas.leituras : obterLeituras(evaporador, dataISO);
        var validas = leituras.filter(Number.isFinite);
        var atual = validas.length ? validas[validas.length - 1] : null;
        var picos = capturas && capturas.picos ? capturas.picos : leituras;
        var pico = validas.length ? Math.max.apply(null, picos.filter(Number.isFinite)) : null;
        var estado = atual === null ?
            { rotulo: capturas && capturas.erro ? 'Leitura indisponível' : 'Sem leitura', acao: 'Aguardando dados do sensor', chave: 'stable' } :
            obterEstado(atual);
        var alertas = [];

        picos.forEach(function (valor, indice) {
            if (!Number.isFinite(valor)) return;
            var estadoLeitura = obterEstado(valor);

            if (estadoLeitura.chave !== 'stable') {
                alertas.push({
                    valor: valor,
                    horario: horarios[indice],
                    chave: estadoLeitura.chave,
                    rotulo: estadoLeitura.rotulo
                });
            }
        });

        return {
            leituras: leituras,
            atual: atual,
            pico: pico,
            estado: estado,
            alertas: alertas
        };
    }

    function obterEstadoDoDia(dataISO, evaporador) {
        var ranking = { stable: 0, attention: 1, critical: 2 };
        var pior = 'stable';
        var alvos = evaporador ? [evaporador] : evaporadores;

        alvos.forEach(function (item) {
            var resumo = obterResumo(item, dataISO);
            var chave = obterEstado(resumo.pico).chave;

            if (ranking[chave] > ranking[pior]) {
                pior = chave;
            }
        });

        if (pior === 'critical') return obterEstado(20);
        if (pior === 'attention') return obterEstado(1);
        return obterEstado(0);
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
        obterLeituras: obterLeituras,
        obterResumo: obterResumo,
        acompanharEvaporador1: acompanharEvaporador1,
        atualizarSimulacoes: atualizarSimulacoes,
        acompanharSimulacao: acompanharSimulacao,
        obterEstado: obterEstado,
        obterEstadoDoDia: obterEstadoDoDia,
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
