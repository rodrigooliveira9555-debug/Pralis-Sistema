# 04 — Dados e código

## Persistência

**Desde 03/11/2026 (branch `feat/backend-login-20261103`):** as chaves de negócio abaixo são guardadas no banco, por empresa, com versão e histórico (lista fechada em `servidor/shared/src/documentos.ts`). O `localStorage` continua sendo onde as telas leem e gravam; `dist/cicluz-sessao.js` envia cada gravação ao servidor. Preferências de tela e o cadastro completo ficam só no aparelho (P-11).

### Chaves `localStorage` (prefixo `cicluz-`)

**Base do Compras e da Empresa em TypeScript (23/12/2026).** Estes arquivos saíram de `dist/`; onde um documento mais antigo citar o caminho
velho, vale o novo. O site recebe tudo num arquivo gerado só, `dist/react/base-compras.js` (`npm run gerar:telas-dp`), com os mesmos nomes em `window`.

| Era | Agora (em `servidor/telas-site/src/base/`) |
| --- | --- |
| `dist/compras/ui.js` | `ui/` (uma peça por assunto; `ui/index.ts` publica `CicluzComprasUI`) |
| `dist/compras/campo-data.js` | `ui/campo-data.ts` |
| `dist/compras/dados.js` | `compras/dados.ts`, `migracoes.ts` e `exemplo.ts` |
| `dist/compras/{dominio,modulo,cadastros,convite-link,produtos-api,unidades-api}.js` | `compras/`, com o mesmo nome em `.ts` |
| `dist/compras/{produto-regras,produto-fiscal,produto-importacao,paises}.js` | direto de `servidor/shared/src` (a cópia gerada e os geradores acabaram) |
| `dist/consultas-publicas.js` | `compras/consultas.ts` |
| `dist/acessos/{empresa-api,empresa-pecas}.js` | `compras/empresa-api.ts` e `compras/empresa.ts` |

**Preferência de uso só no aparelho (10/12/2026, decisão do Rodrigo):** `cicluz-preferencia-modo-data-v1` = `"grade"` | `"roleta"` — o último modelo de escolher data na folha (`compras/ui.js` › `modoData`). Não é dado da empresa, não entra na sincronização nem vai ao servidor; sem a chave vale a grade. Vai junto quando as preferências de usuário forem para o servidor.

**Cores das Mais usadas, só no aparelho (20/12/2026, decisão do Rodrigo):** `cicluz-cores-personalizadas` = `["#rrggbb", …]` (até 10, a mais recente primeiro; já existia) e a chave nova `cicluz-cores-ocultas` = `["#rrggbb", …]`, as cores de fábrica (`CORES_PADRAO`) que o Editar das Mais usadas escondeu (`compras/ui.js` › `campoCor`). Tirar uma personalizada a apaga da primeira lista; tirar uma de fábrica a põe na segunda; "Restaurar as cores de fábrica" apaga a segunda. Sem a chave nada está escondido. Preferência de aparelho, fora da sincronização; vai junto quando as preferências de usuário forem para o servidor.

**Dados de negócio**
- `financial-hierarchy-v1` — todos os grupos financeiros (VND/DES/MER/RET, tipos, bandeiras,
  operadoras). **Taxas (28/11/2026): `bandeiras[i].taxas = [{ start, end, mode, from, to, mdr, fixed, advanceMode, advance, period,
  days, dayKind, notes, expenseId, accountGroup, operadoraIds: [...], ativa }]`.** Migração única `cicluz-taxas-na-bandeira-v1`: copia
  `operadoras[i].fees.brands[idBandeira]` para a bandeira (operadoraIds = [aquela operadora], ativa = fees.brandStatus) e **não apaga**
  `fees` da operadora (fica sem uso; `fees.overhead` = custos fixos continua em uso).
- `ti-groups-v1`, `ti-account-details-v1` — contas (CNT)
- `cargos-v1`, `cargos-referencia-v1` (overrides dos 32 de referência), `salarios-vigencias-v1`,
  `job-profiles-v1`
- `location-tree-v1` (`{tree, history}`; desde 29/11/2026 cada setor/local/sublocal tem `postos: [{id, cargoId, horarioId, contratacao, pagamento}]` — `cargoIds` é refeito deles — e `foraDoOrganograma` opcional; conversão única `organograma-real-v1`, cópia em `location-tree-v1-copia-antes-organograma-real`), `organogram-positions-v1` (organograma antigo: tela removida em 29/11/2026, dado guardado), `cadastro-completo-v1`
- `teste-organograma-multifuncional-v1` (antigo teste do organograma: descartado em 29/11/2026, guardado, só lido na conversão única dos horários); produto ganhou `lugarIds` (no `dados` do servidor; sem o campo, os lugares são lidos do setor de estoque e dos locais de venda cujo nome bate)
- `organograma-posicoes-v1` (29/11/2026): `{ id do tópico do desenho: [dx, dy] }` do que foi arrastado no Organograma Multifuncional; só aparência deste aparelho, sem vínculo de cadastro; "Arrumar sozinho" apaga a chave; desde 30/11/2026 guarda só o ramo solto (puxado para fora da linha); a posição final ainda é empurrada no desenho para não ficar por cima de outro bloco
- `organograma-ordem-v1` (30/11/2026): `{ id do tópico de cima: [ids dos lugares de baixo, na ordem] }` — ordem arrastada na mesma linha no Organograma Multifuncional; só aparência deste aparelho; lugar novo entra no fim; "Arrumar sozinho" apaga
- `icon-library-v1`, `custom-colors-v1`
- `compras-v1` — módulo Compras inteiro num documento (fornecedores, produtos com foto, agendas,
  cotações, pedidos, estoque, conferências). No banco desde 04/11/2026 (Zé). Regras: o Compras só grava
  quando algo muda (cada gravação vira versão); foto reduzida a 320 px (teto de 4 MB por documento); sem
  documento no banco, o primeiro aparelho manda os dados de exemplo (decisão do Zé). Chave **adotada do
  aparelho**: na entrada, se o banco não tem e o aparelho da mesma empresa tem, ele envia o dele em vez de
  apagar (`CHAVES_ADOTADAS_DO_APARELHO`, só para chave que a tela nunca apaga).
- **Agenda — no servidor, em tabelas** (branch `feat/agenda-servidor`, 23/11/2026; ainda NÃO publicada; plano
  `docs/AGENDA_NO_SERVIDOR_PLANO.md`). Migration `0007_agenda_tabelas`: `agenda_grupos` (as "Minhas listas", com dona e
  membros em `agenda_grupo_membros`), `agenda_colunas`, `agenda_compromissos` (um registro por compromisso, `versao` por
  compromisso, excluir = esconder), `agenda_participantes` (pessoa = conta da mesma empresa, com ver/editar/concluir/excluir),
  `agenda_avaliacoes` (não muda nem some: trigger), `agenda_adiamentos` (soneca por pessoa), `agenda_relacoes` (mapa
  mental), `agenda_transferencias` (registro de cada transferência) e `agenda_estado` (contador para "mudou algo?").
  A permissão é conferida no servidor; a tela recebe só o que a pessoa vê, com `acesso` pronto. Gestor = quem criou
  (`gestor_id`, que a tela chama de `criadoPor`).
  Regra escrita uma vez: `servidor/shared/src/agenda/` (`regras.ts`, `exibicao.ts`), importada pelo servidor, pelas telas e pela base do
  site. **Base do site em TypeScript (23/12/2026):** `servidor/telas-site/src/base/agenda.ts` → `dist/react/base-agenda.js` (dados, porta,
  avisos, rotina, escalas, tempo parado, feriados e horários da empresa) e `base/agenda-menu.ts` → `dist/react/base-agenda-menu.js` (menu
  lateral, que roda antes). Substituem `dist/agenda/*.js`, `dist/agenda-menu.js`, `acessos/feriados-*.js` e `horarios-empresa-dominio.js`;
  saíram as cópias geradas das regras e os geradores delas.
  Única porta do site: `servidor/telas-site/src/base/agenda/dados.ts` (cliente da API; gravar devolve Promise; atualiza ao abrir, ao voltar para a aba
  e a cada 30 s com If-None-Match).
  No aparelho: `cicluz-agenda-cache-v1` (última resposta, com a conta dentro, só para ver sem internet; **não sincronizada** e
  apagada no "Sair"), `cicluz-agenda-transferida-v1` (marca de que a cópia antiga deste aparelho já foi enviada ao servidor
  para conferência), e as preferências `cicluz-agenda-calendario-ocultas`, `cicluz-agenda-alertas-mostrados` e
  `cicluz-agenda-mapa`.
  **Documento antigo `cicluz-agenda-v1`:** continua na sincronização até a entrega C (não é apagado); a tela não lê nem grava
  mais. Só a transferência o lê (o administrador vê a prévia e confirma: `servidor/telas/src/paginas/agenda/Transferencia.tsx`). Formato dele
  (histórico): listas, colunas, itens com pessoas/avaliação/repetição/localização, relações.
  Chat e arquivos: tabelas `agenda_mensagens`, `agenda_chat_leituras` e `agenda_arquivos` (0003), com a permissão lida das
  tabelas da Agenda a cada pedido (o documento não decide mais nada; G1 fechado).
  **Rotina (0008, P-46, 24/11/2026):** colunas `vinculo_tela`, `vinculo_titulo` e `vinculo_ref` em `agenda_compromissos` (tela
  ligada; `vinculo_ref` único = tarefa criada por uma tela, só `compras:oc:<ocorrência>` e `producao:pp:<pedido>`), lista fixa
  `lista-tarefas-das-telas` ("Tarefas das telas", criada na primeira tarefa), `lista-rotina-do-setor` ("Rotina do setor", criada na primeira rotina levada pela Ficha de Cargos, DP 14.5), `agenda_grupo_mensagens` e `agenda_grupo_leituras`
  (chat do grupo), `agenda_config_pessoas` (expediente, bloqueio fora dele, minutos parado até sair; a coluna `hora_fora` não é mais usada desde a 0009) e
  `agenda_horas_fora` (uma linha por compromisso concluído fora do expediente; só registro). Fuso da loja: America/Sao_Paulo.
  **Fila das tarefas das telas (30/11/2026):** `localStorage['cicluz-agenda-fila-telas-v1']` (só no aparelho; não está na lista
  do cicluz-sessao) guarda, sem internet ou com o servidor fora, os pedidos POST de `/api/agenda/tarefas-de-tela` (criar,
  `/concluir`, `/cancelar`) com a conta que fez; vão em ordem quando volta a conexão (evento `online` e cada leitura da
  Agenda), só pela mesma conta; erro de regra (4xx) não entra; mais de 7 dias, descarta. O servidor não duplica (uma tarefa por
  `vinculo_ref`). Código: `pedirTela` e `esvaziarFila` em `servidor/telas-site/src/base/agenda/dados.ts`.
  **Áudio de 25/11 (0012, P-53, 26/11/2026):** `agenda_compromissos.acao_tela`/`acao_quantidade` (ação da tela que conta, ex.:
  `produtos:excluir`, e quantas vezes por repetição); `agenda_acoes_progresso` (quantas feitas por compromisso e data da
  repetição; ao chegar, conclui); `agenda_telas_icone` (só as exceções de tela do ícone de agendar); `agenda_mensagens.arquivo_id`
  (foto ou áudio do chat, guardado em `agenda_arquivos`; áudio WebM/Ogg/M4A/MP3 aceito pelo conteúdo). Catálogo das ações por tela:
  `ACOES_POR_TELA` em `servidor/shared/src/agenda/acoes-de-tela.ts` (chave: último pedaço do endereço da tela); as ações com nome
  são contadas pelas telas em React e pelo servidor (o `contarSe` do site antigo saiu em 23/12/2026, sem uso). Ação geral de toda tela
  (`tela:salvar`, 26/11/2026): `base/sessao/sincronizacao.ts` dispara `cicluz-dado-salvo` (escrita no servidor ou dado de negócio editado
  no aparelho, via `base/sessao/porteiro.ts`); a API só conta essa ação para a tarefa ligada à tela enviada. `base/enderecos` avisa a
  troca de tela com o evento `cicluz-rota-mudou`.
  **Áudio de 27/11 (0013, P-58, 27/11/2026):** `agenda_compromissos.area_id` (nó do DES - Área / Setor / Local,
  `cicluz-location-tree-v1`, pelo id; qualquer nível; **sem chave estrangeira**, porque `locais` é regravada inteira a cada
  envio; o servidor só confere o formato; a tela antiga, que não manda o campo, não apaga a área). Na tela, "Atividade" é o
  item de `subtarefas` (o nome do campo salvo não mudou). Árvore das telas do menu: `CicluzAgendaRotina.arvoreDoMenu()`.
  **Atividades (P-58, 27/11/2026, sem migration):** cada item do jsonb `agenda_compromissos.subtarefas` ganhou `executorId`
  (sem valor = o gestor), `supervisorIds`, `prazoDias`/`prazoHora` (distância da data do compromisso), `concluidaPor` e
  `provaArquivoId` (arquivo de `agenda_arquivos` do mesmo compromisso). Campo que a tela não manda fica como estava (o
  servidor junta pelo id); a tela manda as atividades por uma função só (`atividadeParaApi` em `dados.js`). Concluir a
  atividade é só pelo `PUT …/subtarefas/:id` (executor ou quem conclui o compromisso; sem tela, com a prova); a última feita
  conclui o compromisso. Envio de arquivo: caminho único `CicluzAgendaConversa.enviarArquivo`.
  **Ações por atividade (0014, P-58, 30/11/2026):** a ação única do compromisso (`acao_tela`/`acao_quantidade`) saiu; cada
  atividade tem `acoes` [{id, acao, quantidade, grupo}] no jsonb `subtarefas` (grupo de Produtos: "g" ou "g|s"; '' =
  qualquer). `agenda_acoes_progresso` tem a chave (empresa, compromisso, ocorrência, atividade_id, acao_id). A contagem
  (`acoes-tela.service.ts`) soma só para o executor da atividade; completas as ações, a atividade conclui e a última
  conclui o compromisso. A migration levou cada ação antiga para uma atividade 'sub-acao-…' (título do compromisso, executor
  = primeiro responsável ou o gestor) com o progresso. O ETag do GET /api/agenda traz o formato (`FORMATO_AGENDA`).
  **Mensagens (0015, P-58, 30/11/2026):** `agenda_mensagens.atividade_id` e `agenda_chat_leituras.atividade_id` ('' = o chat do
  compromisso; chave da leitura com a atividade). Rotas do chat da atividade: `/api/agenda/compromissos/:id/atividades/:atividadeId/`
  `mensagens` e `leitura`; `GET /api/agenda/chat/nao-lidas` traz `naoLidas` (soma por compromisso) e `porChat`
  ("compromisso|atividade"); `GET /api/agenda/mensagens/conversas` (aba Mensagens) e `POST …/atividades-pelo-chat`
  (`mensagens.service.ts`). Na tela: `CicluzAgendaConversa.abrirChatAtividade`, `renderMensagens`.
  **Subatividades (P-58, 30/11/2026, sem migration):** cada atividade do jsonb `subtarefas` tem `subatividades` [{id 'sa-…',
  titulo, concluida, executorId ('' = o da atividade), prazoDias/prazoHora, concluidaPor, provaArquivoId}]. Concluir é pelo
  `PUT …/subtarefas/:subId/subatividades/:saId`; a atividade fica completa com as ações na quantidade E as subatividades
  feitas (`atividadeCompleta` em `compromissos.service.ts`). O "+" do chat de uma atividade cria subatividade.
  **Rotina por cargo e nota do fornecedor/prestador (0021, 30/11/2026):** `agenda_compromissos.rotina_cargo_ids` (ids de
  cargo; vazio = todos da área; `membrosDaArea` em rotina-area.service.ts filtra por `colaboradores_acesso.cargo_id`) e
  `agenda_avaliacoes_terceiros` (uma nota por compromisso + atividade; terceiro tipo/id copiados da atividade; gatilho que
  impede mudar ou apagar; POST `/api/agenda/compromissos/:id/avaliacoes-terceiro`, só o gestor). A atividade devolve
  `avaliacaoTerceiro`. FORMATO_AGENDA f21. Desfazer: `servidor/db/rollback/0021_*.sql`.
  **Regra de interação (0020, P-58 item 6, 30/11/2026):** `agenda_compromissos.interacao_fora` ('' / `so-expediente` /
  `tambem-fora`) e `interacao_fora_minutos` (só com "também fora"; nulo = sem limite); no jsonb, `interacaoFora` e
  `interacaoForaMinutos` na atividade e na subatividade ('' = a de cima). Regra única em `regras.ts` (`regraInteracao`,
  `recusaInteracao`); o servidor confere com `exigirInteracao` (compromissos.service.ts) ao concluir e no chat
  (403 AGENDA_FORA_DA_REGRA). FORMATO_AGENDA f20. Desfazer: `servidor/db/rollback/0020_*.sql`.
  **Perfis comportamentais (0019, P-67, 30/11/2026):** `perfil_caracteristicas` (empresa, id, traço, nome, descrição, ativa,
  ordem; nada se apaga) e `perfil_pessoas` (empresa, conta, `niveis` jsonb {traço: 0–5}, `caracteristica_ids`). Seis traços
  fixos em `regras.ts` (`TRACOS_PERFIL`, `FORMAS_PERFIL`, `combinaPerfil`). API `api/src/perfis/`: GET /api/perfis, PUT
  /api/perfis/caracteristicas (lista inteira), PUT /api/perfis/pessoas/:usuarioId, POST /api/perfis/sugestao (só a nota).
  Atividade da Agenda: `perfilTracos` e `perfilCaracteristicas` no jsonb. Tela: `dist/acessos/perfis.js`. FORMATO_AGENDA f19.
  Desfazer: `servidor/db/rollback/0019_*.sql`. **Questionário (0022):** `perfil_pessoas.respostas` (frase → 1 a 5), `origem`
  ('questionario' | 'gestor') e `respondido_em`; PUT /api/perfis/meu (a própria pessoa); frases em `QUESTIONARIO_PERFIL`.
  **Fornecedor ou prestador na atividade (P-58 (d), 30/11/2026, sem migration):** no jsonb, `terceiroTipo` ('' /
  `fornecedor` / `prestador`) e `terceiroId` (o id em `cicluz-compras-v1` › fornecedores ou em `cicluz-prestadores-v1` ›
  providers), nunca o nome; tipo sem id = nenhum. A tela resolve o nome com `CicluzComprasDados` e `CicluzProviders`.
  **Hora fora do expediente (0018, P-58 (c), 30/11/2026):** `agenda_compromissos.hora_fora_tipo` ('' = não definida,
  `nao-remunerada`, `comum`, `extra-50`, `extra-100`); no jsonb, `horaForaTipo` na atividade e na subatividade ('' = a de
  cima; `remuneracaoFora` em `compromissos.service.ts` resolve). `agenda_horas_fora` ganhou `atividade_id` ('' = o
  compromisso) e `remuneracao` (a que valia, guardada na hora); único por compromisso, pessoa e atividade. Nomes em
  `REMUNERACOES_FORA` (regras.ts). Desempenho: `minutosPorRemuneracao`. Só registro. Desfazer: `servidor/db/rollback/0018_*.sql`.
  **Avaliação pelo supervisor (0017, P-58, 30/11/2026):** `agenda_avaliacoes.atividade_id` ('' = nota do compromisso) e o
  papel `supervisor` (avaliado = executor; nunca o próprio autor); único por compromisso, atividade, avaliado, papel e autor.
  Regra única em `regras.ts` (`podeAvaliarAtividade`, `tipoDoSupervisor`, `notasDaAtividade`); rota de sempre
  `POST /api/agenda/compromissos/:id/avaliacoes` com `atividadeId`. A nota não muda (gatilho `agenda_avaliacoes_imutavel`).
  Desfazer: `servidor/db/rollback/0017_*.sql`.
  **Rotina por área (0016, P-58, 30/11/2026):** `agenda_compromissos.rotina_area` (é o modelo), `rotina_modelo_id` +
  `rotina_modelo_versao` (é a cópia de uma pessoa; chave estrangeira para o modelo na mesma empresa). Cópia com id fixo
  `'rot-' + sha256(modelo|conta)` e `vinculo_ref` `rotina:<modelo>:<conta>`: sair e voltar reativa a mesma. Quem é da área:
  conta ativa → `perfis_usuarios.colaborador_id` → `colaboradores_acesso` ativo com `area_ids` na área ou abaixo dela
  (árvore de `locais`). `rotina-area.service.ts` (`sincronizarRotinas`: planeja fora, trava a versão, replaneja e aplica:
  criar / reativar / atualizar só a definição / esconder) roda no GET /api/agenda e depois de criar, editar, mudar e excluir;
  erro ali fica no registro e não derruba a Agenda. FORMATO_AGENDA = f16. Desfazer: `servidor/db/rollback/0016_*.sql`.
  **Respostas da P-46 (0009, 24/11/2026):** `agenda_grupos.area` (lista ligada a uma área do Acesso por Tela; membros com
  origem `area`, refeitos pela API quando as permissões mudam); `perfis_usuarios.colaborador_id` (conta ligada ao colaborador
  do cadastro, por id; um por conta; **desde 30/11/2026 só se liga em Pessoas com Acesso** — a rota da Agenda saiu); `expedientes_colaboradores` (dia a dia: trabalha/folga e horário, só dos colaboradores
  ligados; o aparelho calcula com os Horários/Escalas e manda — nada de nome nem anotação do dia); `sessoes_atividade` (última
  vez que a pessoa mexeu, por sessão: tempo parado no servidor, padrão 15 min, posto do caixa fora); `agenda_horas_fora.tipo`
  passa a nulo (hora sempre calculada, só relatório; o campo "hora fora" saiu de `agenda_config_pessoas` na tela e na API).
  Tarefas por permissão: `producao:lancar:<pedido>` (quem tem `producao_lancar`) e `pessoas:integracao:<colaborador>` (quem
  tem `pessoas_editar`). Chave nova só no aparelho: `cicluz-agenda-escala-enviada-v1` (marca curta do último envio da escala;
  não sincroniza, pode ser apagada sem perda).
  Compras e Produção: o responsável é uma conta real (`CicluzComprasDados.RESPONSAVEIS` lê as contas da Agenda); `u-jose`,
  `u-rodrigo` e `u-ana` aparecem como "Pessoa de teste (removida)".
  Código: a Agenda é React desde 22/12/2026 (`servidor/telas/src/paginas/agenda/`, `/novo/agenda`); no site, `dist/agenda/` tem a
  porta, os alertas, a rotina das telas, os dados e os gerados (regras, dominio, mapa-layout); servidor `servidor/api/src/agenda/` (rotina.* para a rotina).
- `producao-v1` (05/11/2026) — Produção num documento: `produtos` (configuração por `produtoId` do Compras: `formato`
  {utensilioId, colunas, linhas, exatidao, aceitaMeia}, `comEstoque`, `estoqueMin/Max`, `producaoMax`, `localEstoqueId`,
  `processoPrincipal`, `conferencia` nenhuma|1|2), `fichas` (produtoId, nome, padrao, quantidadeBase, rendimento, `etapas`
  com processo, parte, faixa, localId, instrucao, ingredientes {produtoId, quantidade, unidade} e recursos {patrimonioId,
  tempoMin, acompanhamento 0–1, nivel, faixa}), `agendas`, `ocorrencias`, `pedidos` (itens com quantidade, real, recebido,
  sobra, descarte, `doEstoque`, `produzir`, `entrouEstoque`), `ordens` (origem pedido|reposicao, cópia das etapas da ficha no
  envio com cargo/nível, início/fim de cada etapa, `estoqueLancado`, `pendenciasEstoque`) e `parametros` (horasMes,
  encargosPct, precoKwh, precoGasKg). O produto do Compras não muda de formato; a Produção grava em `cicluz-compras-v1 ›
  movimentos` os tipos `consumo_producao`, `entrada_producao`, `saida_abastecimento` e `sobra_retorno` (com o id da
  ordem/pedido de produção, para não repetir). **`dist/producao/` saiu em
  23/12/2026**: as regras moram em `servidor/shared/src/producao/`, as telas em `servidor/telas/src/paginas/` e o que o site ainda usa
  (menu, armazém do Patrimônio, fila dos pedidos) em `servidor/telas-site/src/base/producao/` (vira `dist/react/base-producao.js`). Os
  trechos abaixo que citam arquivos de `dist/producao/` são história.
- **Importação do app de produtos (09/11/2026)** — mesma chave `cicluz-compras-v1`, sem migração (campos novos são
  opcionais): o produto importado ganha `appId` (id da BASE no app), `appLojaId` (cópia TNP), `appCodigo`, `localId` (id do
  nó da árvore `cicluz-location-tree-v1`), `origemApp {grupo, locais}` (texto original para revincular) e `vinculoManual
  {grupo, local}` (escolhido à mão: o Revincular não desfaz). O documento ganha `codigoInternoApp` (maior código do app
  abaixo de 700000, inclusive de inativo: o próximo código do S2 fica acima dele) e `importacaoProdutos` (data e números).
  Produto importado novo tem id `pi-<código interno>`. Reimportar casa por `appId`, senão pelo código interno. Os 19
  produtos de exemplo (`p-…`) e os registros que citam algum deles saem na primeira importação. Código:
  `dist/compras/produto-importacao.js` (regras), `telas-produto-importacao.js` (tela), SheetJS 0.20.3 em `dist/vendor/sheetjs`.
  *(Desde 03/12/2026 as regras vêm de `servidor/shared/src/produto/importacao.ts` — o `produto-importacao.js` é gerado — e a tela é a
  janela "Importar do app de produtos" da lista nova, `servidor/telas/src/paginas/produto/ImportarApp.tsx`, que manda tudo direto ao
  servidor em lotes de 500; `telas-produto-importacao.js` saiu.)*
- **Produtos no servidor (09/11/2026, docs/PRODUTOS_NO_SERVIDOR_PLANO.md) — SUBSTITUI o catálogo dentro do
  `cicluz-compras-v1` e o arquivo `cicluz-produtos-arquivo-v1`.** O catálogo mora na tabela `produtos` (migration 0006; colunas
  do que busca/filtra/ordena/é dinheiro + `dados` jsonb com o resto do cadastro no formato da tela; mesmo id de antes) e o
  maior código usado em `produtos_codigo`. A tela lê pela API (`dist/compras/produtos-api.js`) e guarda o resumo dos ATIVOS
  em `cicluz-produtos-resumo-v1` (localStorage, NÃO sincronizado; sem internet a loja usa daqui). O `cicluz-compras-v1`
  guarda por produto só o estado da loja: `{ id, saldo, vendas3m, compras3m, lucro3m }` (só os que têm algum número).
  Migração sem perder nada: o 1º aparelho de administrador conectado transfere os produtos do aparelho (Compras + arquivo
  antigo, sem os 19 de exemplo; produto antigo sem código ganha o próximo do servidor); o servidor só insere o que não
  existe; o catálogo passa a valer na conclusão, que só acontece se TODOS chegaram; aí o documento fica só com o estado e o
  arquivo antigo é apagado. O primeiro código de produto novo é 13130 (último antes do S2: 13129), regra só no servidor.
  **Transferência feita no ar em 23/11/2026**; depois dela a chave `cicluz-produtos-arquivo-v1` saiu da sincronização e do código.
- **Equipe e massa base (P-71, 01/12/2026, sem migração):** `cicluz-producao-v1` › `parametros.equipe: { 'NOME DO CARGO': pessoas }`;
  configuração do produto `gerarComPedidos` (massa base gerada com o pedido; ordens com `origem: 'massa_base'`); ordem de reposição liberada
  abaixo do mínimo guarda `ciente`. *(Desde 02/12/2026 o `gerarComPedidos` e o `ciente` não são mais lidos nem gravados: ver "Produção
  lendo a Ficha", abaixo.)* Convite do fornecedor: `POST /api/convites` aceita `feriados: ['AAAA-MM-DD']` (os feriados da empresa, `cicluz-compras-v1.feriadosEmpresa`, mandados pela tela).
- **Ingrediente e porção (P-71 item 3.1, 01/12/2026, sem migração):** `ingredientes[].produtoPrincipalId` (marca principal entre os
  `produtoIds`) e `fichas[].porcaoG` (porção da tabela nutricional estimada).
- **Preço por canal (P-71 item 1, 01/12/2026, sem migração):** no produto do Compras, `precosCanal: { subgrupoVndId: preço }` (no servidor,
  dentro de `produtos.dados`); vazio = o `precoVenda`. Regras: `produto-regras.js` (`indicadoresDoCanal`, `precoNoCanal`).
- **Agendamentos, pedidos e ordens em tabelas (P-97, entrega 6, parte 1; 0087; 15/12/2026):**
  - `agendas`, `ocorrencias`, `pedidos` e `ordens` saem de `cicluz-producao-v1` para as tabelas:
    - `producao_agendas`;
    - `producao_agenda_ocorrencias`;
    - `producao_pedidos` e `producao_pedido_itens`;
    - `producao_ordens` e `producao_ordem_etapas`.
  - Na primeira leitura há uma cópia única, marcada em `producao_copias_documento` (parte `pedidos`). O documento fica como estava; os
    campos abaixo de 01/12 continuam valendo no formato.
  - As telas novas leem e gravam no servidor. O site só envia a fila que um aparelho tenha deixado em `cicluz-producao-pedidos-v1` (não
    sincronizada) e lê os pedidos ao abrir, o que faz nascer os agendados.
  - Sem login (modo local), segue no documento.
  - O número do pedido e da ordem é dado pelo servidor.
  - **Parte 3 (16/12/2026):**
    - os agendamentos são gravados pela tela nova `/novo/agenda-producao` (rotas `/api/producao/agendas`);
    - os pedidos agendados nascem no servidor a cada leitura dos pedidos (`gerarPedidosAgendados`, hora da loja, uma ocorrência por data);
    - o site antigo não grava mais agendas.
  - **Parte 4 (16/12/2026, sem migração):**
    - o pedido é feito, enviado, cancelado e a reposição aprovada pela tela nova `/novo/pedidos-producao` (rotas `/api/producao/pedidos/*`
      e `/api/producao/reposicao/aprovar`); o servidor cria as ordens com as regras de `servidor/shared/src/producao/pedido-planejamento.ts`;
    - a reposição automática e o pedido do dia dos estoques de horário nascem no servidor a cada leitura dos pedidos (`gerarAutomaticos`,
      no máximo a cada 30 s por empresa);
    - o site antigo não cria mais pedidos nem ordens: o Mapa e o Abastecimento seguem gravando pelo lote (`/api/producao/pedidos/lote`).
  - **Parte 5 (16/12/2026, sem migração; decisão do Zé):**
    - o Abastecimento é a tela nova `/novo/abastecimento`; o servidor grava o pedido (tabela) e o estoque do Compras no documento
      `cicluz-compras-v1` (`produtos[].saldo` e `movimentos[]` dos tipos `saida_abastecimento` e `sobra_retorno`, com `producaoPedidoId`)
      na MESMA transação, com versão nova e histórico (`gravada`); é a primeira gravação do servidor nesse documento;
    - o mesmo pedido, produto e tipo não movimenta duas vezes; a entrada do estoque de horário abastecido vai do servidor
      (`entradaHorarioEm` no item);
    - o site antigo só grava pelo lote o que o Mapa muda (etapas e a baixa dos ingredientes da ordem pronta, ainda pelo aparelho).
  - **Entrega 7 (17/12/2026, sem migração):** o Mapa grava em `producao_ordem_etapas.responsavel_id` quem fez a etapa (a conta logada ou a
    pessoa escolhida no alto do Mapa; P-97, pergunta 9); desfazer a etapa limpa o responsável. Os relatórios (`/novo/relatorio-producao`,
    `GET /api/producao/relatorio`) leem início, fim e responsável das etapas; o custo vem da conta da Ficha Técnica na quantidade da ordem.
  - **Entrega 8 (17/12/2026, sem migração):** a etapa é marcada no servidor (`POST /api/producao/ordens/:id/etapas/:numero`); a ordem que
    fica pronta grava no documento `cicluz-compras-v1` os movimentos `consumo_producao` e `entrada_producao` (com `ordemProducaoId`; a mesma
    ordem não lança duas vezes) na mesma transação da ordem e do pedido. O Mapa (React) também lança a ordem pronta que ficou sem baixa.
    O site antigo não grava mais pedidos nem ordens (só lê pela porta).
- **Pedido entre unidades, motor e cronograma (P-71 F4–F6, 01/12/2026, sem migração):** em `cicluz-producao-v1`: `agendas[].unidadeId`;
  `pedidos[]` ganham `unidadeId`, `motor: [{ nome, massaBaseId, kg, batidas, abaixoDoMinimo }]` e, se liberado abaixo do mínimo,
  `ciente: { usuarioId, nome, motivo, em, bloqueios }`; cada item do pedido guarda `comEstoque`, `conferencia`, `localProducaoId` e
  `tratamento`; `ordens[]` ganham `localProducaoId`, `unidadeId`, `tratamento`; a configuração do produto ganhou `porUnidade: { empresaId:
  { comEstoque: true | false | null, conferencia } }`. O cronograma é calculado (não é gravado).
- **Ficha inteligente (P-71 F3, 01/12/2026, sem migração):** em `cicluz-producao-v1` › `fichas[]`, campos novos opcionais `massaBaseId`
  (produto intermediário) e `pesoUnitarioG`; no recurso da etapa, `principal` (um só por ficha) e `cargosAlternativos: [{ cargoKey,
  cargoNome }]`. Regras: `dominio.js` (`massaDaBase`, `capacidadeDoPrincipal`, `avisosDaFicha`).
- **Locais de produção e regra por vínculo (P-71 F2, 01/12/2026, sem migração):** em `cicluz-producao-v1`, coleção nova `locaisProducao:
  [{ id, nome, localId (nó da árvore), empresaId (Configurações › Empresa), modelo ('unificada' | 'individual'), atende: [empresaId], ativo }]`
  e `parametros.regrasVinculo: { vinculo: 'transferencia' | 'compra_venda' | '' }`; a configuração do produto ganhou `localProducaoId` e
  **deixou de guardar** `estoqueMin`/`estoqueMax` (a Produção lê os do produto no Compras). Tela: `dist/producao/telas-locais.js`.
- **Ficha do Produto, Etapa 1 (passo 4, 02/12/2026; migration `0026_fichas_etapa1`):**
  - **Tabelas:**
    - `produtos_regra_pedido`, 1 por fabricado: processo, equipamento principal, montado (base do estoque ou base feita na hora), unidade, mínimo e utensílio padrão, múltiplos, máximo, capacidade por hora, modelo de pedido, modo do estoque, janela e horário limite;
    - `produtos_utensilios`: quanto cabe em cada utensílio.
  - **Estoque mín./máx. (E1.31):** NÃO é coluna. Fica no produto (`dados.estoqueMin/estoqueMax`), fonte única.
  - **API:** `/api/fichas` (`servidor/api/src/fichas/`), só leitura desde o Bloco B (10/12/2026). O produto, a regra e os utensílios são gravados numa transação só pelo cadastro de produtos (`POST/PUT /api/produtos` com `comoSePede`; `fichas/como-se-pede.service.ts`).
  - **Grupo do produto:** o de fabricação do papel, automático (Zé, 02/12/2026). O subgrupo é escolhido na Etapa 2.
  - **Tela:** React, em `/novo/fichas` (`servidor/telas/src/paginas/FichaForm.tsx`).
    - Cartão "MER - Ficha do Produto" em Cadastros Geral Produção.
    - As Etapas 2 a 4 abrem o cadastro do produto (tela nova) por `/novo/produtos/<id>?volta=/novo/fichas` (antes `/index.html?produto=`, que saiu).
    - A Ficha grava também a medida base do cadastro geral pela unidade dela (`dados.unidadeIndividual` UN/KG, `quantidadeIndividual` 0).
- **Cadastro de produtos em React (MER - Produtos, 03/12/2026, Zé — decisão técnica que troca a resposta 8 do Rodrigo, opção a, pela b):**
  - **Tela:** `/novo/produtos/novo` e `/novo/produtos/<id>` (`servidor/telas/src/paginas/produto/`): as 6 etapas de antes (geral, produção/
    transformação, específico, promoção, fiscal, revisão). **Saiu** o formulário antigo (`dist/compras/telas-produto-form.js`), o leitor de
    código e o histórico de nomes de `telas-produto-extras.js`, e o CSS que só eles usavam.
  - **Lista (03/12/2026):** `/novo/produtos` (`ListaProdutos.tsx` + `lista.ts`). O cartão MER - Produtos do site abre a lista nova com
    `?volta=`. Ativos do resumo do servidor (`/api/produtos/resumo`); inativos paginados no servidor; estado da loja (saldo e números dos 3
    meses), fornecedor aprovado e preço-base lidos do `cicluz-compras-v1` (só leitura). Busca, lista contínua de 30, colunas escolhidas
    (`cicluz-produtos-colunas-v2` no aparelho, só preferência), "!" de fora da regra, bolinhas do ranking (`topoDoRanking` no shared),
    inativar em lote com a frase (o fabricado fica: inativa na Ficha), planilha de preços por canal, Importar e Revincular (administrador).
    **Saiu** `dist/compras/telas-produto-lista.js`, `telas-produto-importacao.js` e o CSS que só eles usavam; `produtos-api.js` ficou com o
    que as outras telas do Compras usam. **Sem internet:** a lista lê, só para mostrar, o resumo dos ativos que o site guarda
    (`cicluz-produtos-resumo-v1`) e os documentos guardados no aparelho, com o aviso de quando é; inativos, inativar, importar e
    revincular ficam desligados. As telas novas usam o perfil da aba (`cicluz-sync-aba`, sessionStorage) quando a sessão não responde por
    falta de conexão (o servidor continua conferindo a sessão em cada gravação). Nenhuma chave nova.
  - **Regras:** `servidor/shared/src/produto/regras.ts` e `fiscal.ts` (fonte única). `dist/compras/produto-regras.js` e `produto-fiscal.js`
    passaram a ser **gerados** (`node servidor/scripts/gerar-regras-produto.mjs`; teste de conferência). O servidor confere promoções,
    balança e estoque pela embalagem com a mesma fonte.
  - **Fabricado (Bloco B da Ficha, 10/12/2026; substitui o passo 6):** nasce e muda NO CADASTRO de produtos (`POST/PUT /api/produtos`),
    com o Como se pede junto (`comoSePede`, mesmas tabelas da Etapa 1) e o prazo da ficha (`prazoFicha`, coluna `produtos.prazo_ficha`,
    0066). "Final ou base" escolhe o grupo FAB. PRÓPRIA PROD FINAL ou BASE. Saíram `CAMPO_DA_FICHA`, `FABRICADO_NA_FICHA` e o
    `POST/PUT /api/fichas`; a Ficha só lê. Comprado ↔ fabricado não troca pelo grupo (`ORIGEM_NAO_MUDA`). Promoção: revenda e fabricado
    final. Base: sem preço de venda, local de venda nem promoção (o que estava guardado fica). Plano: `docs/ficha-produto/estrutura-e-processos.md`.
  - **Locais de venda (0027 `produtos_locais_venda`):** `{ produto, bem, ordem }`, os balcões e vitrines do Patrimônio (bens do grupo
    `ret-g0s8` "Vitrines / Balcões", nem inativos nem baixados). Os textos antigos `dados.localVenda1/2` ficam guardados, sem uso. Bem que
    é local de venda não é excluído (inativar).
  - **Promoção → Agenda:** feita pelo SERVIDOR ao salvar (`servidor/api/src/produtos/promocoes-agenda.ts`), lista "Promoções"; a ligação
    fica em `dados.promocoes[].agendaItemIds`. A resposta de criar/editar traz `agenda: { total, falhas }`.
  - **Histórico de nomes:** gravado pelo servidor no próprio produto (`dados.historicoNomes`, com quem e quando); o que estava em
    `cicluz-compras-v1 › historicoNomes` fica lá e a tela mostra os dois juntos.
  - **Leitura:** `GET /api/documentos?chaves=a,b` devolve só esses documentos (grupos, árvore de locais, Compras).
  - **Ações de tela da Agenda:** `produtos:cadastrar|alterar|excluir|ativar` (com o grupo) e `producao:configurar-produto` são contadas pelo
    SERVIDOR ao gravar (antes, pela tela). `produtos-api.js` não conta mais.
- **MER - Produção do Produto no servidor (03/12/2026, migration `0028_produtos_producao`, SQL aprovado pelo Zé):**
  - Tabela `produtos_producao` `{ produto, local_producao_id, local_estoque_id, conferencia ('nenhuma'|'1'|'2'), por_unidade jsonb, versao }`.
  - **Cópia única** de `cicluz-producao-v1 › produtos[]` para a tabela (só o produto que ainda não tem a linha), feita ao ler o resumo. O
    documento fica como estava, sem uso.
  - Leitura: vem em `GET /api/fichas/resumo` (`regra.producao`, `regra.versaoProducao`); a Produção do site usa `S.config(id)` = isso.
    Gravação: `PUT /api/fichas/item/:id/producao` `{ producao, versao }` (cozinha conferida em `locaisProducao` do documento; unidades
    conferidas em `cicluz-compras-v1 › empresas`).
  - Tela: React `/novo/producao-produto`. **Saiu** `dist/producao/telas-produtos.js` e o `salvarConfig` do serviço.
- **Estoques de horário (03/12/2026, migration `0029_estoques_horario`, SQL aprovado pelo Zé; documento da Ficha 8.3):**
  - `estoques_horario` (EH.01 nome único, EH.02 janela, EH.03 forma automático|manual, EH.06 sobra próximo|reaproveitamento|perda, ativo).
  - `produtos_estoques_horario` (E1.32): quais estoques atendem o produto, com `quantidade_padrao` (EH.04, obrigatória no automático e
    dentro do mínimo/múltiplos) e `horario_limite` (EH.05, manual enquanto a ficha não tem o tempo de processo). Janelas do mesmo
    produto não se cruzam (servidor). Gravado pela Ficha (`estoquesHorario` na Etapa 1, só no modelo 3).
  - API `/api/estoques-horario` (listar, criar, editar); tela React `/novo/estoques-horario` (cartão "MER - Estoques de Horário" em
    Cadastros Geral Produção). O resumo da Produção leva `regra.estoquesHorario`.
  - **Ainda não existe a operação do dia** (pedido do gerente, a loja puxando pelo celular do setor, o saldo do estoque, a regra da
    sobra no fim da janela, o pedido automático diário): depende das respostas do Rodrigo (doc 11). Até lá, o motor trata o modelo
    3 como "sem estoque".
  - **Produção lendo a Ficha (passo 5, 02/12/2026, sem migração):** a regra de pedido é lida do servidor, `GET /api/fichas/resumo`
    (`RegraDoResumo`, `servidor/shared/src/ficha.ts`), por `dist/producao/fichas-api.js` (`window.CicluzFichasApi`). O resumo fica
    guardado no aparelho em `cicluz-fichas-resumo-v1` (`{ em, regras: [...] }`, localStorage, NÃO sincronizado; sem internet vale o
    último); atualiza ao abrir a página. As regras puras vêm de `dist/producao/ficha-regras.js` (gerado do shared; não editar).
    - `S.regra(id)`; `S.produzidos()` = fabricados com a Etapa 1 e ativos no Compras (`{ r, p, c }`). Sem a Etapa 1 o produto não
      aparece na Produção.
    - Quantidade: `conferirQuantidade` (mínimo, múltiplos, máximo); arredondamento de produção e reposição: `arredondarAoPedido`;
      utensílio do plano/motor: `D.formatoDaRegra(r)` (utensílio padrão e quanto cabe); máximo = `regra.maximo`.
    - Com estoque: produto base sempre; final quando `regra.modelo === 'estoque'` (desde a P-76, 07/12/2026, o `porUnidade[empresa].comEstoque` fica guardado mas não é mais lido; por unidade muda só a conferência).
      Estoque mín./máx. continuam no produto do Compras.
    - **RN01/RN02 com o B7 (10/12/2026):** sem o Como se pede (`motivoSemPedido`) nada é pedido; com a ficha incompleta (pendente ou
      básica) o pedido MANUAL segue com `avisoFichaIncompleta` e só a ordem automática (reposição automática/semiautomática, pedido fixo do
      estoque de horário, massa do base) espera `situacaoFicha === 'completa'` (`motivoSemOrdemAutomatica`). A ordem ainda precisa da
      ficha técnica para ser criada.
    - **Produto base (P-72 resposta 1):** não é pedido; a ordem dele sai antes, com o pedido dos finais que o usam (`massaBaseId` da ficha
      técnica), sempre (saiu o interruptor `gerarComPedidos`), só com a ficha do base completa e unidade KG/G.
    - **Motor (P-72 resposta 3):** só informa massa, batidas e "Isso equivale a N ciclos"; saíram a sugestão, o "Usar" e o "estou ciente".
      Pedidos antigos com `ciente` guardam o registro (mostrado como histórico).
  - **MER - Produção do Produto** (era "MER - Produtos da Produção", `dist/producao/telas-produtos.js`): mostra a regra só para ler, com
    o link "Abrir a Ficha", e grava em `cicluz-producao-v1 › produtos[]` só `localProducaoId`, `localEstoqueId`, `conferencia` e
    `porUnidade`. **Os campos antigos** (`formato`, `comEstoque`, `producaoMax`, `gerarComPedidos`, `processoPrincipal`, `ativo`)
    **ficam no documento como estavam, sem uso** (não são lidos nem apagados).
- **Origem do produto (passo 3 da Ficha do Produto, 02/12/2026; migration `0025_produtos_origem`):**
  - **Colunas novas em `produtos`:** `origem` (comprado | fabricado), `papel_producao` (final | base, só no fabricado; não existe "ambos"), `situacao_ficha` (pendente | completa, só no fabricado; CHECK no banco) e os pontos de vínculo `setor_responsavel_id` / `cargo_responsavel_id` (Gestão de Pessoas, a criar).
  - **Regra (no servidor):** a origem sai do GRUPO do produto, pelo id. O grupo traz a marca `papelProducao` no documento `cicluz-financial-hierarchy-v1` › `mercadorias[]`.
  - **Migração da árvore** (`groups.js`, marca `_papelProducao` no documento, uma vez): FAB. PRÓPRIA → FAB. PRÓPRIA PROD FINAL ('final') e FAB. PRÓPRIA BASE → FAB. PRÓPRIA PROD BASE ('base'). Só renomeia se ainda tem o nome antigo; o id não muda.
  - **Ponte:** enquanto a marca não chega, o servidor reconhece os nomes de antes e os de agora. A importação do app casa o nome antigo com o grupo renomeado.
  - **Fabricados que já existem:** `npm run produtos:origem --workspace @cicluz/api`, uma vez no deploy, depois das migrations. É idempotente.
  - **Alertas na lista (sem trava):** `nomeComNumero` e `barrasRepetido` aparecem como "!" ao lado do nome.
- **Bens do Patrimônio no servidor (passo 2 da Ficha do Produto, 02/12/2026; migration `0024_patrimonio`):**
  - **Tabelas:** `patrimonio_bens` (empresa+id; número único; nome, categoria, situação, local; o resto do bem em `dados` jsonb, no formato da tela), `tipos_processo` ("como fica pronto"), `patrimonio_bem_processos` e `patrimonio_bem_utensilios` (N:N com chave estrangeira; os vínculos NÃO se repetem em `dados`).
  - **API:** `/api/patrimonio` (`servidor/api/src/patrimonio/`).
  - **Modo servidor:** vale quando o documento `cicluz-patrimonio-v1` tem a marca `bensNoServidor` (data). A marca é gravada pelo primeiro aparelho de administrador conectado, ao concluir a transferência (lotes de 200 que só inserem, nunca sobrescrevem).
  - **Telas:** continuam lendo `S.patrimonio.dados.bens`, agora vindo do resumo `cicluz-patrimonio-resumo-v1` (não sincronizado). Esse resumo guarda também `versoes` e `pendentes`: a fila do que ainda não chegou ao servidor.
  - **Gravação:** passa pela transação do armazém (`producao/dados.js`, parâmetro `externo`), que entrega a `producao/patrimonio-api.js` os bens de antes e de depois.
  - **O que fica no documento:** `tipos` e as marcas continuam no documento. Os `bens` antigos **ficam guardados como estavam** (não são mais lidos nem gravados); tirá-los é outra entrega.
  - **Campo novo do bem:** `processoIds` (PT.01).
- **Ciclos de produção e equivalência (P-71 F1, 01/12/2026, sem migração):** em `cicluz-patrimonio-v1` › `bens[]`, campos novos opcionais
  `ciclos: [{ id, tipo ('discreto' | 'continuo'), unidade ('KG' | 'G' | 'LT' | 'UN' | 'UTS'), utensilioId, minimo, maximo, tempoMin,
  tempoPor ('ciclo' | 'unidade'), pesoPecaMinG, pesoPecaMaxG }]` e, no utensílio, `equivalencias: [{ utensilioId, quantidade }]` (1 deste =
  quantidade daquele). O bem antigo com `capacidade` é lido como um ciclo por batida até ser editado; ao salvar, o bem de produção grava
  `ciclos` e `capacidade: null`. Regras: `dist/producao/patrimonio-dominio.js`.
- **Link de cadastro do fornecedor (P-29, 30/11/2026, migration 0023):** tabela `convites_cadastro` (empresa, `tipo` = 'fornecedor',
  `token_hash` = sha-256 do token — o token só existe no link —, `canal`, `criado_por`, `expira_em`, `situacao` aberto → recebido →
  aprovado | recusado, ou cancelado; `dados` jsonb com o que o fornecedor enviou, apagado ao recusar ou ao concluir). API
  `api/src/convites/`: GET/POST /api/convites, POST /api/convites/:id/decidir {aprovar}, /concluir, /cancelar (quem grava
  `cicluz-compras-v1`); pública, sem login: GET/POST /api/publico/convite com o token no cabeçalho `x-convite-token` (nunca no
  endereço; 10 envios/min, corpo até 32 KB). Página `dist/cadastro-fornecedor.html` (CSP própria no vercel.json). Ao aprovar, o
  fornecedor nasce em `cicluz-compras-v1` › fornecedores com `conviteId` (campo novo, opcional; sem migração; impede duplicar). Desfazer: `servidor/db/rollback/0023_convites_cadastro.sql`.
- **Fornecedor único (15/11/2026)**, dentro de `cicluz-compras-v1` (mesma chave e versão). Campos do fornecedor: `nome`,
  `documento`, `whatsapp` e `situacao` (já existiam), mais `razaoSocial` (texto, opcional; o `nome` é o nome fantasia, e
  continua sendo o nome exibido em todo o sistema, sem migração), `categorias` (lista com 'produto' e/ou 'servico'), `ramo`
  (texto, opcional), `contrato` (16/11/2026; é o quadro "Tem contrato?" dos dados do financeiro: `{ tem, formaPagamento ('dinheiro' | 'boleto' | 'pix' |
  'transferencia' | ''), recorrencia ('hora' | 'visita' | 'dia' | 'mes' | 'ano' | ''), vencimentoDia (1 a 31, só por mês, ou null), vencimentoData
  (AAAA-MM-DD ou ''), valorCentavos (inteiro ou null), inicio, fim, reajuste ('sem' | 'salario-minimo' | 'ipca' | 'igpm' | 'inpc' | 'percentual' | ''),
  reajustePercentual (número ou null), observacoes }`; tudo só informado, sem fórmula; migração `migracoes.contratoFinanceiro`: quem tinha
  início, fim, valor ou observações da versão de 15/11 recebe `tem: true`; sem anexo ainda), `gruposDespesaIds` (só categoria Serviço, 15/11/2026: ids de `cicluz-financial-hierarchy-v1`.despesas a que o prestador
  está ligado: o id do grupo ou, para subgrupo, "idDoGrupo|idDoSubgrupo" (16/11/2026; o mesmo formato do patrimônio); só vínculo, sem lançamento; o vínculo com **produtos** não é campo do fornecedor: é o `catalogo` que já existia, e a etapa
  Vínculos só acrescenta registros lá), `prestadores` (só categoria Serviço, 15/11/2026: `[{ id, nome, whatsapp, email, aniversario 'AAAA-MM', funcoes: [ids] }]`; o 1º espelha
  `contatoNome`/`whatsapp`/`email`/`vendedorAniversario`, que continuam sendo o que a lista e a cotação leem; migração
  `migracoes.prestadoresFornecedor`: o contato único vira o Prestador 1, nada é apagado), `categorias` (lista com **um** item, 'produto' ou 'servico': escolha única desde 15/11/2026; registro com os dois, de quando
  podia, fica gravado como está e conta como "sem categoria escolhida" até a pessoa escolher; sem migração), `tipoPessoa` (desde 15/11/2026 o cadastro grava sempre 'juridica': fornecedor é só por CNPJ; registro antigo pode ter 'fisica'
  e um CPF em `documento`, que fica como está até a pessoa informar o CNPJ, quando o CPF passa para `documentoAnterior`; sem migração), `contatoNome`, `email`, `financeiro: { nome, whatsapp, email }`
  e `nascimento` (ISO, só pessoa física). **Migração** (marca `migracoes.ramoFornecedor = 1` dentro do próprio documento,
  para acompanhar os dados na sincronização): o texto livre antigo `categoria` passa para `ramo` e o campo `categoria`
  sai; ninguém é classificado como Produto ou Serviço (`categorias` fica ausente até alguém marcar). Roda em memória ao
  ler e só é gravada na próxima alteração (abrir a tela não cria versão no banco). **Desfeito no mesmo dia:** a lista
  `categoriasFornecedor` com `categoriaId` (marca `migracoes.categoriasFornecedor`) existiu por algumas horas neste
  branch; a migração nova devolve o nome da lista para `ramo` e apaga `categoriaId`. A coleção `categoriasFornecedor` e
  a marca antiga podem ter ficado em dado de teste: nenhum código as lê. Fornecedor antigo sem os obrigatórios novos
  continua válido. **Endereço (15/11/2026):** campo novo e opcional `endereco: { cep, logradouro, numero, complemento, bairro, cidade, uf }`;
  fornecedor sem ele continua válido, sem migração. **Cadastro em etapas (15/11/2026):** entram `regimeTributario` ('mei' | 'simples' | 'presumido' | 'real' |
  'nao-informado' | ''), `vendedorAniversario` ('AAAA-MM' ou ''; só mês e ano, decisão do Rodrigo no mesmo dia: quem tinha a data
  completa em `vendedorNascimento` continua com ela gravada, sem uso, e a tela mostra o mês e o ano dela até o campo novo existir;
  sem migração) e `representante: { mesmo, nome, whatsapp, email, cargo }` (cargo: valor fixo de
  `CARGOS_REPRESENTANTE`, ou ''; a lista foi revista no mesmo dia e os valores `socio` e `diretor`, que existiram por cerca de uma hora,
  saíram: quem tiver um deles gravado vê o seletor vazio e escolhe de novo; com `mesmo: true` o nome, o WhatsApp e o e-mail
  gravados são a cópia da etapa anterior, como antes); o `vendedorCpf` existiu por algumas horas e não é mais pedido nem lido (valor já gravado fica no dado); `financeiro`
  ganha `mesmo` (true = copiado da etapa anterior ao salvar). O vendedor ou prestador é o contato de sempre: `contatoNome`,
  `whatsapp` e `email` ficam nos mesmos campos (a cotação continua lendo `whatsapp`). **Migração** `migracoes.vendedorFornecedor`:
  a data `nascimento` (que era do fornecedor pessoa física) passa para `vendedorNascimento`; nada mais se mexe.
  **Segunda migração do mesmo dia** (marca `migracoes.categoriaProdutoFornecedor = 1`, decisão do Rodrigo):
  fornecedor sem categoria que tem vínculo com produto no documento do Compras (qualquer `fornecedorId` igual ao id dele em
  catálogo, histórico, cotações ou pedidos) recebe `categorias: ['produto']`; quem já tinha categoria ou não tem vínculo não
  é tocado; roda uma vez, em memória, e é gravada na próxima alteração. **Dado pessoal:** CPF e data de nascimento de fornecedor pessoa física e e-mails de contato passam a
  ir para o servidor junto com o documento do Compras (ver P-28).
- `patrimonio-v1` (05/11/2026) — bens (RET - Patrimônios); desde 27/11/2026 também `tipos` (cadastro RET - Tipos de Patrimônio, usado no campo Tipo do bem, `[{ id, nome, ativo }]`, com o marcador `tiposIniciais`) e, em cada bem, o `tipoId` opcional (P-54). Desde 29/11/2026 (P-65) cada tipo tem `grupoId` = id do subgrupo de RET - Grupos de Retiradas › INVESTIMENTO (`ret-g0s0`…`ret-g0s13`, os grupos do Anexo A), carga única com o marcador `tiposAnexoA` que só ACRESCENTA (tipo já existente com o mesmo nome ganha o grupo se não tinha). O grupo do bem continua em `grupoRetId`/`subgrupoRetId`. Em `cicluz-financial-hierarchy-v1`, o subgrupo de Investimento ganhou `usaPatrimonio` (ausente = sim); migração única `cicluz-investimento-anexo-a-v1`: renomeia os 6 subgrupos antigos só se ainda têm o nome antigo (mesmo id) e acrescenta os 8 que faltam. As duas chaves são sincronizadas e adotadas do aparelho
  (`servidor/shared/src/documentos.ts`); começam vazias, sem dado de exemplo.
  Em 15/11/2026 o bem ganhou três campos **opcionais** (mesma chave e mesma versão; bem antigo sem eles continua válido,
  sem migração): `pecas: [{ id, nome, marca, modelo, fornecedorId, grupoDespesaId, subgrupoDespesaId, valor, foto, ultimaTroca,
  intervaloMeses, proximaTroca }]` (fornecedor = id em `cicluz-compras-v1.fornecedores`; grupo e subgrupo = ids de `despesas` em
  `cicluz-financial-hierarchy-v1`; valor em reais com 2 casas; foto = data URL JPEG reduzida a 320 px, dentro do documento, que
  o servidor limita a 4 MB) e `revisao: { ultima, intervaloMeses, proxima }` (na tela o quadro chama "Manutenção periódica")
  ou `null` (datas ISO ou '', intervalo inteiro em meses ou `null`; com última e intervalo, próxima = última + N meses),
  e `audio: { id, type, size, seconds }` ou `null`. O `audio.id` aponta para o arquivo no IndexedDB `cicluz-documentos`
  (o mesmo de Documentações e Ocorrências), que **não** é sincronizado: o áudio só existe no aparelho em que foi gravado.
  Gravação por `dist/audio-nota.js` (`CicluzAudioNota`), peça única usada também por DES - Ocorrências.

**Funções do prestador (15/11/2026):** coleção nova `funcoesPrestador: [{ id, nome, ativa }]` dentro do próprio `cicluz-compras-v1`
(sincroniza com o servidor junto do documento, sem tabela nem migration de banco); nasce com 18 funções de id fixo (`fp-<nome>`,
igual em todo aparelho) pela mesma migração `prestadoresFornecedor`, e cresce pelo "Acrescentar opção" do cadastro de fornecedor.

**Preferência de interface:** `cicluz-fornecedores-colunas` (lista das colunas ocultas na lista de fornecedores, por aparelho; 15/11/2026), `cicluz-fornecedores-prazo-convite` (prazo padrão de resposta do "Enviar link para cadastro", em dias úteis: '1' | '3' | '5' | '7'; sem valor = 3; por aparelho, até existir a parte do servidor da P-29; 15/11/2026), `tema`, `menu-ordem`, `menu-item-order-v1`, `sidebar-sections-v1`,
`menu-visibility`, `people-display-v1`, `people-footer-*`, `{key}-sort`, `{key}-display`,
`fee-brand-order-{id}`, `account-sort`.

**Flags de migração de seed:** `financial-import-complete-v3-ret`, `financial-legacy-import-v1`,
`bandeiras-import-v1`, `operadoras-import-v1`, `ti-contas-seed-v1`, `icon-pilot-migrated-v1`.

**Seeds:** `servidor/telas-site/src/telas/grupos/semente.json` (as listas de partida, tiradas do `groupSeed` que morava em `groups.js` até
12/12/2026; mesma ordem de campos). `group-seeds.json` é cópia de referência — **não** é carregado.

**Chamadas externas:** `brasilapi.com.br` (`consultas-publicas.js`, 15/11/2026: consulta de **CNPJ** em `/api/cnpj/v1/<cnpj>` e de **CEP** em
`/api/cep/v2/<cep>`, direto do navegador, no cadastro de fornecedor; vai só o número do CNPJ, que é dado público de empresa, ou
do CEP; nunca CPF, nome nem contato; sem cookies, sem referrer, 8 s de limite; se falhar, o cadastro segue à mão),
`api.iconify.design/search` (`icon-library-manager.js:23`), Google Fonts
(Montserrat) e, só quando o mapa da Agenda é aberto, `tile.openstreetmap.org` (mapa) e
`nominatim.openstreetmap.org` (busca de endereço: vai o texto procurado ou o ponto tocado, nada de pessoa;
no máximo 1 busca/s, só ao pedir). Leaflet 1.9.4 fica no site (`dist/vendor/leaflet`, SHA-256 oficial).
Uso justo do OpenStreetMap: se o uso crescer muito, trocar por serviço pago com chave.

**Entidades que ainda não existem:** colaborador/pessoa real (só maquete), loja como entidade,
agenda, lançamento, caixa operacional, usuário/login.

## Módulos JS (`dist/`)

| Arquivo                     | Responsabilidade                                                       |
| --------------------------- | ---------------------------------------------------------------------- |
| `index.html` (210 KB)       | shell, views, 71 blocos `<style>`, editores de Cargos e Contas          |
| `servidor/telas-site/src/telas/grupos/` (telas, carga e pontes; antes `groups.js`) | DES/MER/RET/VND, tipos de venda, bandeiras, operadoras e taxas |
| `location-tree.js`          | Árvore Área/Setor/Local/Sublocal e janela de cadastro (`CicluzLocationTree`); a tela é React desde 09/12/2026 (`servidor/telas-site/src/telas/area/`) |
| ~~`organogram.js`~~         | organograma antigo — **removido em 29/11/2026** (P-62)                  |
| `servidor/telas-site/src/telas/fichas/` | Ficha de Cargos (`window.showJobProfiles`), React desde 09/12/2026 (antes `job-profiles.js`) |
| `complete-registration.js`  | salvar/avançar do cadastro completo                                     |
| `servidor/telas-site/src/base/financeiro/componentes.ts` (antes `financial-components.js`) | `formatSystemName`/`formatFinancialName`, `CicluzIdentity.controls`     |
| `servidor/telas-site/src/base/financeiro/marcas.ts` (antes `payment-marks.js`) | logos de bandeiras e operadoras (`assets/payment-marks`, `assets/banks`)|
| `bakery-icons.js`, `icon-library-manager.js`, `icon-search-terms.js` | biblioteca de ícones (48 + Iconify) |
| `preserve-history.js`       | exige transferência antes de excluir                                   |
| `field-validation.js`       | CPF, moeda (centavos), data                                            |
| `date-fields.js`            | DD/MM/AA na tela, ISO guardado                                         |
| `menu-order.js`, `base/agenda/menu.ts` | ordenar menus; seções da lateral                                 |
| `servidor/telas-site/src/base/navegacao`, `contas` e `campos` (→ `react/base-navegacao.js`) | a árvore do menu e os cartões, o que cada cartão abre, tema, formato dos campos e contas ativas (antes no script do `index.html`) |
| `servidor/telas-site/src/base/menu` (→ `react/base-menu.js`), `sticky-headers.js`, `mobile-edge-colors.js` | layout e celular |
| `header-normalize.js`, `header-save.js`, `layout-review.js`, `ui-standards.js`, `unified-dialogs.js` | padronização via MutationObserver |
| `people-header-pilot.js`    | barra de busca/período e botões configuráveis (vale para todas as telas)|
| `operations-pilot.*`        | **código morto** — não é carregado                                     |

## Testes (`tests/`)
- `date-fields.cjs` — 19 asserções (máscara DD/MM/AA, bissexto, pivô 49→2049 / 50→1950,
  preserva século gravado).
- `field-validation.cjs` — 21 asserções (moeda, `moneyNumber`, CPF, `dateValid`).
- `header-layout.html`, `registration-review.html`, `people-toolbar-preview.html` — bancadas
  **manuais** com iframe (320/375/390/1024, claro/escuro).

Rodar: `node tests/date-fields.cjs && node tests/field-validation.cjs`.

## Hierarquia Área › Cargo › Pessoa (24/11/2026, pedido do Rodrigo)
A área (Área / Setor / Local) tem cargos; o cargo tem pessoas. **Vínculo sempre por ID**, uma só cópia de cada vínculo:
- **Cargo**: id fixo. Os de referência já tinham o id estável `ref:N`; os cadastrados (`cicluz-cargos-v1`) ganharam o campo `id` (UUID) na primeira carga, sem mudar nome nem valor. O antigo `local:N` era a posição na lista e mudava a cada cargo novo, por isso não serve de vínculo. `jobsCurrent()` devolve `id` em cada cargo.
- **Área ↔ Cargo**: cada nó da árvore (`cicluz-location-tree-v1`) tem `cargoIds` (ids dos cargos que existem nele). Desde 29/11/2026 **não** se edita mais na janela do lugar: o cargo entra pelo **Vincular cargo** do DES - Organograma Multifuncional (posto com horário), e `cargoIds` é refeito dos `postos` a cada gravação — um caminho só (o quadro "Cargos desta área" da janela saiu na junção com o main em 30/11/2026). API: `CicluzLocationTree.cargosDaArea / definirCargosDaArea / areasComCargos`.
- **Pessoa ↔ Cargo**: `jobKey` (id do cargo) no colaborador (`cicluz-pessoas-v1`), **junto** do `jobName` (o nome continua, nunca é apagado). O cadastro grava os dois; a função continua obrigatória.
- **Código**: `dist/hierarquia-dominio.js` (regras puras, testadas em `tests/hierarquia-dominio.cjs`) e `dist/hierarquia.js` (cola nos dados: `CicluzHierarquia.cargos / cargoIdPorNome / arvore / migrar / relatorio`).
- **Migração** (uma vez, marca `cicluz-hierarquia-v1`, sem apagar nada): põe o `jobKey` nas pessoas pelo nome do cargo (só quando há UM cargo com o nome) e copia para as áreas os vínculos que já existiam nas Fichas de Cargos (`unitIds` por nome). O que não casa fica no relatório (`CicluzHierarquia.relatorio()`). A migração passa pelo código de cada módulo (location-tree e people), para não ser desfeita por dado velho em memória.
- **Feito (29/11/2026, P-62)**: vínculo pelo Organograma Multifuncional (postos no lugar; a pessoa ligada ao cargo recebe `jobKey`, `orgUnitIds = [lugar]` e o horário do cargo). **Ainda por fazer**: seleção em três níveis na tela Acesso por Tela; aviso ao excluir cargo que tem pessoas ou áreas (hoje o id órfão é só ignorado na árvore).

## Acesso por Tela guardado e trava de ativação (24/11/2026, pedido do Rodrigo)
- **Chave nova** `cicluz-acessos-telas-v1` = `{ version:1, configs: { "area:ID" | "cargo:ÁREA|CARGO" | "pessoa:ID": { telas:{chave:[permissões]}, acoes:[], conhecidas:[] } } }`. Opcional e aditiva (sem ela ninguém tem permissão configurada); fica **neste aparelho** (ainda não vai para o servidor). API: `CicluzHierarquia.configs / salvarConfig / removerConfig`. Abrir uma coluna cria a configuração (tudo ligado, ou cópia da de cima para cargo e colaborador); remover a coluna (com confirmação) apaga a configuração.
- **Trava**: o colaborador só é ativado (`CicluzPeople.activate`) se tiver cargo e permissão que valha para ele (dele, do cargo ou da área; regras em `hierarquia-dominio.js`, `podeUsar`). Sem isso a ativação devolve o motivo. Quem já estava ativo não é desativado: a tela Acesso por Tela avisa quantos ativos estão sem permissão.
- **Limite**: a trava vale no cadastro (ativação). Barrar o login e as telas de verdade depende de ligar o usuário que entra ao colaborador e de o servidor usar esta configuração (P-37).

- **Horários Empresa (27/11/2026)** — `cicluz-compras-v1.horariosEmpresa = { version: 1, dias: { '1'…'6','0','feriado': { m, t, f } }, atualizadoEm }`, em que `m`, `t` e `f` (Manhã, Tarde e Funcionamento) são `{ abre, fecha }` em `HH:MM` (vazios = sem horário). Coleção nova e opcional (documento antigo abre sem ela, sem migração). Regras em `servidor/shared/src/horarios-empresa.ts` (testadas em `tests/horarios-empresa-dominio.cjs`). Decisões em aberto: P-55 e P-56 (doc 11).
- **Feriados (01/12/2026)** — ~~`cicluz-jornadas-v1.holidays`~~ **SUPERADO no mesmo dia (duas listas):** a lista da **empresa** é `cicluz-compras-v1.feriadosEmpresa = [{ id, date: 'AAAA-MM-DD', name, createdAt, updatedAt?, cancelledAt?, origem? }]`; a do **DES (escala)** continua `cicluz-jornadas-v1.holidays` (mesmo formato), só da Escala Individual. Migração `cicluz-feriados-separados-v1` (uma vez por aparelho, sem perda): copia para a empresa o que as escalas tinham (sem repetir id nem data ativa) e tira das escalas só os registros da carga (`origem: 'carga-2026-2030'`). Acesso por `CicluzJornada.feriados / feriadoEm / salvarFeriado / cancelarFeriado`; regras puras em `servidor/shared/src/feriados.ts`. Cancelar grava `cancelledAt` (não apaga).
- **Carga de feriados 2026 a 2030 (01/12/2026)** — `servidor/telas-site/src/base/agenda/feriados-carga.ts` (60 registros, testados) grava em `cicluz-compras-v1.feriadosEmpresa` (antes da separação: `cicluz-jornadas-v1.holidays`) os que faltam, com `origem: 'carga-2026-2030'`; marca de execução `cicluz-feriados-carga-2026-2030-v1` (uma vez por navegador). Só acrescenta: data que já tem registro (ativo **ou cancelado**) é ignorada. Nenhuma migração.
- **Horários dos caixas PDV (01/12/2026)** — `compras/horarios-dos-caixas.js`: para cada subgrupo `1M`…`4T` de CAIXA PDV sem horário, cria em `cicluz-horarios-funcionamento-v2` o horário `hf-caixa-<subgrupo>` (3 faixas: Seg a Sex, Sáb, Feriado, do turno) e grava o `horarioId` no subgrupo (`cicluz-financial-hierarchy-v1`). Marca `cicluz-horarios-caixas-pdv-v1` só quando nenhum caixa ficou pendente; sem Horários Empresa completo não faz nada. Só acrescenta; id fixo, então aparelhos sincronizados não duplicam.
- **Nome da faixa (01/12/2026)** — cada faixa de `cicluz-horarios-funcionamento-v2` pode ter `nome` (texto até 30 letras, opcional; faixa antiga sem nome continua válida e aparece como "Faixa N"). Os horários `hf-caixa-*` já criados recebem `Normal`, `Sábado` e `Feriado` nas faixas sem nome, uma vez por aparelho (marca `cicluz-horarios-caixas-nomes-v1`); só preenche o que falta.
- **Início e fim antigos do subgrupo (`startTime`, `endTime`) — 01/12/2026:** nada mais os lê (a Vendas dos PDVs passou a usar o horário do caixa). **MOVIDOS em 01/12/2026 (aprovado pelo Washington):** a rotina `moverHorarioAntigo` (`compras/horarios-dos-caixas.js`, uma vez por aparelho, marca `cicluz-subgrupos-horario-antigo-movido-v1`) copia cada `startTime`/`endTime` para `cicluz-subgrupos-horario-antigo-v1 = { version: 1, movidoEm, itens: [{ grupoId, grupoNome, subgrupoId, subgrupoNome, startTime, endTime, movidoEm }] }`, **confere** que a cópia guardou todos e só então tira os campos do subgrupo; se a cópia falhar, não tira nada. O formulário do subgrupo deixou de regravá-los. A cópia só acrescenta e nada lê dela (fica para consulta). `computerId` ainda é lido como reserva do nome da máquina (Abertura e Vendas dos PDVs) até VND - Computadores sair.

- **Área ConPlus — no servidor (03/12/2026)** — área React (`servidor/telas/src/paginas/conplus/`) aberta dentro da moldura do S2: `servidor/telas-site/src/base/conplus.ts` cria a tela no padrão do S2 e monta `/novo/embutida/conplus.js` (build `servidor/telas/vite.embutida.config.ts`, conteúdo numa sombra/Shadow DOM), regras em `servidor/shared/src/conplus/` (layout A–E dos .nli, obrigatório/tipo/tamanho/valores de cada coluna, Windows-1252, conferência, leitura, códigos, contratos, eventos e a montagem da admissão a partir do Cadastro completo, testadas em `servidor/tests/unidade/conplus-regras.test.ts`), API em `servidor/api/src/conplus/` (`/api/conplus/codigos`, `/contratos`, `/eventos`; acesso: admin ou permissão `conplus_operar`). Migration **0034** cria 4 tabelas por empresa (tenant): `conplus_codigos` (planilhas de códigos da ConPlus — empresas, cargos, escalas, municípios, eventos, bancos, agências…; a importação troca a tabela inteira das empresas do arquivo), `conplus_contratos` (colaboradores: contrato por CNPJ, nome e CPF **cifrados** com `DADOS_PESSOAIS_CHAVE`, busca por hash; origem planilha ou manual), `conplus_eventos` (registro E lançado no mês) e `conplus_eventos_seq` (último SEQ por empresa/período/contrato, somado dentro da transação). Importações e exclusões vão para a auditoria sem CPF. O Cadastro completo continua **só lido** de `cicluz-pessoas-v1` neste aparelho (P-11). `folhas-csv.js` liga "Func:" (CODIGOFUNCCONTR) ao CPF pelos contratos do servidor. A chave antiga `cicluz-conplus-v1` e `dist/conplus/` foram removidas; o que estava nela (laboratório, empresa de homologação) **não foi migrado**. Decisões em aberto: P-57 (doc 11).

## Assinante e representante: gênero e país da nacionalidade (29/11/2026)

Campos novos e opcionais em cada responsável (`empresas[i].responsaveis[j]`, `clientes[i].representante`, `fornecedores[i].representante`,
cliente pessoa física com contrato) e em cada representante dele (`representacao.representantes[k]`): `genero` (`feminino` / `masculino`) e
`nacionalidadePais` (código ISO de 2 letras). `nacionalidade` continua o texto que vai para o contrato, agora calculado pelo país e o gênero
(`CicluzPaises.nacionalidade`). **Sem migração:** o texto antigo fica como estava; quando é reconhecido, o cadastro abre com o país marcado e o
texto só muda quando a pessoa escolhe o gênero; texto não reconhecido aparece como "(cadastro anterior)".

## Modelos de Horário / Escala vão ao servidor (03/12/2026, DP bloco 03a)
Os **modelos** de horário/escala saíram de `cicluz-jornadas-v1` para o documento novo **`cicluz-horarios-v1`** (`{ version: 1, jornadas, shifts, scales }`),
sincronizado e adotado do aparelho na primeira entrada (`servidor/shared/src/documentos.ts`). Motivo: o posto (`cicluz-location-tree-v1`) e o cargo
(`cicluz-job-profiles-v1`) apontam para o horário pelo id, e o id ficava sem modelo em outro aparelho. **Sem dado pessoal:** vínculos (`links`, `sets`),
exceções, feriados do DES e anotações do dia seguem em `cicluz-jornadas-v1`, só no aparelho (P-11). `servidor/telas-site/src/telas/horarios/dados.ts` (React desde 22/12/2026, antes `schedules.js`) junta os dois na memória (`data` não
mudou, nem `window.CicluzJornada`); ao carregar, o modelo que só o aparelho tem entra no documento novo pelo id (o do documento vence); os modelos que
estavam em `cicluz-jornadas-v1` ficam lá congelados, como cópia. No servidor, a projeção `horarios` monta a tabela `horarios` (migration 0032, dias
0 = domingo … 6 = sábado, horas HH:MM, carga em minutos) e `GET /api/dp/horarios` devolve os modelos para administrador, `pessoas_visualizar` ou
`dp_parametros_editar`. **Em aberto (decisão do Rodrigo):** o 12x36 é gravado com os 7 dias como possíveis (a tabela repete isso); os horários de
exemplo `hr-exemplo-*` têm o mesmo id em todo aparelho (o primeiro que subir vale para todos).

## Cadastro de cargos (03/12/2026, DP bloco 03d)
A tela de sempre do site, **DES - Cargos C/Salários** (`#jobs-view`; o desenho não muda, regra do Marco de 04/12/2026), grava nos mesmos
documentos que o site lê em `jobsCurrent()`: `cicluz-cargos-v1` (cargos cadastrados, chave `local:<posição>`) e `cicluz-cargos-referencia-v1`
(`{ "<i>": { data, deleted } }` por cima do catálogo de 32 embutido no `index.html`, chave `ref:<i>`), pela sincronização de documentos do site.
Sem migration. Regras puras em `shared/src/dp/cargos.ts` (`Cargos`), importadas pela tela React (`telas-site/src/telas/cargos/`) e testadas em
`tests/unidade/dp-cargos.test.ts`; só a tela as aplica, porque o documento é livre.
- **A posição é a chave do salário** (`cicluz-salarios-vigencias-v1` guarda `key: "local:N"` + nome). Por isso (decisão do Marco, 03/12/2026):
  cargo novo vai para o **fim** do array e **excluir vira desativar** (`inativo: true` no cadastrado; `deleted: true` no de referência). Antes,
  o cargo novo entrava no começo (`unshift`) e a exclusão tirava do meio (`splice`): os dois deslocavam a chave dos outros e o salário se perdia.
- Desativado fica no documento e sai de `jobsCurrent()` (site) e de `/api/cargos` (projeção `estrutura`, que agora pula `inativo` sem mudar as
  chaves). Postos e pessoas ligam pelo id do cargo (UUID ou `ref:N`), não pela posição.
- Nome repetido entre os ativos é recusado (Pessoas e Horas extras escolhem o cargo pelo nome); inativo pode repetir e só conta ao reativar.
  O `valor`/`ano` da ficha (salário de referência antigo) continua no formulário de sempre; o salário vigente vem da Atualização Salários.
- **Atenção (já existia):** os documentos de cargos são lidos por qualquer conta e trazem o `valor` da ficha; o catálogo de referência também.

## Reajuste coletivo de salários (03/12/2026, DP bloco 03c)
A tela de sempre do site, **DES - Atualização Salários Dissídio Coletivo** (`#salary-view`), grava no mesmo documento de sempre,
`cicluz-salarios-vigencias-v1` (`[{ start, note, values: [{ key, nome, valor }] }]`), pela sincronização de documentos do site. Sem migration: a projeção `salarios` continua montando `salarios_vigencias`/`salarios_valores` e o site continua lendo o
salário vigente do documento (`salaryAsOf`). Regras puras em `shared/src/dp/reajuste.ts` (`ReajusteSalarios`), importadas pela tela React (`telas-site/src/telas/reajuste/`); só a tela as aplica, porque o
documento é livre (o histórico de versões do documento guarda quem gravou e quando). **Nome do cargo:** o site grava o nome formatado
(`formatSystemName`: "FAXINEIRO" → "Faxineiro"); a cópia em TypeScript é `formatarNomeSistema` (`shared/src/nome-sistema.ts`, conferida contra a do
site em `tests/unidade/dp-reajuste.test.ts`). **Correção:** `GET /api/salarios/vigentes` comparava o nome cru da tabela `cargos` e não achava o
salário de nenhum cargo de referência em maiúsculas; agora compara com o nome formatado (o cru também vale).

## Postos e vagas previstas no servidor (03/12/2026, DP bloco 03b)
O posto (cargo dentro do setor/subsetor em `cicluz-location-tree-v1`, P-62) ganhou `vagas` (inteiro de 0 a 99; sem o campo ou fora disso, vale 1).
A projeção `locais` (versão da regra 2, reconstruída no boot) passou a montar também a tabela **`postos`** (migration 0033: empresa, id, local, cargo,
horário, contratação, pagamento, `vagas_previstas` com CHECK 0–99; chave estrangeira para `locais`). Posto sem cargo ou com id repetido faz a projeção
falhar e a tabela guarda a última versão boa. `GET /api/dp/postos` devolve lugares e postos com o nome do cargo (os de referência pela tabela
`cargos`; os criados na empresa pelo documento `cicluz-cargos-v1`, porque o id da tela não é a `chave` da tabela) e do horário, para
administrador, `pessoas_visualizar` ou `dp_parametros_editar` (403 `DP_POSTOS_SEM_ACESSO`). **Ocupado:** desde o bloco 04a vem do servidor
(colaboradores ativos com posto aberto, `ocupadasPorPosto`); antes a tela contava no aparelho.

## Cadastro de colaboradores no servidor (03/12/2026, DP bloco 04a)
Migration **0035** (SQL aprovado pelo Marco; rollback em `servidor/db/rollback/0035_dp_colaboradores.sql`):
- **`colaboradores`** — empresa, id, nome, situação (`candidato | ativo | inativo | cancelado`, CHECK), turno, CPF/WhatsApp/e-mail **cifrados**
  (AES-256-GCM, contextos `colaboradores.cpf/whatsapp/email`, `api/src/cripto/dados-pessoais.ts`), `cpf_hash` (HMAC, índice único
  `colaboradores_cpf_uq` por empresa), nascimento, `versao` (concorrência otimista), criado/atualizado.
- **`colaborador_postos`** — colaborador, `posto_id` (sem FK: `postos` é projeção refeita a cada gravação de `cicluz-location-tree-v1`; o
  serviço confere que o posto existe), início, fim (CHECK fim ≥ início). Índice parcial `colaborador_postos_um_aberto` (WHERE fim IS NULL):
  **um posto aberto por pessoa** no banco.
- **API** (`api/src/dp/colaboradores.*`): `GET/POST /api/dp/colaboradores`, `PUT /:id`, `POST /:id/situacao`, `POST /:id/posto`,
  `GET /:id/postos`. Contrato em `shared/src/dp/colaboradores.ts` (Zod; CPF conferido pelo dígito). Toda escrita vai à `auditoria` com o
  CPF mascarado. Erros: 409 `COLABORADOR_CPF_REPETIDO` (com o id do existente), 409 `COLABORADOR_VERSAO`, `COLABORADOR_CPF_TRAVADO` (CPF
  só muda em candidato). Situações: candidato → ativo | cancelado; ativo → inativo; inativo → ativo; cancelado é final e fecha o posto.
  Posto: no mesmo dia do início do atual é correção; senão o anterior fecha no dia anterior; sem data futura nem antes do posto atual.
- **Leitura por nível:** qualquer conta com login recebe nome, situação e posto (as escolhas de pessoa do site precisam); contato só para quem vê
  pessoas; CPF inteiro só para quem edita.
- **`colaboradores_acesso`** acompanha: id, nome, cargo do posto, área = lugar do posto, ativo = situação ativo.
- **Site:** `servidor/telas-site/src/telas/cadastro/registro.ts` (antes `dist/people.js`) lê `GET /api/dp/colaboradores` (`sincronizar`, ao abrir e ao voltar à aba) e refaz a cópia em `cicluz-pessoas-v1`
  no mesmo formato; desde o bloco 05a as etapas da admissão (exame, período de teste, completo, ativação) também vêm do servidor e, desde o 05c, o
  desligamento também;
  quem não está no servidor sai da cópia (as pessoas de demonstração também). Ativar, inativar e desligar chamam a API; o Organograma
  Multifuncional vincula e tira a pessoa do posto pela API (`CicluzPeople.vincularPosto`). Os ~26 leitores de `CicluzPeople` não mudaram.
- **Cadastro Completo:** foi para o servidor no bloco 04b (seção abaixo). **Atenção:** a cópia do aparelho (`cicluz-pessoas-v1`) ainda guarda o
  CPF inteiro para quem edita pessoas, porque o ConPlus lê de lá; os dados do Completo não ficam mais no aparelho.
- Testes: `servidor/tests/integracao/dp-colaboradores.test.ts` (banco, CI), `tests/colaboradores-telas.mjs` (navegador).

## Cadastro Completo no servidor (04/12/2026, DP bloco 04b)
Migration **0036** (SQL aprovado pelo Marco; rollback em `servidor/db/rollback/0036_dp_colaborador_completo.sql`):
- **`colaborador_completo`** — chave (empresa, colaborador) com FK para `colaboradores`; `dados` = o Completo inteiro **cifrado** (AES-256-GCM,
  contexto `colaboradores.completo`); `dependentes` (contagem, CHECK 0–100); `versao` (concorrência otimista); concluído/atualizado.
- **Contrato:** `shared/src/dp/completo.ts` (Zod) — dados pessoais, endereço e contato, "Tem dependentes?" e a lista de dependentes (nome,
  nascimento e parentesco obrigatórios; marcas de imposto de renda, salário-família, plano de saúde, auxílio-creche). CPF conferido pelo dígito.
- **API** (`api/src/dp/completo.*`), só para quem edita colaboradores: `GET /api/dp/colaboradores/:id/completo`, `PUT /:id/completo`
  (o CPF tem de ser o da pessoa: 400 `COMPLETO_CPF_DIFERENTE`; versão errada: 409 `COMPLETO_VERSAO`; atualiza o nascimento da pessoa) e
  `POST /api/dp/colaboradores/completo` (sem pessoa escolhida: CPF novo cria o candidato e grava o Completo, 201; CPF existente: 409
  `COLABORADOR_CPF_REPETIDO` com `{id, nome}`, e o site oferece **Completar** o cadastro dessa pessoa). Auditoria com o CPF mascarado.
- **Site:** `servidor/telas-site/src/telas/completo/` traduz a tela para o contrato e fala com a API; `telas/cadastro/vinculo.ts`
  decide quando gravar e com quem; a ficha do Cadastro Colaborador (React, `telas/colaboradores/Ficha.tsx`) lê o Completo no servidor. O aparelho guarda só `complete.status/token/dependents`.
  `cicluz-cadastro-completo-v1` (rascunho com CPF, só daquele navegador) é apagado ao abrir o site. Fotos e arquivos anexados seguem no
  IndexedDB do aparelho (fora do 04b).
- **Fora do 04b:** o contrato de experiência. Feito em 11/12/2026 (P-89): tabela `colaborador_contrato_experiencia` (0074), `PUT /api/dp/colaboradores/:id/experiencia`, devolvido em `admissao.experiencia` da lista; regras em `shared/src/dp/experiencia-regras.ts`; testes `servidor/tests/{unidade,integracao}/dp-experiencia.test.ts` e `tests/experiencia-telas.mjs`.
- Testes: `servidor/tests/integracao/dp-completo.test.ts` (banco, CI), `servidor/tests/unidade/dp-completo.test.ts`, `tests/completo-telas.mjs`.

## Admissão no servidor: exames, Período de Teste e ativação (06/12/2026, DP bloco 05a)
**Decisões do Marco (06/12/2026):** (1) a trilha é a do site — Cadastro Simples → Exame Admissional APTO → Período de Teste aprovado →
Cadastro Completo → Colaborador Cadastrado — e a pasta/checklist entra depois (05b); (2) sem arquivo agora: ASO e documentos seguem no
aparelho até o 05d (bucket R2); (3) os **5 tipos** de exame vão para o servidor (a tela de exames lança todos; validade, periodicidade e
bloqueio no retorno ficam no bloco 06).
Migration **0037** (SQL aprovado pelo Marco; rollback em `servidor/db/rollback/0037_dp_admissao.sql`):
- **`colaborador_exames`** — chave (empresa, id), FK para `colaboradores`; colunas abertas só para a trava: `tipo` (admissional, periodico,
  retorno, mudanca_funcao, demissional), `agenda` (pendente, agendado, realizado, cancelado), `data`, `hora` (HH:MM), `resultado` (aguardando,
  apto, nao_apto), `resultado_em`; o encaminhamento inteiro (empresa, cópia dos dados da pessoa com CPF/RG, unidade, encaminhador, ASO) vai
  **cifrado** em `dados_cifrados` (contexto `colaboradores.exame`). Agendado exige dia e hora (CHECK). **Um APTO admissional por pessoa**
  (índice único parcial).
- **`colaborador_periodo_teste`** — um por pessoa; `inicio`, `fim` (CHECK fim ≥ início), `cancelado`, `observacoes`, `decisao` (aprovado,
  reprovado) com `decidido_por`/`decidido_em` (CHECK: os dois juntos). A situação (aguardando início, em andamento, prazo encerrado) sai das datas.
- **`colaboradores.ativado_em` / `ativado_por`** — a primeira ativação; reativar depois de inativo não muda.
- **Contrato:** `shared/src/dp/admissao.ts` (`Admissao`): esquemas do exame, do ASO e do período; `situacaoPeriodo`, `diasDoPeriodo`,
  `faltaParaAtivar`. `ColaboradorResumo.admissao` = `{ periodoTeste, completoEm, ativadoEm }` para quem vê pessoas.
- **API** (`api/src/dp/admissao.controller.ts`, `exames.service.ts`, `periodo-teste.service.ts`), só para quem edita pessoas:
  `GET/POST /api/dp/exames`, `PUT /api/dp/exames/:id`, `DELETE /api/dp/exames/:id?versao=N`; `PUT /api/dp/colaboradores/:id/periodo-teste`
  e `POST .../periodo-teste/decisao`. Regras: admissional só de candidato (400 `EXAME_ADMISSIONAL_SO_CANDIDATO`); APTO/NÃO APTO só com
  Realizado; segundo APTO admissional 409 `EXAME_APTO_REPETIDO`; o APTO que já liberou o período (ou pessoa já ativada) não muda nem sai
  (400 `EXAME_APTO_TRAVADO`); período só depois do APTO (400 `PERIODO_SEM_APTO`) e só de candidato; decisão uma vez (409 `PERIODO_DECIDIDO`);
  versões erradas 409 `EXAME_VERSAO` / `PERIODO_VERSAO`. **Trava da ativação** em `POST /api/dp/colaboradores/:id/situacao` (candidato →
  ativo): sem APTO, período aprovado e Completo, 400 `COLABORADOR_ADMISSAO_INCOMPLETA` com `details.falta`. Auditoria sem CPF, RG nem guia.
- **Site:** `servidor/telas-site/src/telas/cadastro/conversao.ts` converte o formato das telas (exames, ASO e período de teste) para o da API; `registro.ts` lê os
  exames (só quem edita) e as etapas da lista de pessoas. **Os exames ficam só na memória** (`cicluz-pessoas-v1` é gravado com `exams: []`);
  `trial`, `activatedAt` e o "Completo concluído" vêm do servidor. O aparelho guarda só: lista de empresas/autorizadores do encaminhamento,
  anotações do histórico, link demonstrativo do Completo, desligamento (05c) e o arquivo do ASO (IndexedDB, 05d). A assinatura desenhada da
  guia continua só na memória da tela (como antes).
- **Fora do 05a:** pasta e checklist de admissão (05b), checklist de demissão (05c), arquivos no R2 (05d), validade/periodicidade (06).
- Testes: `servidor/tests/integracao/dp-admissao.test.ts` e `dp-colaboradores.test.ts` (banco, CI), `servidor/tests/unidade/dp-admissao.test.ts`,
  `tests/admissao-telas.mjs` (navegador).


## Checklist de admissão: DES - Admissão / Contratação (06/12/2026, DP bloco 05b)
**Decisões do Marco (06/12/2026):** (1) o checklist **lê a situação de cada item da tela dele** e o servidor guarda **só o que é manual**;
(2) a **trava da ativação continua a do 05a** (APTO + período aprovado + Completo): "admissão regularizada" é um estado à parte, não trava.
Migration **0038** (SQL aprovado pelo Marco; rollback em `servidor/db/rollback/0038_dp_checklist.sql`):
- **`colaborador_checklist`** — chave (empresa, colaborador, processo, item), FK para `colaboradores`; `processo` admissao|demissao (o 05c
  usa a mesma tabela); `situacao` só NULL, `entregue` ou `nao_aplicavel` (CHECK); `concluido_em` obrigatório só com `entregue`; observação
  até 500 e obrigatória no não aplicável; `responsavel_id` (conta ativa da empresa, sem as contas de posto do caixa), `prazo`, `versao`.
- **Itens da admissão** (`shared/src/dp/checklist.ts`, `Checklist.ITENS`; a tela tem a mesma lista e um teste confere): Cadastro Simples,
  Exame Admissional APTO, Período de Teste aprovado, Cadastro Completo, Colaborador ativado (etapas do servidor, `P.stages`); Documentos
  assinados (os 12 termos de DES - Documentos Colaboradores, sem o contrato), Contrato de Trabalho (categoria `contrato` de Documentos) e
  Uniforme do cargo (previsto × entregue por peça, `CicluzUniformStore.previstoDoColaborador`; no servidor desde o bloco 07a) — os dois primeiros ainda no aparelho; Capacitação
  inicial (sem tela: o DP marca feita, com a data, ou não aplicável). Só a Capacitação aceita "feita"; só ela e o Uniforme aceitam "não
  aplicável" (Documentos e Contrato já têm o não aplicável na própria tela). Itens das etapas: só responsável, prazo e observação.
- **API** (só quem edita pessoas): `GET /api/dp/checklist?processo=admissao` (linhas da empresa + lista de responsáveis) e
  `PUT /api/dp/colaboradores/:id/checklist/:processo/:item`. Erros: `CHECKLIST_ITEM_INVALIDO`, `CHECKLIST_SITUACAO`,
  `CHECKLIST_RESPONSAVEL_INVALIDO`, `CHECKLIST_PESSOA_TRAVADA` (admissão só de candidato ou ativo), 409 `CHECKLIST_VERSAO`. Auditoria
  `colaborador_checklist`, id `<pessoa>:<processo>:<item>`, sem dado pessoal.
- **Site:** no cartão que estava vazio (rota `admission`, `window.showAdmission`). Desde 08/12/2026 a tela é React dentro do site
  (`servidor/telas-site/src/telas/admissao.ts` + `checklist/`; ver "Telas do DP em React dentro do site"); antes, `dist/admission.js`.
- **Limite honesto:** como Documentos e Contrato ainda moram no aparelho (Uniformes foram ao servidor no 07a), "regularizada" é calculada na tela e pode diferir entre
  aparelhos até esses cadastros irem ao servidor (Documentos no 05d).
- Testes: `servidor/tests/integracao/dp-checklist.test.ts` (banco, CI), `servidor/tests/unidade/dp-checklist.test.ts`, `tests/checklist-telas.mjs`.

## Desligamento no servidor e checklist da demissão: DES - Demissão / Desligamento (06/12/2026, DP bloco 05c)
**Decisões do Marco (06/12/2026):** (1) **iniciar, concluir e cancelar ficam só no cartão DES - Demissão / Desligamento**; a ficha de
DES - Cadastro Colaborador e Exames Ocupacionais só mostram a situação e levam ao cartão ("Desligar colaborador" / "Abrir desligamento");
(2) o **checklist não trava a conclusão**: a janela de concluir lista o que está em aberto e o DP marca que analisou. SQL da 0039 aprovado.
Migration **0039** (rollback em `servidor/db/rollback/0039_dp_desligamento.sql`):
- **`colaborador_desligamentos`** — id, empresa, colaborador (FK); `situacao` andamento|concluido|cancelado (CHECK); quem/quando iniciou,
  concluiu e cancelou; `data_desligamento`, `observacoes` (até 1000), `exame_id` (o demissional usado), `versao`. CHECK: concluído ⇔ data e
  `concluido_em`; cancelado ⇔ `cancelado_em`. **Um em andamento por pessoa** (índice único parcial). Histórico: cancelados e concluídos ficam.
- **Regras** (`api/src/dp/desligamento.service.ts`): iniciar só de **ativo** (`DESLIGAMENTO_SO_ATIVO`, 409 `DESLIGAMENTO_EM_ANDAMENTO`);
  concluir exige o andamento na versão (`DESLIGAMENTO_SEM_ANDAMENTO`, 409 `DESLIGAMENTO_VERSAO`), data não antes do início no dia de Brasília
  (`DESLIGAMENTO_DATA`) e, **sem exame demissional APTO** criado depois do início, a ciência do DP (`DESLIGAMENTO_CIENCIA`); na mesma
  transação a pessoa vira **inativa** e o acesso dela acompanha (`sincronizarAcesso`). Cancelar mantém ativo. Enquanto há andamento, a
  situação não muda por fora (`COLABORADOR_EM_DESLIGAMENTO`). Auditoria `colaborador_desligamentos` (criou/alterou) e `colaboradores`
  (desativou), sem CPF.
- **API** (só quem edita pessoas): `POST /api/dp/colaboradores/:id/desligamento`, `.../desligamento/concluir` {versao, dataDesligamento,
  observacoes, ciente}, `.../desligamento/cancelar` {versao}; devolvem a lista. `ColaboradorResumo.admissao.desligamento` = o último.
- **Itens da demissão** (`Checklist.ITENS.demissao`, mesma tabela da 0038): Exame Demissional (de Exames), Uniformes devolvidos (peças ainda
  com a pessoa, `CicluzUniformStore.pecasComColaborador`; ou não aplicável), Crachá, chave e EPI devolvidos (da lista de devolução, 0076),
  Patrimônio devolvido (até 11/12/2026 "Patrimônio e crachá devolvidos"), Lançamentos conferidos, Dados da
  rescisão ao contador (os três manuais: feito com data ou não aplicável) e Desligamento concluído (do servidor). Checklist da demissão só
  depois de iniciar (`CHECKLIST_PESSOA_TRAVADA`).
- **Site:** rota `dismissal`, `window.showDismissal`, sobre o checklist comum da admissão. Desde 08/12/2026 em React dentro do site
  (`servidor/telas-site/src/telas/desligamento/`); antes, `dist/dismissal.js` + `dist/dp/checklist-tela.js`. `telas/cadastro/registro.ts` lê o desligamento do servidor e grava pelos POSTs acima. **Saiu:** o desligamento guardado no aparelho
  (`dismissal`/`pastDismissals` em `cicluz-pessoas-v1`), as janelas de iniciar/concluir/cancelar de `collaborators.js` e o "Concluir
  Desligamento" da linha do exame em `exams.js` (`window.CicluzDismissal`).
- **Limites honestos:** desligamento em andamento que só existia no aparelho **não foi migrado** (Marco aceitou: recomeçar no cartão); as
  linhas manuais do checklist da demissão são por pessoa, não por desligamento — cancelar e reiniciar reaproveita o que foi marcado.
- **Devolução de crachá, chave e EPI (0076, 11/12/2026, P-91):** tabela `colaborador_devolucoes` (tipo cracha|chave|epi|outro, descrição,
  identificação, situação pendente|devolvido (com `devolvido_em`)|nao_devolvido (com observação), retirada lógica `removido_em/por`, versão).
  API (quem edita pessoas, só com desligamento): `POST /api/dp/colaboradores/:id/devolucoes`, `PUT .../devolucoes/:item`,
  `POST .../devolucoes/:item/retirar` (só pendente: `DEVOLUCAO_REGISTRADA`); devolvem o checklist da demissão, que traz `devolucoes`.
  Regras em `shared/src/dp/devolucoes-regras.ts`; tela em `telas-site/src/telas/desligamento/Devolucao.tsx`. Só o que fica fora do Uniformes.
- Testes: `servidor/tests/integracao/dp-desligamento.test.ts` (banco, CI), `servidor/tests/unidade/dp-checklist.test.ts`,
  `tests/desligamento-telas.mjs`.

## Telas do DP em React dentro do site (08/12/2026, base + piloto Admissão e Desligamento)
**Decisão do Marco (08/12/2026):** as telas do DP passam a ser escritas em **React + TypeScript dentro do próprio site**, uma a uma, com o
**design idêntico** ao de hoje (provado por prints). Alinhar ao padrão visual da Nova Despesa / Design System (`#/configuracoes/design-system`)
é **entrega seguinte, tela a tela**, depois da migração — não junto.
- **Arquitetura (ilha React):** a tela é montada dentro da view do site (`section.view` criada como nas telas em JS, ex. `#admission-view`,
  aberta pela mesma função global, ex. `window.showAdmission`). Cabeçalho, migalha, menu, atalhos e tema **continuam os do site**; o React
  usa as **mesmas classes CSS** (`uniforms-*`, `profiles-*`, `pill`…). Sem `tema.css` próprio e sem a moldura `Tela` do `/novo/`.
- **Código:** workspace `servidor/telas-site` (`@cicluz/telas-site`), README lá. Regras e tipos de `@cicluz/shared`; chamadas `/api/dp/...`.
  A lista de itens do checklist saiu de `Checklist` (com Zod) para `shared/src/dp/checklist-itens.ts` (sem Zod), para não levar o Zod ao
  navegador; `checklist.ts` reexporta.
- **Build:** Vite modo biblioteca → `dist/dp/react/telas-dp.js` **commitado** (242 KB, React incluso; o site é estático no Vercel).
  `node servidor/scripts/gerar-telas-dp.mjs --conferir` falha se o bundle divergir da fonte (teste `tests/unidade/dp-telas-site.test.ts`).
- **Dois padrões React coexistem:** `/novo/…` (`servidor/telas`, páginas próprias do Zé) e a ilha do DP (`servidor/telas-site`). Tela do DP
  que vive no menu do site migra para a ilha.
- **Convivência com os ajudantes do site** (MutationObserver de `people-header-pilot.js`, `prepareDialog`, `layout-review.js`,
  `ui-standards`, `field-validation`, `date-fields.js`): regras no README do workspace (nós fixos, inputs não controlados, sem `type=date`).
- **Prova do "idêntico":** `tests/dp-react-prints.mjs` tira 9 estados × 1440/1024/768/390 × Luz/Sombra antes e depois; **72 de 72
  idênticos** (HTML da tela igual, com atributos comparados em ordem alfabética porque o React grava o `type` do input por último; zero
  pixel com diferença visível).
- **Saiu:** `dist/admission.js`, `dist/dismissal.js`, `dist/dp/checklist-tela.js` e as chamadas do checklist em `dist/dp/admissao-api.js`.
- **Bloco 1 do menu Saídas (08/12/2026): DES - Período de Teste** (`window.showTrial`) em `servidor/telas-site/src/telas/periodo/`. Como o
  site leva o formulário para a janela de edição (`CicluzUniformUI.openEditor`), o `<form>` é uma **segunda raiz React**, com o estado
  compartilhado com a raiz da tela (`src/site/loja.ts`). Mesmos textos, regras e gravações (`P.salvarPeriodo`, `P.decidirPeriodo`); a
  pílula "N alerta(s) de prazo" do cartão continua. Prints: 15 estados × 8 = **120 de 120 idênticos**. **Saiu:** `dist/trial.js`.
  Ordem combinada com o Marco para o resto do menu Saídas do DP (uma PR por bloco, empilhadas): Cadastro Colaborador e Quadro de
  Lotação → Exames e relatório → Cargos, Dissídio, Área/Setor e Ficha de Cargos → Horário/Escala e Parâmetros → Simples e Completo →
  Ponto e Folhas → Uniformes → Grupos de Despesas. Fora: Compras/Produção, Lançamentos DES/MER/RET e Ocorrências (outras frentes).
- **Bloco 2 (08/12/2026): DES - Cadastro Colaborador e DES - Quadro de Lotação** em `servidor/telas-site/src/telas/colaboradores/` e
  `.../lotacao/`. Mesmos textos, abas, ficha e janelas (ativar, reativar, ver anexo); a linha do tempo (`P.stepper`) e as seções Jornada e
  Documentações continuam sendo nós do site, postos pelo React (`useNosDoSite`). O Quadro usa a regra do shared direto. Prints: 25 estados
  × 8 = 200 (10 estados novos). **Saiu:** `dist/collaborators.js`, `dist/dp/quadro-lotacao.js` e `dist/dp/lotacao-regras.js` (com a
  entrada no `gerar-regras-dp.mjs`).
- **Bloco 3 (09/12/2026): DES - Exames Ocupacionais e o relatório de exames** em `servidor/telas-site/src/telas/exames/`. Mesma guia,
  histórico, Exames por cargo, janelas (detalhes, resultado, exclusão, link do Cadastro Completo, exames do cargo) e relatório. Prints:
  38 estados × 8 = 304 (13 estados novos). **Saiu:** `dist/exams.js`, `dist/exam-report.js` e `dist/dp/exames-cargo.js`. Em 22/12/2026
  vieram também DES - Prestadores de Serviços (`telas/prestadores/`, no lugar de `dist/prestadores.js`) e o ASO (`telas/exames/aso.ts`,
  `andamento.ts` e `JanelasAso.tsx`, no lugar de `dist/exam-aso.js`).
- **Avaliações e Entrevistas (23/12/2026)** em `servidor/telas-site/src/telas/avaliacoes/`, no lugar de
  `dist/avaliacoes.js`. Mesmo HTML e mesmo JSON (`cicluz-avaliacoes-v1`, no aparelho; continua esboço, sem premiação). Só a migalha mudou (a de Entrevistas é "Agenda · Entrevistas"):
  "Agenda · Avaliações", que é onde o item está no menu. Prova: `tests/avaliacoes-telas.mjs`.
- **Contrato de Trabalho e Referências de Pagamento (23/12/2026)** em `servidor/telas-site/src/telas/contrato-trabalho/` e
  `servidor/telas-site/src/telas/referencias/`, no lugar de `dist/contracts.js` e `dist/payment-refs.js`. Mesmo desenho e mesmo JSON
  (`cicluz-contratos-v1` e `cicluz-referencias-pagamento-v1`, no aparelho; a experiência continua no servidor). O documento do aparelho
  tem uma peça só: `src/site/documento.ts`. Provas: `tests/contrato-trabalho-telas.mjs` e `tests/referencias-pagamento-telas.mjs`.
- **Bloco 4a (09/12/2026): DES - Ficha de Cargos** em `servidor/telas-site/src/telas/fichas/`. O bloco 4 foi quebrado em entregas
  completas (Ficha de Cargos; Área / Setor; Cargos C/Salários e Dissídio), porque Cargos e Dissídio moram soltos no `dist/index.html`
  com globais lidas por outras telas. Mesmos quadro, ficha, Matriz, Ranking, janelas e semente da FICHA Caixa; `CicluzJobCards` continua
  publicado. Prints: 56 estados × 8 = 448 (18 novos; a árvore de áreas e as fichas da prova têm ids fixos). **Saiu:** `dist/job-profiles.js`.
- **Bloco 4b (09/12/2026): DES - Área / Setor** em `servidor/telas-site/src/telas/area/`. Mesma árvore, busca, A a Z, arrastar,
  setas, excluir com transferência e histórico. Prints: 69 estados × 8 = 552, todos idênticos (13 novos). A árvore e a janela de cadastro
  ficam em `dist/location-tree.js` (`CicluzLocationTree`), usada por outras telas. **Saiu:** a tela `showLocationTree` de dentro dele.
  **Corrigido:** editar pela tela passava o pai nulo para a janela, e o setor editado ganhava cor própria em vez da cor da área.
- **Bloco 4c (09/12/2026): DES - Cargos C/Salários** (a lista) em `servidor/telas-site/src/telas/cargos/`. Mesmas busca, filtro de
  categoria, colunas, linhas, desativar em dois passos e reativar. Prints: 82 estados × 8 = 656, todos idênticos (13 novos, inclusive o
  cadastro do cargo aberto pela lista). O cadastro do cargo (`#job-edit`) e a
  Atualização Salários (`#salary-view`) vieram em 23/12/2026. No `dist/index.html` ficam só os dados (`referenceJobs`, `customJobs`,
  `jobOverrides`, `salaryHistory`, `jobIcons`, `jobsCurrent`): são globais lidas por Escalas, Lotação, Ficha de Cargos e outras. **Saiu:** `showJobs`, `renderJobs`, `refreshJobFilter`, `requestJobDeletion` e a
  camada `#job-confirm` do `dist/index.html`.
- **Fora do DP (12/12/2026): VND - API Vendas Comandas TNP / Sistema Compilart** (Entradas › API, `CicluzComandasCreare`) em
  `servidor/telas-site/src/telas/comandas-creare/`, no mesmo bundle. Só lê `/api/comandas-creare*` (fetch com o cookie da sessão; nada no
  aparelho); mesmos cartão, endereço `#/entradas-vendas/api/comandas-creare-painel`, view `comandas-creare-view`, textos e HTML (popup
  pelo `CicluzVendasPdvPopup`, dia pelo `U.campoData`). O CSS foi, sem mudança, para o fim de `dist/vendas-pdv/vendas-pdv.css`. HTML igual
  ao da tela antiga e prints iguais (8 de 8, só o logo animado da barra de baixo muda). **Saiu:** `dist/comandas-creare/` inteira.
  Teste: `tests/comandas-creare-telas.mjs` e `src/telas/comandas-creare/regras.test.ts`.
- **Fora do DP (12/12/2026): VND - API Vendas Geral TNP / Sistema Criare** (Entradas › API, `CicluzVendasPdv`) em
  `servidor/telas-site/src/telas/vendas-pdv/`, no mesmo bundle. Só lê `/api/vendas-pdv*` (fetch com o cookie da sessão; nada novo no
  aparelho: os grupos de vendas e os horários dos caixas continuam lidos de onde já estavam, `financialGroups` / `cicluz-financial-hierarchy-v1`
  e `CicluzHorarioFuncionamento`); mesmos cartão, endereço `#/entradas-vendas/api/vendas-pdv-relatorio`, view `vendas-pdv-view`, textos e HTML.
  Pontes mantidas com a mesma interface, publicadas ao carregar o bundle: `window.CicluzVendasPdvPopup` (Comandas;
  Cartões Stone e Open Finance importam o Popup.tsx), `window.CicluzVendasPdvDados` (`dados.ts`: groups.js lê `estado.opcoes.pdvs` e chama
  `carregarOpcoes()`) e `window.CicluzVendasPdv` (`cards`/`abrir` do menu). Dinheiro: só formata o que vem da API; o ticket médio
  (total ÷ quantidade) e a soma das barras por tipo são as contas da tela antiga, idênticas, em `regras.ts` com teste.
  **Saiu:** `dist/vendas-pdv/{dados,filtros,popup,tela}.js` (o `vendas-pdv.css` fica). Teste: `tests/vendas-pdv-telas.mjs` e
  `src/telas/vendas-pdv/regras.test.ts`.
- **Fora do DP (12/12/2026, P-92): VND - API Cartões TNP / HORA / LI (Stone)** (Entradas › API, `CicluzCartaoApi`) em
  `servidor/telas-site/src/telas/cartao-api/`, no mesmo bundle. Só lê `/api/cartoes/situacao?fonte=` e `/api/cartoes?fonte=&desde=&ate=`
  (`lerDaApi` das Vendas dos PDVs, fetch com o cookie da sessão); **nada no aparelho**, nenhuma chave de `localStorage` nova ou mudada.
  Mesmos cartões (`cartao-api:tnp|hora|lisboa`), endereços `#/entradas-vendas/api/cartao-api-*`, views `cartao-api-<fonte>-view`, textos e HTML.
  Ponte mantida com a mesma interface: `window.CicluzCartaoApi` (`cards`/`abrir` do menu). As pontes internas antigas
  (`CicluzCartaoApiDados`, `…Filtros`, `…Paineis`, `…Detalhe`) saíram: ninguém fora da pasta as usava. Um estado só para os três negócios
  (`dados.ts`), como antes: trocar de negócio recomeça filtros e dados e mantém o período. Dinheiro em centavos, como vem da API: as contas que a
  tela antiga já fazia (totais do recorte, soma das barras, ticket médio arredondado, "Ficou" do cancelamento parcial, reais do CSV) estão
  idênticas em `regras.ts` com teste. **Saiu:** `dist/cartao-api/{dados,filtros,paineis,detalhe,tela}.js` (o `cartao-api.css` fica).
  Teste: `tests/cartao-api-telas.mjs` (no `test:telas`) e `src/telas/cartao-api/regras.test.ts`.
- **Fora do DP (12/12/2026, P-92): VND - Horário de Funcionamento** (Entradas › Cadastros Geral, `compras:horario-funcionamento`) em
  `servidor/telas-site/src/telas/horario-funcionamento/`, no mesmo bundle. **Grava no aparelho, sem nada mudar:** a mesma chave
  `cicluz-horarios-funcionamento-v2`, o mesmo JSON (o objeto lido é regravado com `JSON.stringify`: mesma ordem de campos, o que a tela não
  conhece fica), por `localStorage.setItem` (o `base/sessao/sincronizacao.ts` percebe por aí); a v1 é convertida uma vez, na mesma condição (sem v2 e com v1
  versão 1), ao carregar o bundle, e fica guardada; leitura que falha trava a gravação (`dados.ts`). Prova: `tests/dados/horario-funcionamento-gravado-pela-antiga.json`
  é o que a tela antiga gravou, e o teste confere que a nova o lê, mostra e regrava byte a byte (e o mesmo para a conversão v1).
  Ponte mantida com a mesma interface, publicada ao carregar o bundle (antes de quem a chama): `window.CicluzHorarioFuncionamento`
  (`ponte.ts`: `abrir` para compras/modulo.js; `itens`, `textoDaFaixa`, `selo`, `novo(aoSalvar)` e `cartoesDasFaixas` para groups.js;
  `itens` para caixa/dados.js e Vendas dos PDVs; `criarHorario` e `nomearFaixasSemNome` para compras/horarios-dos-caixas.js; `textoDosDias`,
  `cruzamento` e `converterV1`). Regras idênticas em `regras.ts` com teste (textos, cruzamento, conversão, validação na mesma ordem de
  mensagens, horário criado por código). **Saiu:** `dist/compras/horario-funcionamento.js`. Teste: `tests/horario-funcionamento-telas.mjs`
  (no `test:telas`) e `src/telas/horario-funcionamento/regras.test.ts`.
- **Fora do DP (12/12/2026, P-92 item 1, partes 1 e 2): motor dos cadastros** — a carga de `cicluz-financial-hierarchy-v1` (as importações de uma
  vez só, na mesma ordem e com as mesmas marcas: `cicluz-financial-import-complete-v3-ret`, `-legacy-import-v1`, `cicluz-taxas-na-bandeira-v1`,
  `cicluz-investimento-anexo-a-v1`, `cicluz-bandeiras-import-v1`, `cicluz-operadoras-import-v1`, `_computadoresPadrao` e `_papelProducao` no
  documento), `window.groupConfig` e `window.CicluzGruposVendas` em `servidor/telas-site/src/telas/grupos/` (`regras.ts`, `dados.ts`, `index.ts`,
  `semente.json`), montados primeiro no bundle. O documento em memória é `window.financialGroups` (propriedade do window com get/set: quem lia o
  `let` do groups.js por `typeof` continua igual; a tela dos grupos o troca inteiro quando uma gravação falha). Gravação: `localStorage.setItem`
  com o JSON do objeto inteiro, como antes. **As telas dos grupos** (parte 2) também: `tela.tsx` (showTiGroup/openSection), `Lista.tsx`,
  `Cadastro.tsx`, `Identificador.tsx`, `VendasDoSubgrupo.tsx`, `Taxas.tsx`, `Operadora.tsx`, `Custos.tsx`, `pecas.tsx`, `icones.ts`, `site.ts`;
  `dist/groups.js` e `dist/financeiro/operadoras-etapas.js` saíram. Prova: `tests/grupos-telas.mjs` (no `test:telas`; JSON gravado pela tela antiga em `tests/dados/grupos-*.json`) e
  `src/telas/grupos/regras.test.ts` (saídas do código antigo em `tests/dados/grupos-regras-pela-antiga.json`, capturadas por
  `tests/grupos-regras-captura-antiga.cjs`).
- Testes: `tests/checklist-telas.mjs`, `tests/desligamento-telas.mjs` (raiz, navegador), `servidor/telas-site/src/telas/regras.test.ts`,
  `servidor/tests/unidade/dp-checklist.test.ts` e `dp-telas-site.test.ts`.

## DES - Vinculação Rápida: gravação de vários cargos de uma vez (22/12/2026)
P-98 item 4. **Sem migration:** grava em `uniforme_cargos`, `dp_cargo_riscos` e `cargo_exames`, os mesmos dados das telas de origem.
- **API nova** (mesma permissão e auditoria das rotas de um só): `PUT /api/dp/pgr/riscos` {gravar: [risco com id e versão, ou nulos], excluir:
  [{id, versao}]}, até 500 de cada; `PUT /api/dp/exames-cargo` {cargos: [{cargoChave, …}]}, até 300. **Tudo ou nada**: uma versão velha (409)
  ou um item que sumiu (404) desfaz o lote. Uniforme e EPI usam a rota que já existia, `PUT /api/dp/uniformes/cargos`.
- As três gravações são independentes: se uma falha, as outras ficam salvas, a tela diz qual falhou e guarda a mudança dela.
- Risco novo que o cargo já tem dá 409 `DP_PGR_RISCO_REPETIDO` (Salvar repetido ou dois aparelhos), com uma trava por empresa no lote.
- **Correção junto:** cargo cadastrado (fora da lista de referência) sem kit recebia 404 ao gravar o uniforme: o servidor não reconhecia a chave
  `custom:[nome,cbo]`. Agora confere com `cicluz-cargos-v1` (`nomeDaChaveDeUniforme`).
- **Correção junto:** o PGR lia `cicluz-uniformes-tipos-v1` como lista solta, mas o documento salvo é `{version, tipos}`; por isso nenhum EPI
  aparecia para escolher no risco. `episDoCadastro` lê os dois formatos.
- Testes: `servidor/telas-site/src/telas/vinculacao/regras.test.ts`, `tests/vinculacao-telas.mjs`, `servidor/tests/{unidade,integracao}/dp-pgr.test.ts`
  e `dp-exames-cargo.test.ts`.

## Tipos de Exame: cadastro no servidor e Exames em três telas (21/12/2026)
**Decisão do Marco (21/12/2026, sobre a fala do Rodrigo de 15/12, P-98 item 3).** Migration **0093** (SQL aprovado; rollback em
`servidor/db/rollback/0093_dp_tipos_exame.sql`), só tabela nova:
- **`dp_tipos_exame`** — (empresa, id); `nome` + `nome_chave` (único por empresa, sem acento nem maiúscula), `grupo` (clinico | complementar),
  `codigo_esocial` (4 números ou nulo), `preparatorio` (até 1000), `prestador_id` (id em `cicluz-prestadores-v1`), `ativo`, `versao`.
- **Primeira leitura:** entram os 5 tipos da guia e a lista antiga (`cicluz-exames-complementares-v1` ou, sem ela, a padrão), sem código nem
  preparatório: quem preenche é o DP. O documento antigo fica no servidor como está; o site não o usa mais.
- **API** (só quem edita pessoas): `GET`/`POST /api/dp/tipos-exame`, `PUT /api/dp/tipos-exame/:id`. Erros: `TIPO_EXAME_REPETIDO`, `_VERSAO` (409),
  `_NAO_ENCONTRADO` (404), `_FIXO` (422: o tipo da guia não muda de nome nem desativa). Excluir = desativar.
- **O vínculo com cargo e vaga continua pelo nome:** mudar o nome do tipo troca também em `cargo_exames` e nos exames da vaga; as guias já lançadas
  (cifradas) ficam com o nome da época. Desativado não entra em guia nova.
- **Site:** `servidor/telas-site/src/telas/tipos-exame/` (`window.showExamTypes`, `#exam-types-view`) e `telas/exames/` (`showExams`, `#exams-view` =
  Emissão da Guia; `showExamsResult`, `#exams-result-view`). Testes: `servidor/tests/{unidade,integracao}/dp-tipos-exame.test.ts` e
  `tests/tipos-exame-telas.mjs`.
- **Não entrou:** custo do exame, "incluso no pacote", nota da clínica, indicadores e os exames que cada risco do PGR exige. O arquivo do ASO
  segue só no aparelho até existir o bucket.

## Validade do exame e exames por cargo: DES - Exames Ocupacionais (06/12/2026, DP bloco 06)
**Decisões do Marco (06/12/2026):** (1) o cargo guarda **de quantos em quantos meses** é o exame periódico e uma **sugestão de exames
complementares**, que a guia nova traz marcada e o DP muda à vontade (quem decide é o PCMSO e o médico; o sistema não decide prazo legal);
(2) a configuração é uma **seção "Exames por cargo"** (desde 21/12/2026, aba de DES - Tipos de Exame); (3) a **antecedência do aviso do
periódico** saiu da Configuração GP (aparelho) e virou o parâmetro do DP **`aviso_periodico_dias`** (padrão 30, de 1 a 180, com vigência).
SQL da 0040 aprovado. Migration **0040** (rollback em `servidor/db/rollback/0040_dp_exames_cargo.sql`):
- **`colaborador_exames.vence_em`** (date, nulo) + índice parcial `colaborador_exames_vence_em_idx`.
- **`cargo_exames`** — chave (empresa, `cargo_chave`); `periodicidade_meses` (1–60 ou nulo, CHECK), `complementares` text[] (sugestão),
  `observacao` (até 500), `versao`, quem/quando atualizou. A chave do cargo é a mesma do posto (`postos.cargo_id`, `ref:N` ou id próprio).
- **Regra do vencimento** (`shared/src/dp/exames-vencimento.ts`, lida direto pelas telas; a cópia gerada para o site saiu em 22/12/2026): só exame
  **APTO** e **não demissional** vence; vale a **data do ASO** ("Próximo exame periódico previsto"); sem ela, **data do exame + periodicidade
  do cargo** em que a pessoa está hoje (dia inexistente cai no último do mês); sem nenhuma das duas, não vence e não avisa. Situação:
  vencido / a vencer (dentro de `aviso_periodico_dias`, contando hoje) / em dia.
- **Gravação:** o exame grava o `vence_em` ao ser criado ou alterado (`exames.service.ts` → `vencimentoDoExame`). Mudar a periodicidade do
  cargo **recalcula** o `vence_em` dos exames APTO de quem está hoje num posto do cargo (sem mudar a versão do exame). Pessoa sem posto: só a
  data do ASO vale.
- **API** (só quem edita pessoas): `GET /api/dp/exames-cargo` → {hoje, avisoDias, cargos}; `PUT /api/dp/exames-cargo/:chave`
  {periodicidadeMeses, complementares, observacao, versao} (404 `EXAMES_CARGO_NAO_ENCONTRADO`, 409 `EXAMES_CARGO_VERSAO`). Auditoria
  `cargo_exames` (criou/alterou). O exame devolve `venceEm`.
- **Site:** a seção Exames por cargo (React desde 09/12/2026, `servidor/telas-site/src/telas/tipos-exame/PorCargo.tsx`, dentro de `#exam-types-view`,
  `window.CicluzExamesCargo`; antes `dist/dp/exames-cargo.js`); a guia (antes `exams.js`) aplica a sugestão na guia nova
  sem complementares marcados; o Vencimento por colaborador (DES - Resultado de Exames) usa o `venceEm` do último exame de cada pessoa ativa ou em
  admissão (um periódico lançado depois resolve). **Saiu:** `periodicLeadDays` da Configuração GP (`cicluz-gp-config-v1`) e a leitura do
  "próximo periódico" digitado direto no aparelho.
- **Fica para depois:** bloqueio do retorno ao trabalho (bloco 08); risco/idade não entram no cálculo (o DP cadastra o que o PCMSO manda).
- **Bloco 02 (06/12/2026):** `/api/dp/exames` passou a exigir também `dp_saude_visualizar` (`exigirSaude` em `colaboradores.service.ts`,
  403 `DP_SEM_ACESSO_SAUDE`) e cada leitura grava `visualizou` na auditoria; `ColaboradoresResposta.podeVerSaude`. O site
  (`telas/cadastro/registro.ts`) só pede os exames com essa permissão (`CicluzPeople.podeVerSaude()`). Ver PROJECT_BRAIN/15.
- Testes: `servidor/tests/integracao/dp-exames-cargo.test.ts` (banco, CI), `servidor/tests/unidade/dp-exames-cargo.test.ts`,
  `tests/exames-cargo-telas.mjs`; `tests/admissao-telas.mjs` passou a olhar só a tabela do histórico.

## Uniformes no servidor: lançamentos, compras, estoque e vínculo por cargo (07/12/2026, DP bloco 07a)
Decisão do Marco ("Aprovo a 0041"). As telas DES - Uniformes Entrega (-) Recebimento (+), DES - Uniformes Compras, Estoque › DES - Uniformes
e o quadro Tipo de Uniforme × Cargo (desde 22/12/2026, DES - Vinculação Rápida) continuam as mesmas; deixaram de gravar no aparelho (`cicluz-uniformes-v1`) e passaram a gravar no servidor.
Migration **0041** (SQL aprovado; rollback em `servidor/db/rollback/0041_dp_uniformes.sql`), schema em `servidor/db/src/schema/uniformes.ts`:
- **`uniforme_pecas`** — por empresa e peça (`uni-NN`): estoque inicial, **custo unitário (novo)** e valor de venda, em centavos; `versao`.
- **`uniforme_cargos`** + **`uniforme_cargo_pecas`** — vínculo cargo × peça, quantidade **1 a 3** (CHECK); chave do cargo igual à de antes
  (`ref:N` ou `custom:…`).
- **`uniforme_movimentos`** + **`uniforme_movimento_itens`** — tipo vendido|entregue|devolvido|descartado, situação ativo|corrigido|cancelado,
  origem tela|aparelho, colaborador (FK, pode ficar vazio só no que veio do aparelho de pessoa que não existe no servidor: fica pelo nome),
  `devolucao_de` (FK para a retirada), valor unitário só na venda.
- **`uniforme_compras`** + **`uniforme_compra_itens`** — data, fornecedor (id e nome, do cadastro de Compras), WhatsApp (10 ou 11 dígitos),
  valor unitário obrigatório.
- **Regras:** a fórmula do saldo **não mudou** (inicial + compras + devolvidos − vendidos − entregues − descartados; cancelado não conta;
  nunca negativo; devolução até o retirado); saiu de `dist/uniforms-stock.js` (apagado) para `servidor/shared/src/dp/uniformes-saldo.ts`,
  com a cópia gerada `dist/dp/uniformes-saldo-regras.js` (`npm run gerar:regras-dp`, conferida por teste). O servidor confere tudo dentro de
  uma trava por empresa (`pg_advisory_xact_lock`), então dois aparelhos não tiram a mesma peça duas vezes.
- **Sem Excluir:** lançamento e compra só se **cancelam** (com confirmação; o cancelamento vai para a auditoria); corrigir marca o registro "corrigido" e a
  versão anterior fica na auditoria. Saíram o Excluir, as revisões guardadas no próprio registro e o painel antigo de referência por cargo.
- **API** (`/api/dp/uniformes`; ler exige `pessoas_visualizar`, gravar exige `pessoas_editar`): `GET /`, `POST /movimentos`,
  `PUT /movimentos/:id`, `POST /movimentos/:id/cancelar`, `POST /compras`, `PUT /compras/:id`, `POST /compras/:id/cancelar`,
  `PUT /pecas/:peca`, `PUT /cargos`, `POST /importacao` (só admin). Erros: 403 `UNIFORMES_SEM_ACESSO`, 404 `UNIFORMES_NAO_ENCONTRADO` /
  `COLABORADOR_NAO_ENCONTRADO`, 409 `UNIFORMES_VERSAO` / `UNIFORMES_SALDO` / `UNIFORMES_CANCELADO`. Nome e cargo da pessoa vêm do cadastro
  do servidor, não do aparelho.
- **Transferência do aparelho (uma vez):** no primeiro acesso de um **administrador**, o que estiver em `cicluz-uniformes-v1` vai para
  `POST /importacao`; o servidor só insere ids que ainda não existem (repetir não duplica) e a chave local é apagada depois que tudo chegou.
  Auditoria entidade `uniformes`, id `transferencia-do-aparelho`, com as contagens.
- **Site:** `dist/dp/uniformes-api.js` (`window.CicluzUniformesApi`); `window.CicluzUniformStore` virou memória do que veio do servidor
  (evento `cicluz-uniformes-atualizados`, que o Checklist e Documentos escutam). Compras de Fornecedor contam pelo mesmo lugar.
- **Fica para depois:** 07b (bonequinho "1 de 3", trava da quantidade do cargo com exceção autorizada, termo com valor de venda e cláusula
  de desconto), 07c (devolução com 5 estados e destino; foto depois do armazenamento R2), 07d (EPI com CA e validade), tamanho como campo
  próprio. Custo e venda de cada peça: valores do Rodrigo.
- Testes: `servidor/tests/integracao/dp-uniformes.test.ts` (banco, CI), `servidor/tests/unidade/dp-uniformes.test.ts`,
  `tests/uniformes-telas.mjs`, `tests/uniforms-stock.cjs` (agora sobre a cópia gerada).

## Uniformes: boneco do cargo, máximo na entrega e termo de responsabilidade (07/12/2026, DP bloco 07b)
Decisão do Marco (07/12: "pode seguir então a ordem", aprovando a 0042 e o rascunho da cláusula). Pedido: ESP §4.3, conversa de 03/12 §46
e o Rodrigo (pelo Marco): boneco com o uniforme da Pralis, homem ou mulher, clicando na peça e dando o número.
Migration **0042** (rollback em `servidor/db/rollback/0042_dp_uniformes_termo_excecao.sql`), só colunas novas em **`uniforme_movimentos`**:
`excecao_motivo` (texto), `excecao_por` (usuário que autorizou), `termo_assinado_em` (data). CHECKs: exceção só na **entrega**, com motivo de
**10 a 500** caracteres e quem autorizou; termo só na entrega.
- **Regras** em `servidor/shared/src/dp/uniformes-cargo.ts` (`Uniformes.Cargo`), cópia gerada `dist/dp/uniformes-cargo-regras.js`
  (`window.CicluzUniformCargo`, conferida pelo `--conferir`). O **catálogo base** das 56 peças mudou para lá (fonte única: o site lê dele e o
  servidor usa quando a empresa não tem cadastro de tipos). `situacaoDoCargo` dá, por peça (tamanhos juntos), o que está com o colaborador, o
  previsto, o pendente e a última entrega, e o % entregue; `excessos` dá o que passa do máximo.
- **Trava do máximo** (`servidor/api/src/dp/uniformes-cargo.service.ts`): **só na entrega** (venda, devolução e descarte não travam);
  conta o que já está com o colaborador + o que vai agora, **tamanhos juntos** (camisa P + M contam como camisa), contra o vínculo cargo × peça;
  peça fora do vínculo tem máximo 0; **cargo sem vínculo não trava**. Acima do máximo: sem motivo, 409 `UNIFORMES_LIMITE`; quem não é
  administrador, 403 `UNIFORMES_EXCECAO`; administrador com motivo grava, e o motivo e quem autorizou ficam no lançamento e na auditoria.
  Motivo mandado numa entrega dentro do máximo é ignorado. **Correção** de entrega só pede autorização de novo se **aumentar** alguma peça;
  a exceção já autorizada continua valendo enquanto o lançamento ainda passar do máximo. A resposta do `GET` traz `podeAutorizarExcecao`.
- **Termo de responsabilidade:** o comprovante da entrega virou o termo (peças, tamanho, **valor de venda** de cada peça, exceção se houver e a
  cláusula de desconto — CLT art. 462 §1º, **rascunho a confirmar com o contador**). `POST /api/dp/uniformes/movimentos/:id/termo`
  `{data, versao}` marca ou desfaz (`data: null`) a data da assinatura: só entrega não cancelada, data entre o dia da entrega e hoje, senão
  409 `UNIFORMES_TERMO`; auditoria com motivo "Termo de responsabilidade assinado". Corrigir a entrega **mantém** a data só se o tipo e as
  peças não mudaram; mudou, o termo volta a "pendente". O PDF do termo na pasta do colaborador espera o armazenamento (R2).
- **Site:** `dist/dp/uniformes-boneco-desenho.js` (SVG do boneco, mulher e homem, com a logo; **exemplo** até chegar o uniforme oficial) e
  `dist/dp/uniformes-boneco.js` (painel); `uniforms.js` trocou o quadro "Referência do cargo" pelo painel e ganhou a caixa do motivo e o termo.
  O modelo Mulher/Homem é escolhido no próprio boneco (o sexo está no Cadastro Completo, cifrado; não é lido).
- **Fica para depois:** 07c (devolução com 5 estados; foto depois do R2), 07d (EPI com CA e validade), tamanho como campo próprio, PDF do termo.
- Testes: `servidor/tests/integracao/dp-uniformes-cargo.test.ts` (CI), `servidor/tests/unidade/dp-uniformes.test.ts`,
  `tests/uniformes-boneco-telas.mjs`, `tests/uniforms-stock.cjs`.

## Uniformes: devolução com estado por peça (08/12/2026, DP bloco 07c)
Decisões do Marco (07/12/2026; SQL aprovado em 08/12 como 0046: "Aprovo a 0046"). Pedido: conversa de 03/12 §37–§39 e o plano GP-5.
Migration **0047**, o mesmo SQL aprovado (era 0043 na branch antiga; virou 0046 e depois 0047 porque a PR #242, dos produtos, usou a 0046; rollback em
`servidor/db/rollback/0047_dp_uniformes_devolucao.sql`), só colunas novas em **`uniforme_movimento_itens`**: `estado`, `destino`, `motivo`,
`percentual_sugerido`, `valor_sugerido_centavos`, `contestacao`. CHECKs: estado entre os 5; destino entre os 4; **devolução antiga = tudo vazio**,
não devolvido **sem** destino, os outros estados **com** destino (com `estado IS NOT NULL` explícito, para destino sem estado não passar);
danificado e não devolvido com motivo de **10 a 500**; % de 0 a 100 e valor ≥ 0.
- **Regras** em `servidor/shared/src/dp/uniformes-devolucao.ts` (`Uniformes.Devolucao`), cópia gerada `dist/dp/uniformes-devolucao-regras.js`
  (`window.CicluzUniformDevolucao`). Estados: novo, seminovo, usado, danificado, não devolvido (critério de cada um na tela). Destinos: volta
  ao estoque, conserto, descarte, em apuração. Contestação do colaborador só em danificado e não devolvido (até 500).
- **Saldo:** só a peça com destino **"estoque"** volta ao saldo; conserto, descarte, apuração e não devolvido não voltam. A devolução
  **antiga** (sem estado) continua somando. Para o que está com a pessoa nada muda: toda peça devolvida, até a não devolvida, sai da posse.
- **Valor sugerido** (servidor, `uniformes-devolucao.service.ts`): % do parâmetro do DP vigente na data (`desconto_uniforme_danificado_pct`,
  padrão 50; `desconto_uniforme_nao_devolvido_pct`, padrão 100) × valor de venda × quantidade, arredondado ao centavo. **Nunca é desconto**:
  é referência para apuração; o desconto em folha é do bloco 12, com o contador. Na tela aparece **bloqueado** quando a origem não é uma
  entrega com termo assinado. Corrigir sem mudar peça, estado e quantidade mantém o % e o valor gravados; mudou, calcula de novo.
- **Caminho antigo removido:** a devolução **nova** sem estado não grava mais (400 no servidor, erro na tela antes de enviar). As antigas
  continuam no histórico e no saldo como estavam; corrigir uma delas pede o estado.
- **Site:** `dist/dp/uniformes-devolucao-tela.js` (`window.CicluzUniformDevolucaoTela`): na janela do lançamento, cada peça da devolução ganha
  os 5 estados, o destino, o motivo e a contestação; o comprovante e os detalhes mostram estado, destino, motivo, contestação e o sugerido.
- **Fica para depois:** foto da peça (espera o R2), desconto em folha (bloco 12), 07d (EPI).
- Testes: `servidor/tests/integracao/dp-uniformes-devolucao.test.ts` (CI), `servidor/tests/unidade/dp-uniformes-devolucao.test.ts`,
  `tests/uniformes-devolucao-telas.mjs`, `tests/uniforms-stock.cjs`.

## Uniformes: EPI com nº e validade do CA (08/12/2026, DP bloco 07d)
Pedido: plano GP-5 ("CA e validade do CA para EPI"). SQL aprovado pelo Marco em 08/12 ("Aprovo, só avisa"). Migration **0048** (rollback em
`servidor/db/rollback/0048_dp_uniformes_epi_ca.sql`): **`uniforme_pecas`** ganha `ca_numero` (text) e `ca_validade` (date). CHECK: os dois
vazios, ou nº só com dígitos (1 a 6) **e** validade preenchida. O CHECK tem `ca_numero IS NOT NULL` explícito (revisão da 07d; Marco aprovou
a correção em 08/12, "Aprovo o CHECK"): sem ele, validade sem nº passava, porque NULL no regex dá NULL e CHECK com NULL passa.
- **Qual peça é EPI:** a de categoria **"EPI"** no cadastro DES - Tipos de Uniforme (nova categoria, sem migration: o cadastro é o documento
  sincronizado `cicluz-uniformes-tipos-v1`). O catálogo base não tem EPI; o Rodrigo cadastra os EPIs na tela.
- **Decisão do Marco (08/12/2026): CA vencido só AVISA, nunca bloqueia a entrega nem a venda.** Motivo: o EPI comprado com o CA válido pode
  seguir em uso depois que o CA vence (entendimento a confirmar com o contador/SST). O servidor não confere o CA no lançamento.
- **Regras** em `servidor/shared/src/dp/uniformes-epi.ts` (`Uniformes.Epi`), cópia `dist/dp/uniformes-epi-regras.js` (`window.CicluzUniformEpi`):
  situação na data (sem CA, vencido, vence em até **30 dias**, válido), o aviso da entrega e a linha do comprovante.
- **API:** `PUT /api/dp/uniformes/pecas/:id` aceita `caNumero` e `caValidade` (juntos). **Ausentes = mantém o gravado** (tela antiga em cache
  não apaga o CA); `null` nos dois apaga. A auditoria guarda o CA no antes e no depois. `GET` devolve os dois em cada peça.
- **Site:** `dist/dp/uniformes-epi-tela.js` (`window.CicluzUniformEpiTela`). Controle de estoque: a linha do CA embaixo da categoria (âmbar
  quando sem CA, vencido ou vencendo); "Configurar" da peça EPI pede nº e validade. Lançamento de entrega/venda: faixa âmbar com um aviso
  por peça EPI, refeita ao mudar a data. Comprovante: "◦ EPI · CA nº X" abaixo da peça.
- **Limite conhecido:** o comprovante mostra o CA **do cadastro da peça hoje**, não o da data da entrega, e diz isso ("cadastro atual da
  peça"). Guardar o CA em cada entrega pede outra coluna em `uniforme_movimento_itens` (decisão do Marco, se a ficha de EPI precisar).
- **Orientação de cadastro (para o Rodrigo):** botina de segurança, luva térmica, avental de proteção etc. vão na categoria **EPI**, não em
  Calçado/Avental; senão ficam sem o aviso do CA. O servidor aceita CA em qualquer peça (a categoria mora no documento do site); só a tela
  limita os campos à peça EPI (ou à que já tem CA, para poder apagar).
- A situação do CA no estoque usa o `hoje` do servidor (`GET` devolve), não o relógio do aparelho.
- Testes: `servidor/tests/integracao/dp-uniformes-epi.test.ts` (CI), `servidor/tests/unidade/dp-uniformes-epi.test.ts`,
  `tests/uniformes-epi-telas.mjs`, `tests/uniforms-stock.cjs`.

## Ocorrências no servidor (08/12/2026, DP bloco 08a)
SQL aprovado pelo Marco em 08/12 ("Aprovo a 08a"). Migration **0050** (rollback em `servidor/db/rollback/0050_dp_ocorrencias.sql`, que
APAGA as tabelas: exportar antes). Antes, DES - Ocorrências gravava só no navegador (`cicluz-ocorrencias-v1`) e os dados médicos e anexos
ficavam só na memória da página.
- **Tabelas:** `ocorrencias` (tipo e situação em código, dias, classificação da matriz com ids e nomes do momento, comunicado, motivo,
  observação, `dados_medicos_cifrados`, versão) e `ocorrencia_situacoes` (histórico: de, para, quem e quando).
- **Tipos:** declaracao, falta_injustificada, falta_justificada, advertencia, suspensao, justa_causa. **Situações:** medidas seguem o fluxo
  da matriz (rascunho → registrado → análise do DP → análise jurídica → aprovado → documento emitido → aguardando ciência → concluído;
  cancelado); os outros tipos, pendente / em análise / justificada / não justificada / concluída / cancelada. A tela continua com os
  rótulos de antes; a conversão está em `servidor/shared/src/dp/ocorrencias-regras.ts` (cópia `dist/dp/ocorrencias-regras.js`).
- **CHECKs do banco:** falta e suspensão com dias (1 a 366); suspensão até 30 (CLT art. 474); justa causa com fundamento; dado médico só em
  declaração e falta justificada. **Índice único:** a mesma falta (pessoa, data, subcategoria) não recebe duas medidas ativas.
- **Regras (tela e servidor, fonte única):** as do banco mais a situação do fluxo do tipo e a **revisão humana antes da formalização**
  (suspensão pede o DP; justa causa pede DP e jurídico; a subcategoria da matriz pode pedir os dois). A exigência da subcategoria vem da
  tela (`exigeDp`/`exigeJuridico`) porque a matriz mora no documento sincronizado; ela só soma ao mínimo do tipo.
- **Decisões do Marco (08/12/2026):**
  - **Não há apagar**, só Cancelar (fica no histórico).
  - **Dados médicos** (clínica, CID, médico, CRM) **cifrados**, só para quem tem "Dado de saúde". Quem não tem recebe só "há dado
    médico", não manda o campo e não consegue mudar o tipo para um sem dado médico. Toda leitura vai para a auditoria ("visualizou").
  - **Anexos e áudio continuam no aparelho** até o armazenamento de arquivos (R2). O áudio fica ligado à ocorrência por
    `cicluz-ocorrencias-audio-v1`.
  - O que estava no aparelho vai **uma vez** ao servidor pelo **administrador** (`POST /api/dp/ocorrencias/importacao`), e a chave local
    some. Entram o histórico e a data de registro (data no futuro vira "agora"); a auditoria guarda os ids gravados. Fica de fora o que
    não tem tipo ou situação conhecidos, pessoa cadastrada, ou que o banco recusaria: isso **não se perde**, vai para a cópia de
    segurança `cicluz-ocorrencias-v1-nao-transferidas` no mesmo navegador, e a tela avisa quantas ficaram de fora.
  - Quem não tem "Dado de saúde" também não troca o colaborador de uma ocorrência com dado médico, e a leitura do atestado (OCR) não
    mostra nem preenche os campos médicos para essa pessoa. A auditoria de leitura guarda quais colaboradores tiveram o dado lido.
- **API:** `GET /api/dp/ocorrencias` (quem vê pessoas), `POST`, `PUT /:id`, `POST /:id/cancelar` (quem edita pessoas, com versão).
- **Limites conhecidos:**
  - O "Histórico de alterações" local (antes/depois de cada edição) virou só o histórico de situação na tela. O antes e o depois de
    cada edição ficam na auditoria do servidor.
  - O nome no histórico de situação é o nome da conta no momento; o id da conta fica em `por_id` (0051).
  - A lista é pedida ao servidor junto com Pessoas; a ficha do colaborador repinta quando ela chega.
  - Texto livre (motivo e observação) até 1000 caracteres; dias até 366; suspensão até 30.
  - A exigência de DP/jurídico da subcategoria vem da tela (a matriz mora no documento sincronizado, não no banco).
- **Decisões do Marco (08/12/2026, bloco 08b):**
  - **Quem formaliza suspensão e justa causa é sempre o DP**, pela permissão "Formalizar suspensão e justa causa (DP)"
    (`dp_ocorrencias_confirmar`, que existia sem uso), dada em Configurações › Usuários. Vale para levar a medida a "Aprovado para
    formalização" ou adiante e para editar ou cancelar a medida já formalizada (403 `OCORRENCIA_SO_DP`; a tela recusa antes de enviar).
    Advertência e faltas não pedem. Só o cargo sugerido DP traz; conta antiga sem cargo não herda; Diretor Geral sugerido vem sem.
  - **A edição pode desfazer o cancelamento** (o histórico guarda cancelado → nova situação). **Exceção (Marco: "só o DP desfaz"):**
    suspensão ou justa causa que chegou a ser formalizada e foi cancelada só sai do cancelamento por quem tem a permissão do DP
    (`foiFormalizadaPeloDp`, olha o histórico; 403 `OCORRENCIA_SO_DP`).
  - **Dado médico como nos exames:** só para quem **edita pessoas e** tem "Dado de saúde"; quem só vê pessoas recebe só "há dado
    médico", mesmo com saúde.
  - **Migration 0051:** `ocorrencia_situacoes.por_id` guarda o id da conta de cada passagem (vazio só na passagem vinda do aparelho,
    onde só havia o nome). Rollback em `servidor/db/rollback/0051_dp_ocorrencias_por_id.sql`.
- **Decisão do Marco (08/12/2026, teste em produção: "Sim, libera"):**
  - **Quem recebe ocorrência:** ativo, inativo e o **candidato em período de teste** (registrado, não cancelado e não reprovado).
    Candidato sem período de teste não aparece na lista da tela e o servidor recusa (400 `OCORRENCIA_SEM_PERIODO`). Regra única
    `recebeOcorrencia` em `ocorrencias-regras.ts`; a checagem vale ao criar e ao trocar a pessoa (editar a que já existe não é barrado).
    Na tela, o nome aparece com "(em período de teste)".
  - **Abrir a tela relê do servidor** (o que outro aparelho gravou aparece sem recarregar a página).
- Testes:
  - `servidor/tests/integracao/dp-ocorrencias.test.ts` (roda na CI);
  - `servidor/tests/unidade/dp-ocorrencias.test.ts`;
  - `tests/ocorrencias-telas.mjs`.

## Ocorrências: catálogo, grupos, níveis e escada no servidor (08/12/2026, DP bloco 08c)
SQL aprovado pelo Marco em 08/12 ("Aprovo a 0053"). Migration **0053** (rollback em `servidor/db/rollback/0053_dp_ocorrencias_catalogo.sql`,
que APAGA as duas tabelas). Antes, DES - Tipos de Ocorrência gravava só no navegador (`cicluz-ocorrencias-catalogo-v1`), com uma regra
por categoria (quantas advertências → suspensão, quantas suspensões → justa causa) e os "dias de suspensão permitidos".
- **Tabelas:** `ocorrencia_catalogo` (tipo, grupo A–E, nível, categoria e subcategoria com id e nome, documento, exige DP, exige jurídico,
  orientação até 1000, ativo, versão) e `ocorrencia_escala` (empresa, nível, passo 1–10, medida, dias mín./máx. da suspensão, versão).
  O id da linha do catálogo é o mesmo do aparelho, que `ocorrencias.matriz_linha_id` já guarda.
- **CHECKs:** grupo E só declaração e falta justificada, com nível Registro, Positiva ou vazio; A–D com Leve, Médio, Grave ou vazio;
  medida com dias só na suspensão (1 a 30, mín. ≤ máx.). **Índice único:** tipo + categoria + subcategoria ativos não se repetem.
- **Decisões do Marco (08/12/2026):**
  - **Níveis:** Leve / Médio / Grave (com punição) e Registro / Positiva (grupo E). "Moderado" do aparelho vira **Médio**.
  - **Escada da especificação (Rodrigo 2.8), por nível, só sugere** (substitui a regra por categoria e os dias permitidos). Padrão:
    Leve = comunicado → advertência → suspensão 1–2 → suspensão 2–3 → justa causa; Médio = advertência → suspensão 1–2 → suspensão
    2–3 → justa causa; Grave = suspensão ou justa causa (1–2) → justa causa. A empresa edita (quem edita os Parâmetros do DP); versão 0
    = ainda é a padrão. Depois do último passo, a sugestão repete o último.
  - **Período da reincidência = Parâmetros do DP que já existiam** (`reincidencia_leve_meses` 6, `reincidencia_media_meses` 12,
    `reincidencia_grave_meses` 12, com vigência). Não há tabela de níveis (seria duplicidade).
  - **Grupo E** (férias, afastamento, licença…) com tipos novos: feito no **08d** (seção abaixo).
- **Padrões usados SEM resposta do Marco (a confirmar com o Rodrigo e o jurídico):**
  - A reincidência conta **por categoria e nível** (mesma pessoa, mesma categoria, mesmo nível, dentro do período; canceladas não
    contam), como a regra de antes contava por categoria. O nível das medidas anteriores é o nível ATUAL da linha do catálogo.
  - **Imediatidade:** parâmetro novo `imediatidade_dias` = 30 (1 a 180), só avisa.
- **Avisos no lançamento (só avisam; nada bloqueia):** atestado cobrindo o dia abona a falta (a medida só cabe pela falta de aviso);
  mais de 15 dias de atestado em 60 dias → INSS; afastamento de 30 dias ou mais → exame de retorno (NR-7); medida lançada depois do
  limite de imediatidade. Fonte única `servidor/shared/src/dp/ocorrencias-catalogo.ts`, lida direto pelas telas React.
- **Revisão da linha vem do servidor:** ao gravar a ocorrência, exige DP / exige jurídico saem da linha do catálogo gravada; a linha que
  ainda não chegou ao servidor usa o que a tela mandou (como no 08a).
- **Transferência do aparelho (uma vez, administrador, `POST /api/dp/ocorrencias-catalogo/importacao`):** o grupo vem da categoria (as
  4 da matriz viram A–D; declaração e falta justificada, E). Categoria criada pela empresa não tem grupo conhecido: fica de fora, a tela
  avisa para cadastrar de novo escolhendo o grupo. O original inteiro (com as regras antigas e os dias permitidos) fica em
  `cicluz-ocorrencias-catalogo-v1-copia-de-seguranca` no mesmo navegador. Sem catálogo no servidor e sem nada no aparelho, a carga
  inicial de antes (Advertência, Suspensão e Justa causa para cada subcategoria ativa, mais as duas faltas) vai ao servidor, sem nível.
- **Removido (caminho antigo):** regras por categoria ("Nova regra", coluna "Regra para suspensão ou justa causa"), conferência de
  advertências anteriores da suspensão, "dias de suspensão permitidos", alerta de reincidências e período de consulta por subcategoria
  na matriz, modelo enviado na própria tela (o documento vem de Documentações).
- **API:** `GET /api/dp/ocorrencias-catalogo` (quem vê pessoas; traz linhas, escada, períodos, imediatidade e permissões), `POST` e
  `PUT /:id` (quem edita pessoas, com versão), `PUT /escala/:nivel` (admin ou `dp_parametros_editar`), `POST /importacao` (admin).
- **Telas:** `servidor/telas-site/src/telas/tipos-ocorrencia/` (React desde 23/12/2026, antes `dist/occurrence-catalog.js`,
  `occurrence-matrix.js`, `dp/ocorrencias-catalogo-api.js` e `dp/ocorrencias-escala-tela.js`): a lista, o cadastro (Grupo e Nível), o painel
  recolhível "Escada por reincidência" (`Escada.tsx`), o servidor (`catalogo.ts`), a transferência do aparelho (`transferencia.ts`) e a
  lista de categorias do DP (`listaDoDp.ts`). `src/telas/ocorrencias/` tem a sugestão da escada e os avisos no lugar das regras antigas;
  os atalhos de dias da suspensão são a faixa do passo sugerido.
- Testes:
  - `servidor/tests/integracao/dp-ocorrencias-catalogo.test.ts` (roda na CI);
  - `servidor/tests/unidade/dp-ocorrencias-catalogo.test.ts`;
  - `tests/ocorrencias-catalogo-telas.mjs` e `tests/ocorrencias-telas.mjs`.

## Ponto: AFD da Portaria 671 no servidor (10/12/2026, DP bloco 10)
SQL e decisões D1–D4 aprovados pelo Marco em 10/12 ("Aprovado, pode seguir"; confirmado pela sessão principal do DP: "Sim, os recomendados"); ver **P-78** no doc 11 (e a pergunta R1 ao Rodrigo).
Fontes: ESP §5 (previsto × realizado × ajustado, tolerância 5 min por marcação e 10 no dia), PLT §4.6 (encaixe e o exemplo do dia
ambíguo) e o leiaute oficial do AFD (gov.br, versão 004; a 003 tem as mesmas posições).
- **Migration 0063** (`servidor/db/migrations/0063_dp_ponto.sql`; rollback `servidor/db/rollback/0063_dp_ponto.sql`, apaga as três
  tabelas: exportar antes): `dp_ponto_importacoes` (cada arquivo: origem `relogio`/`exemplo`, fonte, hash do arquivo, leiaute, nº do
  REP, período e as contagens), `dp_ponto_batidas` (a batida **bruta**: REP + NSR únicos por empresa, tipo 3 ou 7, data, hora, fuso,
  **CPF cifrado** com contexto `dp_ponto_batidas.cpf` + `cpf_hash` para ligar ao colaborador, hash do registro e hash do REP-P) e
  `dp_ponto_ajustes` (a camada separada: posição 1–4, tipo batida/sem marcação/horário informado/automático, motivo, quem, quando).
  Gatilhos `*_sem_alterar` e `*_sem_esvaziar`: nada muda nem some, **exceto** o que tem origem `exemplo` (D1).
- **Migration 0068** (`0068_dp_ponto_relogios.sql`; rollback em `servidor/db/rollback/`; SQL aprovado pelo Marco em 10/12, P-78):
  `dp_ponto_relogios` (nome, `empregador_doc` 11/14 dígitos, `rep_numero` 17 dígitos, `local_id` da árvore sem FK, `ativo`); em
  importações e batidas, `relogio_id` (obrigatório quando a origem é `relogio`) e `empregador_doc`; `gerado_em` na importação; fonte
  `api` aceita; batida única por (`relogio_id`, NSR) ou, no exemplo, por (CNPJ, REP, NSR); `rep_hash` virou `rep_hash_cifrado`
  (contexto `dp_ponto_batidas.rep_hash`); `registro_hash` e `arquivo_hash` são HMAC (`hmacDoPonto` em `api/src/dp/ponto-fontes.ts`).
  Rotas novas: `POST /api/dp/ponto/relogios` e `POST /api/dp/ponto/relogios/:id/desativar`; a importação manda `relogioId`.
  Cobertura do dia por lugar e hora da geração em `shared/src/dp/ponto-cobertura.ts` (ponto e Mapa da Loja).
- **Leitura do AFD** (`servidor/shared/src/dp/ponto-afd.ts`, sem zod): cabeçalho tipo 1 (302), marcação tipo 3 (REP-C/REP-A, 50) e
  tipo 7 (REP-P, 137, hash SHA-256 encadeado), CRC-16/KERMIT, trailer e assinatura. CRC e hash só **avisam**. Erro de linha devolve só
  o número da linha e o motivo, nunca o CPF. Reimportar: mesmo NSR e mesmo conteúdo = "repetida" (não duplica); mesmo NSR com conteúdo
  diferente = "divergente" (nunca sobrescreve). Uma gravação de ponto por vez na empresa (trava `dp_ponto:<empresa>`).
- **Encaixe e situação do dia** (`servidor/shared/src/dp/ponto-encaixe.ts`): previsto do posto no dia; encaixe que maximiza os pares e
  depois a menor distância; situações: dentro da tolerância, ajustado, fora da tolerância, ambíguo (D2), sem marcação, batida na folga,
  sem horário, folga, aguardando importação, não calculado. **Só horas: nenhuma conta de dinheiro nem hora extra.**
- **API** (`servidor/api/src/dp/ponto.*`, `ponto-importacao.service.ts`, `ponto-fontes.ts`): `GET /api/dp/ponto/dia?data=`;
  `GET /api/dp/ponto/colaboradores/:id/mes?mes=`; `GET`/`POST /api/dp/ponto/importacoes` (AFD como texto, até 5 MB);
  `POST`/`DELETE /api/dp/ponto/exemplo` (até 31 dias; apagar só o exemplo); `POST /api/dp/ponto/ajustes`. Ver: quem vê colaboradores;
  importar e exemplo: quem edita colaboradores; ajustar: admin ou **`dp_ponto_aprovar`** ("Aprovar ajustes de ponto", agora aplicada).
  A tela nunca recebe CPF: batida sem cadastro vem mascarada. Auditoria em `dp_ponto_importacoes` e `dp_ponto_ajustes`.
- **Fonte trocável:** toda fonte entrega o texto do AFD (`arquivo` = upload, origem relógio; `exemplo` = gerado no servidor, REP
  `90000000000000001`). A API do REP-P entra depois como mais uma fonte, sem mudar leitor, gravação nem tela.
- **Tela:** `servidor/telas-site/src/telas/ponto/` (mesma moldura e id `ponto-eletronico` da antiga; cartão em Lançamentos
  Colaboradores). Visões Diária (três linhas por pessoa, origem, pendências do dia, batidas sem cadastro), Mensal (um colaborador) e
  Importações (importar AFD lido em ISO-8859-1, gerar e apagar exemplo). **Saíram** `dist/ponto.js`, `dist/ponto-conferencia.js`,
  `tests/ponto-conferencia.cjs` e `tests/ponto-tolerancia-oficial.mjs`.
- **Testes:** `servidor/tests/unidade/dp-ponto.test.ts`, `servidor/tests/integracao/dp-ponto.test.ts` (CI),
  `servidor/telas-site/src/telas/ponto/regras.test.ts` e `tests/ponto-telas.mjs`.
- **Fora (para depois):** 10.7 horas extras; API do relógio; ligar à folha; prazo para justificar (R1); espelho de ponto/AEJ; 12x36 e
  turno que passa da meia-noite; leiaute da Portaria 1510.

## PGR: riscos por cargo, componentes químicos e saneantes (09/12/2026, DP bloco 13)
SQL e decisões D1–D3 aprovados pelo Marco em 09/12 ("Ok, pode seguir"). Fonte: CONV L110 (aba dedicada), L173/L176 (riscos por cargo,
inclusive psicossociais), L187–193 (saneante: componentes, Anvisa, FDS, componente restrito avisa na compra) e PLT §4.9.1/§4.9.5.
Só a estrutura: **nada bloqueia**.
- **Migration 0060** (`servidor/db/migrations/0060_dp_pgr_saneantes.sql`; rollback `servidor/db/rollback/0060_dp_pgr_saneantes.sql`,
  apaga as quatro tabelas: exportar antes): `dp_componentes_quimicos` (nome único por empresa sem acento/caixa, CAS com dígito
  verificador, restrito exige motivo, ativo, versão), `dp_cargo_riscos` (cargo pela chave `ref:N`/id do cargo, tipo físico/químico/
  biológico/ergonômico/acidente/psicossocial, perigo, nível, componente só no químico, medidas, peças de EPI, versão),
  `produtos_saneante` (nº de regularização na Anvisa, FDS em texto, versão) e `produtos_componentes` (composição).
- **D1:** nível do risco = baixo / médio / alto / muito alto (do PGR; não sai de fórmula).
- **D2:** a Ficha de Cargos mostra os riscos do PGR só para leitura (bloco "Riscos ocupacionais (PGR)" e na impressão). O texto livre
  "Riscos ocupacionais / legais" (`risks` da ficha) saiu da janela; o que já estava escrito fica guardado e aparece como "Anotação antiga"
  até alguém apagar.
- **D3:** em MER - Produtos, o produto comprado tem a chave "É produto de limpeza (saneante)?" com componentes, Anvisa e FDS. Faltar
  algum só avisa; componente restrito só avisa.
- **13.6:** MER - Pedido de Compra e o pedido urgente avisam em âmbar o produto com componente restrito ativo; o pedido segue.
- **API:** `GET /api/dp/pgr`; `POST`/`PUT /api/dp/pgr/componentes[/:id]`; `POST`/`PUT /api/dp/pgr/riscos[/:id]`;
  `DELETE /api/dp/pgr/riscos/:id?versao=` (ver: admin, `pessoas_visualizar` ou `pessoas_editar`; gravar: admin ou `pessoas_editar`).
  `GET`/`PUT /api/produtos/item/:id/saneante` e `GET /api/produtos/alertas-restritos` (permissões de produtos). Versão errada = 409;
  auditoria em `dp_componentes_quimicos`, `dp_cargo_riscos` e `produtos_saneante`. EPI = peças da categoria "EPI" de
  `cicluz-uniformes-tipos-v1`.
- **Código:** `servidor/shared/src/dp/pgr.ts` (regras, sem zod, usado pelas telas) e `pgr-esquemas.ts` (zod);
  `servidor/api/src/dp/pgr.*`, `servidor/api/src/produtos/saneante.*`; tela `servidor/telas-site/src/telas/pgr/` (cartão
  "DES - PGR / Riscos" em DES › Cadastros Geral Colaboradores), `servidor/telas-site/src/telas/fichas/RiscosPgr.tsx`,
  `servidor/telas/src/paginas/produto/Saneante.tsx`, `dist/compras/restritos-pgr.js`.
- **Testes:** `servidor/tests/integracao/dp-pgr.test.ts` (CI), `servidor/tests/unidade/dp-pgr.test.ts`,
  `servidor/telas-site/src/telas/pgr/regras.test.ts` e `tests/pgr-telas.mjs`.
- **Fora (para depois):** 13.1 PCMSO completo; 13.3 anexar o PGR em arquivo com versão e a FDS em arquivo (esperam o R2); bloquear a
  compra; 13.7 APIs da Anvisa e das NRs; 13.8 insalubridade (contador); as decisões com validade da CONV L1142.
- **Tela mais profissional (10/12/2026, pedido do Marco: "deixa ela mais profissional, fácil de usar, de entender, mostra como
  funciona tudo"), sem migration:** passo a passo no topo (aberto enquanto não há risco), resumo em números (cargos com e sem
  risco, riscos por nível, componentes restritos, produtos com aviso na compra), estados vazios com explicação, exemplo e botão de
  começar, riscos agrupados por cargo e por tipo com busca (sem acento) e filtros de cargo e tipo, e os componentes com os produtos
  de limpeza onde aparecem (abrem a ficha do produto na etapa Produção) e o aviso da compra como o pedido mostra. `GET /api/dp/pgr`
  passou a devolver `usos` (componente → produto, com o nome do produto: quem vê o PGR vê o nome dos produtos de limpeza; o resto
  do produto continua com a permissão de Compras). Regras de tela em `servidor/telas-site/src/telas/pgr/regras.ts`
  (`gruposDosRiscos`, `resumoDoPgr`, `linhasDosComponentes`). A seção das listas (`componentes/SecaoLista.tsx`) passou a ser uma
  só para o Quadro de Lotação, o Mapa da Loja e o PGR.

## Capacitação: treinamentos com vídeo e quiz (09/12/2026, DP bloco 15.1)
Pedido do bloco 15.1: o cartão vazio "DES - Capacitação / Desenvolvimento" vira o cadastro dos treinamentos (link do vídeo + quiz de
múltipla escolha) e o registro de quem fez, com data e nota, visto na pasta do colaborador. SQL aprovado pelo Marco em 09/12 ("Ok, aprovo
o SQL"). Migration **0061** (`dp_treinamentos`,
`dp_treinamento_registros`); rollback em `servidor/db/rollback/0061_dp_treinamentos.sql` (apaga os registros: exportar antes).
- **Treinamento:** título (3–120, único entre os ativos, sem caixa), link do vídeo (`https://`, até 500; **só o link** — enviar o arquivo
  depende do armazenamento R2), descrição, cargos (nenhum = todos), quiz (1 a 30 perguntas, 2 a 6 alternativas, uma certa) e situação.
  Não se apaga: desativa. Trava de versão (`versao`); auditoria `dp_treinamentos` (criou/alterou/desativou/reativou).
- **Quem fez:** o DP escolhe a pessoa (ativo ou candidato; cancelado não), o treinamento ativo e a data (até hoje); a pessoa assiste e
  responde no aparelho. A tela manda só as respostas; **o servidor corrige** (`corrigir` em `servidor/shared/src/dp/treinamentos-regras.ts`)
  e grava acertos, total, nota 0–100 e cada pergunta como foi respondida (o histórico fica legível se o quiz mudar). Registro não se edita;
  nova tentativa = novo registro. Auditoria `dp_treinamento_registros` / `criou`.
- **Sem nota mínima nem limite de tentativas** (Marco, 09/12: "Sem nota mínima"; P-77 em `11_DECISOES_PENDENTES.md`): fica registrado o
  resultado. O item "Capacitação inicial" do checklist da admissão continua manual (ligar ao quiz seria regra nova).
- **API:** `GET /api/dp/treinamentos` (cadastro, quem fez, `podeEditar`, `hoje`), `POST /api/dp/treinamentos`, `PUT /api/dp/treinamentos/:id`
  (com `versao`), `POST /api/dp/treinamentos/registros`, `GET /api/dp/colaboradores/:id/treinamentos` (pasta). Vê quem vê pessoas; grava
  quem edita pessoas (ou admin). Códigos: `TREINAMENTO_INVALIDO`, `TREINAMENTO_REPETIDO`, `TREINAMENTO_VERSAO`, `TREINAMENTO_NAO_ENCONTRADO`,
  `TREINAMENTO_COLABORADOR`, `TREINAMENTOS_SEM_ACESSO`.
- **Fora (ficam para depois):** 15.2 avaliação interpessoal, 15.6 contestação, 15.3 perfis P-67 × ficha e 15.4 lacuna pessoa × ficha (as
  exigências da Ficha de Cargos ainda estão no aparelho e não há registro do que a pessoa tem), envio do arquivo do vídeo.
- Código: `servidor/api/src/dp/treinamentos.*.ts`, `servidor/shared/src/dp/treinamentos.ts` (+ `-regras.ts`, sem zod, usado pela tela),
  `servidor/telas-site/src/telas/capacitacao/` e `telas/colaboradores/Capacitacao.tsx`. Testes: `servidor/tests/unidade/dp-treinamentos.test.ts`,
  `servidor/telas-site/src/telas/capacitacao/regras.test.ts`, `servidor/tests/integracao/dp-treinamentos.test.ts` (CI) e
  `tests/capacitacao-telas.mjs`.
- **Resumo no servidor (11/12/2026, pedido do Marco "continue de onde parou"; decisão pela opção recomendada):** a lista de quem fez
  traz os `LIMITE_REGISTROS` (1000) lançamentos mais recentes; passado isso, quem fez há mais tempo voltava para "Quem falta". O GET
  ganhou `ultimas` (a última nota de cada pessoa em cada treinamento, de **todos** os lançamentos: `DISTINCT ON (treinamento_id,
  colaborador_id)` na ordem data desc, registrado_em desc, `treinamentos.repository.ts` `ultimasNotas`) e `totalRegistros`. Quem fez
  do treinamento, Quem falta, Pessoas que já fizeram e a nota média saem de `ultimas`. **Sem migration e sem índice novo** (poucos
  milhares de lançamentos por empresa; um índice `(empresa_id, treinamento_id, colaborador_id, data desc)` fica para quando pesar).
  O aviso âmbar dos 1000 em Quem falta saiu; Quem fez diz "A lista mostra os N lançamentos mais recentes de M". O site sobe antes da
  API (Vercel × Coolify): sem `ultimas`, a tela usa `ultimasDosRegistros(registros)` como antes.
- **Tela mais rica (10/12/2026, pedido do Marco; decisões tomadas pela opção recomendada, com a ordem dele de "aceitar o recomendado"):**
  (1) **quem deve fazer** um treinamento = colaborador **ativo** cujo posto é de um cargo do treinamento (sem cargo marcado = todos os
  ativos); candidato, inativo e cancelado não contam, e treinamento inativo não entra em "Quem falta". É só leitura na tela
  (`telas/capacitacao/painel.ts`), sem regra nova no servidor. O treinamento guarda a chave do cargo da tela (`c.key`: "ref:N" ou
  "local:N") e o posto guarda o id (`c.id`); a ponte é a lista de cargos vigentes. Atenção: "local:N" é a posição do cargo próprio na lista
  do aparelho — se um cargo próprio sair da lista, a chave pode apontar para outro (dívida anotada; trocar a chave seria mudar dado gravado).
  (2) A **nota média** usa a última nota de cada pessoa em cada treinamento. (3) **Gabarito:** `GET /api/dp/treinamentos` manda
  `correta: -1` para quem só vê (`semGabarito`); quem edita recebe a certa (precisa para editar). O formato não muda. O registro de quem
  fez continua com a certa de cada pergunta (é o histórico do que foi respondido).

## WhatsApp da empresa pela Evolution API — só TESTE (10/12/2026, DP 09a, 09b e 11; D-05 = "Evolution em teste")
Pedido do Marco (10/12/2026): "vamos usar o evolution API pra testar". SQL aprovado pelo Marco ("Sim, os recomendados"). Migration
**0070** (`whatsapp_mensagens`, `dp_cobertura_chamados`, `dp_cobertura_convites` e a coluna `ocorrencias.aviso_mensagem_id`); rollback em
`servidor/db/rollback/0070_whatsapp_evolution.sql`. Decisões na P-82 (`11_DECISOES_PENDENTES.md`). Como subir a Evolution, o chip e o
webhook: `docs/WHATSAPP_EVOLUTION_COOLIFY.md`.
- **Liga e desliga:** `EVOLUTION_LIGADO=1` + `EVOLUTION_URL` (https), `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCIA`, `EVOLUTION_EMPRESA_ID`
  (só essa empresa usa o canal), `EVOLUTION_WEBHOOK_SEGREDO` (32 ou mais) e `EVOLUTION_NUMEROS_TESTE`. Faltou um, ou a lista está vazia:
  canal desligado e tudo volta ao `wa.me` de antes, **no mesmo botão** (nunca dois caminhos para o mesmo ato).
- **Trava de teste:** só sai mensagem para número da lista (comparado inteiro, 55 + DDD + número; o celular antigo sem o 9 ganha o 9; P-88). Fora da lista nada sai, a tentativa
  fica gravada como `bloqueada_teste` e o mesmo botão passa a abrir o `wa.me`.
- **Sem CPF nem saúde:** os textos são os modelos neutros do shared (confirmação do aviso, lembrete do atestado, convite da reserva); o
  servidor recusa texto com CPF. O texto fica cifrado (contexto `whatsapp.texto`) e o número só como hash. A auditoria `whatsapp_envio`
  grava finalidade e situação, sem o texto.
- **Envio:** Evolution v2 `message/sendText/{instancia}` (cabeçalho `apikey`, 10 s, sem seguir redirecionamento). Falhou: fica `falhou` e
  a tela recebe 502 `WHATSAPP_FALHOU`.
- **Recebimento:** `POST /api/whatsapp/evolution/webhook`, sem sessão, autorizado pelo segredo (`Authorization: Bearer …`, comparação em
  tempo constante), só `messages.upsert` da instância configurada, idempotente pelo id da mensagem. A hora que vale é a do WhatsApp
  (`whatsapp_em`), com volta à chegada no servidor (`criado_em`): o aviso vale pela hora em que chegou. Só grava número da lista
  de teste que está no cadastro com um dono só; o resto é ignorado sem decifrar nada. O cadastro é decifrado no máximo 1 vez a cada
  2 min. Limite próprio de 120/min por IP. **Retenção (LGPD):** o texto vale 90 dias (`DIAS_TEXTO_WHATSAPP`) e depois vira vazio,
  na subida da API e 1 vez por dia (`whatsapp.retencao.ts`); ficam hora, final, hash e vínculos (P-88).
- **09a, aviso de ausência:** "Confirmar pelo WhatsApp" sai pelo servidor só com a ocorrência gravada, com o aviso gravado (sem salvar, a
  tela pede para salvar). "Usar mensagem recebida" lista o que a pessoa mandou ao chip no dia da falta e no anterior (o texto só sai para
  quem tem "Dado de saúde", e só essa leitura vai à auditoria; sem ela, a lista traz só a hora; P-88); escolhida, a hora do aviso é a da chegada, o canal é WhatsApp e o servidor confere que a
  mensagem é da pessoa (`aviso_mensagem_id`).
- **09b, atestado:** "Lembrar pelo WhatsApp" (formulário e detalhes) sai pelo servidor com o prazo gravado.
- **11, Mapa da Loja (11.5):** "Chamar no WhatsApp" convida a reserva pelo servidor pedindo SIM ou NÃO (quem edita pessoas, só vaga real e
  liberada). Convite, aceite e recusa ficam em `dp_cobertura_convites`; o primeiro SIM fica com a vaga (trava no chamado e no convite) e os
  outros recebem "a vaga de hoje já foi preenchida". O SIM vale para o convite citado (Responder na mensagem); sem citar, só com um
  convite em aberto, senão a pessoa é avisada para responder na mensagem; a resposta não vai à auditoria em nome do gerente (P-88). Quem aceitou aparece em "Quem deveria estar" como "Cobre a vaga · aceitou às HH:MM" e
  aquela vaga deixa de ser vaga.
- **API:** `GET /api/whatsapp/situacao`, `GET /api/whatsapp/recebidas`, `POST /api/dp/ocorrencias/:id/whatsapp`,
  `POST /api/dp/mapa-loja/convites`. Site: `servidor/telas-site/src/telas/ocorrencias/zap.ts` (antes `dist/dp/whatsapp-canal.js`) e `servidor/telas-site/src/telas/mapa/ReservaLinha.tsx`.
- **Fica para depois:** foto do atestado pelo canal (mídia recebida; o cliente já tem `enviarMidia`); intermitente (11.4); a despesa da
  cobertura (bloco 12); número oficial e produção, com decisão do Rodrigo.
- Código: `servidor/api/src/whatsapp/`, `servidor/shared/src/whatsapp*.ts`, `servidor/api/src/dp/ocorrencias-whatsapp.service.ts`,
  `servidor/api/src/dp/mapa-loja-convites.*.ts`. Testes: `servidor/tests/unidade/whatsapp-evolution.test.ts`,
  `servidor/tests/integracao/whatsapp-evolution.test.ts` (CI), `tests/ocorrencias-telas.mjs` (2e) e `tests/mapa-loja-telas.mjs`.

## Plano de Cargos: carreiras, faixa de referência e quem pode subir (10/12/2026, DP item 3.8)
Pedido do item 3.8 (CONV L275): plano de cargos com faixas salariais e progressão. **Opção A aprovada pelo Marco em 10/12** ("Aprovo a
opção A"), com as recomendações do plano para as perguntas 2 a 13 (P-80 em `11_DECISOES_PENDENTES.md`). Migration **0069** (era 0068; renumerada porque a 0068 do ponto entrou antes, mesmo SQL)
(`dp_carreiras`, `dp_carreira_degraus`); rollback em `servidor/db/rollback/0069_dp_plano_cargos.sql` (apaga as carreiras: exportar antes).
- **Salário continua do CARGO.** Cada degrau é um cargo do cadastro (id estável do posto: UUID ou `ref:N`). O salário de cada degrau é o
  do cargo na Atualização Salários (`listarSalariosVigentes`), só para leitura, em **centavos inteiros** (`centavosDoBanco`). O plano
  **nunca grava salário** nem muda posto.
- **Carreira:** nome (2–80, único entre as ativas, sem caixa), observação (até 500), de 1 a 10 degraus em ordem (o 1º é a entrada, sem
  regra). Um cargo fica em **uma carreira ativa só** (conferido no servidor dentro da trava `pg_advisory_xact_lock` da empresa; o índice é
  simples porque a carreira desativada guarda os degraus como histórico). Não se apaga: desativa. Trava de versão; auditoria
  `dp_carreiras` (criou/alterou/desativou/reativou, com os degraus antes e depois).
- **Faixa (opcional):** mínimo e máximo em centavos. Só **avisa** quando o salário do cargo sai dela ("abaixo"/"acima"); não bloqueia e
  não acompanha o dissídio (quem ajusta é o DP, na mão).
- **Regra para chegar ao degrau (opcional, do 2º em diante):** meses mínimos no degrau anterior (contados pelo posto: postos seguidos do
  mesmo cargo somam; vence no mesmo dia do mês ou no último dia do mês), treinamentos exigidos da Capacitação e nota mínima (a **maior**
  nota da pessoa em cada treinamento exigido). Degrau sem regra mostra "ainda não tem regra para subir". Avaliação fica de fora.
- **Quem pode subir:** cada pessoa ativa num posto aberto cujo cargo é um degrau (que não é o último) de carreira ativa, com o que falta.
  É **só sugestão**. Se o setor da pessoa não tem posto do próximo cargo, ou não tem vaga livre, **só avisa**. Para subir, quem edita
  pessoas abre o Cadastro Simples (`CicluzSimpleForm.edit`) e troca o posto, o caminho de sempre; a tela lembra de avisar a ConPlus. Não
  exige exame de mudança de função.
- **API:** `GET /api/dp/plano-cargos` (carreiras com salário, faixa e pessoas por degrau; cargos; treinamentos; quem pode subir;
  `podeTrocarPosto`; `hoje`), `POST /api/dp/plano-cargos`, `PUT /api/dp/plano-cargos/:id` (com `versao`; desativar = `ativo: false`).
  Vê e grava quem vê salário: administrador ou `cargos_salarios_editar` (a mesma regra do documento `cicluz-salarios-vigencias-v1`).
  Códigos: `PLANO_CARGOS_INVALIDO`, `PLANO_CARGOS_REPETIDO`, `PLANO_CARGOS_VERSAO`, `PLANO_CARGOS_NAO_ENCONTRADA`, `PLANO_CARGOS_SEM_ACESSO`.
- **Fora (fica para depois):** convenção coletiva e piso (item 3.6), salário por pessoa dentro da faixa (opção B), avaliação como regra.
- Código: `servidor/api/src/dp/plano-cargos.*.ts`, `servidor/shared/src/dp/plano-cargos.ts` (+ `-regras.ts`, sem zod, usado pela tela),
  `servidor/db/src/schema/dp-plano-cargos.ts`, `servidor/telas-site/src/telas/plano-cargos/`. Testes: `servidor/tests/unidade/dp-plano-cargos.test.ts`,
  `servidor/telas-site/src/telas/plano-cargos/regras.test.ts` e `servidor/tests/integracao/dp-plano-cargos.test.ts` (CI).

## Mapa da Loja PROVISÓRIO: presença simulada, vagos hoje e reservas (10/12/2026, DP bloco 11)
Pedido do Marco (10/12/2026): "um mapa provisório, simulando todas as partes da padaria + caixa etc. Depois jogamos o real." O ponto do
bloco 10 espera o REP-P e o relógio iDFace (ainda não comprados), então **só a presença é simulada**. Sem migration e sem tabela nova.
Fontes: ESP §6.1–6.3, PLT §4.7–4.8, conversa de 03/12 L1096 ("não confundir ausência de batida com falta comprovada").
- **Onde:** cartão **DES - Mapa da Loja** em Saídas · Despesas › Relatórios, logo depois do Quadro de Lotação (mesma moldura,
  `CicluzComprasUI.criarTela`). É outra finalidade (o dia de hoje), não um segundo Quadro de Lotação (a estrutura): a conversa pede
  para "não misturar" as visões; quando o ponto chegar, Marco decide se as duas viram uma tela só.
- **Real:** lugares, postos, vagas previstas e horário do posto (Organograma + DES - Horários), pessoas (ativo com posto aberto =
  escalado; candidato ou ativo **sem posto** = banco de reservas), a tolerância (`tolerancia_marcacao_min`, Parâmetros do DP) e as
  **ausências das Ocorrências** que cobrem o dia e não foram canceladas: falta comunicada = "Avisou que não vem"; férias, afastamento,
  licença, falta legal, suspensão e falta sem aviso = "Ausência registrada" (o motivo e o dado de saúde não saem).
- **Simulado:** a batida de entrada (`presencaSimulada` em `servidor/shared/src/dp/mapa-loja.ts`), determinística por dia e pessoa
  (o mesmo dia mostra o mesmo resultado): ~76% no horário, ~12% atrasados, ~12% sem batida, nunca no futuro. Fica atrás de uma **fonte
  trocável** (`servidor/api/src/dp/mapa-loja.presenca.ts`, `fonteDaPresenca()`): o bloco 10 põe ali a fonte "ponto" com a mesma assinatura
  e a resposta passa a dizer `fonte: "ponto"`, o que tira o selo. A tela e as regras não mudam.
- **Marcas:** presente (bateu até entrada + tolerância), atrasado (bateu depois), sem entrada (passou da tolerância sem batida e sem
  aviso; não é falta comprovada), ainda não é a hora, avisou, ausência registrada, folga (o horário não tem o dia). Posto sem horário
  trabalha todo dia, sem hora.
- **Vago hoje:** vagas previstas − (presentes + quem ainda não chegou a hora) > 0. O quadro **Vagos hoje** abre a tela, com o motivo para
  o gerente ("Fulano não veio / avisou que não vem / N vagas sem ninguém no posto"). O "alerta ao gerente" é esse destaque na tela; não
  há aviso enviado (D-05).
- **Reservas (11.3, só a sugestão):** tocar no posto vago lista o banco de reservas, primeiro quem prefere o turno do posto (ou
  Integral). "Chamar no WhatsApp" abre o `wa.me` com a mensagem da ESP §6.3 ("Você pode vir trabalhar hoje, das X às Y, no posto Z?");
  sem o WhatsApp da empresa, **nada é enviado nem registrado**. Com ele (D-05: Evolution em teste desde 10/12), o mesmo botão convida
  pelo servidor e registra convite, aceite e recusa (seção da Evolution, acima).
- **Simulação não vira ação sobre gente real** (achado da revisão, 10/12): quem não bateu aparece como "Fulano sem entrada
  (simulado)", nunca "não veio", e as marcas de batida levam "(simulado)". O convite às reservas só abre quando a vaga é real sem olhar
  a batida (`vagasReais`: posto com menos gente que as vagas ou ausência lançada em Ocorrências, `conviteLiberado`); a vaga que vem só
  da simulação mostra que o convite fica desligado até o ponto.
- **Limites do provisório:** turno que vira a meia-noite só olha a entrada do dia; suspensão ainda não formalizada (rascunho,
  registrada, em análise) já conta como "ausência registrada" (só a cancelada sai) — pergunta aberta ao Marco/Rodrigo; o serviço lê o
  cadastro inteiro de colaboradores (`colaboradores.listar`) para não duplicar a decifragem do WhatsApp.
- **Estrutura vazia** (nenhum posto): a resposta é a **padaria de exemplo** (`mapa-loja.exemplo.ts`: Produção — Padaria, Confeitaria,
  Cozinha, Copa —, Atendimento — Balcão, Salão —, Caixa com PDV 1 a 3, Estoque e limpeza, Gerência), toda fictícia, com `exemplo: true`
  e o selo "Padaria de exemplo".
- **API:** `GET /api/dp/mapa-loja` (só leitura; vê quem vê pessoas, `DP_MAPA_SEM_ACESSO`). Resposta: `hoje`, `agora` (hora da loja),
  `fonte`, `exemplo`, `toleranciaMin`, `lugares`, `postos` (com o horário de hoje), `pessoas` (marca e batida), `reservas` (com WhatsApp).
- **Fora (ficam para depois):** 11.4 intermitente (convocação com 3 dias) e alerta de habitualidade do freelancer (contador); a despesa do colaborador
  gerada pela cobertura (bloco 12).
- Código: `servidor/shared/src/dp/mapa-loja.ts`, `servidor/api/src/dp/mapa-loja.*.ts`, `servidor/telas-site/src/telas/mapa/`. Testes:
  `servidor/tests/unidade/dp-mapa-loja.test.ts`, `servidor/tests/integracao/dp-mapa-loja.test.ts` (CI) e `tests/mapa-loja-telas.mjs`.
## Avaliação do setor: patrimônio em 4 estados e insumo faltando (10/12/2026, DP bloco 14c, itens 14.6 e 14.7)
Pedido do bloco 14 (conversa de 03/12, L420–441; Fase 9, L1123–1131): quem está no setor avalia cada bem em **funciona totalmente /
funciona parcialmente / não funciona / está faltando**; o que não funciona abre manutenção com prazo, dentro do Patrimônio; insumo faltando
vira pedido a Compras. Decisões D1–D5 em `11_DECISOES_PENDENTES.md` (P-78). SQL aprovado pelo Marco em 10/12. Migration **0064**
(`dp_avaliacoes_setor`, `dp_avaliacoes_setor_itens`); rollback em `servidor/db/rollback/0064_dp_avaliacao_setor.sql`.
- **Avaliar:** escolhe o setor (lugar de nível 2 em diante); vêm os bens do Patrimônio ativos ou em manutenção do setor e dos lugares de
  baixo. Parcial ou parado pede o **motivo** (falta peça, defeito ou desgaste, limpeza/manutenção, uso inadequado), com detalhe e sugestão
  opcionais. "Está faltando" sem cadastro: nome livre. Insumo: produto ativo, liberado para compra e comprado (não fabricado), com a
  quantidade na unidade do estoque. O servidor confere bem, setor e produto e grava o nome do cadastro. Quem **vê** pessoas avalia.
- **Pendências** (quem **edita** pessoas, ou admin): bem parcial/parado → **confirmar** com o prazo acrescenta em
  `patrimonio_bens.dados.manutencoes` uma corretiva **agendada** na data do prazo (descrição com estado, motivo, detalhe e sugestão; "peças" =
  detalhe quando falta peça; formato `PatrimonioDominio.Manutencao`), `versao` + 1. Bem baixado depois da avaliação não recebe (404). A
  situação do bem **não muda** sozinha; o selo da lista do Patrimônio (`servidor/telas/src/paginas/Patrimonios.tsx`, `avisoManutencao`)
  passou a avisar também as manutenções **agendadas** do histórico (próxima ou vencida). Faltando → aquisição com prazo. Insumo → abre o pedido
  urgente de Compras preenchido; ao enviar, a pendência confirma com a rodada (`solicitacao_ref`). **Descartar** pede o motivo. Decidir duas
  vezes = 409. O selo segue a manutenção no Patrimônio (agendada, vencida, feita, cancelada).
- **API:** `GET /api/dp/avaliacao-setor`, `GET /api/dp/avaliacao-setor/setores/:localId`, `POST /api/dp/avaliacao-setor`,
  `POST /api/dp/avaliacao-setor/itens/:id/confirmar` (`prazo`, `solicitacaoRef`), `POST …/itens/:id/descartar` (`motivo`). Auditoria em
  `dp_avaliacoes_setor` e `dp_avaliacoes_setor_itens`. A conta de posto do Caixa não grava no Patrimônio (`exigirGravar`).
- **Saiu:** "Vínculos do setor" de `dist/avaliacoes.js` (bens e produtos do setor só no aparelho). `dist/compras/telas-cotacao.js`:
  `pedidoUrgente(itens, { observacao, aoEnviar })`.
- **Fora (ficam para depois):** foto do bem (R2), 14.5 rotina do colaborador (próxima PR), 14.8.
- Código: `servidor/api/src/dp/avaliacao-setor.*.ts`, `servidor/shared/src/dp/avaliacao-setor.ts` (+ `-regras.ts`),
  `servidor/db/src/schema/dp-avaliacao-setor.ts`, `servidor/telas-site/src/telas/avaliacao-setor/`. Testes:
  `servidor/tests/unidade/dp-avaliacao-setor.test.ts`, `servidor/telas-site/src/telas/avaliacao-setor/regras.test.ts`,
  `servidor/tests/integracao/dp-avaliacao-setor.test.ts` (CI) e `tests/avaliacao-setor-telas.mjs`.

## Ficha de Cargos: atividades sugeridas pelas etapas (09/12/2026, DP bloco 14b)
Sem migration. Pedido do bloco 14 ("Copa com Transformar marcado sugere 'preparar café' na ficha da vaga") e da conversa de 03/12 ("evitar
que o vínculo simples gere atividade errada para toda pessoa do setor"): **só sugere, o DP inclui uma a uma**.
- **Onde:** DES - Ficha de Cargos › cargo › Ficha do cargo, bloco "Atividades sugeridas pelas etapas" (só quando a ficha existe). Lê
  `GET /api/dp/setor-etapas/:localId` para cada setor da ficha (`unitIds`); lugar fora da Estrutura (404) é pulado; sem acesso (403) avisa.
- Mostra as sugestões do 14a (mesma regra, `servidor/shared/src/dp/setor-etapas.ts`) com o lugar e a etapa, sem repetir (sem acento nem
  caixa) e sem o que a ficha já tem nas atividades primárias ou secundárias.
- **"Incluir nas atividades primárias":** põe a atividade no fim de `primary` da ficha (`cicluz-job-profiles-v1`, no aparelho, como toda a
  ficha) e guarda a versão anterior no histórico, como ao salvar pela janela. Nada entra sozinho.
- Código: `servidor/telas-site/src/telas/fichas/Sugestoes.tsx` e `etapas-sugeridas.ts` (+ `src/api/dp.ts`). Testes:
  `servidor/telas-site/src/telas/fichas/etapas-sugeridas.test.ts` e `tests/fichas-sugestoes-telas.mjs`.

## Ficha de Cargos: rotina do setor na Agenda (10/12/2026, DP 14.5)
Sem migration. Decisão D5 do Marco (P-78) e regras desta entrega em P-79. As atividades primárias da ficha viram a rotina de todo dia de
quem tem o cargo em cada setor da ficha, pelo modelo "rotina por área e cargo" que a Agenda já tinha (0016/0021): nada de agenda nova.
- **Onde:** DES - Ficha de Cargos › cargo › Ficha do cargo, bloco "Rotina do setor na Agenda" (abaixo das sugestões das etapas). Mostra cada
  setor da ficha (`unitIds`): fora da Agenda, em dia (atividades e quantas pessoas recebem) ou "a ficha mudou depois: atualize"; o setor
  que saiu da ficha aparece até a próxima atualização. Botões (só quem edita pessoas): **Levar para a Agenda** / **Atualizar na Agenda** e
  **Tirar da Agenda** (pede confirmação). Ficha desativada não leva; sem setor ou sem atividade primária, o bloco diz o que falta.
- **API:** `GET /api/dp/rotina-setor/:cargoId` (vê quem vê ou edita pessoas) e `PUT` com `{ cargoNome, setores, atividades }` (edita
  pessoas; `setores: []` tira). A ficha vive no aparelho: as atividades chegam no pedido, como estão na tela. O servidor confere os setores
  na Estrutura (`locais`), grava na mesma transação a auditoria (`dp_rotina_setor`) e sincroniza as cópias logo depois.
- **Na Agenda:** um modelo por cargo e setor (`rotina_area`, `area_id` = setor, `rotina_cargo_ids` = [cargo]), na lista do sistema
  **"Rotina do setor"** (`lista-rotina-do-setor`, não se exclui; dona = administrador, membros = contas ativas), todo dia (`repeticao`
  "dia"), sem hora; gestor = administrador, como as "Tarefas das telas". Vínculo `vinculo_ref = dp-rotina-setor:<cargo>:<setor>` (hash,
  índice único): pedir duas vezes atualiza o mesmo modelo. Id da atividade = hash do texto (sem acento nem caixa): atualizar guarda o que a
  pessoa já marcou; texto mudado vira atividade nova. Tirar esconde o modelo (as cópias somem na sincronização), sem apagar linha.
  Setor dentro de outro também marcado não ganha rotina própria (cada pessoa recebe uma vez só). O id do modelo é do servidor (aleatório);
  o vínculo o acha de novo. O que sai é lido com a Agenda travada (dois aparelhos ao mesmo tempo não deixam sobra).
- **Código:** `servidor/shared/src/dp/rotina-setor.ts` (contrato) e `rotina-setor-regras.ts` (regras, sem zod: a tela importa);
  `servidor/api/src/dp/rotina-setor.{controller,service}.ts`; `servidor/api/src/agenda/rotina-cadastro.service.ts` (grava o modelo pelo
  cadastro) e `listas-do-sistema.ts` (as duas listas do sistema); tela `servidor/telas-site/src/telas/fichas/RotinaNaAgenda.tsx` e
  `rotina-agenda.ts`. Testes: `servidor/tests/unidade/dp-rotina-setor.test.ts`, `servidor/telas-site/src/telas/fichas/rotina-agenda.test.ts`,
  `servidor/tests/integracao/dp-rotina-setor.test.ts` (CI) e `tests/fichas-rotina-telas.mjs`.

## Etapas do ciclo do produto por lugar (09/12/2026, DP bloco 14a)
SQL aprovado pelo Marco em 09/12 ("Aprovo, na Estrutura"). Migration **0059** cria `dp_setor_etapas` (empresa, `local_id` = id do nó de
`cicluz-location-tree-v1`, etapa 1–11 com CHECK, quem marcou e quando; PK empresa+local+etapa; sem FK para `locais`, que é projeção
refeita). Rollback em `servidor/db/rollback/0059_dp_setor_etapas.sql` (apaga as marcações: exportar antes). Fonte: conversa de 03/12
(§16–18 e Fase 8: "quadro único das 11 etapas", marcado uma vez por setor).
- **Onde:** DES - Área / Setor / Local (a Estrutura). Na janela de **editar** área, setor ou subsetor, a linha "Etapas do ciclo do produto"
  (resumo "N de 11 marcadas") abre a janela das 11 etapas. Lugar ainda não salvo não tem a linha. Grava à parte do cadastro do lugar.
  Módulo: `dist/dp/setor-etapas.js`.
- **API:** `GET /api/dp/setor-etapas` (matriz), `GET` e `PUT /api/dp/setor-etapas/:localId` (`{ etapas: number[] }`, troca o conjunto).
  Vê quem vê pessoas; marca quem edita pessoas (ou admin). Lugar fora da Estrutura: 404 `DP_SETOR_NAO_ENCONTRADO`. Auditoria
  `dp_setor_etapas` / `alterou` com as etapas antes e depois.
- **Só sugere:** as atividades são calculadas na hora com o lugar e os de baixo: Transformar → "Preparar {produto}" (fabricados ativos com
  cozinha ativa ali, até 15, depois "Preparar os outros N produtos de …"); Expor e repor / Vender → uma linha por bem de venda **ativo** (Marco,
  09/12: em estoque, manutenção, emprestado, inativo ou baixado não conta) com os produtos ligados; as outras etapas usam a frase geral. Nada entra sozinho em ficha: levar à Ficha de Cargos é o 14b.
- Fonte única `servidor/shared/src/dp/setor-etapas.ts` (site: `dist/dp/setor-etapas-regras.js`, gerado). Testes:
  `servidor/tests/unidade/dp-setor-etapas.test.ts`, `servidor/tests/integracao/dp-setor-etapas.test.ts` (CI) e `tests/setor-etapas-telas.mjs`.

## Ficha de Cargos: ficha do cargo OU da vaga (10/12/2026, entrega A, sem migration)
Decisão do Marco ("pode manter como selecionar os 2"; D1 a D7 aprovadas em 10/12/2026: P-81). ESP §1 ("a ficha é da vaga") e §2.5
("a ficha pode ser replicada em vários pontos").
- **Vaga = posto** (`pt-…`) de DES - Área / Setor / Local (`postos`, 0033): cargo + lugar + horário + contratação/pagamento + vagas.
- **Onde:** DES - Ficha de Cargos › cargo › bloco da ficha: seletor **"Ficha de"** (Cargo inteiro | Vaga: Área › Setor · horário), com
  a marca "(ficha própria)". As vagas vêm de `GET /api/dp/postos` (Ver colaboradores); sem acesso, só a ficha do cargo.
- **Guardado:** no mesmo documento `cicluz-job-profiles-v1`, chave `vacancyCards[postoId]` = `{ active, cargoId, sourceId, itens,
  copiedFrom, updatedAt, history }`. Só os itens próprios; o servidor guarda o documento inteiro e projeta só áreas/exigências/vínculos
  (`lerPerfis`), então a chave nova não muda tabela.
- **Regra (D3):** o item próprio da vaga **substitui** o do cargo; o resto vem do cargo. Pode ser próprio (D2): atividades (4 listas),
  qualidade (5), respeito, KPIs, condições, autonomia e valores. Sempre do cargo: CBO, código, departamento, documentos, salário,
  premiações, critérios, benefícios, carreira, líderes e exigências. Do posto (só leitura): lugar, horário, contratação e pagamento,
  vagas previstas (na vaga, as linhas do cargo sobre onde trabalha, horários compatíveis e tipo de contratação não aparecem).
- **Na tela:** cada linha da ficha da vaga leva a origem (**Da vaga**, **Do cargo** ou **Do posto**). Janela "Ficha da vaga": cada item com
  "Próprio desta vaga" / "Herdado do cargo" (herdado mostra o do cargo, sem editar). **Replicar para outras vagas** (do mesmo cargo;
  a anterior vai para o histórico, `copiedFrom`). **Voltar a usar só a do cargo** desativa (fica guardada; Reativar).
- **Posto que mudou de cargo:** a ficha da vaga não vale (fica guardada); gravar de novo começa do zero e guarda a antiga no histórico.
- **Sugestões das etapas (14b, D7) na vaga:** vêm do lugar do posto; incluir põe nas primárias da vaga (se herdava, as do cargo viram
  próprias, mais a nova). A ficha do cargo não muda.
- **"Ver ficha":** na ficha do colaborador (Dados Pessoais: "Ficha desta vaga: própria / a do cargo") e em cada posto do DES -
  Quadro de Lotação. Abre a Ficha de Cargos já na vaga (`CicluzJobCards.abrirVaga`); não abrindo (vaga removida, cargo fora do quadro
  por área, sem acesso), o motivo aparece junto do botão e a pessoa fica onde estava. Cargo sem ficha ou com a ficha desativada: a
  ficha da vaga avisa. `CicluzJobCards.daVaga(postoId, cargoId)` devolve a
  ficha que vale. Escalas, Contratos, Horas extras, Avaliações e Caixa continuam lendo a ficha do cargo (não conhecem o posto).
- **Entrega B (0071, SQL aprovado pelo Marco em 10/12/2026: "Aprovo a 0071"):** uniformes, exames e rotina na Agenda próprios da
  vaga, na ficha da vaga (blocos "Rotina desta vaga na Agenda", "Exames desta vaga" e "Uniforme desta vaga"). Mesma regra D3: o da vaga
  substitui o do cargo enquanto o posto for do cargo gravado (`cargo_chave`); posto que mudou de cargo guarda o antigo, que não vale.
  - **Exames** (`posto_exames`; `GET/PUT/DELETE /api/dp/exames-vaga/:postoId`, quem edita pessoas): periodicidade, complementares
    sugeridos e observação. Gravar ou "Usar os do cargo" recalcula o vencimento dos exames APTO de quem está no posto (a data do
    próximo periódico escrita no ASO continua valendo); a janela mostra quantos exames APTO estão na vaga. A periodicidade do cargo não
    mexe em quem está numa vaga com exame próprio. A guia de exames sugere os complementares da vaga da pessoa.
  - **Uniformes** (`uniforme_postos` + `uniforme_posto_pecas`; `PUT/DELETE /api/dp/uniformes/vagas/:postoId`; `GET /api/dp/uniformes`
    devolve `postos`): as peças e o máximo de cada uma (1 a 3). O kit da vaga substitui o do cargo no bonequinho e na trava da entrega
    (`vinculoDaPessoa`). "Usar o kit do cargo" apaga o da vaga.
  - **Rotina** (`agenda_compromissos.rotina_posto_id`; `GET/PUT /api/dp/rotina-vaga/:postoId`): com primárias próprias, "Levar para a
    Agenda" cria a rotina da vaga (vínculo `dp-rotina-vaga:`), que vai **só** para quem está no posto; essa pessoa **deixa de receber**
    a rotina do cargo naquele setor (`membrosDoModelo`, `api/src/agenda/rotina-area.regras.ts`). "Tirar da Agenda" devolve a do cargo.
    Sem primárias próprias, a vaga segue a rotina do cargo.
  - Auditoria: `posto_exames`, `uniforme_posto` e `dp_rotina_vaga` (apagar aparece como "desativou").
  - **Rotina, cargo do posto:** a rotina da vaga só vale enquanto o posto tem o cargo gravado (`rotina_cargo_ids`); se o posto mudar de
    cargo, ninguém a recebe e a pessoa volta à rotina do cargo novo. A pessoa sai da rotina do cargo só na área que contém o lugar da vaga.
  - **Pendente (não resolvido aqui):** trocar a pessoa de posto, ou o posto mudar de cargo, não recalcula o vencimento dos exames APTO
    já lançados (ficam com a periodicidade de antes até a próxima gravação do cargo ou da vaga). Já era assim com o cargo antes da 0071;
    a vaga só aumenta o caso. Decidir com o Marco se recalcula na troca de posto.
- Código: `servidor/telas-site/src/telas/fichas/` `vaga.ts` (regras), `FichaDaVaga.tsx` (seletor e bloco), `JanelasDaVaga.tsx`,
  `JanelaDaFicha.tsx` (a janela do cargo saiu de `Janelas.tsx`, que passava de 400 linhas), `RotinaDaVaga.tsx`, `ExamesDaVaga.tsx`,
  `UniformeDaVaga.tsx`, `Origem.tsx`; `api/vaga.ts`; `lotacao/QuadroTela.tsx`; `colaboradores/Ficha.tsx`. Servidor: `api/src/dp/`
  `vaga.repository.ts`, `exames-vaga.service.ts`, `uniformes-vaga.service.ts`, `rotina-setor.service.ts` (lerVaga/levarVaga). Testes:
  `fichas/vaga.test.ts`, `tests/fichas-vaga-telas.mjs`, `servidor/tests/unidade/dp-ficha-vaga.test.ts` e os de integração de exames por
  cargo, uniformes × cargo e rotina do setor.

## Ocorrências: atestado pendente da falta (09/12/2026, DP bloco 09b)
SQL aprovado pelo Marco em 09/12 ("Aprovo a 0058"). Só acrescenta 4 colunas e 5 CHECKs em `ocorrencias`; registros antigos ficam sem
pendência. Rollback em `servidor/db/rollback/0058_dp_ocorrencias_atestado.sql` (apaga o que foi lançado: exportar antes). Fontes: bloco 09
("pendências com prazo") e D-06 (prazo de atestado: o Rodrigo define; nasce como parâmetro com vigência e não trava o código).
- **Sem tela nova:** na FALTA, "Vai entregar atestado?" Sim → Ciência do prazo em (data e hora em que a pessoa foi avisada), Por onde foi
  avisada e, depois, Atestado entregue em. Hora local da loja, sem fuso. Tela: `servidor/telas-site/src/telas/ocorrencias/Falta.tsx` e `falta.ts` (React desde 16/12/2026).
- **Prazo é do servidor:** ciência + "Prazo para entregar atestado" (`atestado_prazo_h`, grupo Aviso de ausência dos Parâmetros do DP,
  **48 h** até o Rodrigo responder a D-06, de 1 a 168 h), com o valor vigente no dia da ciência. Gravado em `atestado_prazo_em`: mudar o
  parâmetro depois não muda prazo já informado; mudar a ciência recalcula. O catálogo devolve o valor de hoje em `atestadoPrazoH` (prévia
  da tela).
- **Situação (só avisa):** pendente, vencido ("a falta segue sem justificativa; a decisão é do DP"), entregue no prazo ou fora do prazo.
  Nada muda sozinho (a falta não troca de tipo).
- **Lista:** o topo conta "N atestados pendentes, N com prazo vencido" (ocorrências ativas) e a coluna Documento mostra "atestado
  pendente/vencido/entregue".
- **Lembrar pelo WhatsApp:** link wa.me com texto neutro ("o prazo para entregar o atestado referente a DD/MM vai até …"), no formulário e
  nos detalhes, por quem edita pessoas. Com o WhatsApp da empresa ligado (D-05: Evolution em teste desde 10/12), o mesmo botão manda pelo
  servidor, com o prazo gravado.
- **Fica para depois:** prazo de justificar pendência de ponto (bloco 10, com o ponto importado); receber a foto do atestado pelo canal
  (o canal já recebe mensagens pela Evolution em teste; a mídia fica para depois).
- Fonte única `servidor/shared/src/dp/ocorrencias-aviso.ts`. Testes: `servidor/tests/unidade/dp-ocorrencias-aviso.test.ts`,
  `servidor/tests/integracao/dp-ocorrencias.test.ts` (CI) e `tests/ocorrencias-telas.mjs` (2d).

## Ocorrências: aviso de ausência da falta (09/12/2026, DP bloco 09a)
SQL aprovado pelo Marco em 09/12 ("Aprovo a 0055"; o número virou **0057** porque 0055 e 0056 já eram de outras PRs, SQL igual). Só
acrescenta 5 colunas e 6 CHECKs em `ocorrencias`; registros antigos ficam sem aviso. Rollback em `servidor/db/rollback/0057_dp_ocorrencias_aviso.sql`
(apaga o que foi lançado nas colunas: exportar antes). Fontes: bloco 09 ("aviso de falta 20 min antes da entrada → fora do prazo →
ocorrência sugerida"), PLT §4.3, ESP §3 (exceção = situação grave e atípica, marcada pelo gestor com justificativa) e D-05 (na época só wa.me; desde 10/12 Evolution em teste).
- **Sem tela nova:** na ocorrência de FALTA (injustificada e justificada), com "Foi comunicado?" = Sim, aparecem Data e Hora do aviso, Por
  onde (WhatsApp, Ligação, Pessoalmente, Outro) e Entrada prevista no dia. Hora local da loja, sem fuso (`aviso_em timestamp`,
  `entrada_prevista time`). Tela: `servidor/telas-site/src/telas/ocorrencias/Falta.tsx` e `falta.ts` (React desde 16/12/2026).
- **Prazo:** `aviso_em ≤ data + entrada_prevista − aviso_falta_min` (Parâmetros do DP, padrão 30 min; o catálogo devolve o valor vigente
  hoje em `avisoFaltaMin`). Entrada de madrugada leva o limite para o dia anterior. A tela mostra "Aviso no prazo" ou "Aviso fora do prazo:
  precisava ser até …".
- **Exceção grave:** "Sim/Não" + justificativa obrigatória (até 1000), por quem edita pessoas. Com ela, não se sugere medida. A
  justificativa não vai para a auditoria (pode ter dado de família); o aviso e a marcação vão.
- **Medida sugerida (só sugere):** fora do prazo ou não comunicado, sem exceção e sem medida ativa da pessoa na mesma data → botão
  "Lançar medida pela falta de aviso" nas ações da linha e nos detalhes. Abre uma ADVERTÊNCIA nova com pessoa, data e motivo preenchidos;
  categoria, escada e gravação ficam com o DP. Nada é lançado sozinho.
- **Confirmar pelo WhatsApp:** link wa.me (`CicluzGP.openWhatsApp`) para o WhatsApp do cadastro, texto neutro sem motivo nem saúde.
  Com o WhatsApp da empresa ligado (D-05: Evolution em teste desde 10/12), o mesmo botão manda pelo servidor, e o aviso pode vir da
  mensagem recebida (seção da Evolution).
- A lista mostra "SIM · fora do prazo" / "SIM · no prazo" na coluna "Foi comunicado?".
- **Fica para depois:** atraso (bloco 10, depende da batida); entrada prevista puxada da escala da pessoa (hoje é digitada). Pendência de atestado
  com prazo e ciência: 09b, acima.
- Fonte única `servidor/shared/src/dp/ocorrencias-aviso.ts` (site: `dist/dp/ocorrencias-aviso-regras.js`, gerado). Testes:
  `servidor/tests/unidade/dp-ocorrencias-aviso.test.ts`, `servidor/tests/integracao/dp-ocorrencias.test.ts` (CI) e `tests/ocorrencias-telas.mjs`.

## Ocorrências: tipos novos do grupo E — registros sem punição (08/12/2026, DP bloco 08d)
SQL aprovado pelo Marco em 08/12 ("Aprovo a 0054"). Migration **0054** só alarga CHECKs (nenhum dado muda); rollback em
`servidor/db/rollback/0054_dp_ocorrencias_grupo_e.sql`, que falha de propósito se já houver registro com tipo novo. Fonte: espec. 2.8 do
Rodrigo ("E: férias, afastamento, retorno, licenças, atestado, declaração, faltas legais, reconhecimento") e conversa de 03/12 §47.
- **Seis tipos novos, só no grupo E:** Férias (`ferias`), Afastamento (`afastamento`), Retorno de afastamento (`retorno_afastamento`),
  Licença (`licenca`), Falta legal (`falta_legal`, CLT art. 473) e Reconhecimento (`reconhecimento`). Atestado continua sendo a falta
  justificada. O motivo (maternidade, paternidade, casamento, luto, INSS…) é a **categoria/subcategoria** do DES - Tipos de Ocorrência,
  não um tipo novo. CHECK `ocorrencia_catalogo_so_grupo_e_check`: esses seis não entram nos grupos A–D; a tela passa o grupo para E ao
  escolher um deles.
- **Dias obrigatórios** em férias, afastamento, licença e falta legal (CHECK `ocorrencias_dias_obrigatorio_check`); retorno e
  reconhecimento sem dias. **Dado médico** (CID, médico, CRM, clínica) também no **afastamento**, cifrado e com a mesma regra de "Dado de
  saúde" (CHECK `ocorrencias_medicos_check`).
- **Fluxo simples** (Pendente / Em análise / … / Concluída / Cancelada), sem DP/jurídico, fora da escada. Nível Registro ou Positiva.
- **Avisos (só avisam):** afastamento (ou falta justificada) de 30 dias ou mais → exame de retorno; Retorno de afastamento → lembra o
  exame de retorno em DES - Exames Ocupacionais; falta injustificada ou medida num dia coberto por férias, licença ou afastamento
  (`avisoAusenciaDeDireito`). Fonte única `servidor/shared/src/dp/ocorrencias-catalogo.ts`.
- **Não mexe** na DES - Férias da ConPlus (`dist/folhas-conplus.js`): é o documento da folha vindo do contador, outro assunto.
- **Limite conhecido:** férias e licença não têm teto de dias além dos 366 gerais (o limite legal de cada uma fica para o contador).
- Testes: `servidor/tests/unidade/dp-ocorrencias*.test.ts`, `servidor/tests/integracao/dp-ocorrencias*.test.ts` (CI),
  `tests/ocorrencias-telas.mjs` (afastamento e reconhecimento) e `tests/ocorrencias-catalogo-telas.mjs` (tipos novos e grupo E).

## Uniformes: quem aparece na lista — candidato no período de teste (07/12/2026)
Decisão do Marco (07/12: "Liberar no período de teste"): o uniforme é entregue no primeiro dia do período de teste, quando a pessoa ainda é
**candidata**. Antes, só ativo e inativo apareciam nos Uniformes, e o DP não conseguia registrar essa entrega.
- **Regra** `situacaoNosUniformes` em `servidor/shared/src/dp/uniformes-cargo.ts` (site: `window.CicluzUniformCargo`):
  - ativo, como antes;
  - inativo, para a devolução de quem saiu;
  - candidato com **Período de Teste registrado**, que aparece como "Em período de teste" (o registro exige o exame admissional APTO);
  - período cancelado ou reprovado e admissão cancelada continuam na lista **para devolver**, como não ativos.
  - Candidato **sem** período de teste não aparece.
- **Servidor:** lançamento **novo** para quem está fora da lista volta 400 `UNIFORMES_SEM_PERIODO` (`conferirQuemRecebe` em
  `uniformes-cargo.service.ts`). Corrigir um lançamento antigo não confere.
- **Site:** `CicluzPeople.selectable(aceita)` ganhou o filtro opcional; as outras 13 telas continuam com ativos e inativos.

## Uniformes: a Lis no boneco e clique que soma (07/12/2026)
Pedido do Marco (07/12): "clicar em cima do boné e começar a contar quantos quer", "mais animado", "o boneco pode ser a Lis, versão feminina".
- **A versão mulher é a Lis**, a personagem da Pralis: a arte que o Marco mandou, recortada em `dist/assets/lis-uniforme.webp` (430×900,
  32 KB). Por cima dela vão as áreas de toque de cada peça do cargo e, quando o cargo usa, o boné, o avental e o crachá desenhados
  (`FIGURAS` em `uniformes-boneco-desenho.js`).
- **Homem no mesmo estilo (07/12, Marco: "desenha aproximado"):** não há arte do homem; ele é desenhado em SVG (`homem()`), no mesmo
  espaço 430×900 da Lis e com a cabeça no mesmo lugar, para o boné, o avental e o crachá servirem aos dois. O desenho vetorial antigo
  (260×540) foi apagado com o CSS dele. Se chegar a arte do homem, basta trocar `desenho: homem` por `arte:` em `FIGURAS.homem`.
- **Boné liso (07/12, Marco: "o boné é liso, igual o primeiro"):** sem gomos nem costuras; copa em degradê, botão, logo e aba curva.
- O número do crachá fica longe dele (fora do corpo) e um fio tracejado liga os dois.

## Uniformes: o boneco veste a peça de cada grupo (08/12/2026)
Pedido do Marco: "mapear todos os uniformes e criar uma opção para cada tipo de funcionário e uniforme". Decisões do Marco (08/12):
**cores provisórias** até chegar a foto de cada uniforme, e a **matriz cargo × peça é preenchida por eles na tela** (nada foi cadastrado).
- Mapa do catálogo (`CATALOGO_BASE`): Loja (boné, touca, camisa, calça tactel, avental) · Mista/Gerência (camisa) · Mista/Supervisão
  (camisa) · Mista/ADM (calça social) · Produção (3 camisas: SEG+QUI, TER+SEX, QUA+SÁB; calça xadrez) · Geral (calçado). Em produção
  (08/12) só o OPERADOR DE CAIXA tem peças no cargo (boné 3, camisa 2); os outros 31 cargos de referência estão sem peças.
- O boneco escolhe o que desenhar pelo **grupo da peça do cargo**, não pelo nome do cargo (`vestir()` em `uniformes-boneco-desenho.js`):
  touca, camisa da gerência / supervisão / produção, calça social ou xadrez; a Loja é o desenho de antes. A produção veste a **camisa do
  dia** (seg e qui = SEG+QUI; ter e sex = TER+SEX; qua e sáb = QUA+SÁB; domingo, a primeira do cargo). É só desenho: não muda conta.
- Cores de exemplo em `VARIANTES` (um lugar só). Com alguma delas, o painel avisa "Cores de exemplo até chegar a foto deste uniforme."
- Na Lis, a camisa e a calça da arte são separadas pela cor (máscara) e recebem a cor nova multiplicada pelo sombreado da pintura.
- **Clicar na peça soma 1** à entrega (antes só levava ao cartão). Backspace (ou Delete, ou "-") tira 1; Enter, Espaço ou "+" somam.
  Peças com mais de um tamanho somam no tamanho escolhido no cartão. No máximo do cargo, quem não é administrador recebe o aviso
  "Máximo N de PEÇA para o cargo" e o clique não soma; o administrador passa do máximo e cai na caixa do motivo, como antes.
  Devolução e descarte não somam pelo boneco: o clique só leva ao cartão.
- **Barra do %:** a parte cheia é o que já está com o colaborador; a parte listrada é o que entra com este lançamento ("· 60% com esta
  entrega"). Sem fórmula nova: é a mesma conta de `situacaoDoCargo`, somando o que está escolhido.
- **Movimento** (nada com "reduzir movimento"): a Lis respira 2 vezes ao aparecer e a cada escolha, e para (movimento sem fim ao lado
  do formulário fere a WCAG 2.2.2); o clique faz a área brilhar, o número pular e um "+1" subir ("−1" ao tirar); o boné cai na cabeça;
  no máximo, o número balança e um balão explica junto da figura; quando o lançamento completa o uniforme do cargo, ela dá um pulinho e
  solta folhinhas da Pralis. Uma região `role=status` única dentro do diálogo repete a contagem e o máximo para o leitor de tela.
- Testes: `tests/uniformes-boneco-telas.mjs` (clique, teclado, máximo e o movimento num navegador sem "reduzir movimento").

## Subgrupo de VND - Grupos de Vendas: horarioId (29/11/2026, P-64 E1)
`cicluz-financial-hierarchy-v1` › `vendas[].children[]` ganhou `horarioId` (id de um horário de `cicluz-horarios-funcionamento-v2`). O cadastro do
subgrupo não mostra mais Horário inicial / final; `startTime` / `endTime` já gravados ficam como estão (lidos por Vendas dos PDVs quando existem)
até a migração da E4. `cicluz-horarios-funcionamento-v2` passou a ser chave sincronizada (`servidor/shared/src/documentos.ts`) e adotada do
aparelho na primeira entrada. `window.CicluzHorarioFuncionamento` ganhou `novo(aoSalvar)` ("cria e volta"), `selo(h)` e `textoDaFaixa(f)`; `itens()` relê o aparelho.

## Equipamento do subgrupo de vendas e nome da máquina (29/11/2026, P-64 E2)
O bem de `cicluz-patrimonio-v1` ganhou `nomeMaquina` (o nome configurado no computador, o mesmo do histórico de vendas). Mora SÓ no bem; o subgrupo de
`vendas[].children[]` guarda `patrimonioId` e edita esse campo pela ponte `CicluzProducaoServico.definirNomeMaquina(id, nome)` (entra no histórico do bem).
Dois bens não podem ter o mesmo nome de máquina (maiúscula, minúscula e espaços não contam). Novos no serviço: `nomeDaMaquina(id)`,
`bensParaEquipamento(atualId)`. A linha Computador saiu do subgrupo; `computerId` já gravado fica guardado (reserva) até a E4.
Vendas dos PDVs e Abertura de Caixa (`CicluzCaixa.nomeDoEquipamento(sub)`) leem o nome da máquina do bem e, sem bem, o computador antigo.
