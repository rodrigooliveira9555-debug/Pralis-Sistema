# Plano: telas do Zé em React + TypeScript (Mercadorias e Retiradas)

Pedido do Zé em 08/12/2026: migrar primeiro as telas marcadas "responsável: Zé" no Quadro de Tarefas, que são:
- Saídas · Mercadorias / CMV: 27 telas;
- Saídas · Retiradas / Investimentos: 11 telas.

**Decisão do Zé (08/12/2026): tela e tabela juntas.** Cada tela vira React e os dados dela saem do documento guardado (`documentos`) para uma tabela própria no servidor, na mesma entrega.
- É o processo de 6 passos do Quadro de Tarefas: desenhar, tela React, tabela e migration, rota com validação e permissão, ligar e testar, revisão.
- O SQL de cada migration é mostrado ao Zé antes.
- Nada é apagado: o documento antigo fica guardado.

**Ordem (CLAUDE.md 7.8):** das menores para as maiores, e Compras por último. Depois de cada entrega publicada, a tela antiga sai (regra 3.1: nada de dois caminhos).

## Onde os dados estão hoje
| Documento (tabela `documentos` no servidor) | Coleções | Telas |
| ------------------------------------------- | -------- | ----- |
| `cicluz-producao-v1` | produtos, fichas, agendas, ocorrencias, pedidos, ordens, ingredientes, locaisProducao (+ parâmetros) | Produção |
| `cicluz-taco-v1` | linhas, colunas | Ingredientes / TACO |
| `cicluz-compras-v1` | fornecedores, catalogo, precosBase, historico, agendas, ocorrencias, solicitacoes, rodadas, convites, pedidos, movimentos, conferenciaAgendas, conferencias, unidades… | Compras |
| tabelas próprias (`/api/patrimonio`) | bens, tipos de processo | Patrimônio |

O documento já está no servidor, então a migration copia de lá para a tabela nova, sem depender do iPad. A "Produção do Produto" já foi feita assim.

## Situação das 38 telas
- **Já em React (2):** MER - Produtos (com a Ficha do Produto) e MER - Produtos da Produção (hoje "MER - Produção do Produto"). MER - Estoques de Horário e Estoque de Horário do Dia também já são React.
- **A migrar (19):** as entregas 1 a 16 abaixo. Atenção: "MER - Ficha Técnica de Produtos" (receita, etapas, ingredientes e tempos, em `producao/telas-fichas.js`) ainda é a tela antiga. A Ficha do Produto, que já é React, é outra tela.
- **Dividida com outro responsável (5), alinhar antes:**
  - MER - Mercadorias e RET - Retiradas (Criar/Lançar): ficam no app de Lançamentos (Vue, `servidor/web`), o mesmo de DES - Despesas, do Marcos. É a pendência P-73 n.º 2.
  - MER - Grupos de Mercadorias e RET - Grupos de Retiradas: o mesmo editor de grupos de todos os menus (`cicluz-financial-hierarchy-v1`).
  - MER - Fornecedores: o mesmo cadastro abre em DES - Fornecedores.
- **Ainda não existem (12): hoje abrem uma tela vazia ("em definição"), e o conteúdo é regra de negócio, que o Rodrigo define:**
  - relatórios MER - Mercadorias, MER - Pedidos e RET - Retiradas;
  - RET - Grupo Patrimônio (estoque);
  - Pastas Documentos: 3 de MER e 5 de RET.

## Entregas (uma por vez, cada uma com PR, testes e publicação autorizada)
| # | Tela(s) | Hoje | Dados que vão para tabela |
| - | ------- | ---- | ------------------------- |
| 1 | MER - Parâmetros de Custo | `producao/telas-custos.js` (4 KB) | `parametros` (horas por mês, encargos, kWh, gás). No mesmo objeto moram `regrasVinculo` (Locais) e `equipe` (Mapa), que vão junto com as telas delas |
| 2 | MER - Locais de Produção | `producao/telas-locais.js` (11 KB) | locaisProducao |
| 3 | RET - Tipos de Patrimônio | `producao/telas-tipos-patrimonio.js` (6 KB) | tipos do bem (conferir se já estão no servidor) |
| 4 | RET - Patrimônios | `producao/telas-patrimonio*.js` (129 KB) | já está no servidor: só a tela |
| 5 | MER - Ingredientes Ficha Técnica / TACO | `producao/telas-ingredientes.js` (18 KB) | ingredientes e a tabela TACO — **feita 10/12/2026** (0065; `/novo/ingredientes`; TACO e regras numa fonte única em `servidor/shared/src/producao`; a Ficha do site lê pela porta `producao/ingredientes-api.js`) |
| 6 | MER - Ficha Técnica de Produtos | `producao/telas-fichas.js` (28 KB) | fichas (receita, etapas, tempos). Usa os parâmetros (1), os locais (2), os equipamentos (4) e os ingredientes (5) — **feita 11/12/2026** como o Bloco C do plano `docs/ficha-produto/estrutura-e-processos.md` (0072; C1 #304, C2 #306 e C3; a ficha técnica mora na Ficha do Produto, `/novo/fichas/<produto>`; saíram `telas-fichas.js`, as contas antigas do site e as cópias da TACO, dos ingredientes e dos parâmetros de custo) |
| 7 | MER - Agenda de Produção | `producao/telas-pedidos.js` | agendas e ocorrencias |
| 8 | MER - Pedidos de Produção + MER - Abastecimento | `producao/telas-pedidos.js` (31 KB) | pedidos e ordens |
| 9 | MER - Mapa de Produção | `producao/telas-mapa.js` (16 KB) | lê as ordens (sem dado próprio) |
| 10 | MER - Produção (relatório) | `producao/telas-relatorios.js` (4 KB) | só leitura |
| 11 | Unidades de Medida | `compras/telas-produto-extras.js` (12 KB) | unidades |
| 12 | MER - Catálogo e Preço-Base | `compras/telas-cadastro.js` (11 KB) | catalogo, precosBase e historico |
| 13 | MER - Contagem de Estoque + MER - Grupo Mercadorias (estoque) | `compras/telas-conferencia.js` (19 KB) e parte de `telas-recebimento.js` | conferências e movimentos |
| 14 | MER - Agenda de Pedidos | `compras/telas-pedido.js` | agendas e ocorrencias |
| 15 | MER - Pedido de Compra + MER - Cotação por Fornecedor | `compras/telas-pedido.js` e `telas-cotacao.js` (41 KB) | solicitacoes, rodadas e convites (inclui o link do fornecedor) |
| 16 | MER - Pedidos a Receber | `compras/telas-recebimento.js` (18 KB) | pedidos e recebimento |

A ordem segue a dependência: a Ficha Técnica (6) usa o que vem antes dela. O Mapa e o Relatório (9 e 10) leem os pedidos e as ordens, então só migram depois que esses dados estiverem na tabela.

## Andamento
- **Entrega 1, MER - Parâmetros de Custo (08/12/2026; ramo `feat/react-parametros-custo`, migration 0052, SQL aprovado pelo Zé):**
  - tela `/novo/parametros-custo`;
  - tabela `producao_parametros_custo`, uma linha por empresa, que na primeira leitura copia uma vez de `cicluz-producao-v1 › parametros`;
  - quem vê: quem vê produtos ou a produção; quem grava: quem edita produtos (Zé, 08/12);
  - a Produção do site lia pelo `producao/parametros-custo-api.js` (saiu no Bloco C, C3, 11/12/2026: os números do custo só o servidor usa, nas contas da ficha técnica);
  - a tela antiga saiu;
  - a Agenda conta a ação ao salvar.
  - **Corrigido junto:** o "Voltar" das telas novas abertas por cartão (Produtos, Produção do Produto, Estoques de Horário, Estoque de Horário do Dia, Parâmetros) voltava para a própria tela, num vai e volta. Agora volta aos cartões do grupo (`CicluzComprasUI.abrirTelaNova`).
- **Entrega 2, MER - Locais de Produção (08/12/2026; ramo `feat/react-locais-producao`, migration 0055, SQL aprovado pelo Zé):**
  - tela `/novo/locais-producao` com as três partes de antes (cozinhas, regra por vínculo e equipe);
  - tabelas `producao_locais`, `producao_regras_vinculo` e `producao_equipe`, mais `producao_copias_documento`, que marca cada parte já trazida do documento (vale para as próximas entregas);
  - a cópia guarda o mesmo id da cozinha, e a cozinha antiga sem "onde fica" também vem, com o lugar vazio para completar;
  - o motor de pedidos, a lista de pedidos e o cronograma do site leem pelo `producao/locais-api.js`;
  - a Produção do Produto (servidor e tela React) confere e lista as cozinhas pela tabela;
  - a tela antiga e os salvares dela saíram.
  - A equipe continua pelo nome do cargo: os cargos do S2 não têm id fixo.
- **Entrega 3, RET - Tipos de Patrimônio (09/12/2026; ramo `feat/react-tipos-patrimonio`, migration 0056, SQL aprovado pelo Zé):**
  - tela `/novo/tipos-patrimonio` (busca, novo, editar, inativar e excluir o tipo sem uso);
  - tabela `patrimonio_tipos` (nome único por empresa sem acento e caixa, grupo, ativo, quem criou e quem alterou), que na primeira leitura copia uma vez `cicluz-patrimonio-v1 › tipos` com o mesmo id, aplicando as sementes de antes (Notebook/Computador/Celular e o Anexo A) quando as marcas não estavam no documento;
  - o grupo é conferido no servidor pelo cadastro de grupos (RET › Investimento), sem chave estrangeira: o grupo ainda mora no documento;
  - "em uso" conta os bens da tabela e, enquanto a empresa não levou os bens ao servidor, também os do documento;
  - quem pode: igual ao Patrimônio (todos veem e gravam; a conta do caixa só vê);
  - o cadastro do bem do site lê os tipos pelo `producao/patrimonio-tipos-api.js`;
  - a tela antiga, os salvares e as sementes do site saíram (a regra está em `servidor/shared/src/patrimonio-tipos.ts`).
  - Sem número de versão: duas pessoas salvando o mesmo tipo juntas, vale a última (como no documento).
- **Entrega 4, RET - Patrimônios: dividida em 6 partes (decisão do Zé, 09/12/2026), cada uma com PR, testes e publicação própria:**
  1. as regras do bem (hoje só no site: `patrimonio-dominio.js` e `servico.js › validarBem/prepararBem/baixarBem`) vão para `servidor/shared`, o servidor passa a conferir e o site usa a mesma regra; nenhuma tela muda;
  2. lista, ficha, etiqueta e baixa em React; o Editar ainda abre o formulário antigo;
  3. formulário: dados do patrimônio e produção (ciclos, processos, utensílios, equivalências);
  4. formulário: blocos 2 a 7 (técnicos, características, aquisição, depreciação, localização e responsável, manutenção);
  5. fotos, documentos, ficha técnica e áudio. **Decisão do Zé (09/12/2026): continuam só no aparelho (IndexedDB), como hoje**; a ida para o Cloudflare R2 é uma entrega própria, depois que houver conta e chaves;
  6. VND - Grupos de Vendas (nome da máquina, "Novo bem"), Organograma (local do bem) e o link de convite passam para o caminho novo, e a tela antiga sai.
  - **Parte 1 feita (09/12/2026, ramo `feat/react-patrimonios`):**
    - as regras moram em `servidor/shared/src/patrimonio-dominio.ts`; `dist/producao/patrimonio-dominio.js` passou a ser **gerado** (`node servidor/scripts/gerar-regras-patrimonio.mjs`), e `tests/patrimonio-dominio.cjs` passa sem mudança;
    - `prepararBem`, `problemasDoBem`/`validarBem`, `maquinaRepetida`, `proximaData` e `situacaoManutencao` saíram de `servico.js` e `dominio.js`, que agora chamam a regra única;
    - o servidor confere o bem ao criar e ao editar (as regras de forma e o nome da máquina único). Ao editar, só recusa problema **novo**: compara a lista de antes e a de depois, para o Organograma, o VND e o utensílio continuarem gravando bens antigos incompletos;
    - o bloco 1 obrigatório (grupo, tipo, plaqueta, descrição, conservação, situação) continua conferido só pelo formulário; vai para o servidor com o formulário React (parte 3).
  - **Parte 1 publicada em 09/12/2026 (PR #266).**
  - **Parte 2 feita (09/12/2026, ramo `feat/react-patrimonios-lista`):**
    - tela `/novo/patrimonios`: lista (busca, categoria, situação, inativos e baixados, menu Colunas guardado no aparelho, avisos de manutenção e da Ficha, foto do aparelho), ficha (texto em `servidor/shared/src/patrimonio-ficha.ts`), imprimir, etiqueta com QR (o gerador virou `servidor/shared/src/qr.ts`; `dist/qr.js` passou a ser gerado), baixa e link de cadastro (simulação de teste, como antes);
    - baixa no servidor: `POST /api/patrimonio/bens/:id/baixa` com a regra única (`aplicarBaixa`);
    - Novo, Editar e Visualizar abrem o formulário do site por `?patrimonio-form=<id|novo|previa>&volta=...`; ao fechar, o site espera a fila mandar o bem e volta para a tela nova;
    - saíram a lista antiga (`producao/telas-patrimonio.js`), a baixa do `servico.js` e os estilos da lista, da ficha e da etiqueta.
  - **Parte 2 publicada em 09/12/2026 (PR #268).**
  - **Decisão do Zé (09/12/2026): as partes 3 e 4 viram uma só**, o formulário do bem em React com os 7 blocos de uma vez (para não haver dois formulários pela metade). Fotos, documentos, ficha técnica e áudio (parte 5) continuam abrindo o formulário do site até lá.
  - **Partes 3 e 4 feitas (09/12/2026, ramo `feat/react-patrimonio-form`):**
    - formulário do bem em React (`servidor/telas/src/paginas/patrimonio/`): os 7 blocos; `estado.ts` faz o mesmo que o `ler()` do site (parte do bem inteiro: o que a tela não mostra continua);
    - salva pelo servidor com `prepararBem` + `validarBem` (bloco 1 obrigatório) e o histórico de alterações; os textos são formatados como o site faz;
    - responsáveis: os colaboradores ativos do local, pelo posto (`/api/dp/colaboradores`); sem acesso à lista, digita-se o nome;
    - "em quais equipamentos o utensílio entra" num pedido só: `PUT /api/patrimonio/bens/:id/equipamentos`;
    - corrigido: a manutenção guarda o documento escolhido (`documentoId`);
    - fotos, documentos, ficha técnica e áudio: botão que abre o formulário do site e volta para o formulário novo (parte 5);
    - ainda usam o formulário do site: VND - Grupos de Vendas ("Novo bem"), o link de cadastro e a prévia (parte 6). O "+ Cadastrar Utensílio" de dentro do equipamento saiu: o utensílio é cadastrado como Novo patrimônio (UTS).
  - **Parte 5 feita (09/12/2026, ramo `feat/react-patrimonio-arquivos`):**
    - fotos, documentos, ficha técnica e áudio no formulário novo (`patrimonio/Arquivos.tsx`), guardados neste aparelho no mesmo banco do site (`componentes/arquivosDoAparelho.ts` ganhou guardar e conferir, com as mesmas mensagens de `dist/documents.js`);
    - o escâner de documento virou tela React (`componentes/EscanerDocumento.tsx`), com as regras de imagem e PDF numa fonte única em TypeScript (`shared/src/scanner-nucleo.ts`, que gera `dist/scanner-nucleo.js`);
    - o botão que levava ao formulário do site saiu do formulário novo; um bem novo já pode receber fotos e documentos antes de ser salvo;
    - documento anexado aparece na hora para escolher na garantia, na inspeção e na manutenção; documento removido deixa de valer na garantia e na inspeção.
  - **Parte 6 feita (09/12/2026, ramo `feat/react-patrimonio-parte6`) — entrega 4 completa:**
    - prévia (`/novo/patrimonios/previa`, não salva nada) e Link de cadastro (`/novo/patrimonios/link`, simulação: chega "Recebido", inativo) no formulário novo; o link antigo `?cadastro-teste=patrimonio` leva para lá;
    - VND - Grupos de Vendas › "Novo bem": abre o formulário novo numa aba (`?janela=1`); ao salvar, a aba avisa a janela do VND (postMessage) e fecha, e o bem novo já fica escolhido;
    - **apagados:** `dist/producao/telas-patrimonio-form.js`, `dist/scanner-documento.js`, `dist/scanner-nucleo.js` (e o gerador), os estilos e as listas do serviço que só o formulário usava; os links de cadastro de Clientes e Colaboradores passaram para `dist/compras/convite-link.js`;
    - os testes do formulário do site saíram (o formulário novo é testado em `tests/patrimonio-form-navegador.mjs`); o teste do escâner foi para `servidor/tests/unidade/scanner-nucleo.test.ts`.
  - Inventário completo da tela antiga levantado em 09/12/2026 (lista, ficha, 7 blocos do formulário, regras, quem mais lê e grava os bens).
  - Achado: o histórico de manutenção grava `documentoId`, mas a limpeza do bem só guarda `documento`; o documento escolhido numa manutenção se perde ao salvar. Corrigir na parte 4.
- **Entregas 7 e 8, Agenda de Produção, Pedidos de Produção e Abastecimento (P-97, entrega 6 da demanda da Ficha; Zé, 15/12/2026):**
  - plano em 6 partes em `docs/ficha-produto/demanda-20261215/entrega6-plano.md`.
  - **Parte 1 (tabelas e servidor):**
    - migration 0087, com SQL aprovado pelo Zé: 6 tabelas, de `producao_agendas` a `producao_ordem_etapas`;
    - rotas `GET /api/producao/pedidos` e `POST /api/producao/pedidos/lote` (tudo ou nada, com versão e número dado pelo servidor);
    - cópia única do documento;
    - porta `dist/producao/pedidos-api.js`: o armazém do site aceita várias coleções no servidor;
    - a ficha em uso passa a ler a tabela.
    - **Muda para quem usa:**
      - com login, os pedidos só gravam conectados;
      - quem não tem "Lançar pedido e ordem de produção" só vê.
    - Publicada em 15/12/2026 (PR #335) e conferida no ar.
  - **Parte 2 (regras numa fonte só):**
    - `servidor/shared/src/producao/producao-dominio.ts` passa a ser a fonte das regras puras da Produção: situações, janela, plano da
      ficha, motor de ciclo, cronograma, estoque, reposição e relatório.
    - O `dist/producao/dominio.js`, antes escrito à mão, passa a ser gerado por `servidor/scripts/gerar-regras-producao.mjs`; o teste roda
      `--conferir`.
    - Comparado lado a lado com o antigo: idêntico em todos os casos.
    - **Ficou para a parte 4 (feito):** planejar os itens e o estoque livre ainda leem dados do aparelho (`servico.js`). Viram regra pura junto
      com o envio pelo servidor.
    - Publicada em 16/12/2026 (PR #337).
  - **Parte 3 (MER - Agenda de Produção em React; entrega 7 deste plano):**
    - Tela `/novo/agenda-producao` com os mesmos campos de antes: repetição do calendário, término, janela, entrega, quem pede, unidade e
      produtos com quantidade opcional. Também "gerar agora", "excluir esta data", editar a partir de uma data e "excluir todas as futuras".
    - Servidor: rotas `/api/producao/agendas`.
      - A repetição foi para `servidor/shared/src/producao/agenda-producao.ts` e dá o mesmo resultado do Compras nas 270 séries comparadas.
      - Os pedidos agendados passam a nascer **no servidor**, uma vez só, a cada leitura dos pedidos. O site lê ao abrir qualquer página,
        na hora da loja (America/Sao_Paulo), e a tarefa vai para a Agenda de quem pede.
    - **Saíram:** a agenda do `telas-pedidos.js` e `salvarAgenda`, `processarAgendas` e companhia do `servico.js`. O cartão do menu abre a
      tela nova.
  - **Parte 4 (MER - Pedidos de Produção em React; entrega 8 deste plano, sem o Abastecimento):**
    - Tela `/novo/pedidos-producao` com as mesmas seções de antes: Repor estoque, Transferir entre níveis, Para fazer, Na produção e
      Recentes. Fazer o pedido (a regra da Ficha conferida na hora e o motor de ciclo), Pedido extra, Ver, Cancelar e Aprovar reposição.
    - Regras: `servidor/shared/src/producao/pedido-planejamento.ts` (planejar os itens, estoque livre, a massa base, as ordens, a
      reposição e o pedido do estoque de horário), comparadas lado a lado com o `servico.js` no fluxo completo: 190 chamadas iguais.
    - Servidor: `POST /api/producao/pedidos/previa`, `/extra`, `/:id/enviar`, `/:id/cancelar`, `POST /api/producao/reposicao/aprovar` e
      `GET /api/producao/pedidos/painel`. A reposição automática e o pedido do dia dos estoques de horário nascem no servidor ao ler os
      pedidos (no máximo a cada 30 s por empresa). Sem migration.
    - **Saíram:** `dist/producao/telas-pedidos.js` e, do `servico.js`, o envio, o extra, o cancelamento, o estoque livre, a reposição e o
      estoque de horário (de 724 para 397 linhas). O cartão do menu abre a tela nova.
    - **Muda para quem usa:** sem login (revisão local) não se faz pedido; os testes sem servidor usam `tests/ajuda-pedidos-producao.mjs`.
  - **Parte 5 (MER - Abastecimento em React; completa a entrega 8 deste plano):**
    - Tela `/novo/abastecimento` com as mesmas listas: Prontos para abastecer, Conferir na loja, Fechar (sobra e descarte) e Fechados
      (com a folha). Abastecer com quem conferiu e "só a curva A"; a chegada conferida por outra pessoa.
    - Regras: `servidor/shared/src/producao/abastecimento.ts` (as do `servico.js`). Servidor: `GET /api/producao/abastecimento` e
      `POST /api/producao/pedidos/:id/abastecer`, `/conferir-loja` e `/fechar`.
    - **Decisão do Zé (16/12/2026):** o servidor grava o pedido e o movimento do estoque no documento do Compras (`cicluz-compras-v1`,
      saldo e `movimentos[]` no mesmo formato) na mesma transação, com a versão nova e o histórico. O mesmo pedido, produto e tipo não
      entra duas vezes. Os outros aparelhos veem "dados salvos em outro aparelho", como quando outro iPad abastecia.
    - A entrada do estoque de horário abastecido também vai do servidor. Sem migration.
    - **Saíram:** o Abastecimento do `telas-mapa.js` e, do `servico.js`, abastecer, conferir na loja, fechar e a entrada do estoque de
      horário. O Mapa de Produção (com a baixa dos ingredientes da ordem pronta) e o Relatório continuam no site antigo.
- **Entrega 10, MER - Produção (relatório) (P-97, entrega 7 da demanda da Ficha; 17/12/2026; sem migration):**
  - Tela `/novo/relatorio-producao` com quatro vistas: por produto (o de antes), por dia, por profissional e as estimativas das ordens abertas.
  - Regras: `servidor/shared/src/producao/relatorio-producao.ts`; servidor: `GET /api/producao/relatorio`. O custo é a conta da Ficha
    Técnica na quantidade de cada ordem (`calculadoraDeCustos`, a mesma preparação das contas da ficha).
  - O Mapa de Produção (site antigo) grava quem fez cada etapa: a conta logada, com a troca no alto do Mapa (P-97, pergunta 9, Zé).
  - **Saiu:** `dist/producao/telas-relatorios.js`. Na Produção, só o Mapa continua no site antigo (entrega 9 do plano).
- **Entrega 9, MER - Mapa de Produção (P-97, entrega 8 da demanda da Ficha; 17/12/2026; sem migration):**
  - Tela `/novo/mapa-producao`: as etapas do dia por horário, turno, processo, setor, cargo ou produto; "Quem está fazendo" (a conta
    logada ou a escolhida); iniciar, concluir e desfazer; o cronograma estimado.
  - Servidor: `GET /api/producao/mapa` e `POST /api/producao/ordens/:id/etapas/:numero`. A ordem que fica pronta baixa os ingredientes e
    dá entrada do produzido no estoque do Compras **na mesma transação** da ordem e do pedido (antes, dois passos no aparelho); o pedido fica
    pronto e a tarefa "Lançar a produção" é concluída. Regras: `servidor/shared/src/producao/execucao-ordem.ts`; o documento do Compras é
    mexido por uma peça só (`estoque-compras.ts` e `compras-documento.ts`), a mesma do Abastecimento.
  - **Saiu:** `dist/producao/telas-mapa.js` e o resto do cálculo da Produção no `servico.js` (marcar etapa, lançar no estoque, cronograma).
    O site antigo da Produção fica só com o Patrimônio e a regra por vínculo; a porta `pedidos-api.js` continua (a leitura dela faz nascer
    os pedidos agendados).
  - **A Produção inteira está em React.**
- **Entrega 11, Unidades de Medida (21/12/2026; ramo `feat/migracao-typescript-unidades-medida-20261221`, migration 0092):**
  - Tela `/novo/unidades-medida`: lista (ativas primeiro, pela sigla), busca, cadastrar, editar, inativar e excluir (com o segundo toque).
  - Tabela `compras_unidades_medida` (empresa + id; sigla única por empresa; o banco confere a sigla `^[A-Z0-9/]{1,6}$` e o nome de 1 a
    40 letras). Na primeira leitura copia uma vez `cicluz-compras-v1 › unidades` com o mesmo id (marca `compras-unidades` em
    `producao_copias_documento`); sem lista no documento, nascem as 11 iniciais do Compras. O documento antigo fica como estava.
  - Regras: `servidor/shared/src/compras/unidades-medida.ts` (a máscara da sigla, a cópia, as siglas que cada produto usa). Servidor:
    `GET/POST /api/compras/unidades`, `PUT/DELETE /api/compras/unidades/:id`.
  - Sigla em uso em produto (da tabela ou ainda do documento) não se troca nem se exclui; o nome e a situação mudam. Conta também a
    unidade de estoque, a de venda e os níveis da compra (a tela antiga só olhava embalagem, medida, unidade individual e conversões).
  - Quem vê: qualquer conta da empresa (o cadastro do produto e o do patrimônio usam a lista). Quem grava: quem edita produtos (P-100).
  - O site antigo lê pelo `compras/unidades-api.js` (`CicluzComprasDados.unidades()`); o formulário do produto e o do patrimônio (React)
    leem `/api/compras/unidades`.
  - **Saiu:** o cadastro de unidades de `dist/compras/telas-produto-extras.js` (fica só a foto do produto) e a semente das unidades do
    `dados.js`. O cartão abre a tela nova.
- **Entrega 12, MER - Catálogo e Preço-Base (21/12/2026; ramo `feat/migracao-typescript-catalogo-preco-base-20261221`; sem migration):**
  - Tela `/novo/catalogo-preco-base` com as três vistas de antes: catálogo fornecedor–produto (filtros, Vincular produto, Aprovar e Rejeitar a
    sugestão do fornecedor), histórico de compras (1, 3, 6 ou 12 meses) e preço-base (filtro "Sem preço-base", definir/alterar com o histórico
    das versões).
  - Regras: `servidor/shared/src/compras/catalogo-preco-base.ts`. Servidor: `GET /api/compras/catalogo`, `POST /api/compras/catalogo/vinculos`,
    `POST /api/compras/catalogo/vinculos/:id/decisao`, `GET/PUT /api/compras/precos-base/:id` e `GET /api/compras/historico-compras`.
    Dinheiro na entrada em centavos.
  - **Os dados ficam no documento do Compras** (`catalogo`, `precosBase`, `historico`), no formato de sempre: a cotação do site antigo
    (abrir rodada com o preço-base, compra automática, fechar rodada que baixa o preço-base, sugestão do fornecedor) e o cadastro de
    Fornecedores (etapa Vínculos) leem e gravam essas listas. O servidor grava com a trava, a versão nova e o histórico (a peça do
    Abastecimento). As tabelas vêm com a entrega 15, quando a cotação for para o servidor (P-101).
  - **Saiu:** `dist/compras/telas-cadastro.js` e, do `servico.js`, `vincular`, `decidirVinculo` e `definirPrecoBase`. O cartão abre a tela nova.
- **Entrega 13, MER - Contagem de Estoque e MER - Grupo Mercadorias (21/12/2026; ramo `feat/migracao-typescript-contagem-estoque-20261221`, sem migration):**
  - Telas `/novo/contagem-estoque` (agendar, gerar, contar às cegas, guardar e continuar, recontar com motivo, aprovar por outra pessoa ou
    recusar) e `/novo/estoque-mercadorias` (saldo por produto com os indicadores e os filtros, e o extrato).
  - Regras: `servidor/shared/src/compras/contagem-estoque.ts`. Servidor: `GET /api/compras/estoque`, `GET /api/compras/estoque/extrato`,
    `GET /api/compras/conferencias`, `POST/PUT /api/compras/conferencias/agendas(/:id)`, `POST .../agendas/:id/encerrar`,
    `POST .../agendas/:id/gerar`, `PUT /api/compras/conferencias/:id/contagem`, `POST .../:id/aprovar` e `POST .../:id/recusar`.
  - **Os dados ficam no documento do Compras** (`conferenciaAgendas`, `conferencias`, `produtos[].saldo`, `movimentos`), no formato de
    sempre: o recebimento do site antigo, a Produção e o Abastecimento mexem no mesmo saldo. O servidor grava com a trava, a versão nova e o
    histórico (`gravarNoCompras`). A contagem é cega também no servidor (a resposta não leva o saldo enquanto se conta). P-102.
  - A repetição do agendamento virou um componente só (`telas/src/componentes/Repeticao.tsx`), usado aqui e na Agenda de Produção.
  - **Saiu:** `dist/compras/telas-conferencia.js`, a tela de estoque do `telas-recebimento.js` e, do `servico.js`, as funções de
    conferência (o `mesmoLocal` fica: a Agenda de Pedidos ainda usa). Os cartões abrem as telas novas.
- **Entrega 14, MER - Agenda de Pedidos (21/12/2026; ramo `feat/migracao-typescript-agenda-pedidos-20261221`, sem migration):**
  - Tela `/novo/agenda-pedidos` (agendar com grupo, produtos, repetição e responsável; mudar ou excluir só uma data; gerar o pedido de
    uma data agora; editar a partir de uma data; excluir todas as futuras).
  - Regras: `servidor/shared/src/compras/agenda-pedidos.ts`. Servidor: `GET /api/compras/agendas-pedidos`, `POST /api/compras/agendas-pedidos`,
    `PUT .../:id`, `POST .../:id/encerrar`, `POST .../:id/cancelar-data`, `POST .../:id/mover-data` e `POST .../:id/gerar` (o
    `POST /api/compras/agendas-pedidos/processar` desta entrega saiu na 15, com o Pedido de Compra antigo).
  - **Os dados ficam no documento do Compras** (`agendas`, `ocorrencias`, `solicitacoes`), no formato de sempre: o MER - Pedido de Compra
    (ainda no site antigo) lê e envia o pedido a partir deles. **O agendador é do servidor:** roda ao abrir a tela nova e ao abrir o Pedido
    de Compra (a porta `dist/compras/agenda-pedidos-api.js` chama `/processar` e, se nasceu pedido, a página traz o documento novo). A
    tarefa "Fazer o pedido de compra" nasce no servidor, na Agenda do responsável. P-103.
  - **Saiu:** a parte "Agendamento de pedidos" do `telas-pedido.js` (com o `campoRepeticao`), do `servico.js` as funções de agendar,
    encerrar, mudar e excluir data e o agendador (fica só o `proximasDatas`, que o Pedido de Compra mostra), o `mesmoLocal` (sem uso), a
    `tarefaDoPedidoDeCompra` do `agenda/rotina.js` e o CSS só dela (`.compras-agenda`, `.compras-datas`, `.compras-texto-auto`). O cartão
    abre a tela nova.
- **Entrega 15, parte 1, MER - Pedido de Compra (21/12/2026; ramo `feat/migracao-typescript-pedido-compra-20261221`, sem migration):**
  - Tela `/novo/pedido-compra` (Para enviar e Agendados; fazer o pedido com a quantidade, o Comprar em e o fornecedor escolhido na hora;
    enviar aos fornecedores e ver os convites com o link).
  - Regras: `servidor/shared/src/compras/pedido-compra.ts` (formas de pedir, teto do estoque máximo, quem pode ser convidado, enviar).
    Servidor: `GET /api/compras/pedidos-compra` (roda o agendador, para quem pode enviar) e `POST /api/compras/pedidos-compra/:id/enviar`.
  - **Os dados ficam no documento do Compras** (`ocorrencias`, `solicitacoes`, `rodadas`, `convites` e `catalogo`), no formato de
    sempre: a MER - Cotação por Fornecedor e a página do fornecedor (`rodada.html`, ainda no site antigo) leem e gravam a partir deles.
    O link do fornecedor passa a ser imprevisível (gerado no servidor). Enviar conclui a tarefa da Agenda no servidor. P-104.
  - **Saiu:** `dist/compras/telas-pedido.js` e `dist/compras/agenda-pedidos-api.js` (com as tags no `index.html`), a rota
    `/processar`, do `servico.js` o `enviarSolicitacao`, o `fornecedoresConvidaveis` e o `proximasDatas`, e o `pedidoDeCompraFeito`
    do `agenda/rotina.js`. O cartão abre a tela nova.
  - **Fica para a parte 2 (P-104):** a MER - Cotação por Fornecedor (aceitar, contrapropor, encerrar, pedido urgente) e a página do
    fornecedor, que hoje lê o documento no próprio aparelho (sem login). Levar a página do fornecedor para o servidor pede rotas públicas
    por link (token), com o cuidado de segurança que isso exige, e a decisão do Rodrigo de como o fornecedor entra.
- **Entrega 16, MER - Pedidos a Receber (21/12/2026; ramo `feat/migracao-typescript-pedidos-receber-20261221`, sem migration):**
  - Tela `/novo/pedidos-receber` (A caminho, Recebidos e Cancelados; o detalhe com as etapas e o histórico; conferir o recebimento, em
    outra unidade, com devolução e motivo; cancelar).
  - Regras: `servidor/shared/src/compras/pedidos-receber.ts`. Servidor: `GET /api/compras/pedidos-receber`,
    `POST /api/compras/pedidos-receber/:id/receber` e `POST /api/compras/pedidos-receber/:id/cancelar`.
  - **Os dados ficam no documento do Compras** (`pedidos`, `produtos[].saldo` e `movimentos`), no formato de sempre: a Cotação (site
    antigo) cria os pedidos e a Produção e o Abastecimento mexem no mesmo saldo. Quem conferiu é a pessoa que gravou. P-105.
  - **Saiu:** `dist/compras/telas-recebimento.js` (com a tag no `index.html`), do `servico.js` o `receberPedido` e o `cancelarPedido`,
    do `dominio.js` o `aplicarRecebimento`, o `unidadesDeRecebimento` e o `SITUACOES_PEDIDO` (os testes foram para o Vitest) e o CSS
    `.compras-trilha`. O cartão abre a tela nova.- **Depois do plano: as outras telas antigas, das menores para as maiores (CLAUDE.md 7.8; DP, Vendas/Caixa/Clientes e Compras/Cotação
  ficam de fora por enquanto, com outros responsáveis ou esperando decisão):**
  - **Entrega 17, Configurações › Dados no Servidor (21/12/2026; ramo `feat/migracao-typescript-dados-servidor-20261221`, sem migration):**
    tela `/novo/dados-servidor`, a primeira de Configurações em React (o roxo e o ícone no selo). Os dados já estavam no servidor
    (`GET /api/projecoes`), que agora também confere que é o administrador (antes, só a tela conferia). Regras e nomes dos assuntos em
    `servidor/shared/src/projecoes.ts`. **Saiu:** `dist/acessos/dados.js` (com a tag no `index.html`). P-106.
  - **Entrega 18, Configurações › Senhas (21/12/2026; ramo `feat/migracao-typescript-senhas-20261221`, sem migration):** Minha Senha
    (`/novo/minha-senha`) e Senha de Outra Pessoa (`/novo/senha-outra-pessoa`). O servidor já gravava (better-auth e
    `/api/usuarios/:id/senha`); as conferências da tela foram para `servidor/shared/src/senhas.ts`. A tela nova não manda para a entrada
    quando a senha atual está errada (o 401 da troca não é de sessão). **Saiu:** `dist/acessos/senhas.js` e o CSS só dela.
  - **Entrega 19, Configurações › Diversos › Perfis Comportamentais (21/12/2026; ramo `feat/migracao-typescript-perfis-20261221`, sem
    migration):** `/novo/perfis-comportamentais`. Servidor e regras já existiam (`/api/perfis`, `servidor/shared/src/agenda/regras.ts`); a
    tela usa as mesmas. O botão da Agenda abre o questionário na tela nova. **Saiu:** `dist/acessos/perfis.js`, o CSS só dela e
    `tests/perfis-telas.mjs` (trocado por `tests/perfis-navegador.mjs`; a parte 5k do `agenda-telas.mjs` grava o perfil pela API).
  - **Entrega 20, Configurações › Empresa › Horários Empresa (21/12/2026; ramo `feat/migracao-typescript-horarios-empresa-20261221`, sem
    migration):** `/novo/horarios-empresa`. As regras foram para `servidor/shared/src/horarios-empresa.ts` (a cópia do site antigo é gerada
    por `servidor/scripts/gerar-regras-horarios-empresa.mjs`); o servidor grava a semana no documento do Compras (`GET`/`PUT
    /api/horarios-empresa`; lê e grava quem já lia e gravava esse documento). **Saiu:** `dist/acessos/horarios-empresa.js` e o CSS só dela.
  - **Ficou para depois, Salário Mínimo Vigente:** o Contrato (Compras) cadastra o mínimo no meio do preenchimento (`CicluzSalarioMinimo.novo`);
    levar a tela para o React agora faria a pessoa sair do contrato no meio. Vai junto com a migração dos Contratos (Compras, por último).
  - **Entrega 21, Configurações › Empresa › Feriados (21/12/2026; ramo `feat/migracao-typescript-feriados-20261221`, sem migration):**
    `/novo/feriados`. As regras foram para `servidor/shared/src/feriados.ts` (cópia do site antigo gerada por
    `servidor/scripts/gerar-regras-feriados.mjs`); o servidor grava no documento do Compras (`GET/POST /api/feriados`, `PUT /api/feriados/:id`,
    `POST /api/feriados/:id/cancelar`). **Saiu:** a tela de `dist/acessos/feriados.js`; o arquivo virou `feriados-aparelho.js`, só com
    `feriadoEm`/`ativos` (lidos pelo Caixa e pelos Cadastros) e as duas migrações de uma vez por aparelho, que não podem se perder.
  - **Entrega 22, Configurações › Diversos › Leitura por IA (21/12/2026; ramo `feat/migracao-typescript-leitura-ia-20261221`, sem migration,
    sem servidor):** `/novo/leitura-ia`, o esboço travado de antes (P-66 continua aberta: provedor, chave e custo). **Saiu:**
    `dist/acessos/ia-leitura.js`.
  - **Entrega 23, Design System › Catálogo de Elementos HTML (21/12/2026; ramo `feat/migracao-typescript-catalogo-elementos-20261221`, sem
    migration, sem servidor):** `/novo/catalogo-elementos`, com a mesma página de referência num quadro. **Saiu:** `dist/acessos/ds-referencia.js`.
  - **Agenda, parte 1, a aba Desempenho (22/12/2026; ramo `feat/migracao-ts-agenda-desempenho-20261222`, sem migration, o servidor já
    existia):** `/novo/agenda-desempenho`. As contas da tela ficam em `servidor/shared/src/agenda/desempenho.ts`. **Saiu:** o Desempenho de
    `dist/agenda/rotina.js`. O plano das outras partes está em `docs/migracao-typescript/agenda-plano.md`.
  - **Agenda, parte 2, levar a Agenda para o servidor (22/12/2026; ramo `feat/migracao-ts-agenda-transferencia-20261222`, em cima da parte
    1, sem migration):** `/novo/agenda-transferencia`. A prévia ganhou um tipo no `shared` (`PreviaTransferenciaAgenda`). **Saiu:**
    `dist/agenda/transferencia.js` e o `previaTransferencia`/`transferir` de `dist/agenda/dados.js`.
- ~~**Falta nas telas React (todas, não só nesta):** o aviso roxo da Agenda com as tarefas da tela e o ícone de agendar, que as telas antigas têm. Pendência para uma entrega própria.~~ **Feito em 17/12/2026 (P-97, entrega 8.3):** a moldura das telas novas mostra o aviso "Hoje nesta tela" e o ícone de agendar (`GET /api/agenda/tela`; regra no topo do `DESIGN_SYSTEM.md`).

## Riscos conhecidos
- **Mesma coleção lida pela tela antiga e pela nova:** enquanto uma coleção não for para a tabela, a tela antiga que a usa continua lendo o documento. Cada entrega lista quem mais lê aquela coleção e liga todos à tabela.
- **Aparelho sem internet:** a fila de envio de hoje (sincronização) vale só para documentos. Uma tela em tabela precisa de uma fila própria, como a do Patrimônio e a do Estoque de Horário do Dia.
- **Vercel:** o `/novo/` continua publicado na Vercel até a saída decidida na P-73 n.º 1.
