(function (global) {
    'use strict';

    // Relatórios de vazamento da unidade do usuário, calculados pela API a partir do banco.

    function formatarDuracao(minutos) {
        var horas = Math.floor(minutos / 60);
        var restante = minutos % 60;

        if (horas === 0) return restante + ' min';
        if (restante === 0) return horas + ' h';
        return horas + ' h ' + restante + ' min';
    }

    function idEndereco() {
        return global.sessionStorage.getItem('ID_ENDERECO');
    }

    function dataValida(dataISO) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dataISO || '')) return false;

        var partes = dataISO.split('-').map(Number);
        var data = new Date(partes[0], partes[1] - 1, partes[2]);

        return data.getFullYear() === partes[0] &&
            data.getMonth() === partes[1] - 1 &&
            data.getDate() === partes[2];
    }

    async function buscar(url) {
        var resposta = await global.fetch(url, { cache: 'no-store' });
        if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
        return resposta.json();
    }

    // [{ dia, dataISO, duracaoTotalMinutos, quantidadeVazamentos }] para cada dia do mês.
    function criarMes(ano, mes) {
        return buscar('/relatorios/endereco/' + encodeURIComponent(idEndereco()) +
            '/mes/' + ano + '-' + String(mes).padStart(2, '0'));
    }

    // { dataISO, duracaoTotalMinutos, vazamentos: [...] } ou null se a data for inválida ou der erro.
    async function obterDia(dataISO) {
        if (!dataValida(dataISO)) return null;

        try {
            var relatorio = await buscar('/relatorios/endereco/' + encodeURIComponent(idEndereco()) +
                '/dia/' + dataISO);
            var sala = global.sessionStorage.getItem('NOME_UNIDADE') || '';
            relatorio.vazamentos.forEach(function (vazamento) {
                vazamento.sala = sala;
            });
            return relatorio;
        } catch (erro) {
            console.error('Erro ao carregar o relatório do dia:', erro);
            return null;
        }
    }

    global.RelatoriosVazamentos = {
        criarMes: criarMes,
        obterDia: obterDia,
        formatarDuracao: formatarDuracao
    };
})(window);
