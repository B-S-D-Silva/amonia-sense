-- ATENÇÃO: este script apaga o banco amonia_sense e todos os dados dele antes de recriá-lo.
-- Ele pode ser executado quantas vezes for preciso.
DROP DATABASE IF EXISTS amonia_sense;
CREATE DATABASE IF NOT EXISTS amonia_sense;
USE amonia_sense;

CREATE TABLE IF NOT EXISTS Empresa (
    idEmpresa INT PRIMARY KEY AUTO_INCREMENT,
    nomeFantasia VARCHAR(45) NOT NULL,
    cnpj VARCHAR(15) UNIQUE NOT NULL
);

-- Cada endereço é uma unidade da empresa. O código de acesso é pedido no cadastro
-- para vincular o usuário a esta unidade.
CREATE TABLE IF NOT EXISTS Endereco (
    idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(45) NOT NULL,
    codigoAcesso VARCHAR(10) NOT NULL UNIQUE,
    UF CHAR(2) NOT NULL,
    cidade VARCHAR(50) NOT NULL,
    logradouro VARCHAR(100) NOT NULL,
    cep VARCHAR(8),
    fkEmpresa INT NOT NULL,
    CONSTRAINT fkEmpresaLocal FOREIGN KEY (fkEmpresa) REFERENCES Empresa (idEmpresa)
);

-- O usuário pertence a uma unidade; a empresa é obtida pelo endereço.
CREATE TABLE IF NOT EXISTS Usuario (
    idUsuario INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    documento VARCHAR(40) UNIQUE NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    dtNasc DATE NOT NULL,
    fkEndereco INT NOT NULL,
    CONSTRAINT fkEnderecoUsuario FOREIGN KEY (fkEndereco) REFERENCES Endereco(idEndereco)
);

CREATE TABLE IF NOT EXISTS Login (
    idLogin INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(60) NOT NULL,
    fkUsuario INT NOT NULL UNIQUE,
    CONSTRAINT fkUsuarioLogin FOREIGN KEY (fkUsuario) REFERENCES Usuario(idUsuario)
);

CREATE TABLE IF NOT EXISTS Sensor (
    idSensor INT PRIMARY KEY AUTO_INCREMENT,
    modelo VARCHAR(45) NOT NULL,
    tipo VARCHAR(45),
    evaporador VARCHAR(50),
    fkEndereco INT NOT NULL,
    CONSTRAINT fkEnderecoSensor FOREIGN KEY (fkEndereco) REFERENCES Endereco(idEndereco)
);

-- O índice (fkSensor, dataHora) acelera as consultas por sensor e por dia.
-- Todas as datas são DATETIME: gravadas e lidas no horário do servidor, sem conversão de fuso.
CREATE TABLE IF NOT EXISTS Dado_captado (
    idDado INT AUTO_INCREMENT,
    fkSensor INT,
    CONSTRAINT pkComposta PRIMARY KEY (idDado, fkSensor),
    concentracaoAmonia DECIMAL(10,2),
    dataHora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idxSensorDataHora (fkSensor, dataHora),
    CONSTRAINT fkDadoSensor FOREIGN KEY (fkSensor) REFERENCES Sensor(idSensor)
);

-- Um alerta por vazamento: abre na primeira leitura a partir de 10 ppm e fecha depois de
-- 5 leituras seguidas abaixo de 10 ppm.
--   fkDado      = leitura inicial (PPM inicial do alerta)
--   fkDadoPico  = maior leitura do vazamento (PPM pico), atualizada a cada leitura maior
--   dataHoraFim = fim do vazamento; NULL enquanto ele está em andamento
--   classificacao acompanha o pico: 'Alerta' abaixo de 20 ppm, 'Alerta Crítico' a partir de 20.
-- Índices: (fkSensor, dataHora) para os "Alertas do dia"; (fkSensor, dataHoraFim) para achar o alerta aberto.
CREATE TABLE IF NOT EXISTS Alerta (
    idAlerta INT PRIMARY KEY AUTO_INCREMENT,
    classificacao VARCHAR(30) NOT NULL,
    CONSTRAINT chkAlerta CHECK(classificacao IN ('Alerta', 'Alerta Crítico')),
    dataHora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    dataHoraFim DATETIME NULL,
    fkDado INT NOT NULL,
    fkDadoPico INT NOT NULL,
    fkSensor INT NOT NULL,
    INDEX idxAlertaSensorDataHora (fkSensor, dataHora),
    INDEX idxAlertaAberto (fkSensor, dataHoraFim),
    CONSTRAINT fkDadoAlerta
    FOREIGN KEY (fkDado, fkSensor)
    REFERENCES Dado_captado(idDado, fkSensor),
    CONSTRAINT fkDadoPicoAlerta
    FOREIGN KEY (fkDadoPico, fkSensor)
    REFERENCES Dado_captado(idDado, fkSensor)
);

-- Alertas pendentes de cada usuário: "Marcar como visto" no dashboard apaga a linha daqui.
CREATE TABLE IF NOT EXISTS UsuarioAlerta (
    fkUsuario INT,
    fkAlerta INT,
    dataEnvio DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (fkUsuario, fkAlerta),
    CONSTRAINT fkUsuarioAlerta
    FOREIGN KEY (fkUsuario) REFERENCES Usuario(idUsuario),
    CONSTRAINT fkAlertaUsuario
    FOREIGN KEY (fkAlerta) REFERENCES Alerta(idAlerta)
);

-- INSERT IGNORE: se o registro já existir (mesmo ID ou valor único), ele é mantido.
INSERT IGNORE INTO Empresa VALUES
(1, 'Frigorífico São Paulo', '12345678000101'),
(2, 'Frigorífico Curitiba', '98765432000199');

-- (idEndereco, nome, codigoAcesso, UF, cidade, logradouro, cep, fkEmpresa)
INSERT IGNORE INTO Endereco VALUES
(1, 'Unidade Zona Leste', 'ZL2026', 'SP', 'São Paulo', 'Av. Jacu-Pêssego, 1000', '03000000', 1),
(2, 'Unidade Industrial', 'CT2026', 'PR', 'Curitiba', 'Av. das Indústrias, 800', '80000000', 2),
(3, 'Unidade Paulista', 'PA2026', 'SP', 'São Paulo', 'Av. Paulista, 1500', '01310000', 1),
(4, 'Unidade Centro', 'CC2026', 'PR', 'Curitiba', 'Rua XV de Novembro, 300', '80020000', 2);

-- (idUsuario, nome, documento, telefone, dtNasc, fkEndereco)
INSERT IGNORE INTO Usuario VALUES
(1, 'Carlos Silva', '12345678850', '11999770001', '1990-05-15', 1),
(2, 'João Pedro', '12345678400', '11449770033', '1995-10-10', 3),
(3, 'Savio Silva', '12345678800', '11449770009', '2000-03-22', 1);

INSERT IGNORE INTO Login VALUES
(1, 'carlos@email.com', 'Carlos/123456', 1),
(2, 'joao@email.com', 'João/123456', 2),
(3, 'savio@email.com', 'Savio/123456', 3);

-- Um sensor por evaporador. O sensor 1 recebe as leituras do Arduino;
-- os demais recebem leituras do simulador (apiDataquino/src/simulador.js).
INSERT IGNORE INTO Sensor VALUES
(1, 'MQ-2', 'Sensor de Gás', '1', 1),
(2, 'MQ-2', 'Sensor de Gás', '2', 1),
(3, 'MQ-2', 'Sensor de Gás', '3', 1),
(4, 'MQ-2', 'Sensor de Gás', '4', 1),
(5, 'MQ-2', 'Sensor de Gás', '5', 1),
(6, 'MQ-2', 'Sensor de Gás', '6', 1),
(7, 'MQ-2', 'Sensor de Gás', '1', 2),
(8, 'MQ-2', 'Sensor de Gás', '2', 2),
(9, 'MQ-2', 'Sensor de Gás', '3', 2),
(10, 'MQ-2', 'Sensor de Gás', '1', 3),
(11, 'MQ-2', 'Sensor de Gás', '2', 3),
(12, 'MQ-2', 'Sensor de Gás', '3', 3),
(13, 'MQ-2', 'Sensor de Gás', '1', 4),
(14, 'MQ-2', 'Sensor de Gás', '2', 4),
(15, 'MQ-2', 'Sensor de Gás', '3', 4);

-- ---------------------------------------------------------------------------
-- VIEWS USADAS PELA API (web-data-viz/src/models)
--
-- As views não agrupam leituras: assim o MySQL junta a view à consulta da API e
-- continua usando o índice (fkSensor, dataHora), mesmo com centenas de milhares de
-- leituras por dia. Os agrupamentos (por hora, por minuto) ficam nas consultas da API,
-- já filtradas pela unidade/sensor e pela data.
--
-- Limites de PPM (os mesmos de apiDataquino/src/classificacao.js e do front):
-- 0 <= Estável < 10; 10 <= Alerta < 20; a partir de 20 = Alerta Crítico (NR-9 e NR-15).
-- No banco, eles ficam só no CASE de vw_medidas_dashboard.
-- ---------------------------------------------------------------------------

-- Cada leitura com o sensor, a unidade e o estado.
-- KPIs: gráfico por hora e leituras recentes (medidaModel); leitura atual, sensor ativo,
-- evaporadores ativos, em vazamento e estado geral (sensorModel).
CREATE OR REPLACE VIEW vw_medidas_dashboard AS
SELECT
    d.idDado,
    s.idSensor,
    s.evaporador,
    s.fkEndereco AS idEndereco,
    d.concentracaoAmonia AS ppm,
    d.dataHora,
    CASE
        WHEN d.concentracaoAmonia IS NULL THEN 'Sem leitura'
        WHEN d.concentracaoAmonia < 10 THEN 'Estável'
        WHEN d.concentracaoAmonia < 20 THEN 'Alerta'
        ELSE 'Alerta Crítico'
    END AS estado
FROM Dado_captado d
JOIN Sensor s ON s.idSensor = d.fkSensor;

-- Só as leituras acima do limite de alerta.
-- KPIs: dias com vazamento, duração total e maior duração (mensal); ocorrências,
-- duração total e sensores envolvidos (relatório do dia) — relatorioModel.
CREATE OR REPLACE VIEW vw_leituras_vazamento AS
SELECT idDado, idSensor, evaporador, idEndereco, ppm, dataHora, estado
FROM vw_medidas_dashboard
WHERE estado IN ('Alerta', 'Alerta Crítico');

-- Cada alerta (um por vazamento) com o PPM inicial, o PPM pico e a unidade.
-- KPIs: alertas do dia do evaporador (card e lista) e alertas pendentes do usuário
-- (alertaModel, junto com UsuarioAlerta).
CREATE OR REPLACE VIEW vw_alertas_sensor AS
SELECT
    a.idAlerta,
    a.classificacao,
    a.dataHora,
    a.dataHoraFim,
    a.fkSensor AS idSensor,
    s.evaporador,
    s.fkEndereco AS idEndereco,
    di.concentracaoAmonia AS ppmInicial,
    dp.concentracaoAmonia AS ppmPico,
    dp.dataHora AS dataHoraPico
FROM Alerta a
JOIN Dado_captado di ON di.idDado = a.fkDado AND di.fkSensor = a.fkSensor
JOIN Dado_captado dp ON dp.idDado = a.fkDadoPico AND dp.fkSensor = a.fkSensor
JOIN Sensor s ON s.idSensor = a.fkSensor;