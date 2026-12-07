<img width="1024" height="572" alt="imagemgit" src="https://github.com/user-attachments/assets/7620abec-0f9c-42e8-b35f-4c1c2a63e79d" />

## AmoniaSense

Protótipo acadêmico de Internet das Coisas (IoT) para apoiar o monitoramento de vazamentos de amônia em ambientes de refrigeração industrial de frigoríficos bovinos. A proposta combina sensores, aquisição de dados, armazenamento e visualização para ajudar a identificar situações que exigem atenção.

> **Importante — uso didático:** o protótipo utiliza o sensor analógico MQ-2 como representação de leitura de gases. Ele não é um detector seletivo nem homologado para medir amônia em aplicações industriais. Uma instalação real deve usar sensores específicos para NH₃, como MQ-137, ou detectores eletroquímicos certificados, além de seguir as normas e orientações de segurança aplicáveis.

## Acessar a interface

As páginas institucionais podem ser abertas direto pelo GitHub Pages:

| Página | Acesso |
| --- | --- |
| Página inicial | [AmoniaSense](https://b-s-d-silva.github.io/amonia-sense/web-data-viz/public/index.html) |
| Simulador financeiro | [Calculadora](https://b-s-d-silva.github.io/amonia-sense/web-data-viz/public/calculadora.html) |

O GitHub Pages hospeda só arquivos estáticos: ele não executa a API Node.js nem se conecta ao MySQL. Por isso, **login, cadastro e dashboards só funcionam com o projeto rodando localmente** (veja [Como executar localmente](#como-executar-localmente)). A publicação é automatizada pelo GitHub Actions quando há atualização na branch `main`.

## O que o protótipo faz

- **Leitura de gás:** o sensor conectado ao Arduino (sensor 1) envia leituras pela serial, que são gravadas no banco.
- **Simulador:** os demais sensores recebem leituras simuladas, gravadas no banco a cada 2 segundos, para demonstrar várias unidades e evaporadores com um único Arduino.
- **Unidades e código de acesso:** cada empresa tem unidades (endereços). No cadastro, o usuário escolhe a empresa, a unidade e informa o código de acesso daquela unidade; depois do login ele vê apenas a sua unidade.
- **Alertas:** cada vazamento gera um alerta, aberto na primeira leitura a partir de 10 ppm e entregue a todos os usuários da unidade. O alerta guarda o PPM inicial e o PPM pico, atualizado a cada leitura maior; quando o pico chega a 20 ppm, o alerta vira crítico e volta para os pendentes de todos. Ele termina depois de 5 leituras seguidas abaixo de 10 ppm, ou quando o sensor fica mais de 60 s sem enviar leituras. No dashboard, o usuário pode marcar o alerta como visto.
- **Dashboards e relatórios:** visão diária por evaporador, leituras em tempo real, relatório mensal e relatório de vazamentos do dia, todos calculados a partir do banco.
- **Simulador financeiro:** estimativas de perdas por paralisação, custo de implementação de sensores e passivo trabalhista.

### Limites de amônia

| Concentração | Classificação |
| --- | --- |
| de 0 até menos de 10 ppm | Estável |
| de 10 até menos de 20 ppm | Alerta (nível de ação, NR-9) |
| a partir de 20 ppm | Alerta Crítico (limite de tolerância, NR-15) |

Um **vazamento**, nos relatórios, é uma sequência de minutos seguidos com leitura a partir de 10 ppm.

## Componentes do repositório

| Caminho | Conteúdo |
| --- | --- |
| [`web-data-viz/`](web-data-viz/) | Site (HTML, CSS e JavaScript em `public/`) e API do site em Node.js/Express (`app.js` e `src/`): cadastro, login, medidas, alertas e relatórios. |
| [`apiDataquino/`](apiDataquino/) | API da serial (`main.js`): lê o Arduino, roda o simulador e grava leituras e alertas no MySQL (`src/`). |
| [`Banco-de-Dados/tabelas_v2.sql`](Banco-de-Dados/tabelas_v2.sql) | Script do banco `amonia_sense`, com dados de teste. |
| [`arduíno/codigo.c`](arduíno/codigo.c) | Código do Arduino que envia as leituras do sensor pela serial. |
| [`.github/workflows/pages.yml`](.github/workflows/pages.yml) | Workflow de publicação do site no GitHub Pages. |

## Como executar localmente

Pré-requisitos: Node.js e MySQL. O Arduino é opcional: sem ele, o sensor 1 aparece como inativo e os outros continuam com dados simulados.

1. **Configure o banco.** As credenciais ficam em `web-data-viz/.env.dev` (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`) e valem para as duas APIs. Ajuste a porta e o usuário para o seu MySQL.

2. **Crie o banco** rodando [`Banco-de-Dados/tabelas_v2.sql`](Banco-de-Dados/tabelas_v2.sql) no MySQL Workbench ou no terminal.

   > **Atenção:** o script começa com `DROP DATABASE IF EXISTS amonia_sense` e **apaga todos os dados** desse banco antes de recriá-lo. Ele pode ser executado quantas vezes for preciso.

3. **Inicie a API da serial e o simulador:**

   ```bash
   cd apiDataquino
   npm install
   npm start
   ```

   A porta serial pode ser informada pela variável `ARDUINO_PORT` ou como argumento; a comunicação usa **9600 baud**. Para desligar o simulador, mude `HABILITAR_SIMULADOR` para `false` em `main.js`.

4. **Inicie o site** em outro terminal:

   ```bash
   cd web-data-viz
   npm install
   npm start
   ```

   Acesse [http://localhost:3333](http://localhost:3333).

### Contas e códigos de teste

| Unidade | Empresa | Código de acesso | Sensores |
| --- | --- | --- | --- |
| Unidade Zona Leste | Frigorífico São Paulo | `ZL2026` | 1–6 (o sensor 1 é o Arduino) |
| Unidade Industrial | Frigorífico Curitiba | `CT2026` | 7–9 |
| Unidade Paulista | Frigorífico São Paulo | `PA2026` | 10–12 |
| Unidade Centro | Frigorífico Curitiba | `CC2026` | 13–15 |

| Login | Senha | Unidade |
| --- | --- | --- |
| `carlos@email.com` | `Carlos/123456` | Unidade Zona Leste |
| `savio@email.com` | `Savio/123456` | Unidade Zona Leste |
| `joao@email.com` | `João/123456` | Unidade Paulista |

As senhas ficam em texto puro no banco, porque este é um projeto de demonstração.

### Testes

Os testes automáticos usam o executor embutido do Node (`node --test`):

```bash
cd web-data-viz && npm test
cd apiDataquino && npm test
```

## Tecnologias

- **Interface:** HTML5, CSS3 e JavaScript.
- **APIs:** Node.js, Express e SerialPort.
- **Persistência:** MySQL, com a biblioteca `mysql2`.
- **Hardware do protótipo didático:** Arduino e sensor MQ-2.
- **Hospedagem das páginas estáticas:** GitHub Pages e GitHub Actions.

## Instituição

São Paulo Tech School (SPTech)<br>
Curso de Tecnologia da Informação / Análise e Desenvolvimento de Sistemas
