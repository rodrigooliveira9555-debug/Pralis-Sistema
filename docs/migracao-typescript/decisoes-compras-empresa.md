# Migração Compras/Empresa — decisões e perguntas para o Rodrigo (22/12/2026)

Sessão "Compras/Empresa" da migração de 22/12/2026 (Salário Mínimo, Dados da Empresa, Fornecedores, Contratos, Cotação). O Zé mandou
não parar para perguntar: cada escolha abaixo segue o que o código e os documentos já indicam. A sessão principal passa isto para o
`PROJECT_BRAIN/11_DECISOES_PENDENTES.md` (P-novas) e para o `DESIGN_SYSTEM.md` ao publicar.

## Salário Mínimo Vigente (PR 1)
- **Onde o dado mora:** continua no documento do Compras (`cicluz-compras-v1 › salariosMinimos`), gravado pelo servidor, como a frente 1 fez
  com Horários Empresa e Feriados. Motivo: o contrato do site antigo (`compras/contratos.js`, ainda em JavaScript) calcula o valor pelo
  mínimo vigente; trocar o lugar do dado agora pediria uma segunda leitura no contrato. Sem migration. Quando o contrato virar React, o
  mínimo pode ir para tabela própria (pergunta abaixo).
- **Regras numa fonte só:** `servidor/shared/src/salario-minimo.ts`. O site antigo usa a cópia gerada (`dist/acessos/salario-minimo-dominio.js`);
  as funções repetidas saíram de `dist/compras/dominio.js`, e os testes delas foram de `tests/compras-dominio.cjs` para
  `tests/salario-minimo-dominio.cjs` (os mesmos casos).
- **"Hoje" no servidor:** o dia em São Paulo (`hojeNoNegocio`), e não o relógio do servidor, que pode estar noutro fuso. Antes era o dia do
  aparelho.
- **O botão "Cadastrar salário mínimo" do contrato:** antes abria uma janela dentro do contrato. Agora abre a tela nova noutra aba, já no
  valor novo (`/novo/salario-minimo?novo=1`), para o contrato em preenchimento não se perder; quando a pessoa volta para a aba do contrato,
  o valor é lido de novo do servidor e o contrato calcula na hora (como antes).
- **Quem vê e quem grava:** os mesmos de antes (quem lê / grava o documento do Compras). O servidor agora confere isso também na gravação.

### Perguntas para o Rodrigo
- **P-nova (Salário Mínimo):** quem deve poder cadastrar o salário mínimo? Hoje é qualquer pessoa que grava em Compras. Deve ser só quem
  cuida de contratos, ou só o administrador?

## Dados da Empresa (PR 2, migration 0100)
- **P-104 / P-107 (o Zé mandou não perguntar):** os dados pessoais de quem assina pela empresa (CPF, RG, órgão, WhatsApp, e-mail, nascimento,
  gênero, nacionalidade, estado civil, profissão, endereço e a representação legal, com os dados de quem representa) saíram do documento
  do Compras e foram para a tabela `empresa_responsaveis`, **cifrados campo a campo** com o módulo que já existia
  (`servidor/api/src/cripto/dados-pessoais.ts`, AES-256-GCM). O CPF tem hash para busca. **A chave é a mesma `DADOS_PESSOAIS_CHAVE` do DP,
  da ConPlus e dos Clientes**: nenhuma variável nova. Antes de publicar, confira que ela existe no Coolify. Sem ela, a tela mostra os dados
  como estão, não copia nada e não deixa gravar (503 com aviso).
- **Abertos, como nos Clientes (P-71, 14):** o cargo e o nome do assinante continuam no documento, porque a Produção, os locais e os contratos
  leem dali. A empresa (CNPJ, razão social, nome fantasia, regime, endereço) é dado de pessoa jurídica e continua aberta no documento.
- **A cópia (dados do aparelho são sagrados):** na primeira leitura de quem grava no Compras, cada assinante com dado pessoal no documento
  vai para a tabela, junto com o original inteiro cifrado (`original_cifrado`). O documento fica só com `{ id, cargo, nome }`, na mesma
  transação e com a trava de versão. A ficha única de antes (`dados.empresa`) e o responsável único (`responsavel`) passam para as listas,
  como a tela antiga fazia ao gravar. A marca fica em `migracoes.empresaAssinantesServidor`.
- **Limite honesto (igual aos Clientes, P-71 item 6):** as **versões antigas** do documento (`documentos_historico`) ainda guardam os dados
  pessoais abertos. Apagar isso é uma operação em produção que espera o Rodrigo.
- **Quem vê os dados pessoais dos assinantes:** o administrador e quem ele liberou para os dados pessoais de fornecedores ou de clientes
  (`fornecedores_dados_pessoais` / `clientes_dados_pessoais`). São essas pessoas que imprimem os contratos, onde os assinantes da empresa
  aparecem com CPF e RG. Quem grava no Compras sem essa liberação edita a empresa e o cargo e o nome dos assinantes; os dados pessoais
  guardados continuam como estavam (o servidor ignora o que vier neles).
- **Excluir:** como antes (a Matriz por último; empresa em contrato de fornecedor ou de cliente não sai), agora conferido no servidor. Excluir
  a empresa apaga também os dados pessoais dos assinantes dela na tabela; antes, eles saíam do documento.
- **Estrutura de Dados da Empresa:** virou tela React com o mesmo "Em definição" (`/novo/estrutura-empresa`).
- **Peças que ficaram no site antigo:** o bloco do assinante (`dist/acessos/empresa-pecas.js`, era o `empresa.js` sem a tela), porque o
  representante do fornecedor (`compras/cadastros.js`) e o cliente com contrato (React embutido do `telas-site`, área de Clientes) ainda o
  usam. Sai quando os dois forem React. A busca de CNPJ e CEP da tela nova (`consultas.ts`) repete a do `dist/consultas-publicas.js`, que os
  cadastros antigos usam: a antiga sai com eles. A lista de países virou fonte única (`servidor/shared/src/paises.ts`; o site antigo usa a
  cópia gerada `dist/compras/paises.js`).
- **Pequena mudança de texto:** na ficha só para leitura, o botão de baixo diz "Fechar" (antes era "Salvar", que só fechava a ficha).

### Perguntas para o Rodrigo
- **P-nova (assinantes da empresa):** quem deve ver o CPF e o RG de quem assina pela empresa? Foi escolhido: o administrador e quem tem a
  liberação dos dados pessoais de fornecedores ou de clientes. Está certo?
- **P-nova (histórico):** as versões antigas do documento do Compras, que ainda têm os dados pessoais abertos, podem ser limpas (como a P-71
  item 6 prevê para os clientes)?

## Pastas de Contratos (PR 3, sem migration)
- **As três pastas** (DES e MER - Contratos Fornecedores, VND - Contratos Clientes) são telas React só de leitura. O servidor monta o documento
  na hora, a partir dos cadastros (`servidor/shared/src/contrato-documento.ts`); um teste confere que ele é igual ao do site antigo.
- **Quem vê:** as de fornecedor, quem lê o Compras; a de clientes, quem vê clientes. O documento do cliente só abre com a liberação dos dados
  pessoais (como já era). A lista não leva dado pessoal além do nome.
- **Mudança para quem não tem a liberação dos dados pessoais:** no contrato de fornecedor, quem assina pela **nossa empresa** aparece só com
  nome e cargo, sem CPF, RG e endereço. É efeito da cifra do PR 2.
- **Dívida:** a montagem do documento continua também em `dist/compras/contratos.js`, porque a etapa Contrato dos cadastros (fornecedor e
  cliente) ainda é do site antigo e imprime dali. Sai com ela.

### Pergunta para o Rodrigo
- **P-nova (contrato sem dados pessoais):** quem não tem a liberação pode imprimir o contrato de fornecedor com o assinante da empresa só com
  nome e cargo, ou o documento não deve abrir, como já é no de clientes?

## Cotação por Fornecedor, Pedido Urgente e página do fornecedor (PR 4, migration 0101)
- **Resposta à P-104 (o Zé mandou decidir):** o fornecedor responde **pelo link, sem senha**. O link vale para responder até a cotação fechar e,
  por mais 30 dias, para ver e ajustar o pedido comprado. Quem tem o link responde por ele, então ele vai só ao fornecedor certo.
- **Segurança do link:** código ao acaso criado no servidor; vai depois do `#` do endereço e no cabeçalho da chamada, então não aparece em
  registro nenhum. No banco fica só o resumo (`cotacao_links`). Há limite de chamadas por minuto. A página nunca mostra outro fornecedor nem
  contato. Os links antigos, que só abriam no aparelho de quem enviou, são trocados por novos nas cotações abertas.
- **As contas são as mesmas** (compra automática, margem, teto, referência que só desce), com os casos dos testes antigos.
- **Envio:** o sistema não manda WhatsApp sozinho. "Enviar pelo WhatsApp" abre a conversa com a mensagem pronta e a pessoa envia.
- **Mudanças pequenas de proteção:** o comprador só confirma a oferta que está vendo (se mudou, avisa); só se contrapropõe a quem respondeu; só
  entra no urgente produto ativo e liberado; o urgente com os pendentes abre na unidade do estoque.
- **Quem gravou:** quando o fornecedor responde, a versão do documento fica no nome da conta que registrou o link; quem respondeu aparece no
  histórico do pedido.
- **A lista "outros produtos que compramos"** mostra ao fornecedor os produtos liberados para compra, como na página antiga.

- **O link nasce desligado (22/12/2026):** é a primeira página de Compras aberta na internet sem login e ainda falta o sim do Rodrigo. O
  servidor só abre com `COTACAO_LINK_EXTERNO=ligado` (como ligar: `docs/BACKEND.md`). Desligado, não há link nem "Enviar pelo WhatsApp".
- **Quem compra registra a resposta, com login:** "Registrar resposta" em cada fornecedor abre a mesma tela que o fornecedor teria, com as
  mesmas regras (compra automática, faixa, contraproposta, ajuste do pedido). Substitui o "Abrir como fornecedor". Só quem grava em Compras.
  O ajuste do pedido fica no histórico com o nome de quem registrou e por qual fornecedor.

### Perguntas para o Rodrigo
- **P-nova (ligar o link da cotação):** o fornecedor pode responder por um link, sem senha, aberto na internet? Quem tiver o link responde por
  ele. Até a sua resposta, o comprador registra o que o fornecedor disser.
- **P-nova (o que o fornecedor vê):** a página mostra o preço de referência e a lista do que a padaria compra. Agora que o link funciona de
  verdade, fora da empresa, isso continua?

## Dados da Empresa — o que a revisão mudou (22/12/2026)
- **Assinante removido não some:** a linha cifrada fica guardada na tabela com a data em que saiu (`removido_em`).
- **Chave conferida antes da cópia:** sem a chave, ou com uma chave diferente da que cifrou, a tela avisa e não grava (503). Nada é copiado.
- **O contrato só pede a empresa ao servidor quando vai usá-la**, e não a cada abertura do site.

## Fornecedores (PR 5, migration 0102)
- **P-104 / P-107 (o Zé mandou não perguntar):** saíram do documento do Compras e foram para `fornecedores_pessoais`, cifrados: CPF, razão
  social (no MEI ela traz o CPF), WhatsApp, e-mail, aniversário, contatos do vendedor e do financeiro, quem assina, nome e contato dos
  prestadores, endereço da pessoa física e documentos anexados. O CPF tem hash para busca. A chave é a mesma `DADOS_PESSOAIS_CHAVE`. O
  cadastro não tem dados de conta bancária.
- **Abertos no documento:** o nome de uso, a categoria, a situação, o CNPJ, o endereço da empresa, os vínculos, as funções e o contrato (valor,
  datas e cláusulas), porque são da empresa ou porque Cotação, Pedido, Patrimônios e Produção leem dali. **De pessoa física, o nome também fica
  aberto.** Um documento de 11 dígitos é sempre tratado como CPF.
- **A cópia:** igual à da empresa. Na primeira leitura de quem grava no Compras, tudo vai para a tabela com o original inteiro cifrado, na mesma
  transação. As versões antigas do documento (`documentos_historico`) continuam abertas, como nos Clientes.
- **Quem vê:** o administrador e quem tem `fornecedores_dados_pessoais`. Quem grava no Compras sem essa liberação edita só a parte aberta;
  o resto fica como estava.
- **WhatsApp da cotação e do pedido:** o servidor entrega o número a quem decide ou envia a compra, para o envio não parar. Na compra de
  uniformes, só a quem pode ver os contatos.
- **Contrato de fornecedor na pasta:** agora só abre para quem tem a liberação, como já era no de clientes. Isto responde à pergunta do PR 3.
- **Excluir:** fornecedor em uso (pedido, cotação, produto, patrimônio, contrato ou Agenda) não sai: fica inativo. Sem uso, sai da lista e a
  linha cifrada fica guardada.
- **Cadastro pelo link:** o que a pessoa preenche chega cifrado e exige a chave (503 sem ela). Aprovar cria o fornecedor direto no servidor. Os
  links já enviados continuam valendo: `cadastro-fornecedor.html` leva à página nova.
- **Prazo do contrato em dias úteis:** os feriados são lidos no servidor.
- **Quem assina em branco não impede de avançar**, como antes. O que falta é dito na hora de gerar o documento.
- **Preferência do aparelho:** o último prazo escolhido para o link continua guardado só no aparelho, com a mesma chave de antes. Não é dado de
  cadastro.
- **Ficou no site antigo, para o VND - Clientes:** `contratos.js`, `recorrencia.js`, `convite-link.js` e quatro peças de `cadastros.js`. São da
  área de Clientes e saem quando aquele cadastro virar `/novo`.
  **Atualização (23/12/2026):** a base antiga do Compras e da Empresa virou TypeScript; ver a tabela no `PROJECT_BRAIN/04_DADOS_E_CODIGO.md`.

### Perguntas para o Rodrigo
- **P-nova (contatos do fornecedor):** o WhatsApp e o e-mail do vendedor agora só aparecem para quem tem a liberação dos dados pessoais. Alguém
  mais precisa ver, além de quem envia a cotação e o pedido?
- **P-nova (histórico):** a pergunta dos assinantes da empresa vale também aqui: podemos limpar as versões antigas do documento?
