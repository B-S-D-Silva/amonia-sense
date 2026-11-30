CREATE DATABASE amonia_sense;

USE amonia_sense;
CREATE TABLE Empresa (
    idEmpresa INT PRIMARY KEY AUTO_INCREMENT,
    nomeFantasia VARCHAR(45) NOT NULL,
    cnpj VARCHAR(15) UNIQUE NOT NULL
);

CREATE TABLE Usuario (
	idUsuario INT PRIMARY KEY AUTO_INCREMENT,
    nome VARCHAR(100) NOT NULL,
    documento VARCHAR(40) UNIQUE NOT NULL,
	telefone VARCHAR(20) NOT NULL,
    dtNasc DATE NOT NULL,
    fkEmpresa INT,
    CONSTRAINT fkEmpresaUsuario FOREIGN KEY (fkEmpresa) REFERENCES Empresa(idEmpresa)
);

CREATE TABLE Login (
	idLogin INT PRIMARY KEY AUTO_INCREMENT,
    email VARCHAR(100) NOT NULL UNIQUE,
    senha VARCHAR(60) NOT NULL,
    fkUsuario INT,
    CONSTRAINT fkUsuarioLogin FOREIGN KEY (fkUsuario) REFERENCES Usuario(idUsuario)
);

CREATE TABLE Endereco (
    idEndereco INT PRIMARY KEY AUTO_INCREMENT,
    UF char(2) NOT NULL,
    cidade VARCHAR(50) NOT NULL,
    rua VARCHAR(100) NOT NULL,
    cep VARCHAR(8),
    fkEmpresa INT,
    CONSTRAINT fkEmpresaLocal FOREIGN KEY (fkEmpresa) REFERENCES Empresa (idEmpresa)
);

CREATE TABLE Sensor (
    idSensor INT PRIMARY KEY AUTO_INCREMENT,
    modelo VARCHAR(45) NOT NULL,
    tipo VARCHAR(45),
    evaporador VARCHAR(50),
    fkEndereco INT,
    CONSTRAINT fkEnderecoSensor FOREIGN KEY (fkEndereco) REFERENCES Endereco(idEndereco)
);

-- ALTER TABLE Sensor modify column evaporador INT;
CREATE TABLE Dado_captado (
	idDado INT AUTO_INCREMENT,
    fkSensor INT,
	CONSTRAINT pkComposta PRIMARY KEY (idDado, fkSensor),
    concentracaoAmonia DECIMAL(10,2),
    dataHora TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fkDadoSensor FOREIGN KEY (fkSensor) REFERENCES Sensor(idSensor)
);

INSERT INTO Empresa VALUES
(DEFAULT, 'Frigorífico São Paulo', '12345678000101'),
(DEFAULT, 'Frigorífico Curitiba', '98765432000199');

INSERT INTO Usuario VALUES
(DEFAULT, 'Carlos Silva', '12345678900', '11999770001', '1990-05-15', 1),
(DEFAULT, 'João Santos', '98765432100', '11999550002', '1995-08-20', 2);


INSERT INTO Login VALUES
(DEFAULT,'carlos@email.com', 'Carlos/123456', 1),
(DEFAULT,'joao@email.com', 'João/123456', 2);

INSERT INTO Endereco VALUES
(DEFAULT, 'SP', 'São Paulo', 'Jacu-Pessegp, 1000', '03000000', 1),
(DEFAULT, 'PR', 'Curitiba', 'Av. das Indústrias, 800', '80000000', 2);

INSERT INTO Sensor VALUES
(DEFAULT, 'MQ-2', 'Sensor de Gás', '1',1),
(DEFAULT, 'MQ-2', 'Sensor de Gás', '2',1),
(DEFAULT, 'MQ-2', 'Sensor de Gás', '3',1),
(DEFAULT, 'MQ-2', 'Sensor de Gás', '1',1),
(DEFAULT, 'MQ-2', 'Sensor de Gás', '2',1),
(DEFAULT, 'MQ-2', 'Sensor de Gás', '2',1);

-- truncate Sensor;
select * from Sensor;

-- SELECT com todas as empresas e sensores
SELECT Empresa.idEmpresa AS 'ID Empresa', Sensor.idSensor AS 'ID Sensor', Empresa.nomeFantasia AS 'Empresa', Locall.UF, Sensor.evaporador AS 'Evaporador', Dado_captado.concentracaoAmonia AS 'PPM Vazado',
CASE
	WHEN concentracaoAmonia = 0 THEN 'Normal'
    WHEN concentracaoAmonia > 0 AND concentracaoAmonia < 10 THEN 'Alerta'
    WHEN concentracaoAmonia IS NULL THEN 'Sensor Inativo'
    ELSE 'Alerta Crítico' END AS 'Estado'
FROM Empresa JOIN Locall ON fkEmpresa = idEmpresa
JOIN Sensor ON fkLocal = idLocal
JOIN Dado_captado ON fkSensor = idSensor;

-- Informações de vazamento apenas da empresa 2
SELECT Empresa.nomeFantasia AS 'Empresa', Sensor.idSensor AS 'ID Sensor', Sensor.evaporador AS 'Evaporador', Dado_captado.concentracaoAmonia AS 'PPM Vazado',
CASE
	WHEN concentracaoAmonia = 0 THEN 'Normal'
    WHEN concentracaoAmonia > 0 AND concentracaoAmonia < 10 THEN 'Alerta'
    WHEN concentracaoAmonia IS NULL THEN 'Sensor Inativo'
    ELSE 'Alerta Crítico' END AS 'Estado'
FROM Empresa JOIN Locall ON fkEmpresa = idEmpresa
JOIN Sensor ON fkLocal = idLocal
JOIN Dado_captado ON fkSensor = idSensor
WHERE Empresa.idEmpresa = 2;

SELECT * FROM Dado_captado;
SELECT * FROM Sensor;