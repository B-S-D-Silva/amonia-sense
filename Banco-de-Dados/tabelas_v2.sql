-- DROP database amonia_sense;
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
    CONSTRAINT chkAlerta CHECK(classificacao IN ('Alerta', 'Alerta Crítico')),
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
    PRIMARY KEY (fkUsuario, fkAlerta),
    CONSTRAINT fkUsuarioAlerta
	FOREIGN KEY (fkUsuario) REFERENCES Usuario(idUsuario),
    CONSTRAINT fkAlertaUsuario
	FOREIGN KEY (fkAlerta) REFERENCES Alerta(idAlerta)
);

INSERT INTO Empresa VALUES
(1, 'Frigorífico São Paulo', '12345678000101');

INSERT INTO Usuario VALUES
(1, 'Carlos Silva', '12345678850', '11999770001', '1990-05-15', 1),
(2, 'João Pedro', '12345678400', '11449770033', '1995-10-10', 1),
(3, 'Savio Silva', '12345678800', '11449770009', '2000-03-22', 1);

INSERT INTO Login VALUES
(1, 'carlos@email.com', 'Carlos/123456', 1),
(2, 'joao@email.com', 'João/123456', 1),
(3, 'savio@email.com', 'Savio/123456', 1);

INSERT INTO Endereco VALUES
(1, 'SP', 'São Paulo', 'Jacu-Pessegp, 1000', '03000000', 1);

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
