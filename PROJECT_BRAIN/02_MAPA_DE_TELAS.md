# 02 — Mapa de telas

O menu é montado em JS (`servidor/telas-site/src/base/navegacao/lateral.ts`); o `<nav>` estático é substituído. O usuário pode
arrastar itens (ordem em `cicluz-menu-ordem`). `servidor/telas-site/src/base/agenda/menu.ts` divide a lateral em GESTÃO /
AGENDA / OUTROS.

**Endereço de cada tela (06/11/2026, pedido do Marco):** toda tela aberta pelo menu tem endereço
próprio, `#/<menu>/<item>/<cartão>/…`; Voltar/Avançar do navegador, F5 e link copiado reabrem a
mesma tela. Ex.: `#/entradas-vendas/lancamentos/caixa-abertura`,
`#/configuracoes/usuarios/acessos-usuarios`, `#/avaliacoes/avaliacao-individual`, `#/visao-geral`.
`servidor/telas-site/src/base/enderecos` grava o caminho dos cliques (menu lateral → item → cartões) e, para reabrir, repete
os mesmos cliques; as telas não sabem que existe rota. O menu vira slug do nome (`Saídas · Despesas
/ Custos` → `saidas-despesas`), o item idem, e o cartão é o `data-target` em slug (`caixa:abertura`
→ `caixa-abertura`). Renomear item ou cartão muda o endereço; endereço que não leva a nada fica só
com o que abriu. Fora das rotas: abas, filtros e passos dentro de uma tela, e o link do cadastro
completo (`#cadastro-completo/<token>`, de `telas/cadastro/`). Substitui o atalho `#acessos:<tela>`.

**Status:** ✅ funciona (salva no localStorage) · 🟨 maquete (dados fixos / não salva) · ⬜ vazia
(só "Área prevista… próximas etapas").

**Placar: 14 ✅ · 13 🟨 · 24 ⬜.**

## Visão geral — 🟨
Texto fixo "reunirá os principais números".

## Entradas · Vendas/Faturamento (VND, amarelo)
- ⬜ Caixas · ⬜ Gerência · ⬜ Financeiro
- ✅ **Cadastros Geral · VND - Computadores** (24/11/2026, `dist/groups.js`): grupo › subgrupo no molde de Grupos de Vendas (o grupo "Computadores" e os computadores como subgrupos, nome em maiúsculas); a coleção `computadores` mora em `cicluz-financial-hierarchy-v1`. O que mais cadastrar e a ligação com o PDV: P-45.

## Transferências · Contas/Locais (CNT, laranja)
- ⬜ Tesouraria · ⬜ Financeiro · ⬜ Diretor Geral

## Departamento Pessoal (em Saídas · Despesas; o menu próprio de 21/12/2026 saiu em 22/12/2026)
Lançamentos Colaboradores · Relatórios · Cadastros Geral Colaboradores · Estoque · Pastas Documentos. Os cartões de cada seção estão em
`menuTree[2]` (`servidor/telas-site/src/base/navegacao/arvore.ts`); a regra, no DESIGN_SYSTEM.md. Admissão, Período de Teste e Demissão ficam em Relatórios.

## Saídas · Despesas/Custos (DES, vermelho)
- 🟨 **Gestão de Pessoas** — 8 cartões: Painel (4 indicadores + pendências), Colaboradores (3 nomes
  fixos), Processos (Admissão/Desenvolvimento/Desligamento), Lançamentos e registros, RH, DP,
  Pré-fechamento DES, Relatórios. Modal "Novo lançamento" só faz `alert('Rascunho salvo nesta
  maquete')` (`index.html:152`).
- 🟨 Financeiro · Lançamentos financeiros (`#launch`)
- 🟨 Financeiro · Grupo de despesas (`#groups`)
- ⬜ Gerência, DP, Fiscal, Financeiro, Diretor Geral (5)
- 🟨 **Saídas › API › DES - API Dados Contábeis TNP / Contabilidade Conplus** → área em React aberta **dentro da moldura do S2** (`servidor/telas-site/src/base/conplus.ts` + `/novo/embutida/conplus.js`) (03/12/2026, Marco; moldura do S2 em 04/12/2026; lugar
  definido por Marco em 27/11/2026). Troca com o DP da ConPlus (Questor) por arquivo. Abas: **Admissão** (registros A/B/C/D campo a
  campo, preenchida a partir do Cadastro completo deste aparelho, só leitura, com "O que falta"; .txt em Windows-1252), **Eventos do
  mês** (registro E, SEQ no servidor), **Ler arquivo** (coluna a coluna), **Códigos** (planilhas da ConPlus importadas para o
  servidor, por empresa), **Colaboradores** (contratos com nome e CPF cifrados) e **Retorno** (resumo do CSV das folhas). Dados no
  servidor (migration 0034, tabelas `conplus_*`); acesso: admin ou permissão `conplus_operar`. A área antiga em JS puro
  (`dist/conplus/`, dados no aparelho) foi **removida**. As telas DES - Folha de Pagamento… ligam "Func:" ao CPF pelos contratos do
  servidor. Ligação com o cadastro: P-57 (doc 11).

## Saídas · Mercadorias/CMV (MER, verde)
Organização do Rodrigo (vídeo de 06/11/2026); detalhes no `DESIGN_SYSTEM.md`, regra "Compras encaixado no menu de Mercadorias".
- ✅ **Lançamentos** (`dist/compras/`): MER - Agenda de Pedidos (agendamento do Compras), MER - Pedido de Compra,
  MER - Cotação por Fornecedor, MER - Pedidos a Receber. ⬜ MER - Mercadorias (espaço reservado). **23/11/2026 (Zé):** o
  agendamento saiu do menu Agenda e veio para cá; a Contagem de Estoque foi para Estoques.
- 🟨 **Produção** (`dist/producao/`, 05/11/2026, aguardando aprovação do Zé) — pedido de produção da TNP, no lugar
  pela lógica do vídeo do Rodrigo. **Lançamentos Produção**: MER - Agenda de Produção (janela de demanda, repetição do
  Compras, quantidade pré-programada; saiu do menu Agenda em 23/11/2026, Zé), MER - Pedidos de Produção (para fazer, pedido extra, Repor
  estoque com sugestão aprovada), MER - Mapa de Produção (por horário, processo, setor ou produto; iniciar/concluir etapa
  em sequência; capacidade repete o processo), MER - Abastecimento (real, conferência em 1 ou 2 etapas, todos ou só a
  curva A, sobra que volta ao estoque e descarte). **Relatórios**: MER - Produção. **Cadastros Geral Produção**:
  MER - Ficha do Produto (tela nova /novo/fichas: o fabricado nasce aqui, com como se pede), MER - Produção do Produto (desde
  02/12/2026, só cozinha, local do estoque, conferência e por unidade; a regra da Ficha aparece só para ler), MER - Ficha Técnica de Produtos (várias por produto; etapas com ingredientes, equipamento, tempo, acompanhamento, cargo
  e nível; custo C1–C5 e valor sugerido) e MER - Parâmetros de Custo. Usa o estoque do Compras (entrada da produção, consumo
  de ingredientes, abastecimento, sobra). Especificação: `docs/PRODUCAO_ESPECIFICACAO.md`.
- ⬜ **Relatórios**: MER - Mercadorias e MER - Pedidos (espaços reservados).
- ✅ **Cadastros Geral**: MER - Grupos de Mercadorias, MER - Fornecedores, MER - Produtos, Unidades de Medida,
  MER - Catálogo e Preço-Base. **MER - Produtos** importa TODOS os produtos da TNP do app de produtos (Backup XLSX, só
  administrador; 09/11/2026) direto para o servidor (tabela `produtos`): ativos guardados no aparelho para funcionar sem
  internet, inativos pela busca no servidor (botão "Inativos" do cabeçalho da lista), com o alerta "Sem grupo / Sem local"
  na linha e no formulário e o botão Revincular (o filtro de vínculo saiu com a lista sem filtros do Rodrigo, 17/11/2026).
- ✅ **Estoques**: MER - Grupo Mercadorias e MER - Contagem de Estoque (veio de Lançamentos em 23/11/2026, Zé).

## Saídas · Retiradas/Investimentos (RET, azul)
- ⬜ Financeiro, Diretor Geral (2)

## Resultados · Relatórios (roxo)
- ⬜ 4 setores

## Agenda · Atividades (roxo)
- ✅ **Agenda** (`dist/agenda/`, 05/11/2026) — funcionamento do Lembretes e do Calendário do iPhone + Kanban.
  Os dois submenus abrem a lista de mesmo nome. Listas automáticas (Para hoje, Programados, Todos, Sinalizados,
  Atrasados, Atribuídos a mim, Concluídos), listas com cor e ícone, escrever "amanhã às 10", repetição, término,
  alerta com soneca, URL, local, subtarefas, ordem manual, mostrar/limpar concluídos. Calendário Dia/Semana
  (grade de horas)/Mês/Ano. Kanban com colunas editáveis. Local no mapa (Atual, Ao entrar, Ao sair, Personalizada).
  Responsáveis e permissões do gestor, avaliação da execução. Mapa mental (estruturas Mapa, Lógico, Organograma,
  Árvore, Linha do tempo; agrupar por lista, data, responsável, prioridade, coluna, etiqueta; relações; exporta).
- ✅ Chat e arquivos do compromisso (servidor: tabelas `agenda_mensagens`, `agenda_chat_leituras`,
  `agenda_arquivos`, migration 0003 aprovada pelo Zé em 05/11/2026). ✅ Perfil comportamental: Configurações › Diversos › Perfis Comportamentais e o perfil pedido na atividade (P-67, 30/11/2026).

> **05/11/2026 (reorganização por origem, vale esta):** as linhas dos cinco tópicos de OUTROS foram para os cabeçalhos Lançamentos, Relatórios, Cadastros Geral, Estoque e Pastas Documentos de cada menu de origem; OUTROS só tem Configurações. Detalhe em `DESIGN_SYSTEM.md`.
>
> **Anterior, superada:** os grupos "Configuração · Cadastros Gerais" e "Formulários · Cadastros/Avaliações" viraram cinco tópicos em OUTROS: Configurações (Permissões, Usuários, Senhas, todos vazios; sem Diretor de Operações), Cadastros (Gerente → VND - Clientes, vazio; Diretor de Operações → DES - Fornecedores (vazio), patrimônio, grupos DES/MER/RET/VND/CNT; Compras → MER - Fornecedores e MER - Produtos; Gestão de Pessoas → `people-settings`), Lançamentos (Financeiro → oito cards VND/DES/CNT/MER/RET/RES/CAR/PDV, vazios; Gestão de Pessoas → `forms`: só Uniformes, Compras de Uniformes e Ocorrências; os cadastros de candidato/colaborador ficam em Cadastros › Gestão de Pessoas), Estoques (Compras → três cards MER - Grupo Mercadorias, DES - Grupo Despesas, RET - Grupo Patrimonio, vazios) e Avaliações (Diretor de Operações, Gerentes, Colaboradores, Clientes, vazios). As seções abaixo mantêm o conteúdo; só mudou onde ficam no menu. Detalhe em DESIGN_SYSTEM.md.

## Configuração · Cadastros Gerais (roxo)

### Gestão de Pessoas (`people-settings`)
- ~~**Organograma** (`organogram.js`) — posições ligadas a cargo, "Responde a".~~ **Saiu em 29/11/2026** (P-62): o DES - Organograma Multifuncional o substitui.
- ✅ **Organograma Multifuncional** (`servidor/telas-site/src/telas/organograma`) — real desde 29/11/2026 (P-62): lugares de Área / Setor / Local (com Sublocal), cargos com horário, patrimônio, produtos e pessoas, tudo por id; visões Organograma e Barra.
- ✅ **Área → Setor → Local → Sublocal** (tela React desde 09/12/2026, `servidor/telas-site/src/telas/area/`; árvore em `location-tree.js`) — nome, sigla, cor, ícone; excluir
  exige transferir antes (`preserve-history.js`).
- ✅ **Simples Colaborador** — `#cadastro-simples`, em React desde 23/12/2026 (`servidor/telas-site/src/telas/cadastro/`, no lugar de `dist/people.js` e `gp-entrada.js`), gravando no servidor desde 04/12/2026 (DP 04a): candidatos e colaboradores no servidor
  (CPF, WhatsApp e e-mail cifrados), abas por situação, um posto por vez com histórico; CPF repetido recusado.
- ✅ **Parâmetros do DP** — desde 15/12/2026 **não é mais tela**: cada grupo fica na tela onde vale (Tipos de Ocorrência, Tipos de Uniforme, Ponto, Exames, Período de Teste), pelo bloco `dist/dp/parametros-dp.js`. A tela e o cartão saíram (fala do Rodrigo de 15/12, decisão do Marco).
  Valores com vigência no servidor (`dp_parametros`), histórico e Nova vigência na janela.
  Desde o DP 06 tem o grupo **Exames ocupacionais** (`aviso_periodico_dias`, antecedência do aviso do periódico).
- ✅ **Quadro de Lotação** (em DES › Relatórios) — tela do site desde 04/12/2026, em React dentro do site desde 08/12/2026 (`servidor/telas-site/src/telas/lotacao/`; antes
  `dist/dp/quadro-lotacao.js`); antes React em
  `/novo/quadro-lotacao` (apagada). Vagas previstas × colaboradores ativos por posto, tudo do servidor.
- ✅ **Completo Colaborador C/Dependente** — `#cadastro-completo`, em 6 etapas, tudo em React desde 23/12/2026 (`telas/completo/` e `telas/cadastro/`), gravando no
  servidor, cifrado, desde 04/12/2026 (DP 04b); sem pessoa escolhida, CPF já cadastrado oferece "Completar" (nunca duplica). Fotos ainda no aparelho.
- ✅ **DES - Vinculação Rápida** (22/12/2026, P-98 item 4; Cadastros Geral Colaboradores, `showQuickLink()`,
  `servidor/telas-site/src/telas/vinculacao/`): cargo × uniforme, EPI, risco e exame numa tabela, com um Salvar. Substitui a matriz de Tipos de Uniforme.
- ✅ **Exames** (desde 21/12/2026: Emissão da Guia, Resultado de Exames e Tipos de Exame) e **Período de Teste** (Relatórios desde 22/12/2026) — as telas de sempre do site (Exames: React dentro do site
  desde 09/12/2026, `servidor/telas-site/src/telas/exames/`, com o ASO desde 22/12/2026; Período: React desde 08/12/2026) gravando no servidor desde 06/12/2026 (DP 05a): os 5 tipos de exame, ASO e resultado, período e decisão do DP; ativar só com
  APTO + período aprovado + Completo (a API confere). Nada de exame guardado no aparelho; o arquivo do ASO ainda fica nele (05d).
  Desde o DP 06 (06/12/2026): **Exames por cargo** (periodicidade + sugestão de complementares), hoje aba de DES - Tipos de Exame, e o vencimento
  do exame vem do servidor.
- ✅ **DES - Despesas Colaboradores** (Lançamentos Colaboradores) — o cartão que estava vazio virou a lista das **despesas de cada
  colaborador por mês** (15/12/2026, P-98 item 5, servidor/telas-site/src/telas/despesas-colaboradores/): DES - Despesas gravadas com o credor Colaborador
  (migration 0088, P-47), total do mês, `Nova despesa` com a pessoa já escolhida e a linha abre o lançamento. Não lança nada à parte.
- ✅ **DES - Admissão / Contratação** (Relatórios desde 22/12/2026) — o cartão que estava vazio virou o **checklist da admissão** (06/12/2026,
  DP 05b): 9 itens por pessoa, situação lida da tela de cada um, responsável/prazo/observação no servidor; lista "Admissões em aberto".
- ✅ **DES - Demissão / Desligamento** (Relatórios desde 22/12/2026) — o cartão que estava vazio virou o **desligamento no servidor + checklist
  da demissão** (06/12/2026, DP 05c): o único lugar de iniciar, concluir (inativa) e cancelar; 6 itens; lista "Desligamentos em aberto".
- ✅ **Cargos** — 32 de referência (`index.html:198`): nome, nome reduzido (≤15, automático), ícone,
  cor, categoria, CBO, título CBO, salário de referência, ano, sinônimos, descrição. Desde 04/12/2026 (DP 03d, mesma tela):
  novo entra no fim, excluir virou desativar/reativar e nome repetido entre ativos é recusado (`shared/src/dp/cargos.ts`). Lista e cadastro em React desde 23/12/2026.
- ✅ **Atualização salarial** — tela do site (`#salary-view`) com as regras do reajuste desde 04/12/2026 (DP 03c): valor por cargo + início de vigência, Enter pula, data repetida recusada, retroativa confirmada, redução bloqueada; o site lê com `salaryAsOf`. Em React desde 23/12/2026.
  "Atualizar lista" preserva valores digitados e não grava vigência.
- ✅ **Plano de Cargos** — tela React (`#plano-cargos-view`, DP 3.8, 10/12/2026) logo depois da Atualização Salários: carreiras com degraus
  (cada degrau é um cargo), salário de hoje só para leitura, faixa que só avisa e quem pode subir (só sugestão; subir = trocar o posto no
  Cadastro Simples). Servidor desde a 0069; nasce vazio.
- ✅ **Ficha de Cargos** (React no site desde 09/12/2026, `servidor/telas-site/src/telas/fichas/`; antes `job-profiles.js`) — matriz área × cargo, 8 grupos (Formação, Experiência,
  Certificações, Competências técnicas/comportamentais, Entregas individuais/grupo/coletivas).

### Diretor de Operação (`settings`) — ver doc 03
- ✅ Contas (CNT) · ✅ Grupos de Vendas (VND) · ✅ Tipos de Venda (13) · ✅ Bandeiras (41)
- ✅ Operadoras (10) com taxas · ✅ Despesas (DES) · ✅ Mercadorias (MER) · ✅ Retiradas (RET)

## Formulários · Cadastros/Avaliações (roxo)
- ✅ **Cadastro completo c/ dependente** (`complete-registration.js`) — 4 etapas: (1) CPF e dados
  pessoais, (2) endereço e contato, (3) outros documentos, (4) dependentes. Anexos **não** são salvos.
- 🟨 Cadastro simples — nome, CPF, função, turno, admissão. Não salva.
- ✅ RET - Patrimônios (`dist/producao/telas-patrimonio.js`, 05/11/2026; em 15/11/2026 ganhou Categoria como primeiro campo, peças/materiais da manutenção periódica (marca, modelo, fornecedor, grupo de despesas, valor, imagem e data de substituição), manutenção periódica e observação em áudio; abre em Saídas · Retiradas → Cadastros Geral) — salva em `cicluz-patrimonio-v1`: bem, categoria
  (Utensílio, Máquina, Equipamento, Mobiliário), marca, modelo, série, nº (único), valor, local pela árvore, capacidade,
  medidas, energia e consumo por hora. A prévia antiga (`#asset-view`, não salvava) foi removida.
- ✅ DES - Fornecedores e MER - Fornecedores (`dist/compras/cadastros.js`, 15/11/2026): cadastro único de fornecedor, aberto por Saídas · Despesas → Cadastros Geral e por Saídas · Mercadorias → Cadastros Geral; formulário com categoria (Produto e/ou Serviço), ramo, CNPJ (fornecedor é só por CNPJ desde 15/11/2026, sem tipo de pessoa), endereço, e as etapas do vendedor, do financeiro e do representante. DES - Fornecedores deixou de ser tela vazia.

## Legado
- `#config-view` ("Configurar") — tela antiga sem atalho (UI_SWEEP 01/11). Candidata a remoção.
