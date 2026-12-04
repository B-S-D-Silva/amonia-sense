-- Migração segura: cria/substitui apenas a view usada pelo dashboard; não altera tabelas nem dados.
-- Execute uma vez no banco amonia_sense após as tabelas Sensor e Dado_captado existirem.
CREATE OR REPLACE VIEW vw_medidas_dashboard AS
SELECT
    d.idDado,
    s.idSensor,
    s.evaporador,
    s.fkEndereco AS idEndereco,
    d.concentracaoAmonia AS ppm,
    d.dataHora,
    CASE
        WHEN d.concentracaoAmonia IS NULL THEN 'Sensor inativo'
        WHEN d.concentracaoAmonia <= 1 THEN 'Estável'
        WHEN d.concentracaoAmonia <= 20 THEN 'Alerta'
        ELSE 'Alerta Crítico'
    END AS estado
FROM Dado_captado d
JOIN Sensor s ON s.idSensor = d.fkSensor;
