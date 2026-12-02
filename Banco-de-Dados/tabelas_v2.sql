DROP database amonia_sense;
CREATE DATABASE IF NOT EXISTS amonia_sense;
USE amonia_sense;

CREATE TABLE IF NOT EXISTS Empresa (
    idEmpresa INT PRIMARY KEY AUTO_INCREMENT,
    nomeFantasia VARCHAR(45) NOT NULL,
    cnpj VARCHAR(15) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS Usuario (
	idUsuario INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    documento VARCHAR(40) UNIQUE NOT NULL,
	telefone VARCHAR(20) NOT NULL,
    dtNasc DATE NOT NULL,
    fkEmpresa INT,
    CONSTRAINT fkEmpresaUsuario FOREIGN KEY (fkEmpresa) REFERENCES Empresa(idEmpresa)
);

CREATE TABLE IF NOT EXISTS Login (
	idLogin INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(60) NOT NULL,
    fkUsuario INT,
    CONSTRAINT fkUsuarioLogin FOREIGN KEY (fkUsuario) REFERENCES Usuario(idUsuario)
);

CREATE TABLE IF NOT EXISTS Endereco (
    idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    UF char(2) NOT NULL,
    cidade VARCHAR(50) NOT NULL,
    logradouro VARCHAR(100) NOT NULL,
    cep VARCHAR(8),
    fkEmpresa INT,
    CONSTRAINT fkEmpresaLocal FOREIGN KEY (fkEmpresa) REFERENCES Empresa (idEmpresa)
);

CREATE TABLE IF NOT EXISTS Sensor (
    idSensor INT PRIMARY KEY AUTO_INCREMENT,
    modelo VARCHAR(45) NOT NULL,
    tipo VARCHAR(45),
    evaporador VARCHAR(50),
    fkEndereco INT,
    CONSTRAINT fkEnderecoSensor FOREIGN KEY (fkEndereco) REFERENCES Endereco(idEndereco)
);

-- ALTER TABLE Sensor modify column evaporador INT;
CREATE TABLE IF NOT EXISTS Dado_captado (
	idDado INT AUTO_INCREMENT,
    fkSensor INT,
	CONSTRAINT pkComposta PRIMARY KEY (idDado, fkSensor),
    concentracaoAmonia DECIMAL(10,2),
    dataHora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fkDadoSensor FOREIGN KEY (fkSensor) REFERENCES Sensor(idSensor)
);

CREATE TABLE Alerta (
    idAlerta INT PRIMARY KEY AUTO_INCREMENT,
    classificacao VARCHAR(30) NOT NULL,
    descricao VARCHAR(255),
    dataHora DATETIME DEFAULT CURRENT_TIMESTAMP,
    fkDado INT,
    fkSensor INT,
    CONSTRAINT fkDadoAlerta
	FOREIGN KEY (fkDado, fkSensor)
	REFERENCES Dado_captado(idDado, fkSensor)
);

CREATE TABLE UsuarioAlerta (
    fkUsuario INT,
    fkAlerta INT,
    dataEnvio DATETIME DEFAULT CURRENT_TIMESTAMP,
    dataVisualizacao DATETIME,
    statusLeitura VARCHAR(20) DEFAULT 'Não visualizado',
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

INSERT IGNORE INTO Usuario VALUES
(1, 'Carlos Silva', '12345678900', '11999770001', '1990-05-15', 1),
(2, 'João Santos', '98765432100', '11999550002', '1995-08-20', 2);


INSERT IGNORE INTO Login VALUES
(1, 'carlos@email.com', 'Carlos/123456', 1),
(2, 'joao@email.com', 'João/123456', 2);

INSERT IGNORE INTO Endereco VALUES
(1, 'SP', 'São Paulo', 'Jacu-Pessegp, 1000', '03000000', 1),
(2, 'PR', 'Curitiba', 'Av. das Indústrias, 800', '80000000', 2);

-- Um sensor por evaporador (1 a 6), igual ao dashboard (public/js/dados-evaporadores.js).
-- O sensor 1 recebe as leituras do Arduino (apiDataquino/main.js usa fkSensor = 1).
-- ON DUPLICATE KEY UPDATE corrige o evaporador de sensores que já existam no banco.
INSERT INTO Sensor VALUES
(1, 'MQ-2', 'Sensor de Gás', '1', 1),
(2, 'MQ-2', 'Sensor de Gás', '2', 1),
(3, 'MQ-2', 'Sensor de Gás', '3', 1),
(4, 'MQ-2', 'Sensor de Gás', '4', 1),
(5, 'MQ-2', 'Sensor de Gás', '5', 1),
(6, 'MQ-2', 'Sensor de Gás', '6', 1);

-- truncate Sensor;
select * from Sensor;

-- SELECT com todas as empresas e sensores
SELECT Empresa.idEmpresa AS 'ID Empresa', Sensor.idSensor AS 'ID Sensor', Empresa.nomeFantasia AS 'Empresa', Endereco.UF, Sensor.evaporador AS 'Evaporador', Dado_captado.concentracaoAmonia AS 'PPM Vazado',
CASE
	WHEN concentracaoAmonia = 0 THEN 'Normal'
    WHEN concentracaoAmonia > 0 AND concentracaoAmonia < 10 THEN 'Alerta'
    WHEN concentracaoAmonia IS NULL THEN 'Sensor Inativo'
    ELSE 'Alerta Crítico' END AS 'Estado'
FROM Empresa JOIN Endereco ON Endereco.fkEmpresa = Empresa.idEmpresa
JOIN Sensor ON Sensor.fkEndereco = Endereco.idEndereco
JOIN Dado_captado ON Dado_captado.fkSensor = Sensor.idSensor;

-- Informações de vazamento apenas da empresa 2
SELECT Empresa.nomeFantasia AS 'Empresa', Sensor.idSensor AS 'ID Sensor', Sensor.evaporador AS 'Evaporador', Dado_captado.concentracaoAmonia AS 'PPM Vazado',
CASE
	WHEN concentracaoAmonia = 0 THEN 'Normal'
    WHEN concentracaoAmonia > 0 AND concentracaoAmonia < 10 THEN 'Alerta'
    WHEN concentracaoAmonia IS NULL THEN 'Sensor Inativo'
    ELSE 'Alerta Crítico' END AS 'Estado'
FROM Empresa JOIN Endereco ON Endereco.fkEmpresa = Empresa.idEmpresa
JOIN Sensor ON Sensor.fkEndereco = Endereco.idEndereco
JOIN Dado_captado ON Dado_captado.fkSensor = Sensor.idSensor
WHERE Empresa.idEmpresa = 2;

SELECT * FROM Dado_captado;
SELECT * FROM Sensor;
