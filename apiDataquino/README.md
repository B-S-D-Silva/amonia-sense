<img src="https://user-images.githubusercontent.com/46379117/189931169-9df7b283-bf43-4af4-8154-b1669862090e.png" width="1000px">

_Data Acquisition Arduino API = API Arduino para Aquisição de Dados_

<hr>

# Como usar

1. Certifique-se de que o Arduino está em funcionamento e capturando dado do sensor de gás.

1. Clone este repositório em sua máquina.

1. Acesse o arquivo **main.js** e parametrize:

- Gostaria de efetuar a inserção dos dados capturados no Banco de Dados? **Linha 11 - HABILITAR_OPERACAO_INSERIR;**

- Para configurar as credenciais do banco de dados: adicione as credenciais para inserção no banco MySQL (**Linhas 22 - 26**) e ajuste seu INSERT para que esteja de acordo com a tabela que receberá as medidas (**Linhas 66 e 67**).

4. Acesse o local deste repositório no terminal (GitBash ou VSCode) e execute os comandos abaixo:

```
npm i
``` 
_O comando acima irá instalar as bibliotecas necessárias para o funcionamento da API. As bibliotecas a serem instaladas estão listadas no arquivo **package.json** então é muito importante que este não seja alterado. Será criada uma nova pasta/diretório chamado **node_modules** quando o comando for finalizado, que é onde as bibliotecas estão localizadas. Não altere a pasta/diretório._

```
npm start
``` 

_O comando acima irá iniciar sua API e efetuar os comandos de acordo com a sua parametrização feita nos passos anteriores._

5. Para visualizar o painel, inicie a API com `npm start` e abra **http://localhost:3300**. Os dados também estão disponíveis nos endpoints **http://localhost:3300/sensores/gas** e **http://localhost:3300/sensores/gas/estado**. O endpoint de estado informa o último PPM e marca o sensor como inativo quando não recebe novas leituras por 10 segundos. O painel depende do Arduino estar conectado e enviando leituras; sem ele, o endpoint `/sensores/gas` retorna uma lista vazia. A folha de estilos do painel é carregada de `web-data-viz/public/css/styleDash.css`, então mantenha essa pasta ao lado de `apiDataquino`.

Se a porta 3300 já estiver em uso, encerre a outra aplicação que a está usando ou, no PowerShell, execute `$env:PORT=3301` antes de `npm start` e abra **http://localhost:3301**.

6. Caso queira parar a API, tecle **CTRL+C** no terminal em que a API está rodando.
