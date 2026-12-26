# 11 — Decisões pendentes

Quem decide: **M** = Marco · **R** = Rodrigo (dono das regras operacionais e financeiras).

| #   | Pergunta | Quem | Por que trava |
| --- | -------- | ---- | ------------- |
| P-01 | ~~Qual é o papel deste repositório?~~ **RESPONDIDA (03/11/2026, Marco):** produto próprio, com backend e banco separados do Sistema Pralis, na pasta `servidor/` deste repositório (doc 12). | M | — |
| P-02 | Destinos contábeis dos tipos de venda: Roubo/Furto, Sobra/Perda (MER), Colaboradores (VND/DES), Sócios (VND/RET). O que acontece com o dinheiro em cada um? | R | não pode virar regra de sistema sem explicação |
| P-03 | O que é o **−66,6%** de L-Alimentação? Desconto, taxa, repasse? | R | é fórmula de dinheiro |
| P-04 | "Transferência Automática – Grupo de Contas" da taxa: deve gerar lançamento um dia? Quando? | R | hoje não gera nada |
| P-05 | Cores por origem × modelo de cores do sistema real (`03_MODELO_DE_CORES` e tokens `--cx-*`) — qual vale se unificar? | M | duas linguagens visuais para o mesmo ERP |
| P-06 | ~~Exportar os dados do iPad antes de mudar o armazenamento?~~ **RESPONDIDA (03/11/2026, Marco):** a importação inicial é feita pelo administrador NO iPad, pela tela de entrada; nada do aparelho é apagado sem ir antes para o histórico do servidor. Rodrigo precisa saber disso antes de publicar. | M + R | — |
| P-07 | Taxa por vigência e salário por vigência entram na fila do sistema real? | M | ideias boas que o real pode não ter |
| P-08 | Espaço entre quadros de Taxas: 12 px ou o valor da DS 256? | R | contradição no DS (doc 10) |
| P-09 | Ação não aplicável: escondida ou visível e desabilitada? | R | contradição no DS (doc 10) |
| P-10 | "Diretor de Operação" e "Diretor de Operações" são o mesmo papel? | R | nomes divergentes nos menus |
| P-11 | O **Cadastro completo** (CPF, filiação, dependentes) deve ir para o servidor? Hoje continua só no aparelho. Precisa de regra de LGPD: quem vê, por quanto tempo, onde ficam os anexos. **Exceção decidida (24/11/2026, Zé, P-46 item 5):** os Horários/Escalas (`cicluz-jornadas-v1`, só horários e o ID do colaborador) vão para o servidor; o Cadastro completo continua só no aparelho. | M + R | dado pessoal |
| P-11a | ~~Fornecedores do Compras (CPF/CNPJ e WhatsApp) vão para o servidor?~~ **RESPONDIDA (04/11/2026, Zé):** sim. É contato comercial, necessário para cotar, e vai no documento `cicluz-compras-v1` (`servidor/shared/src/documentos.ts`). Exceção pontual: o Cadastro completo (P-11) continua fora. | Zé | — |
| P-12 | O papel `usuario` pode editar tudo, como o `administrador`? Hoje só a importação inicial é exclusiva do administrador. Em Lançamentos foi adotado: usuário vê, cria, edita não pago e discrimina; pagar, editar pago, recorrência e cancelar série só o administrador (doc 13). Confirmar. **06/11/2026:** virou configurável — cargos de acesso e ajustes por pessoa (doc 15). Quem nunca recebeu cargo mantém essa regra; falta o Rodrigo dizer o que cada cargo sugerido libera. | R | quem pode o quê |
| P-13 | Onde a API roda em produção (Coolify, igual ao principal, ou função no Vercel) e qual domínio. O site no Vercel precisa repassar `/api/*` para ela. | M | sem isso o site publicado não entra |
| P-14 | Por quanto tempo guardar o histórico de documentos (cada gravação guarda uma cópia inteira)? | M | crescimento do banco |
| P-15 | Cadastros de fornecedores e de sócios/gestores: o principal exige fornecedor na Mercadoria e credor na Retirada. Criar esses cadastros no app? | M + R | Lançamentos ficam sem credor |
| P-16 | Fundo das contas (D8 do principal) e porta de saldo insuficiente: adicionar o fundo ao cadastro de contas? | M + R | sem fundo não há saldo |
| P-17 | ~~Agenda: os submenus "Gestão de Pessoas" e "Diretor de Operações" viraram **listas** da Agenda (como no Lembretes). É isso, ou são agendas de papéis diferentes, com acesso separado?~~ **RESPONDIDA (Zé, 30/11/2026): vale assim** — são listas da Agenda; quem vê cada uma são os membros da lista ou a área ligada a ela. | Zé/R | confirmado |
| P-19 | ~~Agenda: avaliação, perfil comportamental e permissões~~ **RESPONDIDA (05/11/2026, Zé com o Rodrigo):** **Avaliação** da execução da tarefa, depois de concluída: o gestor avalia cada responsável, cada responsável se autoavalia, o gestor vê a comparação; nota não muda; por enquanto só registro. **Permissões**: gestor = quem criou; responsável (esse nome) pode ser mais de um; quem não participa não vê; o gestor escolhe quem vê, edita, conclui, exclui (não depende de cargo nem de login). **Perfil comportamental**: em espera (os perfis ainda vão ser definidos); faz parte do cadastro da pessoa, e o sistema vai sugerir quem faz cada tipo de tarefa pelo perfil. | Zé/R | perfil: aguardando a lista de perfis |
| P-20 | ~~Produção: 21 perguntas da reunião com o Rodrigo~~ **RESPONDIDA (05/11/2026, Zé):** decisões na seção 9 de `docs/PRODUCAO_ESPECIFICACAO.md` — partes como etiqueta + intermediários; cargo + nível; estoque do Compras (pedido sai do livre, ordem pronta entra, abastecimento sai, sobra volta, ingredientes baixam); reposição como sugestão aprovada; conferência todos/curva A; fórmulas de custo C1–C5 aprovadas (parâmetros preenchidos na tela). Ficam abertos: DUM e nome reduzido; definição de margem por produto para o relatório. Turno decidido pelo Zé em 06/11/2026: Manhã 05:00–14:00, Tarde 14:00–22:00 (fora disso, "Fora do turno"). | Zé/R | DUM, margem |
| P-18 | ~~Agenda: quem pode ser responsável?~~ **RESPONDIDA (05/11/2026, Zé):** manter a lista provisória (quem está logado + a do Compras) até existir o cadastro de usuários. | Zé | — |
| P-21 | ~~**Clientes** (Entradas › Cadastros Geral): quais campos tem o cadastro?~~ **SUPERADA:** a tela existe desde 17/11/2026 (PF/PJ × Simples/Completo; em React desde 14/12/2026, `servidor/telas-site/src/telas/clientes/`); a passagem para o servidor e React está na P-71. | R | — |
| P-22 | ~~"Tipos de Operação" e "Taxas" no Cadastro Geral~~ **RESPONDIDA (09/11/2026, Washington):** Tipos de Operação = Tipos de Operadoras Cartões; Taxas ficam dentro do cadastro da operadora. | Washington | — |
| P-24 | ~~Produtos inativos do app no S2~~ **RESPONDIDA (09/11/2026, Zé: "preciso de todos os produtos"):** entram todos os 7.214 da TNP. Os ativos no `cicluz-compras-v1`; os 4.819 inativos compactados na chave nova `cicluz-produtos-arquivo-v1` (~0,5 MB), sem migration. **Depois (09/11/2026, Zé): o catálogo foi para a tabela `produtos` no servidor** (docs/PRODUTOS_NO_SERVIDOR_PLANO.md, fases 1 a 4 na branch `feat/produtos-no-servidor`, sem PR até o Zé pedir). **Concluído em 23/11/2026:** publicado (PR #65), transferência feita no ar pelo aparelho do administrador; a chave `cicluz-produtos-arquivo-v1` saiu da sincronização e a leitura do arquivo antigo saiu do código (o documento antigo que ficou no banco não é mais lido nem gravado). | Zé | limpeza depois da transferência no ar |
| P-23 | O atalho **VND** do menu rápido diz "Lançar vendas", mas venda não se lança à mão (R-062). O atalho deve abrir a consulta de Vendas (renomear para "Vendas")? | R | nome e destino do atalho |
| P-25 | **Patrimônio: agendamento de peças e de revisão.** **RESPONDIDA em parte (15/11/2026, Rodrigo):** o nome do bem, o valor, o local e os dados para a produção continuam; o agendamento é só a data no cadastro (sem compromisso na Agenda nesta entrega); a repetição é "a cada N meses", com a próxima data = última feita + N meses, para a revisão e para cada peça. ~~**Falta:** com quantos dias de antecedência a lista de bens avisa "próxima" (adotado 30 dias, provisório).~~ **RESPONDIDA (Zé, 30/11/2026): 30 dias.** | R | confirmado |
| P-26 | **Lançamento de despesa de peça do patrimônio.** **DECIDIDO ADIAR (15/11/2026, Rodrigo: "Deixar para depois").** O Rodrigo quer, ao lançar a despesa, escolher o equipamento e a peça já cadastrada e o grupo de despesas vir preenchido. O vínculo está pronto no cadastro (peça com `fornecedorId`, `grupoDespesaId`, `subgrupoDespesaId` e valor). No site "DES - Despesas" é tela vazia; o lançamento real está no app do Marco (`servidor/web`, `/app/lancamentos`). Falta decidir com o Marco onde isso entra. Não criar tela de lançamento antes disso. | R + M | sem isso o grupo não é preenchido sozinho em lugar nenhum |
| P-27 | ~~Cadastro de fornecedor (DES - Fornecedores)~~ **RESPONDIDA (15/11/2026, Rodrigo):** um cadastro só, o do Compras, aberto pelas duas linhas do menu; **categoria = Produto, Serviço ou os dois** (valores fixos; a ideia de lista cadastrável foi trocada no mesmo dia); o texto livre antigo ficou no campo **Ramo** (falta o Rodrigo confirmar se quer manter esse campo); nascimento só para pessoa física; contato do fornecedor (nome, WhatsApp, e-mail) e contato do financeiro (nome, WhatsApp, e-mail); obrigatórios: nome, categoria, CPF ou CNPJ e WhatsApp do contato, exigidos ao salvar; **fornecedor antigo ligado a produtos já vem como Produto** (migração). Feito em `compras/cadastros.js`. | R | confirmar o campo Ramo |
| P-28 | **Dado pessoal de fornecedor no servidor.** Com o cadastro novo, CPF e data de nascimento de fornecedor pessoa física e e-mails de contato entram em `cicluz-compras-v1`, que é sincronizado. A exceção P-11a (Zé, 04/11/2026) cobria CPF/CNPJ e WhatsApp como contato comercial; nascimento e e-mail não estavam nela. ~~Confirmar que podem ir para o servidor e atualizar o comentário de `servidor/shared/src/documentos.ts`.~~ **RESPONDIDA (Zé, 30/11/2026): pode ir** (contato comercial; só quem tem permissão de compras lê, P-68). Comentário atualizado. | R + M | confirmado |
| P-29 | **Fornecedor: "Enviar link para cadastro"** (pedido do Rodrigo, 15/11/2026: mandar por WhatsApp, e-mail ou SMS um link para o próprio fornecedor se cadastrar). **Parte visível pronta, envio desligado (15/11/2026):** o cabeçalho da lista tem o botão retangular "Enviar" (aviãozinho), que abre o painel com as bolinhas WhatsApp, e-mail e SMS e o **Prazo de resposta** (padrão **3 dias úteis**; opções 1, 3, 5, 7 dias úteis ou data e hora, escolhido na hora do envio; o prazo em dias úteis que a pessoa escolher vira o padrão dos próximos envios, guardado como preferência do aparelho em `cicluz-fornecedores-prazo-convite`; quando houver servidor, esse padrão deve passar para lá, para valer em todos os aparelhos). O Rodrigo confirmou o botão em 15/11/2026 ("pode executar o botão enviar… aparece o prazo de resposta, que teria que estar já cadastrado, e o tipo de envio"); **não** autorizou migration nem publicação. Tocar num canal **não abre nada**: mostra "O link de cadastro ainda não está ativo. Falta a liberação da parte do servidor.". O ponto único para ligar depois é `conviteCadastro(canal, prazo)` em `dist/compras/cadastros.js`. Proposta ainda não contestada pelo Rodrigo: cadastro recebido pelo link fica **pendente de aprovação** antes de virar fornecedor. **Servidor não implementado.** O que existe não serve para alguém de fora: o link da cotação (`rodada.html`) e o link do candidato são simulações que usam o localStorage de quem está logado, e o servidor não tem rota pública (toda `/api/*` exige sessão). Precisa de backend novo: convite com token de uso único e validade, rota e página públicas com limite próprio, e fila de cadastros recebidos para alguém aprovar antes de virar fornecedor. Falta decidir: autoriza o backend (migration e publicação)? entra direto ou fica pendente de aprovação? validade do link? quem envia e quem aprova? serve só para fornecedor novo? onde fica o painel de envio? Depende também de P-28. **RESPONDIDA (Zé, 30/11/2026: "sim, só fornecedor agora") e FEITA (migration 0023):** quem grava no Compras gera o link no "Enviar" (WhatsApp, e-mail, SMS ou "Só gerar e copiar o link"); o link é de **uso único**, vale até o prazo escolhido (dias úteis de segunda a sexta até 23:59 de Brasília, ou data e hora; até 60 dias; **desde 01/12/2026 pula os feriados** da empresa (Configurações › Empresa › Feriados)) e pode ser **cancelado**. O fornecedor, sem login, preenche `cadastro-fornecedor.html` (tipo PF/PJ, o que oferece, nome, razão social, CPF/CNPJ conferido, contato, WhatsApp, e-mail, endereço). O cadastro fica **pendente** em "Cadastros recebidos pelo link" (lista de Fornecedores) até alguém **Aprovar e revisar** (vira fornecedor ativo e abre para completar) ou **Recusar**; a fila avisa quando o CPF/CNPJ já é de um fornecedor. Aprovar tem duas etapas: o servidor marca aprovado, o aparelho cria o fornecedor (com `conviteId`, sem duplicar) e só então os dados saem do servidor; se a internet cair no meio, a fila mostra "Aprovado — falta concluir". Recusar apaga na hora. O token vai no cabeçalho `x-convite-token`, nunca no endereço (não fica em registro), e sai do endereço da página assim que lido. Aprova quem envia (as permissões de gravar no Compras). Só fornecedor: Clientes e Patrimônios seguem na P-30. O prazo padrão continua preferência do aparelho. | R + M | feito |
| P-30 | **Link de cadastro externo para Clientes (PF/PJ × Simples/Completo, 4 modelos) e Patrimônios (formulário completo de seis etapas)** (pedido de 18/11/2026). **Não implementado de propósito:** depende do mesmo backend novo do P-29 (convite com token imprevisível e de uso único, validade e revogação; rota e página públicas com limite próprio de envios; fila de cadastros recebidos com status recebido, em análise, aprovado e rejeitado, que só vira cliente ou patrimônio depois de conferido; armazenamento de anexos e dos PDFs escaneados fora do aparelho de quem recebe o link) e de uma lista explícita do que o formulário externo pode ver (sem a lista de utensílios, colaboradores ou patrimônios internos). Hoje clientes e patrimônios vivem só no `localStorage` de cada aparelho e o servidor não tem rota pública (toda `/api/*` exige sessão); um link feito agora seria simulação. **Reaproveitar:** o cadastro de clientes em React (`servidor/telas-site/src/telas/clientes/`; `dist/compras/clientes.js` saiu em 14/12/2026) e `dist/producao/telas-patrimonio-form.js` (mesmos campos, máscaras e validações; o modelo vem do link, o formulário não se repete) e o painel de envio do P-29. **Simulação para teste do fluxo (18/11/2026, a pedido):** o botão **Enviar Link** das duas telas gera um endereço de teste (`?cadastro-teste=<modelo>`, em `dist/compras/convite-link.js`) que abre só o formulário do modelo NESTE navegador, com a sessão já aberta; o cadastro enviado fica salvo no `localStorage` como "Recebido" e inativo. Não vale para outro aparelho e não substitui o servidor: sem token, validade, revogação nem limite de envios. Falta decidir (Rodrigo/Zé): autoriza migration e publicação? entra direto ou fica pendente de aprovação? validade padrão do link? uso único ou vários cadastros por link? onde ficam os anexos? | Rodrigo/Zé | — |
| P-70 | **Por quanto tempo guardar o cadastro recebido pelo link que ninguém aprovou nem recusou?** (revisão de segurança/LGPD, 30/11/2026). Hoje o cadastro "recebido" (com CPF de pessoa física, endereço e WhatsApp) fica no servidor até alguém decidir; se ninguém decidir, fica sem prazo. Sugestão: apagar sozinho depois de N dias sem decisão (ex.: 30, como na P-25) e dizer isso na página do fornecedor. Sem a resposta, nada é apagado sozinho. **RESPONDIDA (Zé, 30/11/2026): "Guardar até decidir"** — o cadastro recebido fica no servidor até alguém aprovar ou recusar; nada é apagado por tempo. A página do fornecedor já diz isso ("ficam guardados à espera da conferência"). Para não acumular, quem compra decide pela fila "Cadastros recebidos pelo link". | Zé | respondida, sem mudança de código |
| P-71 | ~~Clientes no servidor e em React~~ **RESPONDIDA (12/12/2026, Rodrigo):** VND - Clientes sai do JavaScript puro e do documento `cicluz-compras-v1` e passa para tabela própria no servidor, com tela em React + TypeScript (`/novo/clientes`), antecipando a ordem da seção 7.8 do CLAUDE.md. Regras: (1) **cada empresa tem os próprios clientes**; (2) **pode haver dois clientes com o mesmo CPF ou CNPJ** na mesma empresa (sem unicidade no banco); (3) **permissão nova de Vendas "clientes"** (ver e cadastrar), separada de Compras, e quem hoje tem Compras ganha a nova automaticamente; (4) ~~quem pode cadastrar vê o CPF aberto dentro do cliente~~ **SUPERADO em 13/12/2026 (ajuste abaixo)**; na lista o CPF nunca aparece; (5) dados pessoais cifrados campo a campo (7.5); (6) depois da cópia conferida (contagem igual), os clientes **saem do documento e das versões antigas dele no banco** — operação em produção que para antes para o Rodrigo liberar; o original de cada cliente fica guardado cifrado; (7) **etapa Contrato vai para React já no cliente** e o Fornecedor migra logo depois (as duas implementações por pouco tempo, registradas como dívida); (8) o Rodrigo aprova o SQL da tabela e o **Marco publica** depois do teste com dados fictícios. **Complemento (12/12/2026, Rodrigo):** (9) nome + WhatsApp repetidos na PF simples **só avisam** e deixam salvar; (10) permissão: quem tem `compras_visualizar` ganha `clientes_visualizar` (sem CPF); quem grava em Compras ganha também `clientes_cadastrar` (~~com CPF~~ sem ver os dados pessoais gravados, ajuste de 13/12/2026); cargos criados depois seguem a mesma regra; conta de posto do caixa nunca abre CPF; (11) na cópia, os clientes existentes vão para a empresa em que o administrador estiver logado; (12) a busca precisa achar CPF/WhatsApp **por pedaço** — forma a definir com a segurança (ex.: últimos dígitos), pendente; (13) o contrato da pasta "VND - Contratos Clientes" abre para **quem vê a pasta Documentos**, com CPF; (14) ficam cifrados, além de CPF/WhatsApp/e-mail: RG, nascimento, endereço da PF, estado civil, profissão, dados do responsável legal e razão social de MEI; ficam abertos nome, CNPJ, nome fantasia e endereço de PJ; (15) a data de nascimento antiga **nunca se perde** quando o aniversário muda (corrige o comportamento de hoje); (16) endereço da PF continua **opcional** (completo se informado) — o doc 03 será corrigido; (17) clientes que só existam em versões antigas do documento também são guardados (cifrados), nunca apagados. Plano: `docs/CLIENTES_NO_SERVIDOR_PLANO.md`. **Ajuste (13/12/2026, Rodrigo, ao aprovar o SQL 0078 com condição; recado trazido pela sessão que coordena a migração):** nas palavras dele, "lá em configurações ter um campo de quem tem acesso aos dados pessoais de clientes e fornecedores... Quem tem acesso a cadastra, e depois o acesso à informação só com o administrador autorizando." Ficou assim: (18) **cadastrar e ver os dados pessoais são coisas separadas**: `clientes_visualizar` e `clientes_cadastrar` não abrem CPF, WhatsApp, e-mail, razão social, dados pessoais nem do responsável; (19) permissões próprias `clientes_dados_pessoais` e `fornecedores_dados_pessoais` (área "Acesso aos dados pessoais de clientes e fornecedores"), que **nenhuma migration dá**: só o papel administrador já tem; (20) **só o administrador libera** (por cargo ou por pessoa) — nem quem monta permissões e já tem a chave repassa (servidor recusa com ONLY_ADMIN_GRANTS_PERSONAL_DATA); nunca em conta de posto; conta de antes dos cargos não ganha; (21) a 0078 continua dando ver/cadastrar a quem tem Compras (10) e registra cada acesso dado em `permissoes_auditoria_migracao`; (22) a regra fica no servidor e no `shared` (`acessos.ts`, `PERMISSOES_DADOS_PESSOAIS`); sem a permissão a API devolve os campos vazios com a lista dos ocultos (sem máscara parcial) e a tela mostra mascarado. **Limite honesto:** até os clientes saírem do documento `cicluz-compras-v1` (item 6, operação que espera o Rodrigo), quem tem Compras ainda recebe o CPF pelo documento; e `fornecedores_dados_pessoais` só passa a valer quando os fornecedores forem para tabela própria (migration nova, a aprovar). **Perguntas que o ajuste abre (para o Rodrigo):** (a) o item 13 (contrato da pasta abre com CPF para quem vê Documentos) continua, ou o contrato também exige `clientes_dados_pessoais`? (b) razão social de PJ (não MEI) conta como dado pessoal? (c) "autorizando" é permissão fixa ou liberação por pedido, com prazo? (d) conta de posto continua sem cadastrar clientes agora que cadastrar não mostra o CPF? (por ora, continua). Ainda abertas: botão "Enviar" link (P-30), Liquid Glass na barra de baixo (só React ou todo o sistema), ambiente de teste, uso sem internet. | R | — |
| P-31 | **Ingredientes da ficha técnica × Tabela TACO** (pedido do Rodrigo, 18/11/2026). Foi criado em Cadastros Geral Produção o cadastro "MER - Ingredientes Ficha Técnica / Tabela TACO": lista própria de ingredientes (decisão do Rodrigo: separada do MER - Produtos), cada um ligado, pelo código, a um alimento da Tabela TACO oficial (4ª edição, NEPA/UNICAMP), que já vem no sistema. **Falta decidir:** (1) como esse ingrediente entra na ficha técnica — hoje as fichas usam os produtos do MER - Produtos, e as duas listas não se falam; (2) se o sistema deve calcular a tabela nutricional do produto pronto a partir da ficha (é fórmula: precisa da regra de rendimento, perda no preparo e porção, e de quem responde tecnicamente pelo rótulo); (3) o que fazer com o ingrediente que não existe na TACO. Enquanto isso, a tela só mostra os valores da tabela, sem cálculo. **RESPONDIDA (Zé, 30/11/2026) e FEITA:** (1) o **produto aponta o ingrediente** — no ingrediente (MER - Ingredientes Ficha Técnica / Tabela TACO) se escolhem os **produtos do estoque** que são ele (`produtoIds`, pelo id; um produto em um ingrediente só); a ficha continua usando produtos; (2) a ficha mostra a **estimativa nutricional por 100 g do produto pronto**, só para consulta ("não é rótulo oficial"): soma dos ingredientes pelo peso, dividida pelo rendimento líquido (sem ele, pela soma dos pesos); (3) ingrediente sem TACO, sem produto ligado ou sem peso conhecido aparece como **"parcial: falta …"**. |

| P-32 | **RESOLVIDA em 18/11/2026** (Rodrigo aprovou: campo "Salário Mínimo Vigente" em Configurações → Empresa, com valor e início da vigência; valor = salário × percentual ÷ 100 ao centavo; percentual com duas casas; contrato já gravado fica como estava e mostra aviso — ver DESIGN_SYSTEM.md). Texto original: **Contrato: percentual do salário mínimo × valor** (pedido do Rodrigo, 18/11/2026). Ele quer que, com "Referência do salário mínimo" ligada, digitar o percentual calcule o valor e digitar o valor calcule o percentual. É fórmula de dinheiro e hoje o sistema não guarda o valor do salário mínimo em lugar nenhum. Falta decidir: (1) de onde vem o valor do salário mínimo (um campo em Configurações, com vigência? digitado no próprio contrato?); (2) arredondamento do valor (centavos) e do percentual (casas); (3) o que acontece com os contratos já gravados quando o salário mínimo mudar (o valor acompanha ou fica congelado?). Enquanto isso, os dois campos seguem só informados, sem cálculo. |
| P-33 | **Telas sem cartão no menu de colaboradores** (18/11/2026). **Resposta do Rodrigo no mesmo dia: "pode excluir"** — Prestadores de Serviços e Comunicação da Gestão de Pessoas ficam fora do menu, como as outras seis; os dois avisos que mandavam ir a esses cartões foram corrigidos. Continua em aberto só apagar ou não o código e os dados dessas oito telas (hoje preservados). O Rodrigo mandou tirar de Cadastros Geral Colaboradores os cartões Referências de Pagamento, Contrato de Trabalho, Folha Dia 05, Folha Dia 20, Rescisão, Férias, Prestadores de Serviços e Comunicação da Gestão de Pessoas. As telas, o código e os dados continuam no sistema. Falta decidir: (1) elas vão para outro menu ou saem de vez (aí o código e os dados gravados seriam apagados — decisão dele, com exportação antes)? (2) o Exame Ocupacional depende de Prestadores de Serviços (clínicas) e a tela de exames ainda manda cadastrar "em Cadastros Geral Colaboradores → DES - Prestadores de Serviços": onde o prestador passa a ser cadastrado? (3) a Comunicação da Gestão de Pessoas guarda o WhatsApp oficial e as antecedências de aviso usadas por outras telas: onde isso passa a ser configurado? |

## P-34 — Horário e escala: um cadastro só (resolvida em 19/11/2026)
Rodrigo decidiu: horário e escala andam juntos num cadastro único; a hora pode mudar por dia da semana; o colaborador recebe um vínculo só; o cadastro é ligado a área/setor/local. Implementado (ver topo do `DESIGN_SYSTEM.md`). O setor do cadastro **filtra** os colaboradores no lançamento (decidido em 19/11/2026).

## P-35 — Telas tiradas do menu Lançamentos Colaboradores e "Tipos de Uniforme" (19/11/2026)
Rodrigo mandou tirar do menu: Lançamento de Horário / Escala, Escala Individual, Horas Extras e Noturno e Receber Documentos. Foram tirados só do menu, como na P-33. **Horas Extras e Noturno: apagada em 16/12/2026** (decisão do Marco; a hora extra vira despesa, P-98 item 5). **Falta decidir:** (1) apagar código e dados dessas telas ou só manter fora do menu; (2) por onde o colaborador passa a receber o Horário / Escala, já que a tela de lançamento saiu do menu (hoje só pelo botão na ficha do colaborador); (3) **resolvido em 19/11/2026: cadastro criado** (ver topo do `DESIGN_SYSTEM.md`); texto original: "Tipos de Uniforme" em Cadastros Geral Colaboradores: essa tela não existia — a lista de uniformes é fixa no código (`uniforms-data.js`). Criar o cadastro muda o formato dos dados e precisa de definição do Rodrigo.

## P-36 — Pastas Documentos de fornecedor e Uniformes Compras (19/11/2026)
Rodrigo pediu para estruturar Pastas Documentos por dono (colaborador, fornecedor…). O que é de colaborador foi ligado (Documentos Colaboradores e Contratos Colaboradores). **Falta decidir:** (1) **Contratos: resolvido em 19/11/2026** — a pasta mostra os contratos do cadastro (DES, MER e VND). Falta só definir o que entra em "Documentos Fornecedores" e "Documentos Clientes", e as pastas de Retiradas; (2) "DES - Imagens Despesas Lançadas" continua em definição; (3) "DES - Uniformes Compras" saiu do menu de Lançamentos Colaboradores: confirmar se a compra de uniforme passa a ser lançada por outro caminho (a entrada no estoque de uniformes dependia dessa tela).

## P-40 — Lista "Referência de Custo" nos grupos e subgrupos de Despesas, Mercadorias e Retiradas (19/11/2026)
Washington pediu a lista com quatro opções ("R$ VALOR VARIÁVEL / DES - VARIÁVEL", "R$ FIXO / DES - VARIÁVEL", "R$ VALOR VARIÁVEL / DES - FIXO", "R$ FIXO / DES - FIXO") nos três grupos e, depois, também nos subgrupos, com o nome **"Referência de Custo"** (definido por ele). Foi feita com o código da origem trocado (MER e RET) e o campo opcional, escolhido separadamente no grupo e no subgrupo (o subgrupo não herda). **Precisa do Rodrigo:** (1) se em Mercadorias e Retiradas o texto leva MER e RET no lugar de DES (foi o que se fez); (2) o que cada metade significa (o valor ser fixo ou variável; o grupo ser fixo ou variável) e se alguma conta, relatório ou projeção deve usar a escolha; (3) se o subgrupo deve herdar a do grupo quando não escolher; (4) se passa a ser obrigatório. **Atalho (pedido do Washington, 23/11/2026):** o cadastro do grupo ganhou o botão "Subgrupos +", que copia a Referência do grupo para os subgrupos marcados ao salvar; é só conveniência de preenchimento, **não responde ao item 3** (o subgrupo não herda sozinho) e não é usado em nenhuma conta. Se o Rodrigo decidir herança ou obrigatoriedade, o que foi copiado em massa passa a valer como escolha própria do subgrupo.

## P-38 — Folha de Pagamento: vincular valor a despesa e agendar pagamento (pedido de 19/11/2026)
O pedido: clicar num valor da folha, ver os dados, **vincular a uma despesa do sistema** e **agendar pagamento**. **O sistema ainda não tem lançamento de despesas nem agendamento de pagamento** (DES - Despesas, em Lançamentos, é uma área prevista; P-26 adiou o lançamento de despesa). Por isso o clique nos valores já abre o detalhe (colaborador, competência, rubrica, tipo de folha, projetado, realizado, diferença, origens e situação da conciliação), mas **Vincular a uma despesa** e **Agendar pagamento** aparecem desabilitados, com a explicação. Nada é criado, vinculado ou pago. **Falta decidir:** (1) o que é uma "despesa lançada" e onde ela mora (módulo novo de lançamentos? quais campos?); (2) quais rubricas são obrigações individuais agendáveis (salário sim; INSS, FGTS e descontos do empregado têm tratamento financeiro distinto: guia, não pagamento ao colaborador); (3) regra de vencimento (não pode ser inventada); (4) permissão para vincular, desvincular e agendar (**não existe chave de permissão** para folha nem ponto hoje); (5) duplicidade: o vínculo deve ser único por colaborador, competência e rubrica. A diferença entre projetado e realizado nunca vira despesa nem valor de pagamento.

## P-39 — Ponto Eletrônico: ponto manual da Cicluz ao lado do importado (19/11/2026)
**SUPERADA em 10/12/2026 → ver P-78** (o ponto foi para o servidor pelo AFD; a tela abaixo saiu). Registro histórico:
Implementado sobre a tela do Rodrigo, sem trocar o formato dele: `cicluz-ponto-v1` ganhou `manuais` (o que o DP registra), `historico` (antes e depois de cada mudança) e `importacoes` (origem), **sem tocar em `marcacoes`**. Editar ou remover o manual **nunca altera o importado**. Tabela única com PONTO IMPORTADO — CONPLUS e PONTO MANUAL — CICLUZ; visões Diária (todos os colaboradores do dia) e Mensal (consolidado e dia a dia); relatório Projetado | Realizado | Diferença em horas (o manual não entra no Realizado) com CSV. **Falta decidir:** (1) **permissão** para lançar, corrigir e remover o manual (hoje não existe chave; o responsável gravado é o nome da sessão); (2) o que é "marcação adicional" (a importação só lê 4 marcações); (3) layout real do arquivo/API da Conplus (a importação continua por planilha); (4) se o ponto manual validado pode alimentar a folha interna (hoje não alimenta nada); (5) sincronizar ou não entre aparelhos (hoje só neste navegador, por ser dado pessoal).

## P-41 — Acesso por Tela: sete permissões por tela do menu (19/11/2026, refeita em 23/11/2026)
Washington mandou um esboço e, em 23/11/2026, mudou o modelo: no lugar de um nível por tela, **sete permissões independentes por tela** — ← Lançar, ← Discriminar, ← Editar, ← Visualizar, ↔ Pagar, → Editar, → Visualizar —, só com o ícone; a seta substitui o $. A lista de telas fica à esquerda e cada escolha — usuário/colaborador (do DP), cargo (de DES - Cargos C/Salários) ou área (de DES - Área / Setor / Local) — vira uma coluna de interruptores ao lado, com tudo ligado; o "+" abre a próxima coluna. Módulo novo no menu entra na tela com tudo desligado. Está só como esboço (cartão **Acesso por Tela** em Permissões), sem backend. **Precisa do Washington/Rodrigo confirmar o que foi assumido:** (1) o sentido das setas: ← = antes de pagar, → = depois de pagar, ↔ = pagar (o texto "antes/depois de pagar" é só dica do ícone); (2) o que cada permissão faz em tela sem pagamento (Relatório, Cadastro, Pasta, Design System): hoje as sete aparecem em todas as telas (pedido do Washington, 23/11/2026) e o que cada uma bloqueia, e o que "← Visualizar" e "→ Visualizar" mostram, ficam para definir; (3) como pessoa, cargo e área se combinam: hoje cada um é independente e nada soma; falta a regra (a mais permissiva vence? a pessoa substitui o cargo?); (4) "já vem tudo ligado" ao escolher alguém: é o desejado também para uma pessoa nova com cargo sem acesso?; (5) **Discriminar** passa a ser por tela (era por área, `lancamentos_discriminar`): confirmar e decidir a conversão dos cargos atuais; (6) as outras 16 ações especiais valem para a área inteira (suposto, respondido em 19/11/2026, opção C), incluindo as de fluxo, e desde 23/11/2026 se chega a elas ligando o "!" de uma tela na coluna (a aba saiu): o que significa o "!" ligado numa tela específica, se só abre o caminho ou se também vale como permissão da tela, está por definir (hoje só abre as ações da coluna); (7) usuário × colaborador do DP (hoje só os ativos do DP); (8) várias colunas lado a lado: hoje cada uma é independente e nada soma (ver 3); (9) cargo vinculado por id: a lista de cargos usa a chave `local:N`/`ref:N`, que muda se um cargo for excluído (precisa de id estável antes do backend). As telas *Cargos de Acesso* e *Acessos por Pessoa* já foram removidas (23/11/2026), então enquanto o modelo novo não valer **não há tela para editar cargo de acesso nem exceção** (o que está gravado continua valendo no servidor). Para valer de verdade faltam o modelo de dados por tela (**migration a autorizar**), a conversão dos cargos atuais e o bloqueio na API de cada módulo; só Lançamentos e Configurações têm API hoje.

## P-42 — Cadastros novos que ficavam só no aparelho (23/11/2026)
**Resolvida em parte (Zé):** passam a ir para o servidor (lista em `servidor/shared/src/documentos.ts`, adotadas do aparelho na
primeira entrada, sem apagar o que já foi digitado) a tabela TACO e os ingredientes ligados a ela, os prestadores de serviço, a
configuração da comunicação da Gestão de Pessoas, a lista de exames complementares, as categorias da matriz disciplinar e os tipos
de uniforme — nenhum tem dado pessoal. **Continuam só no aparelho** o ponto (`cicluz-ponto-v1`) e os custos da folha
(`cicluz-folha-custos-v1`): têm dado de colaborador e dependem da regra de LGPD da **P-11**. Vale a partir da próxima publicação da API.

## P-43 — Conversões de unidade do produto: para que usar? (23/11/2026)
O cadastro de produto tem "Conversões de unidade" (ex.: 1 CX = 12 unidades), herdado do cadastro do S1. Hoje o S2 **só guarda**:
nenhuma conta usa (recebimento, estoque, produção), e o único efeito é impedir excluir uma unidade em uso. **Pergunta ao Rodrigo:**
deve servir para receber numa unidade (caixa) e o estoque entrar em outra (unidades)? Em quais telas? Sem a resposta, nada é
calculado com ela. **RESPONDIDA (Zé, 30/11/2026) e FEITA: só no Recebimento** — em "Conferir recebimento", o produto com conversão
ganha a coluna **Unidade** (a do estoque ou, ex., "CX = 12 UN"); o que se digita em caixa vira unidades do estoque ("= 24 UN no
estoque" aparece na linha) e o extrato guarda também como chegou (`unidadeRecebida`, `quantidadeRecebida`). Leitura da conversão:
"Quantidade X da Unidade = Y unidades individuais (do estoque)" → 1 da unidade = Y/X do estoque (`fatorDaUnidade`, compras/dominio.js). | Rodrigo | feito |

## P-44 — Folha de pagamento de demonstração: os valores são fictícios? (23/11/2026)
`dist/folhas-conplus-demo.js` (11/11/2026) diz que tudo é fictício e os nomes são "Colaborador Demonstração NN", mas os salários,
cargos, datas de admissão e eventos parecem vir de uma planilha real. Se forem valores reais, mesmo sem nome, precisam ser trocados
por valores inventados (regra 8 do CLAUDE.md: nada de salário real no repositório). **Confirmar com quem gerou o arquivo.** | quem fez a tela da folha | possível dado real no repositório |
| P-37 | **Hierarquia Área › Cargo › Pessoa (24/11/2026).** **RESPONDIDA em parte (24/11/2026, Rodrigo):** o colaborador tem UM cargo só e pode estar em mais de uma área; vale a configuração mais específica (colaborador > cargo > área), e a personalização do cargo ou do colaborador deixa de seguir a de cima. **Confirmada (24/11/2026, Rodrigo):** sem configuração individual, o colaborador em mais de uma área recebe a liberação maior (a soma). **Ainda aberto:** usuário (quem entra no sistema) e colaborador são o mesmo cadastro? Hoje são separados: um usuário só aparece na árvore se for ligado a um colaborador. | R | usuário na árvore e regra de várias áreas |

## P-45 — VND - Computadores: o que cadastrar além do nome? (24/11/2026)
Washington pediu o cadastro de computadores em Entradas › Cadastros Geral "no mesmo padrão do Cadastro do grupo". Depois o Washington esclareceu: o padrão é o de **Grupos de Vendas** (grupo › subgrupo), com **"VND - Computadores" como o grupo e os computadores como subgrupos**, nome em maiúsculas e ícones de equipamentos. Foi feito o mínimo desse padrão: **nome, ícone e situação** (Ativo/Inativo) por item, com um grupo "Computadores" criado sozinho. **Precisa do Washington/Rodrigo:** (1) o que é "computador" aqui (o computador do PDV/caixa, o do escritório, os dois?) e se deve se ligar aos PDVs e turnos do Caixa (PDV 1–4, 1M–4T) ou ao "Computador voltou" do controle do PDV; (2) campos a mais (local pelo cadastro de Área/Setor/Local, tipo, número de série, IP, responsável); (3) se o nome deve ser único e se há código/numeração; (4) quem pode ver e editar (o Acesso por Tela já mostra o cartão, desligado); (5) **ligação com o subgrupo de Grupos de Vendas (24/11/2026):** o subgrupo (ex.: "1M") ganhou **Computador** (um só, pelo id) e **Horário inicial/final**, só guardados; confirmar se um subgrupo pode ter **mais de um computador**, se o horário final menor que o inicial (passa da meia-noite) é permitido como foi feito, e se o Caixa (abertura de turno, PDV 1–4 × M/T) deve passar a usar essa ligação e esses horários. A coleção `computadores` ainda não vira tabela no servidor (a leitura do financeiro a ignora); se virar vínculo de verdade, precisa de projeção e **migration a autorizar**. | Washington / Rodrigo | cadastro mestre novo |

## P-46 — A nova Agenda (áudios do Rodrigo com o Zé, 23/11/2026)
Áudios de 23/11/2026 (transcrição e resumo guardados pelo Zé, fora do repositório). Revisão técnica do mesmo dia: `docs/REVISAO_AGENDA_2026-11-23.md`.
**Decidido (Zé, 23/11/2026, a partir do que o Rodrigo falou):**
1. **Base primeiro:** a Agenda sai do documento único `cicluz-agenda-v1` e vai para o servidor, um registro por compromisso, com a permissão conferida no servidor ("banco à parte" do áudio). Fecha G1, G4 e G5 da revisão e o DT-15. Migration e troca do formato salvo param para aprovação antes de aplicar.
2. **Grupo = lista:** cada uma das "Minhas listas" vira um grupo, como grupo de WhatsApp: tem membros, as tarefas e um chat do grupo. O chat de cada compromisso continua.
3. **Hora fora do expediente:** na primeira versão a Agenda **só registra e mostra** (relatório). Nada vai para a folha até o Rodrigo confirmar a regra de pagamento.
4. **Onde:** a Agenda é construída aqui no S2, isolada do resto, para poder ir depois para a plataforma CICLUZ (que o Rodrigo e o Marco vão estruturar).
5. **Menu:** Agenda fica com "Agenda" e "Configurações da Agenda". Agendamento de Pedidos e de Produção em Lançamentos (já feito em 7679093).
**Pedido, ainda não detalhado (entra depois da base):** ícone roxo de agendar em cada tela, com a tarefa levando à tela e fechando ao lançar; regras automáticas por tela ("pendente", "chegou colaborador"); Configurações da Agenda por pessoa (só no expediente ou também fora; deslogar após X segundos sem mexer); relatório de desempenho (no prazo, fora do prazo, não feitas, tempo de resposta); chat mais parecido com WhatsApp; perfil comportamental da tarefa × da pessoa (P-19, aguardando a lista de perfis).
**Andamento do item 1 (23/11/2026):** feito na branch `feat/agenda-servidor` (Entregas A e B do plano `docs/AGENDA_NO_SERVIDOR_PLANO.md`), ainda **não publicado**. SQL da 0007 aprovado pelo Zé em 23/11/2026, com: cópia concluída de uma repetição pode ser reaberta (como antes); na transferência, compromisso de lista que não existe vai para a primeira lista e lista com nome repetido ganha " (2)", ambos na pendência. Até a resposta de (a), vale a proposta do plano: membros escolhidos à mão pela dona (as listas que já existem começam com todas as contas ativas).
**Decidido em 24/11/2026 (Zé):** (1) as pessoas de teste da lista provisória (`u-jose` "José · Compras", `u-rodrigo` "Rodrigo · Gerência", `u-ana` "Ana · Estoque") são **apagadas em todo o sistema**: na Agenda ficam de fora na transferência (não há mais "de → para"); no Compras e na Produção saem das listas de escolha, num PR separado, e os pedidos antigos que as citam mostram "Pessoa de teste (removida)" (nada é apagado do pedido). (2) Quem aparece para ser escolhido como pessoa ou responsável: **todas as contas ativas** de Pessoas com Acesso; o que cada um pode fazer continua vindo do cargo de acesso. (3) Gestor dos compromissos sem criador: **o administrador** que faz a transferência (o Rodrigo, entrando com a conta de administrador dele; o e-mail não vai para o código).
**Andamento dos pedidos dos áudios (24/11/2026, branch `feat/agenda-servidor`, migration 0008, ainda não publicado):** feitos menu (Agenda + Configurações da Agenda), Configurações da Agenda por pessoa, aba Desempenho, chat do grupo e membros da lista, chat no jeito do WhatsApp, ícone roxo de agendar em toda tela com "Abrir a tela", pedido agendado do Compras e da Produção que vira tarefa do responsável e se conclui ao enviar o pedido. **Regras adotadas provisoriamente (confirmar com o Rodrigo; (4) e (6) CONFIRMADAS pelo Zé em 30/11/2026; (2) e (3) superadas pelas respostas da P-46 e da P-58):** (1) membros do grupo escolhidos à mão por quem criou a lista ou pelo administrador (resposta provisória de (a)); (2) só o pedido agendado de compra e de produção cria tarefa sozinho, na lista "Tarefas das telas", com gestor = dono dessa lista (o administrador) e responsável = o do pedido; "lançar produção" e "chegou colaborador" ainda não criam tarefa, porque falta dizer quem recebe (resposta parcial de (b)); (3) o expediente é definido nas Configurações da Agenda de cada pessoa, sem ligar ao cadastro do colaborador (contorna (d)); (4) sair por tempo parado vale para o sistema todo, com o tempo de cada pessoa (resposta provisória de (c)); é um relógio na tela, não expira a sessão no servidor; (5) hora fora do expediente = conclusão − fim do expediente (ou início − conclusão, antes do expediente); dia sem expediente fica registrado sem minutos; o desempenho soma o maior registro de cada dia; **só registro**, nada vai para a folha ((e) continua com o Rodrigo; atenção trabalhista apontada na revisão de segurança: registrar "hora extra" pode virar prova); (6) no desempenho, o prazo é o término do compromisso e, sem término, o fim do dia; a hora de início não é prazo; (7) em telas de até 340 px o ícone de agendar sai da barra de baixo (só cabem cinco botões de 24 px).
**Perguntas abertas:** ~~(a) a (e)~~ **RESPONDIDAS (24/11/2026, Zé; as regras provisórias acima ficam SUPERADAS nesses pontos)**; (f) um repositório ou dois para a CICLUZ continua com o Rodrigo e o Marco.
**Decidido em 24/11/2026 (Zé, a partir do que o Rodrigo falou nos áudios):**
1. **Lançar produção (b):** o pedido de produção cria a tarefa "lançar produção" para **todas as contas com a permissão `producao_lancar`**. Quem lançar o que foi produzido em cima do pedido conclui a tarefa para todos. Filtrar pelo setor do pedido fica para quando a conta estiver ligada ao colaborador (item 5).
2. **Colaborador novo (b):** "chegou um colaborador" = **colaborador novo começando**: a tarefa nasce **quando o Período de Teste é registrado** (Zé, 24/11/2026: é quando a pessoa começa a trabalhar na loja). Nasce a tarefa "Integração de <nome>" com três subtarefas — **Conferir documentos**, **Entregar uniforme**, **Treinamento/integração** — para **todas as contas com `pessoas_editar`**; quem concluir conclui para todos. O cadastro de colaboradores mora só no aparelho (P-11), então é a tela do Período de Teste que pede a tarefa ao servidor (referência `pessoas:integracao:<id do colaborador>`); ligação pelo ID do colaborador, nunca pelo nome.
3. **Grupo de uma lista (a):** a lista pode ser **ligada a uma área do Acesso por Tela** (Compras, Produção, Pessoas…): aí os membros são **todas as contas com alguma permissão dessa área**, e quem ganha ou perde a permissão entra ou sai do grupo sozinho. Lista **sem área** continua com membros escolhidos à mão por quem a criou ou pelo administrador.
4. **Sair por tempo parado (c):** vale para o **sistema todo**, padrão **15 minutos**, e o administrador pode mudar o tempo de cada pessoa. A sessão também é encerrada **no servidor** (não só um relógio na tela). **Contas de posto do caixa (PDV) não saem sozinhas** (Zé, 24/11/2026: caixa parado entre clientes não pode cair no login).
5. **Expediente (d):** a conta de acesso guarda **qual colaborador ela é (por ID)** — ~~o administrador liga nas **Configurações da Agenda** (o cadastro de colaboradores só existe no aparelho; ali fica junto do expediente)~~ **SUPERADO em 30/11/2026**: liga-se só em **Configurações › Pessoas com Acesso** (um caminho só; a Agenda só mostra). **Quem envia a escala** (o resultado de cada dia dos Horários/Escalas) para o servidor: o **administrador e quem gerencia pessoas** (`pessoas_editar`) — **CONFIRMADO pelo Zé em 30/11/2026** ("pode ficar assim"). Dos **Horários/Escalas** vai para o servidor **só o resultado de cada dia** (trabalha ou folga e o horário; tabela `expedientes_colaboradores`), calculado no aparelho pela própria tela de Horários/Escalas (fonte única) — o documento `cicluz-jornadas-v1` **não** vai inteiro, porque guarda anotações livres por dia (motivo de falta, atestado). O expediente e a hora fora do expediente são calculados no servidor. O Cadastro completo continua só no aparelho (P-11 segue aberta para ele). Pessoa sem colaborador ligado ou sem horário usa o expediente das Configurações da Agenda.
6. **Hora fora do expediente (e):** a Agenda **calcula do jeito do áudio** — hora em que concluiu a tarefa − fim do expediente do dia — e mostra no Desempenho, por pessoa e por mês, como "hora de acesso fora do expediente". **Nada vai para a folha** e nada é pago até o Rodrigo decidir se paga e como (hora comum ou extra). Regra de dinheiro: continua pendente com o Rodrigo.
7. ~~**Perfil comportamental:** continua **em espera** (P-19) até o Rodrigo mandar a lista de perfis.~~ **FEITO em 30/11/2026** → ver P-67.
8. **Enter (visual):** na linha "Novo compromisso" e na subtarefa, Enter cria o item e abre o próximo — exceção registrada no `DESIGN_SYSTEM.md`. | Zé/Rodrigo/Marco | (a)–(e) respondidas em 24/11/2026; (f) aberta; hora fora do expediente na folha aberta com o Rodrigo |

## P-47 — Lançamentos de Saídas: completar o formulário do CICLUZ com o do principal (24/11/2026)
Washington pediu para mapear o "+ NOVO → Saídas" do principal (Despesa, Mercadoria, Retirada) e criar o que falta em Saídas › Lançamentos. O mapa e o quadro de diferenças estão em `16_MAPA_LANCAMENTOS_PRINCIPAL.md`. **Nada foi construído.** **Decidido pelo Washington (24/11/2026): sem modal; uma tela de formulário para cada categoria (Despesas, Mercadorias, Retiradas).** **Precisa do Washington/Rodrigo:** (a) a **Retirada** segue o principal (sem pagamento, vencimento, documento fiscal e fotos) ou fica como está no CICLUZ; (b) **Sócios e Gestores** (D1): criar o cadastro agora ou depois; (c) o credor **Colaborador** da Despesa liga ao DP pelo id; (d) **conta**: vínculo usuário × conta (D8), conta travada do caixa aberto (R-121) e a ligação com **VND - Computadores** (as contas de PDV do principal se chamam "Conta TNP-PC-CXPDV-n", como os computadores; ver P-45); (e) **fotos e leitura por IA da nota**: onde guardar o arquivo e se a IA entra; (f) usar **RET - Patrimônios** como origem do item da Despesa discriminada (R-135); (g) **campos novos no banco** (credor, anexos, item vinculado): **migration a autorizar**. | Washington / Rodrigo | mapa pronto, construção parada nas decisões |

**Atualização do P-47 (15/12/2026, Marco, sobre a fala do Rodrigo de 15/12 — "Aproveitar o lançamento de despesas já existente"):** itens **(c)** e **(g)** resolvidos **só para o credor Colaborador da Despesa**. A migration **0088** (aprovada pelo Marco em 15/12/2026) acrescenta credor_tipo, credor_id e credor_nome em lancamentos (os três juntos ou nenhum; só colaborador e só na Despesa). A API confere que o id é um colaborador da mesma empresa (candidato, ativo ou desligado; cancelado não vira credor novo) e grava o nome do cadastro; sem o campo na edição o credor fica, 
ull tira. A lista filtra por credorTipo + credorId. É o que a **DES - Despesas Colaboradores** mostra. **Continuam só de tela:** credor Fornecedor (dado pessoal de fornecedor), Sócio ou Gestor (cadastro inexistente), fotos e leitura por IA. **Hora extra** entra como despesa com o valor digitado: o sistema não calcula hora extra (10.7 segue em aberto). **Quem vê (decisão do Marco, 15/12/2026):** só quem tem acesso ao DP (administrador, `pessoas_visualizar` ou `pessoas_editar`, a mesma regra de `dp/colaboradores.service.ts`) vê de quem é cada despesa, filtra por colaborador e liga a despesa a alguém; os outros (ex.: cargo Caixa, que tem `lancamentos_visualizar`) recebem `credorTipo` sem id nem nome, ligar volta 403 `CREDOR_SO_DP` e a edição deles não apaga o credor gravado.

## P-48 — CNT - Transferências: gravar a transferência (25/11/2026)
Washington pediu a tela "Nova Transferência" igual à do principal; ela existe em `dist/transferencias/transferencias.js` (ver DESIGN_SYSTEM.md), mas **não grava**: o CICLUZ não tem servidor de transferências. **Perguntas, antes de qualquer migration:** (a) onde guardar (tabela nova no banco, como os Lançamentos de Saídas)? (b) quais contas podem ser origem e destino de cada usuário (no principal: contas vinculadas ao usuário e PDV com caixa aberto)? (c) o saldo da conta de origem existe no CICLUZ? (d) quem confirma o recebimento do destinatário e como? (e) Transferência sem lacre: quem pode usar (no principal, só quem tem permissão, R-238)? (f) lacres de retorno e sangria entram? Nenhuma migration foi criada.

## P-49 — VND - Horário de Funcionamento: qual horário vale quando dois batem no mesmo dia (25/11/2026)
O Rodrigo pediu o cadastro **VND - Horário de Funcionamento** (Entradas › Cadastros Geral): vários horários com nome (ex.: "Segunda a sexta", "Sábado", "Feriado"), cada um com os dias em que vale (segunda a domingo e/ou feriado) e a hora de abrir e de fechar (`dist/compras/horario-funcionamento.js`, dados só no aparelho, chave `cicluz-horarios-funcionamento-v1`). **Falta decidir (não inventei):** (1) quando um feriado cai numa segunda, vale o horário "Feriado" ou o da segunda? (2) dois horários ativos podem marcar o mesmo dia (hoje o cadastro deixa)? (3) quem usa esses horários (Vendas, Agenda, Caixa)? (4) mandar para o servidor (migration) ou ficar só no aparelho?

**Atualização 26/11/2026:** o horário passou a ter identificador (sigla ou ícone) e várias **faixas** de dias e horas (chave `cicluz-horarios-funcionamento-v2`, a v1 é convertida e guardada). **Decidido pelo Rodrigo:** dentro do MESMO horário, o mesmo dia pode estar em duas faixas desde que as horas não se cruzem (fechar no almoço). Continuam em aberto as perguntas (1) a (4) acima, agora entre horários diferentes.

## P-50 — Custo das máquinas: o que o sistema faz com esses custos (25/11/2026)
O Rodrigo pediu a etapa **Custo das máquinas** no cadastro da operadora (`dist/financeiro/operadoras-etapas.js`). Hoje é **só cadastro** (dentro da operadora, só neste aparelho, `operadoras[].custosMaquina`): tipo (aluguel, mensalidade, adesão, instalação, manutenção, inatividade, seguro, multa, bobinas, outro), quem paga (por máquina — todas ou só algumas — ou a operadora toda), valor fixo em R$ ou % do faturamento, periodicidade (mês, ano, dia, única, por transação), faixa de faturamento (da máquina ou total da operadora, de/até, medido no mês ou no ano) e vigência. **Nenhum relatório ou cálculo usa esses custos ainda.** Falta decidir: (1) o faturamento da faixa vem de onde (vendas por operadora no mês)? (2) como o custo entra no DRE/resultado (o Grupo de Despesa já é obrigatório em cada custo, decisão de 25/11/2026)? (3) quando mais de uma faixa vale, soma ou vale só a que bate? (4) "por transação" e "% do faturamento" abatem do repasse da operadora ou saem à parte? (5) vai para o servidor (migration)?
Washington pediu a tela "Nova Transferência" (refeita em 25/11/2026 pelo esboço dele: Valor, Data, Origem, Destino, Múltiplo destino e Transferência com lacre com "+", até 4 linhas — **retornos sem limite desde 28/11/2026, Rodrigo**); ela existe em `dist/transferencias/transferencias.js` (ver DESIGN_SYSTEM.md), mas **não grava**: o CICLUZ não tem servidor de transferências. **Perguntas, antes de qualquer migration:** (a) onde guardar (tabela nova no banco, como os Lançamentos de Saídas)? (b) quais contas podem ser origem e destino de cada usuário (no principal: contas vinculadas ao usuário e PDV com caixa aberto)? (c) o saldo da conta de origem existe no CICLUZ? (d) quem confirma o recebimento do destinatário e como? (e) Transferência sem lacre: quem pode usar (no principal, só quem tem permissão, R-238)? (f) lacres de retorno e sangria entram? (g) o limite de 4 transferências com lacre (do esboço) é regra de verdade? e o que cada transferência com lacre carrega além do número do lacre (valor próprio? conta de destino própria?) (h) a calculadora separa Notas e Moedas só na tela: na gravação, guardar as duas somas (como o principal: dinheiro físico e moedas) ou só o total? Nenhuma migration foi criada.

## P-51 — Nova Transferência: o que são o tempo de retorno e o tempo de aceite (25/11/2026)
O Rodrigo pediu, nas Opções da tela, **Tempo de retorno** e **Tempo de aceite** da transferência (Sim/Não e, com Sim, uma hora). Hoje a tela só **coleta** o valor (campo de hora hh:mm) e confere; não grava (P-48). **Falta decidir:** (1) a hora é uma **duração** (ex.: 02:00 = em até 2 horas) ou um **horário do dia**? (2) o que acontece quando o tempo de retorno ou de aceite passa (alerta, devolve, bloqueia)? (3) quem aceita e quem recebe o retorno? (4) o anexo de áudio, vídeo e imagem tem limite de tamanho e fica onde (mesma regra de documentos, IndexedDB, ou servidor)?

**Atualização do P-51 (26/11/2026, Rodrigo):** o tempo de aceite passou a ser **em dias, em horas ou em dias e horas** ("Contar em"): dias é um inteiro de 1 a 365 (com − e +), horas é hh:mm, e "dias e horas" junta os dois (ex.: 1 dia e 04:30). A tela só coleta e confere; **continua em aberto** se o prazo conta de quando a transferência é criada ou de um horário fixo, se vale 24 h corridas ou dias úteis e o que acontece ao vencer (decisão do Rodrigo; nada disso está implementado).

**Atualização do P-51 (25/11/2026):** o **tempo de retorno saiu** da tela por pedido do Rodrigo; ficou só o **tempo de aceite** (Sim/Não e uma hora hh:mm). O que antes era "Transferência com lacre" (2ª, 3ª e final) virou o bloco **Transferência de retorno** (Retorno 1 a 4, cada um Com lacre ou Sem lacre), e a transferência normal também pode ser Com ou Sem lacre. **Falta decidir:** (1) o tempo de aceite é duração ou horário do dia? (2) quando um retorno é Sem lacre, o que o identifica? (3) o retorno é uma nova transferência no sentido contrário (origem e destino trocados, mesmo valor) ou um valor próprio? Hoje a tela só coleta e confere (P-48).

## P-52 — Caixa: como o PDV, o turno e as vendas se ligam ao CREARE (26/11/2026)
**Decidido (Washington, 26/11/2026):** a tela mostra o **nome da máquina** (`dispositivo.DESCRICAO`, ex.: TNP-PC-CXPDV-1), lido do cadastro VND - Computadores; a **maquininha** vem do cadastro das operadoras e é **escolhida pelo operador na abertura**; a mesma máquina serve aos dois turnos do PDV e o fechamento da tarde usa "acumulado − manhã" (desenho a confirmar, item 6).

**Confirmado pelo CREARE (levantamento somente leitura, 26/11/2026 ~13:00, banco gerente, MySQL 5.7.27):**
1. **O caixa é por usuário.** `usuario.STATUS_CAIXA_USUARIO` e `DTHR_ABERTURA_CAIXA` batem 100% com `fechamento_caixa` STATUS A (no máximo uma linha A por usuário). Os 8 usuários "VND CAIXA PDV - nM/nT" (IDs 1000014 a 1000021) são o turno. Em 5 dias ninguém vendeu sem caixa aberto; a 1ª venda sai de 0 a 16 min depois da abertura (exceto o 4M, item 5).
2. **O PDV físico é `dispositivo`, mas o ID muda.** Hoje: CXPDV-1 = 1000021, CXPDV-2 = 1000031, CXPDV-3 = 1000034, CXPDV-4 = 1000025. O CXPDV-3 tem **dois IDs com ATIVO='S'** (1000026 parado desde 22/05/2026): o CREARE não desativa o ID antigo, então o ATIVO não escolhe o ID; vale o que vendeu por último.
3. **Pagamento de cada venda:** tabela `formapgto_venda_balcao`. **Σ VALOR_LIQUIDO = total da venda**; **VALOR_FORMA inclui o troco** (1M hoje: dinheiro 1.704,14 entregue contra 903,27 líquido). O valor esperado em dinheiro é o LÍQUIDO, nunca o VALOR_FORMA.
4. **Livro `caixa`:** só recebe as formas com `forma_pagamento.LANCAMENTO_CAIXA='S'` (**dinheiro e voucher**), uma linha por pagamento, ligada à venda por ORIGEM `VENDABALCAO_<venda>_<pagamento>`; bateu 100%. Débito, crédito, Pix e Clientes não entram no livro.
5. **Sem TEF:** NSU, autorização, bandeira e tipo TEF vazios em 100% dos pagamentos de 7 dias; só `ID_ADMINISTRADORA` vem preenchido. A conciliação com a maquininha não pode ser por NSU: terá de ser por valor + hora + PDV. **O banco não guarda qual maquininha está em qual PDV**; por isso a escolha na abertura do S2 é a única fonte.
6. **Sangria no CREARE** tem ORIGEM fixa `SANGRIA_` (sem número): não dá para ligar uma sangria do CREARE a uma do S2 por id, só por usuário + valor + hora.
7. **MySQL** escuta em toda a rede (bind `*`, porta 3306), mas a conta do robô atual só vale em `localhost`; existe outra conta **somente leitura** em `gerente`. O firewall não foi verificado. A conta usada no levantamento é de administrador (todos os privilégios): **o robô nunca deve usá-la**.
8. `HOST_API_PRALIS` = a palavra "homologacao" (não é URL). Não mexer; só registrar que o CREARE já tem um campo de integração com o Pralis.

**Em aberto (perguntar ao Rodrigo antes de gravar qualquer coisa):**
1. **Chave do turno:** usuário do CREARE (recomendado: é o que o CREARE faz) com o computador só como alerta? Vendas fora do posto (≈1% em 30 dias) ficam com quem vendeu?
2. **Troca de computador:** vínculo do PDV com vigência por `ID_DISPOSITIVO`, sugerido pelo nome `TNP-PC-CXPDV-n` e **confirmado por uma pessoa** (regra para escolher o ID: o que vendeu por último, não o ATIVO).
3. **Voucher conta no dinheiro do caixa?** No CREARE o voucher entra no livro do caixa (LANCAMENTO_CAIXA='S'); no S2 ele é uma das 4 formas da maquininha. O esperado em dinheiro inclui voucher ou não? (fórmula de dinheiro.)
4. **O 4M** abre todo dia (06:15 a 07:00), recebe suprimento alto (até 1.167,50), vende de 0 a 8 por dia, só no CXPDV-4, e a 1ª venda sai de 1 a 5 h depois de abrir; nos dias 17 e 19/11 abriu e fechou sem venda. O que é esse turno? Isso muda o "início das vendas" (R-224) e a conferência?
5. **Fechamento 3293 (2M):** STATUS A com COMPETENCIA_FINAL 08:25:13 e saldo 637,96 "congelado" (= suprimento + entrada), e o 2M seguiu vendendo. É fechamento parcial? Regra do robô: **não confiar em COMPETENCIA_FINAL nem SALDO_FINAL enquanto STATUS = A**; usar STATUS e `usuario.STATUS_CAIXA_USUARIO`.
6. **Sangrias de −950,00 do 2M às 12:12:11 e 12:12:34:** duplicadas ou duas reais? (O banco não separa.)
7. **Abertura do S2 × abertura do CREARE:** o CREARE abre o caixa sozinho ao operador entrar (06:10); a abertura do S2 confere o malote. A hora oficial é a do S2 (R-224 permite recuar até 60 min) ou a do CREARE (`DTHR_ABERTURA_CAIXA`)?
8. **Fechamento da tarde "acumulado − manhã":** o comprovante da tarde traz o acumulado do dia? A tarde já vem com a máquina da manhã? E se a manhã não fechou ou usou outra máquina? (fórmula de dinheiro; nada foi alterado.)
9. **Onde o robô roda:** no PC do CREARE (DESKTOP-2SJ5JIJ), enviando para o S2 por HTTPS (sai de dentro, sem abrir o MySQL), ou em outro lugar com a conta somente leitura? Depende do P-13 (onde a API do S2 roda).

**Contrato proposto para o robô (somente leitura, por cursor de ID, nunca por data: `DTHR_VENDABALCAO` não tem índice):** (a) `dispositivo` dos PDVs (ID, DESCRICAO, IP, último uso); (b) `usuario` dos 8 postos + STATUS_CAIXA_USUARIO e DTHR_ABERTURA_CAIXA; (c) vendas por usuário e período com totais por forma (Σ VALOR_LIQUIDO) e quantidade; (d) sangrias do livro por usuário. Sem NSU, sem HARDWARE_KEY, sem token, sem nome de pessoa.

## P-53 — Agenda: áudio do Rodrigo de 25/11/2026 (ações programadas por tela, edição do compromisso, perfis)
Transcrição e resumo no cofre do Obsidian (`C:\projetos\PRALIS\46 - Áudio Rodrigo 25-11 - Agenda (ações por tela, edição e perfis).md`), fora do repositório.
**Decidido (Zé, 26/11/2026):**
1. **Design:** a **Agenda inteira** passa ao padrão consolidado "Vidro / linha por linha" da Nova Transferência (`DESIGN_SYSTEM.md`, seção "PADRÃO CONSOLIDADO"), **sem mudar as cores** (roxo da Agenda). A janela do compromisso segue a referência do áudio (Lembretes do iPhone / Mobills iOS): fundo cinza, grupos com quadros brancos, nome à esquerda e valor à direita, data e hora em painel que expande, menos rolagem; a **subtarefa abre por dentro** (não tudo na mesma janela); o **chat do compromisso** abre como WhatsApp, com o nome do compromisso no topo, e aceita **áudio e foto**. Sem etapas (o Rodrigo: "aqui o compromisso eu não penso em bloco").
2. **Ações programadas por tela:** peça **genérica**, para qualquer coisa que possa gerar uma tarefa (os exemplos do áudio — excluir/avaliar produtos, conferir transferência, exame periódico — são só exemplos). É o compromisso **recorrente ligado à tela** que já existe, criado pelo ícone roxo de agendar, que **continua na barra de baixo**.
3. **Em quais telas o ícone aparece:** o **administrador decide** nas Configurações da Agenda (lista das telas do menu com Sim/Não). Começa **ligado em todas, menos nos formulários de lançamento** (ex.: Nova Transferência, Abertura de Caixa).
4. **Aviso na tela:** ao abrir uma tela com ação programada para a pessoa hoje, aparece uma faixa "Hoje: <tarefa>" com o botão **Feito**, que conclui a tarefa na Agenda (e conta no Desempenho). Telas que sabem conferir sozinhas (pedido de compra, pedido de produção, lançar produção) continuam concluindo sozinhas. **Conclusão automática (Zé, 26/11/2026):** "se a pessoa apenas entrar na tela e excluir os produtos, o sistema tem que entender que a tarefa foi feita". Cada tela declara as **ações que sabe contar** (ex.: Produtos: excluir, substituir, avaliar produto); a tarefa programada guarda **ação + quantidade** ("excluir 5 produtos, uma vez por mês"); cada vez que a ação é feita na tela, conta; ao chegar na quantidade dentro do período, a tarefa **conclui sozinha**. O "Feito" fica para tarefa sem ação contável. Primeira tela ligada: Produtos; as outras entram uma a uma.
5. **Perfis comportamentais** — Criatividade, Comunicação, Conexão, Influência, Planejamento, Execução: ficam **por último**, quando o Rodrigo mandar os símbolos, as cores e as características (P-19 continua em espera).
**Feito (26/11/2026, branch `feat/agenda-audio-25-11`, migration 0012):** itens 1 a 4 — Agenda no padrão linha por linha; ação programada (ação + quantidade, conclui sozinha; tela de Produtos conta excluir/cadastrar/alterar); aviso "Hoje nesta tela" com Feito; telas do ícone escolhidas pelo administrador (padrão: desligado em VND - Vendas, CNT - Transferências, DES - Despesas, MER - Mercadorias e RET - Retiradas); foto e áudio no chat do compromisso. **Regras adotadas — CONFIRMADAS pelo Zé em 30/11/2026:** a ação conta para quem pode concluir a tarefa (responsável ou gestor), só a partir do dia da tarefa/repetição; "excluir produto" no S2 é inativar (o histórico fica). **Falta:** ~~ligar as ações das outras telas (uma a uma, conforme pedirem)~~ **feito em 26/11/2026, ver abaixo**; os perfis (item 5).

**Ações em todas as telas (Zé, 26/11/2026: "liga as ações das outras telas também"; escolheu "nossas + geral"):**
- **Toda tela do menu** oferece a ação geral **"Salvar algo nesta tela"** (`tela:salvar`), sem mexer no código das telas dos outros. Conta quando a pessoa **toca na tela depois de abri-la** e, em até 3 s, algo é salvo (dado de negócio editado no aparelho ou escrita no servidor; o que é salvo junto, em 1,5 s, conta uma vez). Só abrir a tela, ou o que ela grava sozinha, não conta. Só vale para a tarefa ligada **àquela** tela.
- **Compras e Produção** contam também atos com nome, só quando o ato dá certo: Agenda de Pedidos (salvar agendamento), Pedido de Compra (enviar), Cotação (aceitar oferta, pedido urgente, encerrar cotação pela pessoa), Pedidos a Receber (receber), Contagem de Estoque (concluir contagem, aprovar, salvar agendamento), Catálogo e Preço-Base (preço-base, ligar fornecedor a produto), Agenda de Produção (salvar agendamento), Pedidos de Produção (enviar, pedido extra, aprovar reposição), Mapa (concluir etapa), Abastecimento (abastecer, conferir a chegada na loja), Ficha Técnica (salvar), Produtos da Produção (salvar), Parâmetros de Custo (salvar); Produtos continua com excluir/cadastrar/alterar.
- Telas dos outros que quiserem atos com nome: o serviço da tela chama `CicluzAgendaRotina.contarSe(ação, resultado)` e a ação entra em `ACOES_POR_TELA` (`dist/agenda/rotina.js`).
| Zé | 1–4 feitos; 5 aguardando o arquivo do Rodrigo |

## P-54 — Patrimônio: Cadastro Simples com chave para o Completo (27/11/2026, Washington)
**Decidido (Washington, 27/11/2026):** o cadastro de **RET - Patrimônios** abre como **Cadastro Simples** (Nome simplificado, Tipo, Grupo de patrimônio, Marca, Modelo, Nº de série, **Nº do patrimônio**) com a chave **"Abrir o cadastro completo?"** logo abaixo. Desligada: só esses campos, sem trilha de etapas, e o **Salvar** já vale. Ligada: abre o resto da etapa 1 e as **etapas 2 a 6 (o cadastro em seis etapas fica como está)**. Vale também para o link de cadastro externo (P-30) e para o "+ Cadastrar Utensílio" (a categoria UTS continua fixa, mesmo no Simples).
- **Obrigatório:** no Simples só o **Nome**; a **Categoria** passa a ser pedida no Completo (decisão do Washington: "só no Completo; no Simples fica opcional"). Bem salvo sem categoria não aparece nas escolhas de utensílio nem nos filtros por categoria até alguém escolher uma.
- **Tipo do bem** (Notebook, Computador, Celular…): campo **novo**, que **só escolhe** entre os tipos cadastrados na tela nova **RET - Tipos de Patrimônio** (Saídas · Retiradas → Cadastros Geral; Washington, 27/11/2026, que **superou o `+ Cadastrar novo tipo` dentro do campo**). Na tela: Novo Tipo, editar (nome e situação Ativo/Inativo) e excluir; **tipo em uso por algum patrimônio não se apaga, só se inativa** (some das escolhas novas e continua no bem que já o tinha, marcado "(inativo)"); nome obrigatório, até 60 letras, sem repetir (maiúscula e acento não contam). O bem guarda só o **id** do tipo (`tipoId`, opcional); a lista mora na coleção nova `tipos` de `cicluz-patrimonio-v1` (`[{ id, nome, ativo }]`), que nasce com Notebook, Computador e Celular na primeira abertura (marcador `tiposIniciais`). Documento antigo abre igual (coleção vazia, sem migração). **Pendente:** reordenar os tipos (hoje saem em ordem alfabética); o Tipo ainda não aparece na lista de bens.
- **Chave ligada ao reabrir:** não há campo novo para isso; abre ligada quando o bem já tem dado do Completo (categoria, nome técnico, descrição, valor, local, imagem, documento ou peça); o nº de patrimônio é do Simples e não liga a chave.
- **Antes:** a Categoria era obrigatória no primeiro campo e um bem novo só salvava na última etapa (decisão do Rodrigo de 17/11/2026, superada neste ponto).

## P-55 — Horários Empresa: o que o quadro de horários ainda não decide (27/11/2026, Washington)
**Feito (pedido do Washington, com esboço):** em **Configurações → Empresa → Horários Empresa**, um quadro de **dias** (Segunda a Domingo e Feriado: S T Q Q S S D F) × **turnos** (M = Manhã, T = Tarde e Funcionamento), cada célula com a hora de **abrir** e a de **fechar**; o esboço também mostra o horário de segunda **copiado** para terça a sábado (no sistema: grupo "Copiar para outros dias") e domingo e feriado com horário próprio. Dados em `cicluz-compras-v1.horariosEmpresa` (coleção nova e opcional, sem migração). Regras gravadas: a faixa tem as duas horas ou nenhuma; as duas iguais não valem; fechar antes de abrir = fecha no dia seguinte.
**Pendente (perguntar ao Rodrigo antes de codar):**
1. **Funcionamento é digitado ou calculado?** Hoje é digitado, como no esboço (segunda a sábado 6:00 às 22:00; domingo e feriado 6:00 às 19:00). Poderia ser "abre na manhã, fecha na tarde". O sistema **não** confere se Manhã e Tarde cabem no Funcionamento.
2. **Um quadro por empresa?** Existe mais de uma empresa em Dados da Empresa (Matriz e outras). Hoje há **um só quadro** para a empresa.
3. **Quem lê esses horários?** Nenhuma tela usa o quadro ainda (nem o Caixa, nem a Agenda, nem o Ponto). Só cadastro.
4. **Sábado e feriado que cai em dia de semana:** qual horário vale quando dois batem (mesma dúvida do P-49).

## P-56 — Dois cadastros de horário da empresa: Horários Empresa e VND - Horário de Funcionamento (27/11/2026)
O **VND - Horário de Funcionamento** (Entradas › Vendas › Cadastros Geral, 25/11/2026) guarda horários **com nome**, cada um com os dias em que vale e a hora de abrir e de fechar (`cicluz-horarios-funcionamento-v1`). O novo **Horários Empresa** guarda o horário **por dia e por turno**. Os dois dizem "a que horas a empresa abre e fecha": é o mesmo ato em dois caminhos (regra 1 do CLAUDE.md). **Nada foi removido nem migrado**, porque mexer em dados salvos e escolher qual dos dois fica é decisão do Washington e do Rodrigo; hoje nenhuma outra tela lê nenhum dos dois. Opções: (a) ficar só com Horários Empresa e migrar os horários com nome (migração, pede aprovação); (b) manter os dois, cada um com um papel dito por escrito (ex.: o nomeado vale para vendas e o quadro, para a empresa); (c) tirar o novo. Recomendação: (a), depois de responder o P-55.

## P-57 — Área ConPlus: laboratório da troca por arquivo com o DP (27/11/2026, Marco)
**Atualização 03/12/2026 (Marco: "programar na nova linguagem igual o DP, dentro do S2, já testando e funcionando"):** a área foi
reescrita em React + TS, aberta dentro da moldura do S2 (Saídas › API › DES - API Dados Contábeis TNP / Contabilidade Conplus), com regras em
`servidor/shared/src/conplus/`, API `/api/conplus/*`, migration 0034 (`conplus_codigos`, `conplus_contratos`, `conplus_eventos`,
`conplus_eventos_seq`) e permissão `conplus_operar`. `dist/conplus/`, `tests/conplus-dominio.cjs` e a chave `cicluz-conplus-v1` foram
**removidos** (dados do laboratório não migrados). Os modelos A–D continuam saindo idênticos, byte a byte (teste em
`servidor/tests/unidade/conplus-regras.test.ts`). Os de-para em texto do laboratório deram lugar às **planilhas de códigos da própria
ConPlus** importadas por empresa. O que vale abaixo de "Feito (laboratório)" é histórico.
**Resposta da ConPlus (e-mail de 03/12/2026, com as planilhas de códigos e de colaboradores) — aplicada no código:**
- Entrega: o arquivo vai **por e-mail para a analista**, com no mínimo **24 h** antes da contratação. A importação manual no Questor
  **não confere** os campos; por isso o S2 confere tudo antes de gerar.
- Registro E: coluna 2 = **código da empresa no Questor** (TNP 257, Lisboa 33, Burpiz 208, Instituto 426, homologação 8999), não o
  CNPJ; coluna 3 = período da planilha **Períodos de cálculo**. Cada empresa tem **só a matriz**.
- Modelo A–D sem mudança. **Deixaram de ser obrigatórios:** A12 e B3. **Passaram a ser obrigatórios:** B30 (TMPRESID), B75, E7 e E8.
  Códigos: A19 aceita também 3 e 4; B67 = 05; A11 até 26; A10 com a lista do eSocial.
- **Adiantamento:** Instituto (CNPJ 56.941.765/0001-80) usa RECEBEADTO = 3; as outras empresas usam PERCADTO 40,00, e o RECEBEADTO
  fica **pendente com o DP** (a tela mostra como pendência, não inventa).
- "Func:" do relatório da folha = **CODIGOFUNCCONTR** (confirma o item 3 abaixo).
- A planilha de colaboradores tem de ficar com **acesso restrito**: no S2 ela vai para o servidor com nome e CPF cifrados e só admin ou
  `conplus_operar` vê; a planilha original não entra no repositório.
- **Ainda pendente com a ConPlus:** o código de "União estável" (Concubinato 5 ou Outros 6).
**Contexto:** Marco decidiu em 27/11/2026 não pagar a API da ConPlus; a troca com o DP (Questor) passa a ser por arquivo no layout `.nli` (registrado como **P-59**, abaixo).
**Feito (laboratório isolado):** Saídas · Despesas › API › **DES - ConPlus Arquivo (Laboratório)** (`dist/conplus/`). Gera o .txt de admissão (A 21, B 85, C 67, D 31 colunas; uma pessoa por arquivo; C e D só com dado) e o de eventos (E 13 colunas), em Windows-1252, `;`, sem cabeçalho, CR+LF; confere como a API (contagem de colunas, data dd/mm/aaaa, decimal com vírgula, CPF com pontuação, obrigatórios, nenhum negativo, TIPOJORNADA ≠ 0, banco/agência no pagamento em conta, linha C/D vazia, D com o CPF e a admissão do A), com o erro na linha e na coluna; lê um .txt coluna a coluna; guarda o de-para e o vínculo CPF ↔ contrato. **Aceite:** o arquivo gerado a partir do modelo da doc sai idêntico, byte a byte, ao modelo testado pela ConPlus em 24/11/2026 (teste em `tests/conplus-dominio.cjs` e conferido no navegador).
**Decidido aqui (técnico, reversível):**
- Coluna que a doc não nomeia fica "Coluna N" (marcada "a confirmar no .nli"), com o valor do modelo como dica; o tipo dela vem do formato do valor no modelo (data, decimal, CPF) ou é texto livre. Nada foi inventado.
- A linha E sai com o `;` a mais no fim, igual ao exemplo da doc (a API aceita). As linhas A–D saem como o modelo.
- O SEQ é um contador por (CNPJ, período, contrato) que só cresce: apagar um lançamento não devolve o número (ele pode já ter ido para a ConPlus).
- O retorno **não** ganhou um segundo importador: o CSV dos relatórios segue nas telas DES - Folha de Pagamento… (`folhas-csv.js`); a área mostra o resumo e o atalho. A ligação ao cadastro passou a usar o vínculo pelo contrato quando a linha não traz CPF.
- Os códigos de-para guardam o valor do S2 como **texto** (o laboratório não está ligado ao cadastro). Ao ligar, trocar por **ID** (regra 4 do CLAUDE.md).
**Pendente:**
1. ~~Os `.nli`, nomes e obrigatórios do dependente~~ — **resolvido em 27/11/2026**: a ConPlus mandou o WorkDrive "API nWeb" (e-mail com os .nli, os exemplos e os manuais). Os nomes de todas as colunas A–E estão em `dist/conplus/campos-nli.js`; nenhuma coluna ficou "a confirmar"; os obrigatórios do dependente (SEXO 10, ESTADOCIVIL 11, GRAUINSTR 12, FORMACONTROLEIR 18, NACIONALIDADE 23, FUMANTE 30, CONSOMEALCOOL 31) foram localizados. Os .nli **não** dizem o que é obrigatório: os outros obrigatórios dependem do "Manual – Importação de Admissão no Questor" (PDF, ainda não lido).
2. ~~CR+LF na última linha e o `;` a mais da linha E~~ — **resolvido em 27/11/2026**: os exemplos reais do WorkDrive (`Admissao 8999 - teste ficticio.txt` e `Eventos 8999 - teste ficticio.txt`) saem **idênticos, byte a byte**, ao que a área gera, com CR+LF na última linha e o `;` no fim da linha E (teste em `tests/conplus-dominio.cjs`).
2a. **Eventos por planilha (e-mail da ConPlus de 27/11/2026):** por enquanto os eventos variáveis serão importados no Zen por **CSV** (colunas H = horas, R = referência, V = valor), não pelo registro E; o evento tem de bater no código e na unidade configurada para a empresa. A tabela de eventos de TNP (14), Lisboa (15) e Burpiz (9) veio no WorkDrive e está em `dist/conplus/eventos-conplus.js`; a aba Eventos sugere os eventos da empresa escolhida e avisa (sem bloquear) quando a unidade não bate. **Falta:** o modelo do CSV (anexo do e-mail, ainda não recebido aqui) para gerar a planilha; e confirmar a leitura do S2 de que, no registro E, H e R vão na referência (coluna 7) e V no valor (coluna 8).
3. Confirmar, com um CSV real da ConPlus, que o "Func" do relatório é o CODIGOFUNCCONTR (a ligação pelo contrato parte disso).
4. ~~Onde a área mora no menu~~ — **decidido (Marco, 27/11/2026): fica em Saídas › API**, onde já está (Saídas · Despesas › API). A leitura do cadastro para a admissão foi feita (item 4d). Continua pendente: **como a área grava no Cadastro de pessoas** (P-11: o cadastro completo fica só no aparelho; faltam admissão gravada, salário por pessoa, CTPS, banco, código do município, empresa/filial e código do contrato).
4a. **Colaboradores ativos da ConPlus (Marco, 27/11/2026: "uma tela só para cadastrar lá, para tratar os dados depois"):** aba **Colaboradores** na área ConPlus. Importa o CSV da consulta de contratos do Questor Zen (`nFpaDCFuncContrato`: contrato, nome, CPF, PIS, admissão, demissão e tipo de contrato; **sem dados bancários nem e-mail**) para `cicluz-conplus-v1.colaboradores`, **só neste aparelho** (mesma regra do Cadastro completo, P-11). **Não grava no cadastro de pessoas**: cada linha só mostra se o CPF já existe lá (já no cadastro / fora / CPF repetido). Reimportar não duplica (chave CNPJ + empresa + contrato); contrato que não veio não é apagado. Ao importar, os vínculos CPF ↔ contrato que faltam entram juntos. **Pendente:** como cada colaborador desta lista vira pessoa do cadastro (ativar sem passar pela trava de cargo e permissão? com qual cargo do S2?), e Lisboa e Burpiz (outro login do Zen).
4b. **Alerta LGPD para a ConPlus (27/11/2026):** no Zen, qualquer usuário logado consegue ler pelas lupas do formulário as filiais (893), organogramas (1.638), locais contábeis (5.363), contratos (3.793 de 607 empresas) e pessoas (5.000+, com nome, CPF e PIS) de **todos os clientes da ConPlus**. Nada disso foi guardado (só a empresa 257). Levar à ConPlus.
4c. **Regras oficiais do S1 trazidas (27/11/2026, Marco: "trazer para o S2", tudo na área ConPlus em Saídas › API):** `dist/conplus/regras-questor.js` é gerado de `shared/src/conplus/questor-admissao-layout.ts` do Sistema Pralis principal (tabela de campos da documentação do Questor + .nli): por campo, obrigatório na documentação, tipo, tamanho máximo e valores aceitos. Ligado pelo **nome** do campo (vale a coluna do .nli onde a documentação diverge: INDAPREND, ENTREGACERT). **Tamanho e valor fora da lista = erro**; **obrigatório da documentação vazio = aviso** (o modelo aceito pela ConPlus deixa CODIGOSIND e PISFUNC vazios e a pré-admissão grava). Textos dos códigos em `rotulos-questor.js`, das listas do Questor Zen. Os exemplos oficiais guardados no S1 batem na contagem de colunas (A 21, B 85, C 67, E 13); o exemplo antigo do D tem 32 colunas (documentação anterior; o .nli atual tem 31). **Próximos passos combinados:** (2) preencher a admissão a partir do Cadastro completo, com o de-para e a prontidão do S1; (3) exportação técnica × oficial com histórico, como no S1.
4d. **Admissão a partir do Cadastro completo (Marco, 27/11/2026: "trazer para o S2" o núcleo do DP do S1):** na aba Admissão, campo **Empresa do arquivo** (homologação ou um CNPJ da tabela de filiais) e botão **Preencher a partir do cadastro**. Lê a pessoa do Cadastro do S2 (**só leitura**: nada grava em `cicluz-pessoas-v1`), converte com o de-para do S1 (`shared/src/conplus`: sexo, raça/cor, estado civil, nacionalidade, instrução, parentesco) e com a aba Códigos (cargo, município, filial), e mostra o quadro **O que falta** como a prontidão do S1, agrupado por quem resolve: ficha da pessoa, DP (dados do contrato: admissão, salário, sindicato, escala…), aba Códigos ou ConPlus; cada item leva ao campo. Código em `dist/conplus/cadastro-questor.js` (regras puras, testadas) e `admissao-cadastro.js`.
   **Decidido aqui (técnico, reversível):** dado real de pessoa **nunca** vai para a empresa de homologação (o botão recusa e a troca para homologação é bloqueada com o formulário preenchido); valor sem código certo vira pendência, nunca um código "parecido" (ex.: "União estável" fica com a ConPlus: Concubinato 5 ou Outros 6); o CEP sai como `99999-999`, igual ao modelo aceito pela ConPlus; tipo de logradouro deduzido do início do endereço (Rua 33, Av. 4, Praça 28). **Pendente:** a ficha do S2 não coleta PIS, CTPS, estado civil/instrução do dependente, fumante e consumo de álcool (obrigatórios do dependente no .nli) — decidir se entram na ficha; a resposta da ConPlus sobre União estável.
5. As tabelas de códigos por CNPJ (cargo, escala, filial, eventos, municípios, bancos) e a lista CPF → contrato dos ativos, que a ConPlus vai mandar (entram pela importação de CSV da área).

## P-60 — VND - Hardware: tentado e desfeito (27/11/2026, Washington)
> Renumerado de P-57 em 27/11/2026: o número já era da Área ConPlus (mergeada antes). Nenhuma outra referência citava este item.
O Washington pediu para renomear **VND - Computadores** para **VND - Hardware**, com grupos por tipo de equipamento (Computadores, Celulares, Tablets…). A mudança entrou na main (PR 109) e **foi desfeita no mesmo dia, a pedido dele**: a tela volta a ser **VND - Computadores**, como estava (grupo › computador). Os dados nunca mudaram (chave `computadores`), então nada foi migrado nem perdido. **Não refazer sem novo pedido.** Se a ideia voltar, as dúvidas que ficaram abertas eram: o campo "Computador" de Grupos de Vendas › subgrupo listar celular e tablet; tablet poder ser PDV (o Caixa só lê nomes terminados em CXPDV-n); e o nome do equipamento em maiúsculas para celular e tablet. A branch `feat/vnd-hardware-20261127` foi mantida.

## P-58 — Agenda: áudio do Rodrigo de 27/11/2026 (compromisso, atividades, área e ações padronizadas)
Transcrição e resumo no cofre do Obsidian (`C:\projetos\PRALIS\48 - Áudio Rodrigo 27-11 - Agenda (compromisso, atividades, área e ações).md`), fora do repositório. **Nada decidido ainda; nada implementado.** Pedidos do áudio:
1. **Nomes:** **Compromisso** (o principal) → **Atividades** (hoje "subtarefas") → **Subatividades**; cada nível com nome, prazo e configuração próprios.
2. **Pessoas da atividade:** só entre as do compromisso; papéis **Executor** (um só) e **Supervisor**.
3. **Rotina por área/cargo:** atividades de rotina pré-definidas por área/setor, com recorrência; quem é cadastrado no cargo da área já as recebe. Ao criar compromisso profissional, a pergunta "**Vincular a uma área da empresa/setor?**" — sim: vira rotina da área; não: compromisso solto, termina e acabou.
4. **Formulário:** a **tela** vem **primeiro** (hoje "Tela ligada" fica no fim), escolhida numa **árvore do menu que expande** (como em Configurações → Permissões); depois a **área**, a data/hora, o nome e as ações. Criado de dentro da tela, a tela já vem preenchida.
5. **Ações:** saem da própria tela, com **verbos padronizados** — **Cadastrar** (cadastros), **Lançar/criar** (lançamentos), Editar, Ativar, Inativar, Conferir; **ação + quantidade + grupo** (ex.: inativar 5 de confeitaria e 4 de panificação); **mais de uma ação na mesma atividade** (hoje é uma por tarefa).
6. **Regra de interação:** só no expediente ou também fora, por quanto tempo, e se é remunerada (hora comum, extra 50% ou extra 100%); o compromisso define e atividade/subatividade com regra própria deixa de herdar. ⚠️ Pagamento é regra de dinheiro: continua **só registro** até o Rodrigo decidir (P-46, item 6).
7. **Chat:** aba **Mensagens** com os grupos; chat do compromisso (grupo de todos os envolvidos) e **chat por atividade**; **criar uma subatividade direto do chat** ("Rodrigo, liga para a empresa…" com responsável e prazo). O visual do chat o Rodrigo vai montar depois.
8. **Sem aceite:** a rotina da área é obrigatória e a atividade mandada pelo gestor não pode ser recusada.
9. **Pessoa de fora** (prestador de serviço, fornecedor) ligada a uma atividade, vendo só a Agenda e a própria atividade, avaliada ao concluir pelo tipo de avaliação escolhido.
10. **Lista contínua (Design System):** listas abrem para baixo, sem quebrar por página — "isso é um padrão".
11. **Cadastro** não se exclui, se inativa; excluir só sem movimentação (com movimentação: inativar ou editar o nome). Menu: "Lançamentos" → "Lançar" (ficou "Lançar/criar").
**Respondido (Zé, 27/11/2026):**
- **(a) Área** = o cadastro **DES - Área / Setor / Local** (`cicluz-location-tree-v1`, que o servidor já recebe na tabela `locais`), ligado **pelo ID** do nó. A pessoa chega à área pelo cargo (área tem `cargoIds`, colaborador tem `jobKey`; doc 04, "Hierarquia Área › Cargo › Pessoa").
- **(b) Pessoa de fora:** por enquanto só o funcionamento — um **fornecedor** (Compras) ou um **prestador de serviço** (DES - Prestadores de Serviços, `cicluz-prestadores-v1`) pode ser **vinculado pelo ID** a uma atividade em que faça sentido. Login de quem é de fora não entra agora.
- **(c) Hora fora do expediente:** vira **configuração da Agenda** (remunerada ou não; hora comum, extra 50% ou extra 100%; com herança compromisso → atividade → subatividade). A Agenda guarda e mostra a escolha; **nada vai para a folha** (P-46, item 6, continua).
- **(e) Menu** ("Lançamentos" → "Lançar"): é do Rodrigo, **fora do escopo** da Agenda.
~~**Continua aberta:** (d) a lista contínua (sem páginas) vale para o sistema todo?~~ **RESPONDIDA (Zé, 30/11/2026): nas nossas telas** (Compras, Produtos, Produção, Agenda); as dos outros ficam como estão. A única lista nossa com páginas era a de Produtos: agora mostra 30 e carrega mais sozinha ao chegar no fim (os inativos do servidor vêm em lotes e se juntam); "Página 1 de N" saiu.
**Decidido (Zé, 27/11/2026):** a área pode ser **qualquer nível** do DES - Área / Setor / Local; a árvore de telas mostra **todas as telas do menu**. SQL da 0013 (só a coluna `area_id`) aprovado.
**Feito — Entrega 1 (27/11/2026, branch `feat/agenda-tela-area`, migration 0013; **publicado em 27/11/2026**: PR #112, API redeployada, 0013 aplicada):** itens 4 (tela e área no topo; tela pela árvore do menu; área pelo id) e o nome "Atividades" no lugar de "Subtarefas" na tela (item 1, só o texto). **Ordem das próximas entregas** (plano do orquestrador e pré-mortem de 27/11/2026): (2) atividade com prazo, Executor e Supervisores — recomendação: tabela própria `agenda_atividades` (o jsonb `subtarefas` é regravado em seis lugares com só id, título e feito, e apagaria os campos novos); (3) várias ações por atividade, com a ação do compromisso migrada para uma atividade (um caminho só); (4) subatividades, chat por atividade, regra de interação, rotina por área, pessoa de fora. **Perguntas para o Rodrigo antes da (2) e da (3):** o Executor conclui sem ter "concluir" no compromisso? O que o Supervisor pode? O gestor pode ser executor? Pode haver atividade sem executor? Se a pessoa sai do compromisso sendo executor: bloqueia ou limpa? Prazo da atividade em compromisso que repete fica na mesma distância da data? O compromisso conclui sozinho quando todas as atividades terminam? A ação conta só para o executor?
**Respondido (Zé, pelo Rodrigo, 27/11/2026) — atividades:**
- **Executor** conclui a atividade **porque é o executor** (não depende de ter "concluir" no compromisso). Com tela ligada, ele vai à tela, faz a ação e a atividade conclui; sem tela (tarefa externa ou esporádica), ele toca em concluir ao terminar e manda **foto ou algo que prove** que concluiu.
- **Supervisor:** vê se a atividade foi feita do jeito certo — **avalia a execução** e acompanha o prazo e os detalhes. Não conclui.
- O **gestor pode ser executor**. **Toda atividade tem um executor** (nunca fica sem).
- **Prazo** da atividade em compromisso que repete: fica na **mesma distância da data** do compromisso (ex.: "2 dias depois, às 17h").
- O **compromisso conclui sozinho** quando todas as atividades terminam.
- A **ação feita na tela conta para o responsável pela atividade** (o executor).
- **Tirar das Pessoas do compromisso quem é executor** de uma atividade: o sistema **bloqueia com aviso** ("<pessoa> é executor de <atividade>; troque o executor antes").
- **Atividade sem tela:** a **prova (foto ou arquivo) é obrigatória** para concluir.
**Feito — Entrega 2 (27/11/2026, branch `feat/agenda-atividades`, sem migration; **publicado em 30/11/2026**, PR #117):** executor (sem escolha = o gestor), supervisores, prazo (dias depois da data + hora), conclusão pelo executor com prova quando não há tela, compromisso que conclui sozinho, bloqueio de tirar o executor das Pessoas. **Regras adotadas — CONFIRMADAS pelo Zé em 30/11/2026:** quem pode concluir o compromisso também conclui as atividades (como antes); o supervisor que sai das Pessoas deixa de ser supervisor; a atividade levada para outro compromisso (mapa mental) fica com o gestor de lá como executor. **Falta:** ~~várias ações por atividade (Entrega 3)~~ (feita, ver abaixo), ~~subatividades~~ e ~~chat por atividade~~ (feitos em 30/11) e avaliação pelo supervisor (Entrega 4).
**Decidido (Zé, 30/11/2026) — mensagens:** o chat de uma atividade é de **todos que veem o compromisso**; pelo chat se cria uma **atividade nova** no compromisso (quando houver subatividades, o chat de uma atividade passa a criar a subatividade dela); criam pelo chat o **gestor, quem edita e o executor** da atividade do chat. SQL da 0015 (só acrescenta) aprovado.
~~**Dívida de design (revisão de 30/11/2026):**~~ **PAGA em 30/11/2026** (§41 aplicada): `.agenda-icone-botao` (bandeira, expandir, abrir tela, setas do calendário) ainda é o redondo cheio na cor parado, anterior à regra §41 (cinza parado, cor ao passar); o balão da atividade já segue a §41.
**Decidido (Zé, 30/11/2026) — subatividades:** a subatividade tem **executor e prazo próprios** (dias depois da data + hora); sem tela, concluir pede **prova**, como a atividade; a **atividade conclui sozinha** quando todas as subatividades terminam (e as ações chegam na quantidade); concluem a subatividade o **executor dela, o da atividade e quem conclui o compromisso**. **Regra adotada — CONFIRMADA pelo Zé em 30/11/2026:** subatividade sem executor escolhido fica com o executor da atividade de cima.
**Decidido (Zé, 30/11/2026) — rotina por área:** marcar **"Rotina da área"** num compromisso com área faz dele o **modelo**: **cada pessoa da área e das subáreas recebe a sua cópia** (pessoa = conta ativa ligada a um colaborador ativo do Acesso por Tela). **Regras adotadas — CONFIRMADAS pelo Zé em 30/11/2026:** marcam rotina o **administrador e quem gerencia pessoas**; o modelo **não se conclui** e não conta ação (quem faz são as cópias); a cópia **não se edita** (só coluna do Kanban, ordem e bandeira) — mudar é no modelo, que atualiza as cópias **sem apagar o que já andou** (a data muda só nas cópias que ainda não andaram); executor de cada atividade da cópia = a pessoa; as pessoas do modelo entram nas cópias **só para ver**; chat é **por cópia**; ocorrência que passou sem fazer fica **pendente** (como hoje); quem **sai da área** perde a cópia aberta (o histórico do que fez fica) e, se **voltar**, a **mesma cópia** reativa a partir do dia da volta, com as atividades zeradas; área que sai do cadastro **congela** a rotina (nada se apaga); excluir o modelo esconde as cópias abertas.
**Decidido (Zé, 30/11/2026):** a lista contínua (sem páginas) vale **nas nossas telas** (Compras, Produtos, Produção, Agenda); cadastro de Ingredientes, Tipos de Patrimônio e Fichas **só se exclui sem uso** (com uso, inativa); o **gestor avalia** o fornecedor/prestador ligado à atividade; a rotina da área também por **cargo**; o perfil comportamental vem de um **questionário** que a própria pessoa responde (P-67).
**Feito — "Cadastro não se exclui, se inativa" na Produção (30/11/2026, item 11):** **Fichas Técnicas** ganharam a **Situação** (Ativa/Inativa); ficha já usada em ordem de produção não se exclui ("inative-a"); a inativa deixa de ser padrão e a padrão passa para outra ativa do produto. **Tipos de Patrimônio** já recusavam excluir com uso. **Ingredientes** (cadastro ligado à TACO) não são usados em nenhum outro lugar — as fichas usam produtos —, então excluir continua liberado.
**Feito — Rotina por cargo e nota do fornecedor/prestador (30/11/2026, branch `feat/agenda-cargo-avaliacao-terceiro`, migration 0021):** na rotina da área, a linha **Cargos** (chips dos cargos do cadastro, pelo id — `ref:N` ou o id do cargo cadastrado, o mesmo do Acesso por Tela): só recebe quem está na área **e** tem um dos cargos; nenhum marcado = todos da área; mudar área ou cargos no modelo tira a cópia de quem saiu (a trava de "muitas de uma vez" só vale quando a mudança vem de fora). Na lista, para o **gestor**, a atividade feita com fornecedor/prestador ganha o chip **Avaliar fornecedor/prestador** (tipo da avaliação do compromisso; sem tipo, estrelas); uma nota por atividade, não muda, e todos que veem o compromisso veem a nota ("Prestador · Nome (nota: ★★★)"). Compromisso que repete: avalia na ocorrência concluída.
**Feito — Fila das tarefas das telas (30/11/2026; pendência da P-46):** a tarefa que uma tela cria, conclui ou cancela sozinha (pedido agendado de compra e de produção, lançar produção, integração do colaborador) não se perde mais sem internet ou com o servidor fora: o pedido fica guardado no aparelho e vai sozinho quando a conexão volta, pela mesma conta. **Corrigido junto:** a lista do sistema "Tarefas das telas" podia ser excluída e, depois disso, toda tarefa das telas era recusada ("peça ao administrador para recriá-la", sem ter como recriar). Agora ela **não se exclui** (a janela da lista não mostra "Excluir lista") e, se já tinha sido excluída, **volta sozinha** na próxima tarefa.
**Feito — Verbo "Ativar" (30/11/2026, item 5):** a tela de Produtos ganhou a ação **Ativar produto** (`produtos:ativar`: produto inativo que volta a ativo), completando os verbos Cadastrar, Lançar/criar, Editar, Ativar, Inativar e Conferir.
**Feito — Regra de interação (30/11/2026, branch `feat/agenda-regra-interacao`, migration 0020; item 6, a parte que faltava):** no compromisso, "Interação fora do expediente" — **Segue a configuração da pessoa** (padrão, como era), **Só no expediente** ou **Também fora do expediente** com "Até quantos minutos" (vazio = sem limite); a atividade e a subatividade herdam ou têm a sua. Vale para **concluir** (compromisso, atividade, subatividade) e para **escrever no chat** (o do compromisso segue a regra dele; o da atividade, a dela). **Regras adotadas — CONFIRMADAS pelo Zé em 30/11/2026:** a Agenda bloqueada da pessoa (Configurações da Agenda › "Só no expediente") continua valendo antes de tudo; o limite conta antes do início ou depois do fim do horário do dia; em dia de folga, com limite, não pode; ação feita na tela (que conclui sozinha) e tarefa criada pela própria tela não passam pela regra.
**Feito — Fornecedor ou prestador na atividade (30/11/2026, branch `feat/agenda-terceiro-atividade`, sem migration; **publicado em 30/11/2026**, PR #129; item (d), Zé 27/11/2026: "só que possam ser vinculados a alguma atividade"):** a janela da atividade tem a seção **Fornecedor ou prestador** ("Ligado a": os fornecedores ativos de MER - Fornecedores e os prestadores ativos de DES - Prestadores de Serviços); o vínculo é pelo **id do cadastro** e aparece no texto da atividade. A pessoa de fora **não entra no sistema** (sem login, sem chat). **Ajustes pequenos no mesmo pacote:** botões redondos da Agenda (bandeira, expandir, abrir a tela, endereço, setas do calendário) seguem a §41 — cinza parado, cor ao passar (a dívida de design anotada acima está **paga**); o caminho comprido da área quebra em até duas linhas em vez de cortar o nó escolhido.
**Feito — Hora fora do expediente (30/11/2026, branch `feat/agenda-hora-fora`, migration 0018; **publicado em 30/11/2026**, PR #128; item (c)):** no compromisso, seção **Fora do expediente** com "Hora fora do expediente" (Não definida, Não remunerada, Hora comum, Hora extra 50%, Hora extra 100%); a atividade tem a sua ("Como o compromisso (…)" = herda) e a subatividade também ("Como a atividade"). Quem conclui compromisso, atividade ou subatividade fora do expediente ganha uma linha com a remuneração que valia nela; o Desempenho mostra os minutos separados por remuneração. **Nada vai para a folha** (continua só registro, P-46 item 6). **Regras adotadas — CONFIRMADAS pelo Zé em 30/11/2026:** sem escolha no compromisso fica "Não definida" (não vira "não remunerada" sozinha); no Desempenho continua contando o maior registro de cada dia, e a remuneração do dia é a desse registro (no empate, a mais alta).
**Feito — Avaliação pelo supervisor (30/11/2026, branch `feat/agenda-avaliacao-supervisor`, migration 0017; **publicado em 30/11/2026**, PR #127):** atividade feita mostra "feita no prazo" ou "feita fora do prazo"; o supervisor tem o chip **Avaliar** na linha da atividade, que abre **Avaliar a execução** (executor, prazo, nota e comentário). **Regras adotadas — CONFIRMADAS pelo Zé em 30/11/2026:** cada supervisor dá **uma nota** ao executor, depois de a atividade estar feita, e ela **não muda**; a nota usa o **tipo de avaliação do compromisso** e, sem avaliação no compromisso, **estrelas (1 a 5)**; vê a nota o **gestor e quem a deu** (o executor não vê, como a nota do gestor); o executor nunca é supervisor da própria atividade; em compromisso que **repete**, avalia-se na **ocorrência concluída** (o retrato), porque as atividades voltam a zero a cada volta.
**Feito — Rotina por área (30/11/2026, branch `feat/agenda-rotina-area`, migration 0016; **publicado em 30/11/2026**, PR #126):** chave **Rotina da área** em Tela e área; na lista, o selo "Rotina da área · N pessoas" no modelo (círculo desligado) e "Rotina da área" na cópia; a cópia abre só para ver, com o aviso. As cópias se refazem a cada leitura da Agenda e depois de mudar um compromisso.
**Feito — Subatividades (30/11/2026, branch `feat/agenda-subatividades`, sem migration; **publicado em 30/11/2026**, PR #124):** subatividades na janela da atividade (cada uma no seu quadro), na lista (recuadas, com o próprio círculo e a prova), e o "+" do chat de uma atividade criando a subatividade dentro dela.
**Feito — Mensagens (30/11/2026, branch `feat/agenda-mensagens`, migration 0015; **publicado em 30/11/2026**, PR #122):** aba **Mensagens** (grupos das listas e chats dos compromissos e das atividades, com a última mensagem e as não lidas), **chat de cada atividade** (balão na linha da atividade) e **atividade criada pelo chat** (executor e prazo, com o aviso na conversa).
**Feito — Entrega 3 (30/11/2026, branch `feat/agenda-acoes-atividade`, migration 0014 aprovada pelo Zé; **publicado em 30/11/2026**, PR #121):** várias ações por atividade (ação da tela + quantidade + grupo em Produtos), contadas só para o executor; a atividade conclui ao completar as ações e a última conclui o compromisso; a ação única do compromisso virou atividade (título do compromisso, executor = primeiro responsável ou o gestor, progresso junto); verbos padronizados nos rótulos (Cadastrar, Lançar/criar, Editar, Inativar, Conferir; os ids não mudaram).
| Zé/Rodrigo | (a), (b), (c), (e) respondidas em 27/11/2026; (d) aberta; Entrega 1 publicada; regras das atividades respondidas em 27/11/2026; perguntas da (2) e (3) com o Rodrigo |

## P-59 — ConPlus (DP/Questor): integração sem a API paga (27/11/2026, Marco)
> Era P-55 no PR #102; renumerado no merge porque P-55 já era Horários Empresa. A área que põe isto em prática é a P-57.
**Decidido (Marco, 27/11/2026):** **não contratar a API da ConPlus**, a menos que eles liberem sem custo. A proposta dela (e-mail de 26/11/2026) era: a) R$ 3.261 de implantação + R$ 334/mês; b) R$ 469/mês com fidelidade de 24 meses; c) R$ 605/mês com fidelidade de 12 meses. As três incluíam 3.000 requisições/mês. A troca de dados do DP passa a ser **por arquivo**, manual ou por script:
- **S2 → ConPlus:** o S2 gera um `.txt` no layout de importação do Questor (os `.nli` aprovados pela ConPlus), em Windows-1252, separado por `;`, sem cabeçalho.
  - **Admissão:** registros A e B obrigatórios, C e D opcionais; um arquivo por pessoa; o registro C tem 67 colunas.
  - **Eventos variáveis do mês:** registro E, com o CNPJ na coluna 2, o código do contrato (`CODIGOFUNCCONTR`) e um SEQ gerado e guardado pelo S2.
  - O arquivo vai por e-mail ou pelo Zen, e o DP importa no Questor.
- **ConPlus → S2:**
  - CSV dos relatórios (folha, adiantamento, férias e rescisões), lido pela importação que já existe (`dist/folhas-csv.js`);
  - PDFs de holerite, recibo de férias e TRCT, por e-mail ou pelo Zen.
- **Não muda:** desligamento, férias (programação e cancelamento), afastamento, alteração de cargo ou salário e alteração cadastral seguem com o DP da ConPlus, como hoje. A própria API não fazia isso.

**Pendente antes de codar:**
1. **A ConPlus confirmar** que o DP importa manualmente o arquivo nesse layout (e-mail com as perguntas redigido em 27/11/2026). Também precisam mandar:
   - os `.nli` e os manuais (a pasta do WorkDrive pede login no Zoho);
   - as tabelas de códigos por CNPJ: cargos, escalas, filiais, eventos, municípios, bancos e sindicatos;
   - a lista CPF → código do contrato dos colaboradores ativos.
   - **Atualização 03/12/2026:** a ConPlus confirmou a importação manual (por e-mail à analista, 24 h antes) e mandou as tabelas
     de códigos e a lista de colaboradores; tudo entra pela área ConPlus de Saídas › API (P-57).
2. **P-11:** o Cadastro completo hoje fica só no aparelho, então o arquivo só pode ser gerado nele, ou a P-11 precisa ser decidida antes.
3. **Campos que o S2 ainda não coleta:**
   - data de admissão gravada;
   - salário por pessoa (hoje é por cargo);
   - CTPS e dados bancários;
   - código do município;
   - empresa/filial da pessoa;
   - código do contrato do Questor;
   - de-para dos códigos do Questor (cargo, escala, evento).
   - Os relatórios da ConPlus não trazem CPF, então o S2 precisa guardar o vínculo CPF ↔ contrato.

Referência: documentação pública da API (https://nweb.evolvisolucoes.com.br/readme), lida inteira em 27/11/2026, que descreve os mesmos layouts.

## P-61 — Abertura de Caixa: o que o roteiro ainda não decide (27/11/2026, Washington)
**Feito:** a Abertura foi refeita (DESIGN_SYSTEM.md, item 39; `PROJECT_BRAIN/14`, "Abertura refeita a partir do roteiro"). O roteiro diz que a origem do valor inicial "não foi completamente definida nos áudios"; o Washington indicou, na imagem, que o valor **vem da Transferência**, e é o que a tela faz. **Respondido pelo Washington (27/11/2026):** o "horário cadastrado" é o de **Horários Empresa, por dia da semana e turno** (M ou T do subgrupo); o hardware aparece como `<computador>-<abre>as<fecha>-<turno>`; Estabelecimento, Operador e Horário de referência não aparecem na tela; o lacre vem depois da maquininha. Em aberto (perguntar ao Rodrigo):
1. **Origem do valor inicial:** só a Transferência (malote), ou também **saldo anterior** (o fechamento anterior) e **lançamento manual**? O roteiro propõe "identificar a origem do saldo inicial, para não criar valor sem movimentação"; hoje há uma origem só.
2. **Identificador do caixa:** o formato `CX-AAAAMMDD-<subgrupo>-NNN` é uma **proposta** do texto. Confirmar, e dizer se vale também para Delivery, NFE e Vendas Externas.
3. **Outros subgrupos (NFE › EMPRESAS, DELIVERY › IFOOD…):** abrem caixa? Com malote, ou de outro jeito? Hoje a abertura os bloqueia (e não mostra o hardware).
4. **Elo subgrupo → conta de posto:** na casca é pelo nome do subgrupo (`1M` → conta `cx-1m`). Com backend, deve ser por **id** (um campo no subgrupo ou na conta).
5. **Feriado:** o horário vem do dia da semana; qual regra vale quando o dia é feriado (o quadro tem a coluna Feriado, mas não há calendário de feriados)? Ligado ao P-55 item 4.
6. **Hardware do subgrupo × PDV da conta:** se o computador cadastrado no subgrupo for outro que o do PDV da conta, qual vale? Hoje o hardware mostrado é o do subgrupo (ou, se faltar, o PDV da conta), e o malote segue a conta.
7. **Quem opera e quem supervisiona** (os blocos que saíram): virão do nível hierárquico e das permissões; falta o desenho (inclusive o supervisor que o Fechamento ainda pede como "gerente responsável").
8. **Troca de operador e de hardware com o caixa aberto:** sem desenho (P-52 item 2).

## P-62 — Organograma Multifuncional (Quadro de Lotação e Escala): ambiente de teste (27/11/2026)
> Era P-52 no ramo do Organograma; renumerado no merge de 28/11/2026 porque P-52 já era o Caixa na main.
**Decidido pelo Rodrigo (27/11/2026):** uma tela só, "DES - Organograma Multifuncional", monta a estrutura como **MAPA MENTAL em árvore** (decidido no mesmo dia: os galhos crescem para o lado e os irmãos para baixo, como no XMind; posições pelo motor do mapa da Agenda, CicluzAgendaMapaLayout, com Mapa / Lógico / Organograma) — Loja › Área › Setor › Local — e, dentro de cada bloco, insere **Cargo**; dentro do cargo, **Horário / Escala**. O Horário / Escala continua **um cadastro só** (P-34 vale) e o criado ali entra na lista única, reaproveitável em outros locais. O que for montado ali **alimenta os cadastros que já existem** (Área / Setor / Local, Cargos, Horário / Escala), que continuam no menu. A ordem dos níveis é **fixa** (abaixo da Loja só Área, da Área só Setor, do Setor só Local). **Primeiro um ambiente só de teste**: `dist/compras/organograma-multifuncional.js`, chave própria `cicluz-teste-organograma-multifuncional-v1`, nada grava nos cadastros reais (os cargos são só lidos, por ID). O exemplo usa horas de exemplo, não regra da empresa.
**Também decidido (27/11/2026):** o "+" fica NO PRÓPRIO TÓPICO selecionado (o do lado cria o nível seguinte e pergunta o tipo — ex.: Setor ou Cargo; o de baixo cria outro do mesmo nível); **todo cargo tem um ou mais Horários / Escalas** (não salva sem); **o cargo entra só no Setor ou no Local** (na Área entra só Setor) e o **Horário / Escala fica dentro do cargo**; **uma janela só por módulo** (tipo Área/Setor/Local na ordem fixa, nome, identificador, **cor** — o Setor e o Local nascem na cor de cima e podem trocar — e, no Setor e no Local, **vários cargos**, cada um com os seus horários); o Local continua como terceiro nível; a quantidade de cargos aparece no resumo do módulo (e no canto do quadradinho na visão compacta); visão **Completa** ou **Compacta** (só os quadradinhos, o nome aparece ao passar o mouse); e uma segunda visualização, **Barras**: horas na horizontal, áreas com os cargos na vertical, cada horário / escala uma barra.
**Horário / Escala (Rodrigo, 27/11/2026):** a janela segue a ordem nome › **escala** (6x1, 5x2, 4x3, 12x36; a 6x1 vem do pedido original do Quadro de Lotação) › dias de trabalho na quantidade da escala (no 12x36, um dia sim e um dia não, sem marcar dias da semana) › **carga horária por semana** › entrada, saída, **início do intervalo e duração** (30 min, 1 hora, 1h30 ou 2 horas; o fim é calculado) › **igual todos os dias ou personalizado por dia**. **Regra:** da entrada ao início do intervalo e do fim do intervalo à saída, no máximo **6 horas**; sem intervalo, a jornada no máximo 6 horas. A carga calculada é comparada com a informada (só aviso). Durações do intervalo: **as 4** (30 min, 1 hora, 1h30, 2 horas) — confirmado pelo Rodrigo em 27/11/2026. A média do 12x36 (3,5 plantões por semana) é só conta, não regra.
**Contratação e pagamento (Rodrigo, 27/11/2026):** ficam no **cargo dentro do módulo** (cada posto tem o seu). Colaborador (CLT): **Mensalista, Horista, Tempo parcial, Intermitente**; Prestador de serviço: por hora, dia, mês ou serviço. A tela mostra só as contas de horas (nenhum valor em dinheiro): **mensal = semanal × 5** (o ×5 inclui o DSR: 44h → 220h; confirmado pelo Rodrigo). Avisos (não bloqueiam): CLT acima de 44h/semana; tempo parcial acima de 30h (art. 58-A); prestador com horário fixo pode virar vínculo (art. 3º). No horário: mais de 8h no dia, jornada de 4h a 6h sem os 15 min de intervalo (art. 71), menos de 11h de descanso entre um dia e outro (art. 66). **O intervalo de 30 minutos existe na convenção coletiva da categoria** (confirmado pelo Rodrigo) — não gera aviso. **Personalização inteligente:** o horário de todos os dias vale para a semana; só o dia que muda ganha um quadro "Dia com horário diferente" (um quadro pode valer para mais de um dia).
**Horário / Escala, nova ordem e contas (Rodrigo, 27/11/2026 — SUPERA a ordem do parágrafo "Horário / Escala" acima):** **a escala 6x1 saiu** (fora da nova lei trabalhista); ficam 5x2, 4x3 e 12x36 — horário antigo do teste gravado como 6x1 continua gravado e pede outra escala ao abrir. **Nome: Montado ou Personalizado** — o montado segue o critério escala · entrada às saída · carga (ex.: "5x2 · 08:00 às 17:48 · 44h"). **A carga por semana vem primeiro**, na roleta de horas (arrastar ou digitar), **no máximo 42:00** (Rodrigo confirmou 42h, 27/11/2026; o aviso de 44h da CLT continua). Depois: **duração do intervalo** (sem intervalo, 30 min, 1 hora, 1h30, 2 horas — menu com o redondinho de marcar), **entrada** e **início do intervalo**; o resto é conta: **horas do dia = carga ÷ dias de trabalho** (no 12x36, ÷ 3,5 plantões), **saída = entrada + horas do dia + intervalo**. Dias com horário diferente: só os dias de trabalho da escala; cada um tem as **próprias horas no dia**, e o que sobra da carga se divide pelos outros dias (ex.: 44h com sexta de 4h → 10h de segunda a quinta). Aviso de jornada: acima de 8h no dia pede **acordo de compensação** (art. 59, §2º); acima de 10h passa do máximo. Avisos iguais em vários dias saem numa linha só (ex.: "Seg a Qui: …").

**Carga por semana OU por dia (Rodrigo, 27/11/2026):** no horário, "Carga informada": **Por semana** (até 42:00; horas do dia = semana ÷ dias) ou **Por dia** (semana = dia × dias de trabalho + as horas dos dias diferentes; no 12x36, × 3,5) — a outra é calculada, e a semana continua presa ao máximo de 42h. A escolha fica no horário (que pode servir a vários cargos), não no tipo de pagamento. No cargo do **horista**, as contas mostram as horas por dia, por semana e o **DSR** por domingo e feriado = **carga da semana ÷ 6 dias úteis** (ex.: 42h → 7h), a mesma base do ×5 do mensalista (42h × 5 = 210h = 7h × 30 dias; Lei 605/49). A convenção coletiva pode trazer outra regra.

**Intervalo e nome montado (Rodrigo, 28/11/2026):** acima de 6 horas de trabalho no dia o intervalo é obrigatório — "Sem intervalo" fica bloqueado. O **início do intervalo é forçado para a janela certa**: no máximo 6h da entrada até o início e 6h do fim do intervalo até a saída (vazio, vem 4h depois da entrada; fora da janela, vai para a borda mais perto); acima de 12h de trabalho não cabe. **Nome montado completo:** escala · entrada às saída · almoço início às fim · dias da semana · dias diferentes · carga (ex.: "5x2 · 08:00 às 17:00 · almoço 12:00 às 13:00 · Seg a Sex · 40h").

**Nome só montado e dias pela escala (Rodrigo, 28/11/2026 — SUPERA "Montado ou Personalizado"):** o nome do horário é **sempre o montado**, sem nome livre: escala · entrada às saída **(almoço início às fim)** · **os dias de trabalho um a um** (ex.: "Seg, Ter, Qua, Qui, Sex") · dias diferentes · carga — ex.: "5x2 · 08:00 às 17:24 (almoço 12:00 às 13:00) · Seg, Ter, Qua, Qui, Sex · 42h". Dois horários iguais não se cadastram (o nome igual acusa). **A escala trava a quantidade de dias**: 5x2 = exatamente 5 marcados, 4x3 = 4; cheio, os outros dias ficam bloqueados (para trocar, desmarca um antes).

**Domingo e feriado no horário (Rodrigo, 28/11/2026):** quando o **domingo é dia de trabalho** (fora do 12x36), a janela pergunta: **o domingo é compensado?** Se sim, **em que dia** (um dos dias de folga da semana); **quantos domingos de folga no mês** (1 ou 2) e **quais** (1º, 2º, 3º, 4º). No domingo de folga ele trabalha o dia que compensaria: **nessa semana não há compensação**. E, para todo horário: **trabalha nos feriados?** Se sim, **é compensado com folga em outro dia?** Avisos (não impedem salvar): domingo sem folga no lugar e feriado sem folga são pagos em dobro (Súmula 146 do TST; Lei 605/49, art. 9º); no comércio, pelo menos 1 domingo de folga a cada 3 semanas (Lei 10.101/2000, art. 6º — 1 domingo por mês não cumpre) e feriado só com convenção coletiva e lei municipal (art. 6º-A). **5º domingo** (meses com 5): **trabalha normalmente** (Rodrigo, 28/11/2026), com a compensação de sempre. **A decidir:** se domingo/feriado entram no nome montado.

**Vários horários no cargo e a folha (Rodrigo, 28/11/2026):** o cargo dentro do local é o POSTO e pode aceitar vários horários / escalas (turnos cobertos por pessoas diferentes); a folha é por COLABORADOR, e cada colaborador guarda UM horário dele (por id), escolhido entre os do posto. **Cargas diferentes no mesmo cargo: salário PROPORCIONAL à carga** — o salário do cadastro de cargos vale para a carga cheia, e quem faz menos horas recebe proporcional (ex.: 30h de 42h = 30/42 do salário). **Carga cheia de referência do salário do cargo: 42h por semana** (Rodrigo, 28/11/2026): salário do colaborador = salário do cargo × carga semanal do horário dele ÷ 42. Nada disso entra em cálculo de dinheiro na tela de teste.

**Um horário por cargo (Rodrigo, 28/11/2026 — SUPERA "um ou mais horários" e o "posto com vários horários"):** cada cargo do módulo tem **um** horário / escala; criar mais de um cargo é criar vários cargos, cada um com o seu horário. Um posto coberto em dois turnos são **dois cargos** no mesmo local (ex.: Operador de Caixa – Manhã e Operador de Caixa – Tarde): o mesmo cargo pode repetir no módulo com outro horário, nunca com o mesmo. O salário proporcional à carga (÷ 42h) continua.

**Falta decidir (antes de ligar aos dados reais):** (1) quantidade prevista de pessoas — por cargo no local ou por horário dentro do cargo? (2) a escala 12x36 entra e como se conta a folga? (3) o DES - Organograma antigo (árvore de cargos "responde a") sai, fica ou vira outra coisa? (4) "Serviços Gerais" do exemplo não existe no cadastro de cargos. (5) Sublocal (4º nível da árvore real) entra no organograma?

**Decidido (03/12/2026, Marco — item 1 do "Falta decidir"):** a quantidade prevista de pessoas é **por posto** (o cargo no lugar, que já tem um horário só): campo **Vagas previstas** na janela do cargo, de 0 a 99, padrão 1. O **DES - Quadro de Lotação** (Saídas · Despesas › Relatórios) compara as vagas com as pessoas de cada posto; o ocupado vem do aparelho até o cadastro de pessoas ir ao servidor (bloco 04). Detalhe em DESIGN_SYSTEM e PROJECT_BRAIN/04.

**Decidido (03/12/2026, Marco — bloco 04 do DP, pessoa no posto):** (1) **um cadastro só** para candidato e colaborador, com a situação
candidato / ativo / inativo / cancelado; (2) **regime em dois campos que vêm do posto** (contratação CLT ou prestador e forma de pagamento; o
colaborador não tem campo próprio); (3) **um posto por vez**: trocar fecha o anterior com data de fim e o histórico fica. O cadastro foi ao
servidor no bloco 04a (PROJECT_BRAIN/04, "Cadastro de colaboradores no servidor"); o Cadastro Completo cifrado vai no 04b.

**Decidido (06/12/2026, Marco — bloco 05 do DP, admissão):** (1) **trilha = a do site** (Cadastro Simples → Exame Admissional APTO →
Período de Teste aprovado → Cadastro Completo → Colaborador Cadastrado) **+ checklist** da pasta; (2) **sem arquivo agora**: ASO e documentos
continuam no aparelho e vão ao bucket R2 depois; (3) **os 5 tipos de exame** (admissional, periódico, retorno, mudança de função, demissional)
gravam no servidor já no 05; validade, periodicidade e o bloqueio no retorno ficam para o bloco 06; (4) o bloco foi dividido em **05a**
(exame, período de teste e trava da ativação no servidor — PROJECT_BRAIN/04, "Admissão no servidor"), **05b** (pasta e checklist de admissão
no cartão "DES - Admissão / Contratação"), **05c** (checklist de demissão no cartão "DES - Demissão / Desligamento") e **05d** (arquivos no R2).
SQL da 0037 aprovado pelo Marco em 06/12/2026; **aplicar em produção só com ordem dele** (Rodrigo precisa saber antes de publicar).
**05b (Marco, 06/12/2026):** o checklist **lê a situação de cada item da tela dele** e o servidor guarda só o manual (responsável, prazo,
observação, capacitação feita, uniforme não aplicável); **a trava da ativação continua a do 05a** ("admissão regularizada" não trava). SQL da
0038 aprovado no mesmo dia; produção só com ordem dele.
**05c (Marco, 06/12/2026):** desligamento no servidor; **iniciar, concluir e cancelar só no cartão "DES - Demissão / Desligamento"** (a ficha
de DES - Cadastro Colaborador só mostra a situação e tem "Abrir desligamento"); o **checklist da demissão não trava a conclusão**, só avisa e
pede a ciência do DP; desligamento em andamento que só existia no aparelho não é migrado. SQL da 0039 aprovado no mesmo dia; produção só com
ordem dele.
**06 (Marco, 06/12/2026):** validade do exame ocupacional. O **cargo guarda a periodicidade do periódico (meses) e uma sugestão de exames
complementares** — a guia nova vem com a sugestão marcada e o DP muda (PCMSO e médico decidem); a configuração fica numa **seção "Exames por
cargo" dentro de DES - Exames Ocupacionais**, sem cartão novo; a **antecedência do aviso do periódico vai para os Parâmetros do DP**
(`aviso_periodico_dias`, padrão 30) e sai da Configuração GP. Vencimento = data do ASO ou data do exame APTO + periodicidade do cargo.
O bloqueio no retorno ao trabalho fica no bloco 08. SQL da 0040 aprovado no mesmo dia; produção só com ordem dele.
**02 (Marco, 06/12/2026 — "fazer o bloco 2 seguindo o recomendado"):** dado de saúde só do perfil DP: exames e ASO exigem editar pessoas +
`dp_saude_visualizar`; cada leitura vai para a auditoria; conta antiga sem cargo não herda saúde; cargos sugeridos ganham **Líder** (vê
pessoas, sem saúde) e o **Diretor Geral** perde a saúde. O rótulo do desconto de uniforme passou a "% do **valor de venda** da peça",
como ESP §2.7 e PLT §4.1 (antes dizia custo; o cálculo ainda não existe, entra no bloco 07 — **confirmar com o contador**). Sem migration.
**Pendentes do 02 (precisam de valor do Rodrigo/contador):** prazo para justificar ponto e para entregar atestado (D-06), imediatidade
(N dias), limite de diárias do freelancer e teto de desconto na rescisão. Perfil Colaborador e "Líder só vê a equipe" dependem de login do
colaborador e do vínculo líder ↔ setor. Detalhes em PROJECT_BRAIN/15.
**07a (Marco, 07/12/2026 — "Aprovo a 0041"):** uniformes (lançamentos, compras, estoque e vínculo cargo × peça) vão para o servidor.
Lançamento e compra **não se excluem**: só se cancelam, com auditoria; corrigir marca "corrigido" e guarda a versão anterior na auditoria.
O que estava no aparelho é transferido **uma vez**, pelo primeiro administrador que abrir, sem duplicar; pessoa que não existe no servidor
fica pelo nome. Ler exige ver pessoas; gravar exige editar pessoas. Fórmula do saldo **inalterada** (só mudou de lugar, para o shared).
Peça ganhou **Custo unitário**. **Pendentes:** valores de custo e venda de cada peça (Rodrigo); tamanho como campo próprio (adiado);
07b, 07c e 07d na ordem do plano; 7.16, 7.17 e 7.18 (regimento) fora do bloco. Detalhes em PROJECT_BRAIN/04.
**07b (Marco, 07/12/2026 — "pode seguir então a ordem com Ilustração com volume"; aprovou a 0042 e o rascunho da cláusula):** no lançamento,
o quadro "Referência do cargo" vira o **boneco** (Mulher/Homem escolhido nele mesmo), com "BONÉ 1 de 3 — pendente entregar 2", % entregue e
última entrega; clica na peça e dá o número e o tamanho. **Trava do máximo só na entrega** (venda não trava), **tamanhos juntos**; cargo sem
vínculo não trava; peça fora do vínculo tem máximo 0. Acima do máximo, **só administrador**, com **motivo** de 10 a 500 caracteres
(registrado com quem autorizou). Corrigir uma entrega só trava se aumentar a peça. O comprovante da entrega vira o **termo**, com o valor de
venda e a cláusula (CLT art. 462 §1º), e a data da assinatura é marcada no histórico; se as peças da entrega mudarem, o termo volta a
pendente. **Pendentes:** texto da cláusula **a confirmar com o contador**; o boneco é **exemplo** até chegar o uniforme e a logo oficiais
(Rodrigo); PDF do termo na pasta depende do R2. Detalhes em PROJECT_BRAIN/04.

**Horário / Escala do organograma vira o cadastro REAL (Rodrigo, 28/11/2026 — "tornar o novo o real"):** o cartão **DES - Horário / Escala** deixou de ter tela própria e é um **atalho**: abre a lista dos horários e, ao criar ou editar, **a mesma janela do Organograma Multifuncional** (mesmas regras: escala 5x2/4x3/12x36, carga até 42h, intervalo obrigatório acima de 6h, nome montado, domingo e feriado). Um cadastro só, uma lista só: o que se cria no organograma aparece no cartão, e vice-versa. **Dados:** continua a chave `cicluz-jornadas-v1`; cada horário ganhou o campo `modelo` (o formato do organograma) e os campos antigos (`name`, `type`, `padrao`, `dias` por dia da semana) são **refeitos a cada gravação**, por isso Ponto, Escala Individual, Lançamento de Horário / Escala, Contrato, Cargos, ficha do colaborador e Agenda continuam lendo do mesmo lugar, sem mudança. Os IDs não mudam. **Conversão (uma vez, flag `cicluz-horario-novo-migrado-v1`; cópia inteira antes em `cicluz-jornadas-v1-copia-antes-horario-novo`):** cada horário antigo vira o formato novo — escala pelo número de dias (5 = 5x2, 4 = 4x3), entrada/intervalo/saída do horário padrão, dias com horário próprio viram "dias com horário diferente", carga calculada, **nome passa a ser o montado** (o antigo fica em `modelo.nomeAntigo` e no histórico); domingo e feriado ficam para responder na primeira edição. **O que não cabe** (6 dias = 6x1, tipo "Revezamento" ou "Outra", mais de 42h, mais de 6h sem intervalo) é **convertido e marcado "Revisar"** (decisão do Rodrigo): continua valendo com as horas que tinha no Ponto e na Escala, mostra o motivo na janela e só grava de novo quando couber nas regras. **Os três horários de exemplo do organograma (Manhã, Intermediário, Tarde) viraram horários reais** (decisão do Rodrigo), com ids fixos `hr-exemplo-manha/-intermediario/-tarde`; se o teste do aparelho já tinha horários próprios, esses é que entram, com os mesmos ids (os cargos do teste continuam apontando certo). Rodrigo confirmou que o iPad não tinha horários cadastrados. 12x36 grava os 7 dias como possíveis nos campos antigos (quem trabalha em cada dia o DP marca na Escala Individual). Situação: **Desativar / Reativar** na lista (horário não se apaga). **Ficou de fora (pendente):** as **áreas, setores e locais em que o horário é usado** (`unitIds`, filtro do Lançamento decidido em 19/11/2026) não têm mais onde ser editados — os já gravados continuam valendo no filtro; horário novo nasce sem lugar e serve a todos. Decidir com o Rodrigo se volta como linha na janela do organograma. Observações (`notes`) dos antigos ficam guardadas, sem campo na janela nova.

**Organograma Multifuncional vira REAL, fonte única (Rodrigo, 29/11/2026 — SUPERA o "ambiente de teste" e a janela de módulo própria acima):**
- **Lugares:** o organograma não tem cadastro próprio. Os tópicos são os próprios itens de **Áreas / Setores / Locais** (`cicluz-location-tree-v1`, mesmo id), na hierarquia Área › Setor › Local › **Sublocal** (o 4º nível entra). "Nova área / setor / local / sublocal" grava no cadastro; inserir num tópico = escolher um filho que já existe ali ou criar um novo no cadastro. O teste antigo (`cicluz-teste-organograma-multifuncional-v1`) é **descartado** (a chave fica guardada, não é mais lida).
- **Vínculos no setor, local e sublocal (nunca na área):** **cargo** (escolhido do cadastro de Cargos; criar cargo só lá), cada um com **um horário / escala**, contratação e forma de pagamento (ficam); **patrimônio** (o bem tem **um lugar só** — o `localId` dele; vincular noutro tira do anterior); **produto** (pode estar em **vários lugares**; o vínculo é do **cadastro do produto**: campo novo **Lugares**, lista de ids, editado no produto e no organograma); **pessoa** (do cadastro de colaboradores) dentro do cargo: grava no colaborador o cargo, o lugar e o horário do cargo; **uma pessoa num lugar só** — vincular noutro troca, com confirmação.
- **Cargo só se liga no organograma:** sai o campo Cargo da janela de Áreas / Setores / Locais. Os cargos que já estavam ligados num lugar viram cargos **sem horário** no mesmo lugar; os ligados na **área** ficam gravados e aparecem para mover a um setor.
- **Mapa:** mostra só área, setor, local e sublocal; tocar no ícone do tópico expande produto, patrimônio e cargo; tocar no cargo mostra pessoa e horário.
- **Só duas visões:** **Organograma** (de cima para baixo) e **Barra**. Saem Mapa, Lógico, Completo / Compacto e o código deles.
- **Barra:** régua = **Horários Empresa, turno Funcionamento, do dia escolhido** (Seg…Dom, Feriado); **uma linha por pessoa**, agrupada lugar › cargo; barra **amarela** = expediente; **almoço** = trecho mais fino e discreto, com o vão visível; dia de folga ou sem horário = barra **vazia** (só contorno).
- **DES - Organograma antigo sai** (árvore "responde a"); o Multifuncional o substitui. O dado `cicluz-organogram-positions-v1` fica guardado e o servidor continua com a projeção até a entrega de backend.
- **Feito (29/11/2026, branch `feat/organograma-fonte-unica` a partir de origin/main, não publicada):** tudo acima, com testes (`tests/organograma-postos.cjs`). Diferenças do plano: (a) o produto **não** foi convertido em massa — o catálogo mora no servidor, então `lugarIds` é lido do setor de estoque e dos locais de venda cujo nome bate e só é gravado quando o produto é salvo (no cadastro ou no organograma); ligar produto exige estar conectado ao servidor, como o cadastro do produto; (b) "Tirar da pessoa" tira só o lugar (`orgUnitIds`); cargo e histórico de horários ficam; (c) o lugar pode ser escondido do organograma (`foraDoOrganograma`) sem sair do cadastro — é o "escolher do que já existe" no tópico. **A decidir:** quantas pessoas cabem em cada cargo do lugar (quadro previsto), se a Barra deve usar a Escala Individual (12x36, folgas de domingo) e se as pessoas sem lugar devem aparecer numa lista à parte.
- **Decidido (30/11/2026, Rodrigo):** "Local" sai do nome: Área › Setor › Subsetor › Subsetor, tela "DES - Área / Setor", "Áreas e setores" no sistema todo; só o nome muda, dado nenhum. A área (1º da lista) tem o ícone com as cores invertidas, como no organograma.
- **Migração** (flag `cicluz-organograma-real-v1`, cópia inteira antes em `<chave>-copia-antes-organograma-real`): `cargoIds` de cada lugar → `postos` sem horário (nada some; `cargoIds` continua refeito dos postos para o Acesso por Tela e o servidor); produto ganha `lugarIds` = setor de estoque + locais/setores de venda cujo nome bate com um lugar (textos que não batem ficam como estão).

## P-63 — Servidor: taxas por bandeira (28/11/2026, Rodrigo)

As taxas saíram da operadora e passaram para a bandeira, cada uma ligada a uma ou mais operadoras (`bandeiras[i].taxas[j].operadoraIds`).
O servidor ainda projeta as taxas a partir de `operadoras[i].fees.brands` (`servidor/api/src/projecoes/financeiro.leitura.ts`), que ficou
sem uso. **Decidido:** adaptar o servidor numa entrega própria, mostrando a migration da tabela (uma taxa ↔ várias operadoras) antes de
aplicar. Até lá o servidor fica sem as taxas novas (hoje ele não tem nenhuma taxa gravada).

## P-64 — Subgrupo de VND - Grupos de Vendas: Horário de funcionamento, Equipamento e nome nas vendas (29/11/2026, Rodrigo)
Pedido: tirar "Horário inicial/final" do cadastro do subgrupo e criar blocos à parte — **Horário de funcionamento** (vínculo pelo ID com VND - Horário de
Funcionamento; sem horário, botão de atalho que cria e volta), **Equipamento** (vínculo com RET - Patrimônios) e a **ligação com o histórico de vendas**
(a API de vendas traz o nome da máquina que passou a venda; ligar esse nome ao patrimônio e ao nome configurado no computador).
**Hoje:** o subgrupo guarda `computerId` (VND - Computadores) e `startTime`/`endTime`; Vendas dos PDVs (`/api/vendas-pdv`, CREARE ao vivo) liga o computador
ao PDV pelo NOME do equipamento (ex.: TNP-PC-CXPDV-1) e usa início/fim como janela; Abertura de Caixa lê `computerId`. O Horário de Funcionamento mora só
no aparelho (`cicluz-horarios-funcionamento-v2`), não vai para o servidor.
**Plano proposto (nada feito):** E1 horário sincronizado + bloco no subgrupo com atalho; E2 campo "nome do equipamento" no Patrimônio (escolhido entre os
nomes que a API de vendas devolve) + bloco Equipamento no subgrupo; E3 Vendas dos PDVs e Abertura de Caixa passam a usar Equipamento + Horário; E4 migração
dos subgrupos gravados e saída do caminho antigo (Computador, horários do subgrupo, VND - Computadores).
**A decidir (Rodrigo):** (1) nome do bloco — sugestão **Equipamento** (é como o CREARE chama; "Hardware" foi tentado e desfeito no P-60; "Máquina" confunde
com máquina de cartão); (2) o nome do computador mora no **Patrimônio** (sugestão) ou no subgrupo; (3) VND - Computadores sai e vira Patrimônio, ou fica;
(4) um subgrupo pode ter mais de um equipamento, e o mesmo equipamento em vários subgrupos (turnos 1T/2T no mesmo caixa)?; (5) como migrar os horários e
computadores já gravados (ex.: um horário por par início/fim existente) — PARAR antes de migrar; (6) o P-49 (dois horários no mesmo dia) passa a valer aqui.
**Ordem dos blocos (Rodrigo, 29/11/2026):** Dados do subgrupo · Identificador · Horário de funcionamento · Equipamento.
**E1 feita (29/11/2026, branch `feat/subgrupo-horario-funcionamento`, não publicada):** horários sincronizados; bloco Horário de funcionamento com "Novo horário" (cria e volta); Vendas dos PDVs usa a janela do horário (primeiro abre ao último fecha) quando o subgrupo não tem início/fim próprios.
**Respondido (Rodrigo, 29/11/2026):** (1) bloco **Dados do equipamento**; (2) o nome da máquina mora no **Patrimônio** e se edita também no subgrupo (ponte, um dado só).
**E2 feita (29/11/2026, mesma branch, não publicada):** campo "Nome da máquina" no bem (sem repetir entre bens); bloco Dados do equipamento no subgrupo (escolhe o bem, edita o nome); sai a linha Computador; Vendas dos PDVs e Abertura de Caixa leem o equipamento. Continuam abertas: (3), (4), (5) e (6).

## P-65 — Formulário de Cadastro de Patrimônio (documento do Rodrigo, 29/11/2026)
Documento "Formulário de Cadastro de Patrimônio" (Claude Docs, 10 páginas): blocos Dados do patrimônio, Dados de produção, Dados técnicos, Características, Aquisição,
Depreciação, Localização e responsável; **Anexo A** — grupos e tipos, classificação comum para investimento, manutenção e patrimônio, cada grupo com "Usa no patrimônio"
(Máquinas, Equipamentos, Informática, Vitrines / Balcões, Mobiliário, Utensílios, Ferramentas, Veículos, Benfeitoria Estrutura Física / Elétrica / Hidráulica = sim;
Material Elétrico / Hidráulico / de Construção = não); **Anexo B** — grupo contábil e taxa fiscal por grupo interno (vida útil contábil "a definir"; taxa de Ferramentas
"a confirmar"). Cada tipo traz Tipo de processo (ciclo, contínuo, armazenamento, apoio, nenhum) e Unidade da capacidade, que decidem as perguntas de Dados de produção.
Regras do documento: reforma ou ampliação = investimento; reparo simples = despesa; bens até R$ 1.200 ou vida útil até 1 ano podem ir direto para despesa; pia, porta
de vidro, nº de portas vão na descrição/modelo, não no tipo. Vitrine refrigerada, geladeira expositora e balcão de cocção ficam em **Vitrines / Balcões**.
**O que o cadastro de hoje já tem:** seis etapas, Cadastro simples/completo, marca, modelo, série, fotos por tipo, energia, voltagem, material, aquisição com frete e
instalação, depreciação, garantia, Área › Setor › Local, responsável, manutenção e baixa. O trabalho é ajustar, não criar tela nova.
**Plano:** F1 grupos e tipos do Anexo A (tipo dentro do grupo; o bem escolhe o grupo e o tipo do grupo) · F2 Tipo de processo e Dados de produção · F3 listas e
obrigatórios · F4 depreciação sugerida pelo grupo.
**A decidir (Rodrigo):** (1) os obrigatórios do documento (plaqueta, grupo, tipo, fornecedor, nota fiscal…) valem só no Cadastro completo, ou o Cadastro simples
(27/11, Washington: só o Nome) deixa de existir?; (2) listas que mudam (conservação ótimo…inservível; estado de utilização em uso/ocioso/em manutenção/obsoleto no
lugar da Situação; energia gás/elétrica/outro; 3 voltagens; 13 materiais; origem compra nova/usada) — trocar ou somar? o gravado segue como "(cadastro anterior)";
(3) os bens gravados com Categoria CIS/UTS/MAC/MOB/VE vão para qual grupo (ex.: MOB → Mobiliário ou Vitrines / Balcões?) — migração: PARAR e mostrar a tabela
antes; (4) custo total = valor + frete + instalação — saem "Descontos" e "Custos adicionais" de hoje?; (5) taxa e vida útil entram só como sugestão editável, vida
útil em branco até o contador confirmar?
**Pedido (Rodrigo, 29/11/2026):** registrar e começar pela F1.
**F1 feita (29/11/2026, branch `feat/patrimonio-grupos-tipos`, não publicada) — com a decisão do Rodrigo no mesmo dia: os grupos do Anexo A SÃO os subgrupos de RET - Grupos de Retiradas › INVESTIMENTO** (uma lista só, cadastrada lá). ELETRICO / HIDRÁULICO / EST. FISICA viram Benfeitoria Elétrica / Hidráulica / Estrutura Física; MÁQ./EQUIP. vira Máquinas e nasce Equipamentos; MOB./BALCÕES vira Mobiliário e nasce Vitrines / Balcões; UTEN./FERRA. vira Utensílios e nasce Ferramentas (o já lançado fica no primeiro, mesmo id); entram Informática, Veículos e Material Elétrico / Hidráulico / de Construção (estes com "Usa no patrimônio?" = Não). O subgrupo de Investimento ganhou a chave "Usa no patrimônio?". RET - Tipos de Patrimônio: cada tipo com grupo (obrigatório ao salvar), 143 tipos do Anexo A. No bem, UM campo "Grupo" (o subgrupo de Investimento) antes do Tipo, que fica filtrado pelo grupo. A Categoria (CIS/UTS/MAC/MOB/VE) continua como está até a resposta (3). Continuam abertas (1) a (5).
**Respondido (Rodrigo, 29/11/2026):** (1) o cadastro do bem fica em blocos do documento: **1 Dados do patrimônio** sempre aberto e obrigatório (nome, grupo, tipo, plaqueta, descrição, conservação e situação); **2 Dados técnicos · 3 Características · 4 Aquisição · 5 Depreciação · 6 Localização e responsável** cada um com a chave Sim/Não que abre o bloco; Dados de produção aparece no bloco 1 quando o bem é de produção (sem chave); o que o documento não tem vira o bloco **7 Manutenção periódica** (manutenção, histórico, inspeções, peças e composição). Saem a trilha de seis etapas, o Cadastro simples/completo e a Revisão final. Documentos, garantia e seguro ficam em Aquisição; fotos no bloco 1; a baixa continua pelo botão Baixar. **Feito na mesma branch, não publicado.** Bem gravado antes sem grupo/tipo/plaqueta/descrição/conservação: ao editar, pede esses campos para salvar. Continuam abertas (2) a (5).

## P-66 — Especificação do Módulo de Vendas (PDF de 4 páginas, 30/11/2026): o que bate, o que conflita e o que depende
PDF "Especificação – Módulo de Vendas (Sistema Padaria)", baixado em 30/11/2026 (autor não informado; confirmar com o Washington quem o escreveu antes de tratá-lo como decisão). **Nada foi implementado a partir dele.** Comparado com o brain (docs 03, 11, 14) e com o código da main (30/11/2026).

**Já bate com o que existe**
- **Horário de funcionamento (itens 2.3 e 2.4):** cadastro próprio e vínculo do subgrupo pelo id, com o botão que cria o horário e volta (P-64, E1).
- **Nome da máquina no Patrimônio (item 3):** o bem tem "Nome da máquina" e o subgrupo o edita pela ponte, com um dado só (P-64, resposta do Rodrigo de 29/11/2026): é a sincronização nos dois sentidos do PDF.
- **Malote e saídas (item 4.3):** o malote da Tesouraria é a primeira entrada do caixa; as sangrias são as saídas do turno.
- **Quebra (item 4.7):** falta vira quebra com aviso; sobra só avisa.
- **Divergências antes de fechar (item 4.6):** o Relatório final (etapa 3) já mostra Folha × PDV × Maquininha, só como informação; a leitura é simulada por botão (no principal é por IA).
- **Usuário como critério da importação (item 4.2):** combina com a chave de turno recomendada no P-52 (usuário do CREARE).

**Conflita com regra vigente (não implementar sem decisão)**
1. **Primeira venda antes da abertura (item 4.2):** o exemplo é abrir às 9h com a primeira venda às 6h; a R-224 só deixa recuar 60 min, no Fechamento, e a abertura oficial nunca muda.
2. **Horário do subgrupo (item 2.2):** o PDF usa o VND - Horário de Funcionamento; o Washington respondeu em 27/11/2026 (P-61) que a Abertura usa Horários Empresa, por dia e turno. Mesmo ato em dois caminhos (P-56).
3. **Fechamento às cegas configurável por caixa (item 4.4):** hoje a contagem cega do operador é fixa (R-232); o "fechamento normal" em que o operador vê tudo a contraria.
4. **RESPONDIDA em parte (30/11/2026, ver "P-66 — respostas de 30/11/2026" no fim deste item).** **Quebra como despesa de colaborador, lançada ao Aceitar (item 4.7):** hoje a quebra vai para a conta do caixa e a Tesouraria, e o Tesoureiro decide "Fechou certo" ou "Teve quebra". **Regra de dinheiro e de salário: PARAR e perguntar ao Rodrigo** (quem aceita, quem decide, como o desconto chega à folha). Não existe módulo de Despesas de Colaborador no site; "E-Colaboradores" é só destino contábil e o ConPlus tem o evento "Quebra de Caixa" só na demonstração.
5. **Quem recebe os alertas de comanda (item 4.5):** o PDF diz "Caixa 1"; hoje o Caixa 1 é uma conta de posto e quem monitora os caixas abertos é a Gerência (R-200).

**Não existe ainda**
- Alerta "X comandas com tempo excedido" na tela do caixa e histórico no caixa principal. O painel das Comandas CREARE já tem tempo médio aberta → paga, abandonadas e esquecidas.
- **API de Transações de Cartão (item 4.6):** o CREARE não traz NSU nem diz qual maquininha está em qual PDV (P-52, item 5); o Extrato TNP é de conta bancária.
- Pergunta "Há mais algum valor a lançar?" e o botão Aceitar (item 4.7).
- **Dois nomes de máquina (item 2.2):** o PDF pede o nome histórico (o que a API de vendas devolveu) e o nome atual; hoje há um nome só. Resolve o caso do ID do PDV que muda (P-52, item 2), mas é campo novo.
- Permissão por caixa (item 4.1): na casca o posto é fixo (PDV 1 · Manhã) e o "Ver como" faz as vezes do login.
- "DRE do caixa" (item 4.4): o Turno mostra saldo e resumo da operação, mas não com esse nome nem com "diferença".

**Pontos a definir do próprio PDF (item 6), sem decisão:** tolerância das divergências do cruzamento; regra do alerta de comanda (só acima da média ou com margem); quem configura o fechamento às cegas; período usado na média de tempo das comandas.

**Não conferido:** nome da máquina obrigatório quando o grupo é Informática (item 3); Despesas, Mercadorias e Retiradas ligadas ao turno do caixa (item 4.3); se "Leitura Z" é o mesmo que a folha do CREARE lida no Fechamento. As dúvidas 3 a 6 do P-64 (mais de um equipamento por subgrupo, turnos 1T/2T, migração) seguem abertas.

**P-66 — primeira entrega (30/11/2026, branch `feat/subgrupo-equipamento-atalho-20261130`, não publicada):** do PDF, o que não depende de decisão foi feito: (1) botão **Novo bem** no bloco Dados do equipamento do subgrupo; (2) **Nome da máquina obrigatório** quando o grupo do bem é Informática (`ret-g0s7`), no cadastro do bem e na ponte do subgrupo; (3) **Nome histórico da máquina** no subgrupo (`nomeHistorico`, escolhido entre os nomes que a API de vendas devolve, opcional, sem migração), usado por Vendas dos PDVs como segunda chance para achar o PDV. **Leitura minha, a confirmar com o Rodrigo:** o PDF diz só que o nome histórico é escolhido entre os nomes da API; que ele sirva de segunda chance na busca do PDV, e que seja opcional (o PDF lista os quatro campos como obrigatórios, mas subgrupos de NFE e Delivery não têm equipamento, P-61 item 3), é interpretação. Continuam esperando decisão: primeira venda antes da abertura (R-224), fechamento às cegas configurável e DRE, quebra como despesa de colaborador e a pergunta "Há mais algum valor a lançar?", alerta de comandas, API de cartão e leitura por IA, permissão por caixa e ligação de Despesas, Mercadorias e Retiradas ao turno.

**P-66 — segunda entrega, Fechamento e quebra (30/11/2026, branch `feat/fechamento-quebra-cego-20261130`, não publicada):** decidido pelo Washington em 30/11/2026: (a) a quebra **é** lançada como despesa de colaborador ao Aceitar (ele assumiu a regra; o Rodrigo ainda não a confirmou); (b) o fechamento às cegas se liga no subgrupo, por quem edita a tela; (c) a DRE só aparece em modo normal (e para a Gerência). Feito na casca, ver `PROJECT_BRAIN/14`. **Continua em aberto, e é o que impede a despesa de ser de verdade:** (1) **quem é o colaborador — respondido pelo Washington (30/11/2026): o operador logado que abriu o caixa;** feito por id da conta, e só ela aceita. Conta de posto sem colaborador ligado **não é preocupação** (Washington, 30/11/2026: não precisa tratar); (2) onde essa despesa mora (o Lançamentos › Despesas ainda nem grava o credor colaborador) e **como o desconto chega à folha**; (3) o grupo de DES "Quebra de caixa" (criar com o lançamento real); (4) leitura minha da "Diferença" da DRE como contado − esperado; (5) com o cego desligado, o esperado também fica à vista na contagem do fechamento; (6) sobra: só avisa, sem Aceitar.

**P-66 — terceira entrega, Monitor de comandas (30/11/2026, branch `feat/comandas-alerta-tempo-20261130`, não publicada):** feito na casca com o texto do PDF (item 4.5): alerta quando a comanda passa da média, "X comandas com tempo excedido" na tela do caixa e, no Caixa 1, "Comanda N com mais de T minutos" com histórico. **Leituras minhas, a confirmar:** (a) sem margem sobre a média (o PDF diz "acima da média"; a margem fica como pergunta do item 6); (b) média = comandas pagas do dia, o mesmo recorte do painel das Comandas; (c) "Caixa 1" = o caixa do PDV 1, qualquer turno; (d) comanda ainda aberta alerta quando já passou da média. **Para virar real faltam:** abrir os dados das comandas para quem não é administrador (regra do Marco de 25/11/2026), ligar cada comanda ao caixa (hoje só há `lancadoPor`) e o instante do "primeiro produto" (hoje o painel tem `abertaEm` e `ultimoLancamentoEm`).

**P-66 — quarta entrega, Primeira venda antes da abertura (30/11/2026, branch `feat/abertura-primeira-venda-20261130`, não publicada):** o Washington decidiu: a primeira venda do PDV vem da API de vendas (VND - API Vendas Geral TNP / CREARE), **sem limite de 60 minutos**, e **o ajuste manual da R-224 saiu** (botão, janela e teto); o Marco já foi avisado. Feito: Abertura com Data, Hora de abertura e Primeira venda do PDV; rota estreita `GET /api/vendas-pdv/primeira` (sem migration; só o instante; o PDV vai pelo NOME e vale a venda mais cedo entre os PDVs do S1 com esse nome, por causa do id que muda, P-52 item 2). **Leituras minhas, a confirmar:** (a) com a API fora do ar a casca simula; ao sair da casca a falha vira "abre sem primeira venda"; (b) o piso é o fechamento do caixa anterior do mesmo PDV no mesmo dia; (c) o esperado segue a fórmula de hoje, agora com as vendas em dinheiro desde o início lido (voucher segue fora, P-52 item 3). **Em aberto:** o caixa anterior do PDV que nunca fechou no S2 (caso 3293 do P-52: qual é o piso?); o 4M (primeira venda 1 a 5 h depois de abrir); a rota ainda não foi chamada contra o S1 real (sem token aqui), só com resposta simulada; o servidor foi só checado no tipo (`tsc`), sem teste automatizado da rota.

## P-67 — Perfis comportamentais: seis traços, características e quem combina com a atividade (30/11/2026)
> Fecha a P-19 (perfil comportamental "em espera"). Origem: áudios do Rodrigo de 25/11/2026 (notas 46, item 4, e 49 do cofre `C:\projetos\PRALIS`); cores e formas mandadas pelo Zé em 30/11/2026. O Rodrigo pediu: "deixa ele dar a sugestão dele e mete o bronco".

**Os seis traços (fixos, nome, cor e forma):** Criatividade — vermelho, retângulo em pé; Comunicação — laranja, oval em pé; Conexão — amarelo, círculo; Influência — verde, triângulo para baixo; Planejamento — azul, quadrado; Execução — roxo, ampulheta. Ficam no código, numa regra só (`TRACOS_PERFIL` e `FORMAS_PERFIL` em `servidor/shared/src/agenda/regras.ts`, que vai para a tela em `dist/agenda/regras.js`).

**Estrutura sugerida e implementada (migration 0019, só cria tabelas):**
1. **Características de cada traço** — cadastro da empresa em **Configurações › Diversos › Perfis Comportamentais** (fora da Agenda, como o Rodrigo pediu). Nome e descrição; tirar da lista **desativa** (nada se apaga). Tabela `perfil_caracteristicas`.
2. **Perfil de cada pessoa** (conta ativa; o posto do caixa não entra): **nível de 0 a 5 em cada traço** e **as características que ela tem**. Tabela `perfil_pessoas`.
3. **Perfil que a atividade pede** — na janela da atividade (Agenda), seção **Perfil que a atividade pede**: os traços (chips com a forma na cor) e, deles, as características. Fica no jsonb da atividade (`perfilTracos`, `perfilCaracteristicas`), pelo id.
4. **Quem combina** — logo abaixo, as pessoas do compromisso em ordem de nota (0 a 100), com o botão **Usar** que faz da pessoa o executor. Só a nota sai do servidor (o perfil de cada um não vai para quem monta a atividade).

**Regras adotadas — CONFIRMADAS pelo Zé em 30/11/2026:**
- **Conta da nota:** características pedidas que a pessoa tem valem **60%**; o **nível médio nos traços pedidos** (os escolhidos e os das características) vale **40%**; sem característica pedida, só os traços contam.
- **Quem muda** características e perfis: o **administrador e quem gerencia pessoas** (`pessoas_editar`); os outros veem **só o próprio** perfil (é dado pessoal).
- O perfil é **da conta** (quem usa a Agenda), não do cadastro do colaborador; **nada vai para a folha nem para o cadastro**.
- Uma característica não muda de traço depois de criada (para não mudar o sentido do que já foi marcado).

**Características — SUGESTÃO cadastrada no ar em 30/11/2026** (o Zé pediu "pode criar as características igual ele pediu"; o Rodrigo não mandou lista e pediu a sugestão do Claude). Quatro por traço, com descrição curta; ids `car-<traço>-<nome>`. **O Rodrigo revisa e muda pela própria tela** (Configurações › Diversos › Perfis Comportamentais):
- **Criatividade:** Ideias novas · Imaginação · Curiosidade · Flexibilidade.
- **Comunicação:** Clareza · Escuta ativa · Expressão · Retorno (feedback).
- **Conexão:** Empatia · Trabalho em equipe · Relacionamento · Acolhimento.
- **Influência:** Persuasão · Liderança · Negociação · Inspiração.
- **Planejamento:** Organização · Antecipação · Análise · Método.
- **Execução:** Foco no resultado · Agilidade · Disciplina · Atenção aos detalhes.

**Falta do Rodrigo:** revisar as características sugeridas; se quiser outros pesos na nota ou que a sugestão leve em conta mais coisas (quem está livre, desempenho).

**Questionário (30/11/2026, branch `feat/perfis-questionario`, migration 0022; Zé: "a pessoa responde um questionário"):** a própria pessoa responde **18 frases** (3 por traço, de 1 = discordo totalmente a 5 = concordo totalmente) e marca as características que combinam com ela; o nível de cada traço = a média das três frases levada para 0 a 5 (regra única `niveisDoQuestionario`). Abre em **Perfis Comportamentais › O seu questionário** e em **Configurações da Agenda › A sua Agenda**. Responder de novo substitui; quem gerencia pessoas pode ajustar depois (a linha mostra "respondido pela pessoa em…" ou "ajustado por quem gerencia pessoas"). **As 18 frases são SUGESTÃO para o Rodrigo revisar** (em `QUESTIONARIO_PERFIL`, regras.ts).
**Feito (30/11/2026, branch `feat/perfis-comportamentais`, migration 0019):** tela Perfis Comportamentais, API `/api/perfis` (listar, características, perfil da pessoa, sugestão), perfil pedido na atividade e "Quem combina" com "Usar".

| Quem responde | Situação |
| --- | --- |
| Rodrigo | Estrutura publicada (PR #134); 24 características sugeridas no ar (30/11/2026); falta ele revisar e confirmar as regras adotadas |

## P-69 — API de cartões (Stone) no S2: TNP, HORA e Lisboa (30/11/2026, Marco)

**Decisão do Marco:** no S2 há **API de cartões** para os três negócios — Padaria TNP (Tudo no Pão), HORA Restaurante e Padaria Lisboa — com tudo o que a Stone dá, organizado por maquininha. É a fonte que faltava na pergunta 16 do P-66 (o cartão "VND - API Transações de Cartão" saiu; no lugar, três cartões "VND - API Cartões … / Stone" em Entradas › API). O Marco ainda vai confirmar o lugar final no menu.
- **Fonte:** o painel Stone de cada negócio (Stone Connect / Pagar.me), que recebe cada venda na hora pelo aviso da Stone. O S2 lê com token, nunca fala com a Stone.
- **O que já vem:** venda aprovada, cancelada (estorno), cancelada em parte, recusada (com motivo) e contestada (chargeback, com motivo e prazo); maquininha (nome e série), forma, parcelas, bandeira, tipo do cartão, leitura, NSU e autorização.
- **O que ainda não vem (resposta da Stone ao Rodrigo):** taxas, descontos, custos, líquido e data de recebimento. Só pela **API de Conciliação** (D+1) ou no Portal Stone. Falta a Stone liberar a Conciliação para cada Stonecode.
- **Situação dos negócios:** TNP ligado (5 maquininhas cadastradas; só a PDV 4 tem o app POS Connect); HORA com o painel de teste; **Lisboa ainda sem painel Stone** (a tela mostra "ainda não foi ligada").
- **Falta (não decidido):** usar esses dados no **Fechamento do caixa** (hoje ele soma os relatórios das maquininhas). Fica para depois da Conciliação.

## P-68 — Quem vê salário e compras no S2 (30/11/2026, Marco)

**Decidido** (Q14 do plano de backend e segurança de 26/11, `docs/backend-cloudflare/PLANO.md`; PR #132):
- **Salários** (`cicluz-salarios-vigencias-v1`, `/api/salarios/vigentes`, valor da ficha em `/api/cargos`): só o administrador e quem tem "Editar cargos e salários do DP".
- **Compras** (`cicluz-compras-v1`, com CPF/CNPJ e WhatsApp de fornecedor): lê quem tem alguma permissão de compras; grava quem solicita, cota, aprova ou recebe. Só "ver" não grava.
- **Conta de posto do caixa:** lê o que puder e nunca grava documento.
- **Contas antigas ainda não configuradas** (acesso de antes, sem cargo): mantêm o resto, mas **não recebem salário nem compras** até o administrador dar um cargo em Usuários. Segue o S1: negado por padrão.
- O resto continua como antes.

**Próximo passo (decidido):** depois de configurar as contas antigas, o "acesso de antes" sai de vez e o S2 fica igual ao S1.

**Pendente:** o documento de cargos (`cicluz-cargos-v1`) leva o campo `valor`, que continua visível a todos. Confirmar se esse campo guarda salário real.

**P-66 — quinta entrega, Permissão do posto (30/11/2026, branch `feat/caixa-permissao-posto-20261130`, não publicada):** o Washington mandou a ordem: (1) permissão do posto sem migration, (2) cruzar a folha com a API de vendas sem IA, (3) Despesas, Mercadorias e Retiradas no turno só nas telas (o banco ainda não está estruturado), (4) IA e API de cartão por último. Feito o (1): a conta de posto vê só Entradas › Criar / Lançar e só o próprio caixa (detalhe em `PROJECT_BRAIN/15`). **Leituras minhas:** "caixa PDV" = a conta de posto (o orquestrador perguntou se era a conta ou o cargo Caixa); a conta de posto não vê Visão Geral nem Relatórios. **Continua em aberto:** a parte B (quem não é posto e vê vários caixas por vínculo), que pede migration; e a barreira de verdade na API.

**P-66 — sexta entrega, Folha × API de vendas (30/11/2026, branch `feat/caixa-cruzar-folha-api-20261130`, não publicada):** o item (2) da ordem do Washington, sem IA: o "PDV" do relatório final do Fechamento é a API de vendas (totais por forma desde o início das vendas), cruzado com a folha lida (ainda simulada) e a maquininha, só informativo. Rota estreita `GET /api/vendas-pdv/totais-do-caixa` (sem migration; PDV pelo nome; só totais). **Leituras minhas, a confirmar:** (a) as palavras que ligam a forma da API às cinco formas do Fechamento (o que não casa aparece como "outras formas"); (b) o período é do início das vendas até agora; (c) só vendas aprovadas. **Falta:** conferir com a API real quais são os valores de `categoriaFechamentoCaixa` e se Voucher entra no dinheiro do caixa (P-52 item 3); a tolerância das divergências (PDF, item 6) segue sem decisão — hoje qualquer diferença aparece.

**P-66 — sétima entrega, Despesas, Mercadorias e Retiradas no Turno, só telas (30/11/2026, branch `feat/caixa-saidas-do-turno-20261130`, não publicada):** item (3) da ordem do Washington, "somente as telas, o banco ainda não está estruturado". Feito na casca (detalhe no doc 14 e no DESIGN_SYSTEM). **Leituras minhas, a confirmar com o Rodrigo (é fórmula de dinheiro):** (a) só o pago com **dinheiro do caixa** reduz o saldo e o esperado; (b) o **voucher** continua fora do dinheiro (P-52 item 3, aberto); (c) quem lança é quem opera o caixa; (d) o valor não pode passar do disponível no caixa, sem revelar o saldo ao operador. **Em aberto:** correção e cancelamento de um lançamento; a ligação real com Lançamentos › Despesas, Mercadorias e Retiradas (campo de caixa/turno e forma de pagamento, que é migration); o que a folha do CREARE chama de "despesas" e se bate com isto; "outra forma" sem teto.

**P-66 — oitava entrega, Hora de abertura = primeira venda do PDV (30/11/2026, branch `feat/abertura-hora-primeira-venda-20261130`, não publicada):** ajuste do Washington ao item 1 depois de ver a Abertura: a tela tinha "Hora de abertura" com a hora atual e, abaixo, "Primeira venda do PDV"; agora é **uma linha só, "Hora de abertura (primeira venda do PDV)", em HH:MM:SS como no relatório da API; só quando o PDV não tem venda na API vale a hora atual.** Consequências feitas: a hora de abertura do caixa (`abertoEm`) passa a ser a da primeira venda, o campo `inicioVendas` saiu (era o mesmo horário) e o Fechamento, o dossiê e o Turno mostram um horário só. **Leituras minhas, a confirmar com o Rodrigo:** (a) a "abertura oficial" do caixa agora é a hora da primeira venda do PDV e não a hora em que o operador confirma (isto muda o que o documento 14 chamava de "abertura oficial nunca muda"); (b) a hora de confirmação do operador não fica mais guardada; (c) o piso (fechamento do caixa anterior do mesmo PDV) continua valendo; (d) as mensagens da Gerência e o "horário de referência" seguem como estavam. **Em aberto:** com a hora de abertura de manhã e o operador abrindo à tarde, o "Aberto em" do Turno mostra a hora da venda (decisão do Washington); caso 3293 e 4M do P-52 seguem sem resposta.

**P-66 — nona entrega, horas em HH:MM:SS no Fechamento (30/11/2026, branch `feat/fechamento-hora-completa-20261130`, não publicada):** o Washington pediu HH:MM:SS no Fechamento (ex.: "Corte das vendas") e tirar a palavra "cega" do título da contagem. Feito para todo o Caixa, por uma função só. **Pedido junto, ainda sem resposta:** o **gerente responsável pelo fechamento deve vir do nível hierárquico das permissões**, como o caixa responsável (hoje é nome livre, "o principal não valida se o gerente existe"); é o item 7 do P-61. Falta dizer **de onde** exatamente (quem tem a permissão de Gerência, o superior do operador na Hierarquia, ou quem está logado como Gerente).

**P-66 — décima entrega, Gerente responsável pelo organograma (30/11/2026, branch `feat/fechamento-gerente-organograma-20261130`, não publicada):** o Washington pediu que o gerente responsável pelo fechamento venha **do nível hierárquico**, como o caixa responsável, e escolheu **"o superior do operador no organograma", por id**. Isso **responde o item 7 do P-61** ("quem supervisiona"). Feito: (1) servidor: `colaboradorId` no perfil da sessão (sem migration); (2) ficha do cargo: o **Líder direto** passa a ser a escolha de um cargo por id (campo novo e opcional `leaderDirectJobId` no cartão; o texto antigo não se perde); (3) Fechamento: o gerente é quem ocupa o cargo líder do cargo de quem abriu; um só confirma sozinho, vários escolhem numa lista, e sem o elo o fechamento não segue. **Leituras minhas, a confirmar:** (a) "superior" = o cargo do Líder direto da ficha, e não a área acima; (b) com várias pessoas no cargo líder, valem as da mesma área do operador, se houver; (c) a conta de posto sem colaborador ligado fica sem gerente e não fecha até alguém ligar em Pessoas com Acesso; (d) o gerente não pode ser o próprio operador. **Em aberto:** quem preenche o Líder direto de todos os cargos (hoje só há texto antigo, como "Gerência Loja", que não liga a ninguém); o que fazer com o fechamento de uma conta de posto compartilhada.

**P-66 — décima primeira entrega, ajustes do Turno e do Fechamento (30/11/2026, branch `feat/turno-fechamento-ajustes-20261130`, não publicada):** pedidos do Washington depois de ver o Turno e o Fechamento: tirar o "Saldo lacrado" do resumo; levar o botão Nova sangria para o bloco de sangria (bloco novo); Fechar caixa direto ao Fechamento; "2 · Folha do CREARE" vira "2 · Relatório de fechamento do PDV"; folha e relatório da maquininha leem ao anexar. **Erro relatado ao fechar:** "Gerente responsável: A conta de quem abriu o caixa não está ligada a um colaborador" — é a regra da entrega anterior funcionando: a conta do Washington (administrador) não tinha colaborador e o formulário de Pessoas com Acesso zerava o colaborador do administrador. **Corrigido:** o administrador agora pode ligar o colaborador (a conta precisa sair e entrar de novo). **Continua exigindo cadastro:** o Líder direto por id na ficha de cada cargo. **Em aberto:** se conta sem colaborador (administrador que não quer ligar, ou posto) deve fechar de outro jeito (por exemplo, o próprio administrador confirmando); hoje não fecha.

**P-66 — décima segunda entrega (30/11/2026, branch `feat/sangria-maquininhas-recolhidos-20261130`, não publicada):** pedidos do Washington: sangria só com o valor total; tirar o "Gerar relatório de vendas" (Conferir maquininha já conclui a etapa 1); **mais de uma maquininha por caixa**, porque no dia a máquina pode falhar, descarregar ou funcionar mal e o total de cartão do caixa tem de bater com os relatórios (a soma de todas); mostrar o **usuário logado** na Identificação da operação; blocos do Turno recolhidos ao abrir. **Leituras minhas, a confirmar com o Rodrigo:** (a) basta adicionar maquininhas já cadastradas e a conferência soma os relatórios de todas, sem registrar de que hora a que hora cada uma valeu; (b) a conferência final só informa a diferença (como antes), não bloqueia; (c) a sangria sem composição conta como dinheiro e a Tesouraria separa dinheiro e moedas ao conferir; (d) o Controle do PDV também nasce recolhido (mostra o estado no cabeçalho). **Em aberto:** cada relatório de maquininha de quem fecha pelo principal vem de uma IA; a casca só simula a repartição; falta decidir se o operador deve informar o motivo e o horário de cada troca de maquininha.

**P-66 — décima terceira entrega (30/11/2026, branch `feat/relatorio-final-organizado-20261130`, não publicada):** pedidos do Washington: tirar o "Salvar conferência da maquininha" e organizar melhor o Relatório final Folha × PDV × Maquininha (e explicar a lógica, que está no doc 14). Feito: sem botão de salvar (relatório lê ao anexar e vale na hora); comparativo em grade, dividido em Formas de pagamento e Outros campos, com marca vermelha na linha que diverge e cartões no celular; e a leitura simulada da folha agora parte dos totais da API, o que explicava as grandes diferenças que ele viu (a folha saía do turno fictício e o PDV da API real). **Leitura minha, a confirmar:** a coluna Maquininha só aparece nas linhas de cartão, Pix e voucher. **Em aberto:** a tolerância das divergências continua sem decisão (hoje qualquer centavo aparece).

**P-66 — décima quarta entrega (30/11/2026, branch `feat/caixa-pendentes-no-fim-20261130`, não publicada):** pedido do Washington: o bloco **Recebimentos pendentes** do Turno passa para o **fim, logo antes de Encerrar turno** (antes era o primeiro). Só muda a ordem; o bloco continua aparecendo apenas quando há pendência, aberto, e continua impedindo o fechamento do caixa.

### P-66 — respostas de 30/11/2026
**Quem decidiu:** Washington, na lista de 16 perguntas montada para o Rodrigo; **o Rodrigo ainda não confirmou** (regras de dinheiro e de salário seguem com ele). Quando uma resposta mudar regra anterior, a antiga fica marcada como superada.

**Respondidas**
1. **Quebra (pergunta 1).** **Regra:** ao Aceitar, a quebra é guardada em **DES - Quebra de caixa** (grupo de despesa de colaborador) e o desconto chega à folha pelo **DES - Folha de Pagamento**; só o operador que abriu o caixa aceita. Sobra só avisa. Quem está fechando o caixa tem de ver, antes de aceitar, o valor que será descontado da folha dele. **Substitui:** a leitura anterior "onde a despesa mora e como chega à folha" (itens 2 e 3 da segunda entrega), que estava em aberto. **Feito na casca (décima quinta entrega):** a tela do Fechamento e o dossiê usam os nomes acima e mostram o valor a descontar antes de aceitar. O lançamento real (grupo DES - Quebra de caixa e leitura pela folha) continua fora da casca.
2. **Voucher (pergunta 3).** **Regra:** o voucher é venda de cartão; fica fora do dinheiro do caixa, junto das formas de cartão (coluna da maquininha). É o que o sistema já faz; fecha a dúvida do P-52, item 3, na parte do voucher.
3. **Troca de maquininha (pergunta 6).** **Regra:** registrar **hora e motivo** de cada maquininha adicionada no dia. **Substitui:** a leitura da décima segunda entrega ("só soma os relatórios"). **Feito na casca (décima quinta entrega):** o diálogo "Adicionar maquininha" pede hora e motivo; a soma continua igual. **Leitura minha, a confirmar:** a hora não pode ser depois de agora nem antes da abertura do caixa, e o motivo é texto livre.
4. **Despesas, Mercadorias e Retiradas ligadas ao turno (pergunta 7).** **Regra:** **sem migration por ora.** Segue só nas telas do Turno; o Washington pediu uma explicação melhor da migration depois.
5. **Permissão por caixa completa (pergunta 8).** **Regra:** **não** (sem migration e sem barreira na API por ora). Vale só a parte A, a conta de posto filtrando o menu.
6. **Conta sem colaborador (pergunta 9).** **Regra:** pelas regras de permissão, esse tipo de conta não deveria existir nos PDVs; **não há caminho alternativo de fechamento**. Hoje o Fechamento já bloqueia com a mensagem "a conta de quem abriu o caixa não está ligada a um colaborador"; fica assim.
7. **Hora de abertura (pergunta 10).** **Regra:** primeiro consulta a API de vendas; se o PDV já tem venda, a abertura é a hora dela; senão, a hora em que o caixa é aberto no sistema. **Sem limite de 60 minutos** (a R-224 deixa de valer para isso). A hora em que o operador confirma a abertura não fica guardada. **Substitui:** a R-224 (limite de 60 minutos). **Leitura minha, a confirmar:** o piso (fechamento do caixa anterior do mesmo PDV) continua valendo; é o que o código faz hoje.

**Ainda sem resposta:** 2 (saídas do turno: só o dinheiro do caixa reduz o saldo?), 4 (correção e cancelamento de lançamento do turno), 5 (tolerância das divergências), 11 (horário do subgrupo: Horários Empresa segue valendo), 12 (casos 3293 e 4M do P-52, dúvidas 3 a 6 do P-64 e "Leitura Z": o Washington vai analisar), 13 (valores reais de `categoriaFechamentoCaixa`), 14 (alerta de comanda), 15 (IA: provedor, chave e custo) e 16 (de onde vem a API de cartão).

### P-66 — respostas de 30/11/2026, segunda leva
**Quem decidiu:** Washington; o Rodrigo ainda não confirmou as regras de dinheiro.

**Respondidas**
- **Pergunta 2 (saídas do turno):** sim, só o pago com **dinheiro do caixa** reduz o saldo e o esperado. É o que o código faz; fecha a leitura (a) da sétima entrega.
- **Pergunta 4 (correção e cancelamento de lançamento do turno):** **somente administrador**. **Falta:** com qual justificativa (não respondido) e como o administrador aparece no Caixa, que hoje só conhece "Operador" e "Gerente" no Ver como. **Não implementado.**
- **Pergunta 5 (tolerância das divergências):** **zero e só informando**, como hoje. Fecha o ponto do item 6 do PDF.
- **Pergunta 14 (alerta de comanda):** **acima da média, sem margem, com a média das comandas pagas do dia**, como hoje.
- **Pergunta 15 (IA):** deixar as opções preparadas em **Configurações**; quando provedor, chave e custo estiverem definidos, basta inserir. **Feito:** Configurações › Diversos › Leitura por IA, com provedor, modelo, chave e custo **travados** (`dist/acessos/ia-leitura.js`). **Decisão minha, a confirmar:** a chave **não** é guardada no aparelho; ela é segredo do servidor. Para os campos gravarem falta uma rota e um lugar no banco (**migration**, que só começa com a sua autorização) e a escolha do provedor.
  - **14/12/2026:** o botão Foto dos lançamentos (Nova Mercadoria, Nova Despesa, Nova Transferência) depende desta leitura; ficou só o gancho e o aviso neutro. Ver **P-94**.
- **Pergunta 16 (API de cartão):** o caminho é **Entradas › API**, já criado. **Feito:** cartão "VND - API Transações de Cartão" (`dist/cartao-api/tela.js`), que mostra "Ainda não ligada", a fonte "a definir" e o que a leitura precisa trazer (NSU, maquininha de cada PDV, valor e forma, data e hora). **Leitura minha:** a lista do que ela traz vem do PDF e do P-52; a fonte, o contrato e a chave seguem em aberto.

**Ainda sem resposta:** 11 (horário do subgrupo, segue Horários Empresa), 12 (o Washington vai analisar casos 3293 e 4M do P-52, dúvidas 3 a 6 do P-64 e "Leitura Z") e 13 (valores reais de `categoriaFechamentoCaixa`).

### P-66 — respostas de 30/11/2026, terceira leva
**Quem decidiu:** Washington; o Rodrigo ainda não confirmou as regras de dinheiro.

**Respondidas e feitas na casca**
- **Pergunta 4 (correção e cancelamento de lançamento do turno).** **Regra:** só o **administrador** corrige ou cancela um lançamento de Despesas, Mercadorias e Retiradas do turno, **ciente de que o lançamento foi errado** (essa é a justificativa; não há motivo digitado). O administrador aparece no Caixa como **operador e gerente** (vê as duas visões do "Ver como" e age em qualquer uma). **Feito:** o administrador (papel da sessão) vê em cada lançamento as ações Editar e Excluir; Editar abre o mesmo diálogo com os dados, pede a confirmação "Estou ciente de que este lançamento foi lançado errado" e guarda o valor anterior, quem corrigiu e a hora; Excluir pede a mesma ciência e **cancela** (o lançamento fica na lista, marcado, e deixa de contar no saldo). Operador e Gerência não veem as ações e as funções recusam. Só com o caixa aberto. **Leituras minhas, a confirmar:** (a) vale para os lançamentos de Despesas, Mercadorias e Retiradas; a **sangria** não foi incluída; (b) o botão do sistema se chama "Excluir", mas o efeito é cancelar (o lançamento não some); (c) a correção refaz as regras do lançamento novo (valor, descrição, forma e teto do caixa).
- **Pergunta 11 (horário do subgrupo).** **Regra:** o horário vem do cadastrado em **Horários Empresa**; se um PDV específico precisar mudar, muda-se **no subgrupo**. **Feito:** a Abertura usa o horário do **VND - Horário de Funcionamento ligado ao subgrupo** (campo que já existia no cadastro do subgrupo) quando ele vale hoje; sem horário ligado, desativado ou sem faixa no dia, vale Horários Empresa. A tela avisa quando o horário é o do subgrupo. **Leituras minhas, a confirmar:** com mais de uma faixa no mesmo dia, abre na mais cedo e fecha na última; não há calendário de feriados (vale o dia da semana). **Supera** a leitura "Horários Empresa é o único caminho" da primeira entrega.

**Em aberto**
- **Pergunta 12 (parte "Leitura Z"): RESPONDIDA em 30/11/2026, ver "P-66 — Leitura Z" ao fim deste item.** O Washington pediu para explicar a "Leitura Z" melhor. Na linguagem fiscal, "Leitura X" é o relatório parcial do dia, sem fechar, e "Redução Z" (ou "Leitura Z") é o fechamento fiscal do dia de um equipamento, que zera os totais. Se o PDF usa o termo nesse sentido, ela fecha o **dia**, não um caixa de manhã ou de tarde, e **não seria** o relatório de fechamento do PDV que o operador anexa. Isso não foi confirmado: falta o trecho do PDF. Casos 3293 e 4M do P-52 e dúvidas 3 a 6 do P-64 seguem com o Washington.
- **Pergunta 13:** valores reais de `categoriaFechamentoCaixa`; sem resposta.

### P-66 — Leitura Z, 30/11/2026
**Regra:** no Fechamento do caixa, a **"Leitura Z" do PDF é a mesma coisa que o "2 · Relatório de fechamento do PDV"** que o operador anexa (a folha do CREARE lida). Não é um segundo documento nem o fechamento fiscal do dia.
**Quem decidiu:** Washington; o Rodrigo ainda não confirmou.
**Substitui:** a dúvida "se Leitura Z é o mesmo que a folha do CREARE lida no Fechamento" (lista "Não conferido" do P-66) e a hipótese de que ela seria o fechamento fiscal do dia (explicação da terceira leva).
**Efeito no código:** nenhum. A etapa 1 do Fechamento já lê o relatório de fechamento do PDV ao anexar, e o Relatório final já o compara com o PDV e a maquininha. Não existe um passo "Leitura Z" à parte a criar.
**Em aberto na pergunta 12:** casos 3293 e 4M do P-52 e dúvidas 3 a 6 do P-64 (mais de um equipamento por subgrupo, turnos 1T/2T, migração), que seguem com o Washington.

### P-66 — respostas de 01/12/2026
**Quem decidiu:** Washington; o Rodrigo ainda não confirmou as regras de dinheiro.

- **Migration das saídas do turno (Despesas, Mercadorias e Retiradas ligadas ao caixa e ao turno): NÃO por enquanto.** O Washington só precisa ver a tela. Segue só nas telas do Turno, em memória; nada de SQL preparado. Supera a abertura da pergunta 7 ("sem migration por ora, explique melhor depois"): a explicação foi dada (a tabela `lancamentos` não tem campo de caixa, turno nem forma de pagamento).
- **Menu do Rodrigo: resolvido** ("deu certo"). Era o menu de conta de posto aparecendo para administrador; a correção está na main (`CicluzSessao.posto`).
- **Impedir gravar posto em conta administradora: FEITO.** O servidor recusa (409, `ADMIN_WITH_POSTO`) criar administrador com posto, dar posto a um administrador e tornar administrador uma conta com posto sem tirá-lo na mesma edição; o formulário de Pessoas com Acesso esconde o "Tipo de conta" quando o papel é administrador e envia sem posto. Sem migration. **Não existia** essa trava (a decisão foi do Washington em 01/12/2026). Os dados que já estão gravados ficam como estão; o menu já ignora o posto de administrador.
- **Pergunta 13 (valores reais de `categoriaFechamentoCaixa`):** sem resposta.
- **Pergunta 12 (casos 3293 e 4M do P-52, dúvidas 3 a 6 do P-64):** o Washington pediu para explicar de novo; sem resposta ainda.

### P-66 — pergunta 12 respondida, 01/12/2026
**Quem decidiu:** Washington; o Rodrigo ainda não confirmou.

- **Fechamento 3293 (PDV 2, manhã), P-52 item 5: NÃO foi fechamento parcial.** O caixa deve ser **aberto e fechado** (uma abertura e um fechamento por turno); por isso o S2 recebe os três relatórios (**cartão, fechamento do caixa e folha**) para o **confronto**. A regra do robô continua: não confiar em `COMPETENCIA_FINAL` nem em `SALDO_FINAL` enquanto o STATUS do CREARE for A. Sem mudança no código.
- **Turno 4M (PDV 4, manhã), P-52 item 4:** o **PDV 4 pode funcionar como PDV de suporte**: há quatro PDVs, mas nem sempre os quatro vendem. **O PDV abre; se vende ou não depende do movimento do dia na loja.** Abrir e fechar sem venda é normal, não é erro nem turno especial. **Efeito no código:** a hora de abertura já cai na hora atual quando o PDV não tem venda na API. **Não conferi** o Fechamento de um caixa que abre e fecha sem nenhuma venda (relatório do PDV zerado, API sem totais): precisa de teste.
- **P-64, dúvida 3: "VND - Computadores" FICA.** Isto cancela o passo E4 do plano ("VND - Computadores sai"). **Ponto aberto:** o subgrupo hoje lê o equipamento do Patrimônio (nome da máquina) e, no subgrupo antigo, o computador (`computerId`); com o cadastro de Computadores mantido, falta dizer **qual é a fonte do nome da máquina** (Patrimônio ou Computadores) e se o campo `computerId` do subgrupo continua.
- **P-64, dúvida 4: um subgrupo só pode ter UM equipamento.** É o que o cadastro já faz (um bem por subgrupo). **A outra metade da pergunta não foi respondida:** o mesmo equipamento em vários subgrupos (1M e 1T no mesmo caixa). Pelo P-52 ("a mesma máquina serve aos dois turnos do PDV") a leitura é que **pode**; fica como leitura minha, a confirmar.
- **P-64, dúvidas 5 (migrar horários e computadores gravados) e 6 (dois horários no mesmo dia): o Washington pediu para explicar melhor;** explicação dada no chat, sem decisão ainda.

### P-66 — pergunta 12, segunda leva, 01/12/2026
**Quem decidiu:** Washington; o Rodrigo ainda não confirmou.

- **Mesmo equipamento em vários subgrupos: PODE.** Exemplo dado: **TNP-PC-CXPDV-1 atende 1M e 1T** (a mesma máquina serve aos dois turnos do PDV, como já dizia o P-52). O cadastro do subgrupo não trava essa repetição; um subgrupo continua com **um** equipamento só.
- **Caixa que abre e não vende nada: PODE ocorrer.** Testado em localhost (casca, 01/12/2026): com zero venda o resumo, as etapas 1 a 3 do Fechamento e o fechamento final funcionam, sem NaN, com esperado = contado quando a contagem bate; a leitura simulada dá zero em tudo. Com a API real e sem venda, o mapeamento dos totais devolve zeros (testado na função pura); **a rota real não foi testada**.
- **Feriados: cadastro NOSSO** (não o calendário nacional). **Não existe ainda:** falta o cadastro de feriados e a regra de como a faixa "Feriado" age no dia (substitui a do dia da semana?); hoje a faixa "Feriado" é ignorada e vale o dia da semana.
- **Fonte do nome da máquina: PATRIMÔNIO (decidido pelo Washington, 01/12/2026; o Rodrigo ainda não confirmou).** O nome da máquina é cadastrado no bem de RET - Patrimônios; no grupo Informática o campo é obrigatório. No subgrupo de VND - Grupos de Vendas vincula-se o equipamento (bem do Patrimônio). Campos do subgrupo, conforme o texto colado por ele: nome histórico da máquina (escolhido entre os nomes que aparecem nas vendas da API), nome atual da máquina (hardware, o do bem), patrimônio vinculado e horário de funcionamento. **Já implantado** (P-64 E2 e P-66): campo no bem, obrigatório em Informática, bloco "Dados do equipamento" no subgrupo, nome histórico da API. **Equipamento e horário continuam OPCIONAIS no subgrupo (decidido pelo Washington, 01/12/2026):** o subgrupo salva sem equipamento e sem horário; nenhuma trava nova. Sem mudança no código. **VND - Computadores** continua só como leitura de reserva (subgrupo antigo com `computerId`); o que fazer com ele fica pendente (dúvida 5).
- **Migração dos horários e computadores antigos (P-64, dúvida 5):** sem resposta. Precisa: em quais dias valem os horários antigos; subgrupo sem bem no Patrimônio fica sem equipamento ou se cria o bem; tabela de "o que vira o quê" aprovada antes de mexer.

## P-71 — Produção Inteligente (PDF de 4 páginas, 01/12/2026)
Documento "Especificação – Módulo de Produção Inteligente" (versão "(1)", recebida do Zé). Levantamento, decisões e plano em **`docs/PRODUCAO_INTELIGENTE.md`**.
**Respondido (Zé, 01/12/2026):** (1) massa base = **produto intermediário** com ficha e estoque (FAB. PRÓPRIA BASE); (2) filiais, franquias e parceiros no **mesmo sistema** (lista de empresas de Configurações › Empresa); (3) canais com preço próprio = **subgrupos de venda (VND)** que já existem; custo único, CMV % = custo ÷ preço do canal; (4) nível do profissional: **mantém os 5** de hoje.
**F1 feita (01/12/2026):** ciclos no bem de produção (vários; batida/fornada ou contínuo; kg, g, litro, unidade ou utensílio; mín./máx.; tempo por ciclo ou por unidade; peso do pedaço) e equivalência entre utensílios; sem migração (o bem antigo é lido como um ciclo até ser editado).
**Plano:** F1 ciclos dos equipamentos e equivalência dos utensílios · F2 locais e vínculos · F3 ficha (massa base, peso unitário, equipamento principal) · F4 pedido/estoque/ordem · F5 motor de ciclo · F6 cronograma · depois canais/preço e nutrição (TBCA).
**Respondido (Zé, 01/12/2026, segunda rodada):** (a) "sócio" = a **"Empresa do mesmo grupo"** de hoje; (b) mínimo/máximo **só o do Compras**; (c) TBCA: **a empresa baixa o arquivo, o sistema importa** (até lá, TACO); (d) "estou ciente": **só administrador ou quem gerencia a produção**.
**Revisão de qualidade (01/12/2026, fim da tarde) — corrigido:** (1) o estoque passou a seguir o modelo da unidade gravado no pedido também na entrada da produção e na sobra (antes, unidade "direto da produção" deixava estoque fantasma e o inverso deixava saldo negativo); (2) a prévia do motor desconta o estoque livre como o envio (o "estou ciente" aparece antes de enviar); (3) o mínimo da masseira vale por batida; (4) sem peso em alguma ficha, a ordem da massa base não sai com massa a menos; (5) "massa junto com os pedidos" só com estoque e unidade KG/G, e a massa feita para um pedido fica reservada até o pão consumir; (6) cozinha cadastrada antes das empresas não trava pedidos (a lista avisa "Completar"); (7) no cronograma o pão espera a massa do mesmo pedido; (9) o "estou ciente" desmarca quando o bloqueio muda; (10) quantidade 0 tira o produto do pedido; (11) a masseira é buscada primeiro na etapa de misturar; (12) a opção da massa avisa unidade e estoque; (13) planilha: custo vazio em branco, sem fórmula no Excel, preço do canal em centavos. **Aceito como está:** (8) a revisão local (sem login, usuário "local") pode liberar, como em outras telas; (14) duas linhas do mesmo cargo na mesma etapa ocupam uma pessoa (são partes do tempo, em sequência). **Fica para o Rodrigo:** a ordem automática da massa produz a massa toda, sem descontar o estoque livre da própria massa.
**Pendências fechadas (01/12/2026, tarde):** (h) **equipe por cargo** cadastrável em MER - Locais de Produção (o cronograma espera a pessoa do cargo ou do cargo alternativo; vazio = não limita) — falta só preencher os números; (i) **massa base junto com o pedido** virou opção do produto intermediário ("Produzir esta massa junto com os pedidos…", **desligada por padrão**; ligada, gera antes a ordem da massa em kg) — falta decidir se liga; **reposição** passa pelo motor de ciclo (abaixo do mínimo pede "estou ciente"); **planilha dos preços por canal** em MER - Produtos (botão "Preços por canal"); **feriados** nos dias úteis do link do fornecedor.
**Preço por canal feito (01/12/2026):** no cadastro do produto, um preço por subgrupo de VND com CMV % e margem do canal. **Regra adotada (confirmar):** (j) margem do canal = preço ÷ custo − 1 (a mesma conta da margem do produto); (k) o custo é o do Compras (embalagem ÷ quantidade), ainda não o custo da ficha técnica para o produto fabricado.
**F4, F5 e F6 feitas (01/12/2026):** unidade no pedido, cozinha que atende, regra entre as partes e modelo por unidade; motor de ciclo com sugestões e "estou ciente"; cronograma no mapa e prazo no pedido. **Regras adotadas sem resposta (confirmar com o Rodrigo):** (e) a regra entre a cozinha e a unidade segue o vínculo da parte que não é a matriz; (f) "quem gerencia a produção" = permissão `producao_lancar` (ou administrador); (g) o cronograma de um dia futuro começa às 05:00 (turno da manhã). **Ainda a decidir:** (h) quantas pessoas de cada cargo trabalham por turno (sem isso o cronograma não espera por gente); (i) a massa base deve gerar sozinha a ordem do produto intermediário?
**F3 feita (01/12/2026):** ficha com massa base, peso por unidade, equipamento principal (um só), cargo alternativo e avisos pelos ciclos dos equipamentos (sem bloquear).
**F2 feita (01/12/2026):** MER - Locais de Produção (cozinha, unidade, unificada/individual, unidades atendidas) e Regra por vínculo; Local de produção no produto; mínimo/máximo lidos do Compras.

## P-72 — Ficha do Produto de Produção, Etapa 1 (PDF de 17 páginas, 02/12/2026)
Documento do Rodrigo "Ficha do Produto de Produção — Etapa 1 (Conceito)". **Regra de precedência dele:** onde as especificações anteriores (P-71) ou o código divergirem, **vale este documento**. Ele pede um relatório de confronto **antes de alterar código**, e só depois a aprovação.
**Feito (02/12/2026):** relatório em `docs/ficha-produto/confronto-ficha-etapa1.html` (PDF ao lado): 54 linhas de confronto; 14 convergentes, 17 parciais, 13 divergentes, 10 não implementadas; conflitos de modelo A–D; plano de 9 passos (≈ 31–38 dias). **Nenhum código alterado.**
**Mudanças de rumo que ele traz:**
- o fabricado **nasce na Ficha**, não no Compras;
- "processo" (assa, frita…) vira cadastro da empresa, ligado ao equipamento (N:N);
- o produto usa **vários utensílios** em un ou kg;
- o mínimo é **escolhido** e o múltiplo vira interruptor;
- ciclos **só informam**, sem sugerir arredondar;
- 3 modelos de pedido, com o **estoque de horário**;
- horário limite por **leitura reversa**;
- cadastro geral em 5 etapas, com só 3 unidades e preço sugerido com os centavos para cima em múltiplos de 5.

**Aguardando o Rodrigo:** aprovação do plano e as 12 dúvidas da seção 5 do relatório:
1. base não vendido;
2. montado sem equipamento;
3. sugestão do motor na ordem;
4. migração dos fabricados pelo grupo;
5. conversão das unidades DZ/G/ML/MI/CX;
6. nomes com número e código de barras repetido;
7. processo × etapa;
8. etapas 2–4 em JS ou React;
9. quem aprova o estoque automático;
10. o que é "grupo de equipamentos de produção";
11. arredondamento do preço;
12. `/novo/` na Vercel ou no Cloudflare.

### P-72 — RESPONDIDA (Rodrigo, 02/12/2026)
PDF "Respostas às 12 dúvidas", versão de 4 páginas. **Plano aprovado:** começar pelos passos 1 a 3, com o plano de arquivos antes do código e o SQL antes de cada migration.
1. **Final ou base, sem "ambos".**
   - A Ficha pergunta "esse produto é final ou base?".
   - O base nunca é vendido e não tem preço: só identidade, código interno e ficha técnica.
   - A quantidade do base sai sozinha da ficha técnica dos finais pedidos e gera a ordem do base. Isso **responde a P-71 (i)**: sim, a base gera a própria ordem.
   - Vendido em pote = outro produto final, com a base dentro.
2. **Montado sem equipamento.**
   - Se a base com equipamento vem do estoque, pede-se de 1 em 1.
   - Se a base é feita na hora, o mínimo e os múltiplos vêm do ciclo dela. Exemplo: pão de ló, 5 na 70x60 ou 2 na 30x70.
3. **Ordem de produção:** não sugere nem trava. O pedido já nasce amarrado ao equipamento, ao utensílio e à quantidade da Etapa 1. **Saem** a sugestão "completar a fornada" e o "estou ciente" do motor (P-71).
4. **Migração dos fabricados aprovada, com os grupos renomeados.**
   - FAB. PRÓPRIA → **FAB. PRÓPRIA PROD FINAL** (final).
   - FAB. PRÓPRIA BASE → **FAB. PRÓPRIA PROD BASE** (base).
   - Todos com a ficha **pendente** até revisar a Etapa 1.
   - Mostrar o SQL antes de aplicar.
5. **Só 3 unidades (kg, L, un), aprovado.**
   - DZ → 12 un, G → kg, ML → L.
   - **A dúzia sai também da venda.**
   - Mostrar o SQL antes.
6. **Dados fora da regra (nome com número, código de barras repetido): corrigir todos agora.**
   - Nada para de funcionar: a listagem de produtos mostra um **ícone de alerta (exclamação)** em cada produto fora da regra.
   - Quando tudo estiver corrigido, liga-se a trava, inclusive o UNIQUE do código de barras.
7. ~~**Duas listas com nomes diferentes:** "Tipo de processo" (como fica pronto), cadastrado pela empresa e ligado ao equipamento; as 9
   etapas fixas continuam como etapas da ficha técnica (Etapa 5).~~ **SUPERADA em 09/12/2026** pelo PDF "Ficha do Produto - Estrutura e
   Processos" (aprovado para implementar pelo Zé em 10/12/2026): **um catálogo só**, a tabela `tipos_processo` da empresa, com a carga
   inicial dos 19 processos do PDF; a Ficha Técnica antiga lê dela e os 9 grupos antigos fazem par com o catálogo (Bloco A,
   `docs/ficha-produto/estrutura-e-processos.md`). Receber e Higienizar ficaram sem par: pergunta 9 do plano.
8. ~~**Etapas 2 a 4: opção (a).** A Ficha abre essas etapas no formulário atual, num caminho só.~~ **SUPERADA em 03/12/2026** (Zé, decisão técnica): opção **(b)**. O cadastro de produtos inteiro foi para React + TypeScript (/novo/produtos, PR #198) e a Ficha abre as Etapas 2 a 4 nele. Continua um caminho só. Loja, Promoção e Fiscal ainda serão refinadas.
9. **Pedido por estoque, três modos:**
   - **automático:** abaixo do mínimo, a ordem sai sozinha;
   - **semiautomático:** a ordem é gerada, mas só segue com o aval de um responsável;
   - **manual:** alguém pede.

   Quem aprova e é avisado: **o responsável do setor/cargo do produto.**
10. **Equipamentos de produção:** **sem categoria nova.** Ficam no grupo "Equipamentos" do Patrimônio; é o vínculo com área e setor que diz que são da produção.
11. **Preço sugerido:** arredonda para cima. **O valor do arredondamento não fica fixo no código:** é uma opção no cabeçalho da tabela de preços, ao lado de produto, margem e porcentagem. Exemplo com 5: 7,31 → 7,35 e 7,35 → 7,35.
12. **`/novo/` pode ser publicado na Vercel**, enquanto o site não sai dela.

**Módulo novo anunciado (Gestão de Pessoas, ainda a criar):**
- **Estrutura:** Área › Setor › Subsetor, com cadastro de cargo e de colaborador.
- **Área:** não tem ficha.
- **Setor:**
  - todo setor tem ficha, com horário, escala e regime;
  - nela se vinculam colaboradores, produtos, patrimônio e atividades;
  - tem um gestor e pertence a uma área.
- **Responsável:** todo procedimento (inclusive a ordem de produção) aponta um setor/cargo responsável.

**Pedido do Rodrigo:** deixar o ponto de vínculo pronto no código antes de o módulo existir.

## P-74 — Estoque de horário (operação) e cadastro geral (seção 9): o que falta decidir (03/12/2026)
**DECIDIDA em 07/12/2026 (Zé, com base no que o Rodrigo já tinha dito) → ver P-76.** As perguntas ficam abaixo como registro.
O cadastro dos estoques de horário (EH.01 a EH.06) e a ligação com o produto na Ficha (E1.32) estão feitos (migration 0029, PR #199).
Ficam para o Rodrigo decidir:

**Estoque de horário: a operação do dia**
1. **Pedido automático (pedido fixo diário).** Em que momento ele sai para a produção: no horário limite? Na véspera? A que horas?
2. **Pedido manual do gerente.**
   - Depois do horário limite, o sistema trava o pedido ou só avisa?
   - Quem pode pedir: só o gerente, ou o responsável do setor/cargo do produto (resposta 9 da P-72)?
3. **Loja puxando pelo celular do setor (RN12).**
   - Quem pode puxar?
   - Puxa sempre no utensílio padrão da Ficha (ex.: 1 assadeira)?
   - O celular é de um setor fixo, ou a pessoa escolhe o setor?
4. **Sobra no fim da janela (RN13).**
   - O sistema aplica a regra sozinho, ou alguém conta e confirma a sobra?
   - "Passa para o próximo estoque": é o próximo do mesmo dia que atende o mesmo produto? E se não houver?
   - "Reaproveitamento (processo próprio)": vira o quê no sistema? Um estoque de reaproveitamento, uma ordem ou uma baixa com motivo?
5. **Onde fica o cadastro.** Ficou em "MER - Estoques de Horário", em Cadastros Geral Produção. O documento fala em "Configuração de estoque". O lugar está bom?

**Cadastro geral (seção 9): mexe no formato de TODOS os produtos (migração em massa: pede aprovação antes)**
6. **Embalagem em níveis (G1.06/G1.07) com só 3 unidades.** DZ → 12 un, G → kg e ML → L já estão decididos.
   - **MI (milheiro):** vira 1.000 un?
   - **CX:** passa a ser só um nível de embalagem ("caixa → 20 unidades → 860 ml")?
   - "A dúzia sai também da venda": como fica o preço do que era vendido por dúzia (preço por unidade = preço da dúzia ÷ 12)?
7. **Peso variável (G1.08).**
   - Junta "quantidade aproximada" com "vai para balança", ou a balança (TNP) continua separada?
   - "Peso real informado na entrada da nota": em qual tela isso entra?
8. **Vendido / insumo / embalagem ou material de uso (G2.01–G2.03).**
   - Substitui o tipo "revenda/transformação"?
   - Para migrar os produtos de hoje: revenda → vendido, transformação → insumo? Algum pode ser os dois?
9. **Nome final (G1.09: nome + marca + conteúdo, ex.: "Talento Garoto 85 g").**
   - Substitui a descrição de hoje ("NOME 85 G")? A descrição vai para o PDV e para o app de produtos.
   - O conteúdo sai como "85 g" ou como "0,085 kg"?
10. **Preço sugerido (G3.05, resposta 11).** O valor do arredondamento fica "no cabeçalho da tabela de preços". Qual tela é essa: a lista de produtos, a planilha de preços por canal ou uma tela nova de tabela de preços? Esse valor vale por empresa?
11. **Reajuste automático (G3.06).**
    - Quando o custo muda (na conferência da nota), o preço muda sozinho, ou só avisa?
    - Vale para os canais de venda também?
12. **Insumo (G2.05–G2.07).** O nome comum e a TACO passam a ser editados no próprio produto, gravando no MER - Ingredientes de hoje (um caminho só)?
13. **Transferível (G2.08).** Só o campo agora (sim/não), sem o módulo?
## P-75 — Revisão da Ficha, do cadastro de produtos e da Produção (04/12/2026)
**DECIDIDA em 07/12/2026 (Zé, com base no que o Rodrigo já tinha dito) → ver P-76.** ~~PT.04 ao pé da letra: a masseira sem a cuba fica pendente~~ **SUPERADA em 07/12/2026** → ciclo em kg ou litro dispensa utensílio (P-76).
Feita depois da publicação dos PRs #192–#200. Os defeitos técnicos foram corrigidos no ramo `fix/revisao-ficha-produtos-20261204`.
Ficam aqui o que foi **adotado sem o Rodrigo confirmar** e o que **depende dele**.

**Adotado (a confirmar):**
- Um produto base com a ficha pendente não trava o pedido do final que o usa (`dist/producao/servico.js`, ordem da massa).
- O estoque de horário conta como "sem estoque" na Produção até a operação do dia ser decidida (P-74, itens 1 a 4).
- PT.04 ao pé da letra: um equipamento por ciclo sem utensílio fica **pendente**. Exemplo: a masseira sem a cuba cadastrada como utensílio.
- A descrição que vai para o PDV segue a regra do cadastro (nome + quantidade + unidade), também quando a Ficha salva. O peso sai do nome e vai para a quantidade do cadastro. Isso não decide a P-74, item 9 (nome final): só para de uma tela desfazer a outra.
- Trocar de final para base na Ficha pede antes tirar os locais de venda e as promoções. Nada some sem aviso.
- O rascunho da Ficha fica só na aba do navegador (sessionStorage) até salvar. Não é dado do sistema.

**Feito só em parte, ou não feito (não estava registrado):**
- ~~**RN10/RN11:** o horário limite por leitura reversa espera o tempo de processo da Etapa 5. Até lá o horário é manual, com o aviso.~~
  **FEITO em 21/12/2026** (ramo `feat/pendencias-nome-base-horario-20261221`): o Como se pede mostra, abaixo do horário limite, "Pela
  ficha técnica, 630 un levam 2 h 10 min: pedir até 05:50" (fim da janela − tempo de produção da ficha padrão do produto) e o botão
  "Usar 05:50". No pedido direto a conta sai para o pedido mínimo e para o máximo; no estoque de horário, para a quantidade fixa diária
  (sem ela, o máximo). Sem ficha, sem tempo nas etapas ou sem janela, o horário continua digitado, com o aviso de RN11.
  **Pergunta para o Rodrigo:** o horário limite deve sair **sozinho** (sem o botão) e por qual quantidade: o pedido máximo (garante
  qualquer pedido) ou o mínimo? Até ele responder, é sugestão e quem cadastra escolhe.
- **RN14:** consumo por janela, sobra projetada e histórico do mesmo dia da semana. Depende da operação do estoque de horário (P-74).
- **Resposta 9:** automático, semiautomático e manual estão gravados na Ficha, mas a Produção ainda não usa. A reposição continua como sugestão que qualquer responsável aprova.
- **RI04:** o aviso aparece dentro da Ficha, quando alguém a abre. Ninguém é avisado na hora em que o Patrimônio muda.

**Perguntas para o Rodrigo:**
1. **RN01, venda sem a Etapa 1.** Hoje 560 fabricados ainda não têm a Etapa 1 e continuam sendo vendidos. A venda deve travar até a Etapa 1 ser feita? Travar agora tira esses produtos do PDV.
2. **Preço do produto base.** O preço antigo do base fica guardado, sem aparecer. Apagar ou manter guardado?
3. **Grupo do fabricado (E2.02).** Hoje o grupo fica fixo em FAB. PRÓPRIA PROD FINAL ou PROD BASE, e só o subgrupo é escolhido. O documento manda escolher o grupo na Etapa 2. O que vale?
4. **Equipamento de produção (resposta 10).** Hoje vale a categoria MAC. Deve valer, em vez disso, o "É utilizado na produção?" do Patrimônio, ou o vínculo com área e setor?
5. **Pedido ao estoque, nos modos automático, semiautomático e manual.**
   - Em que momento a ordem sai?
   - Quem aprova o semiautomático: o responsável do setor ou do cargo do produto?
6. **Ordem da massa do base.** A quantidade sai exata, das fichas técnicas dos finais? Ou arredonda para o mínimo e os múltiplos da Ficha do base (por exemplo, a cuba de 25 kg)?
7. **"Pede do estoque? sim/não" por unidade** (P-71 F4, em MER - Produção do Produto). Esse campo convive com os 3 modelos da Ficha. Quando os dois discordam, qual vale?
8. **Masseira.** O utensílio dela é a cuba? Todo equipamento por ciclo precisa de ao menos um utensílio (PT.04)?

## P-76 — Pendências da Ficha e do cadastro decididas pelo Zé (07/12/2026)
**Quem decidiu:** Zé, em 07/12/2026, com base no que o Rodrigo já tinha dito. Ele não quis responder de novo ao que já tinha falado. Cada item cita de onde veio. Se o Rodrigo discordar de algum, muda só aquele item.

**Substitui:** as perguntas abertas da P-74, da P-75 e as 8 dúvidas da call de 04/12 (`docs/ficha-produto/call-rodrigo-20261204-cadastro-unico.html`).

### Itens que já tinham resposta do Rodrigo
- **Grupo do fabricado (P-75 n.º 3):** fica o grupo FAB. PRÓPRIA PROD FINAL ou BASE, e o subgrupo (Panificação, Confeitaria…) é escolhido na Etapa 2.
  - Fonte: resposta 4 (o grupo define a origem) e a planilha "NOVO SISTEMA PRALÍS", que usa "FAB. PROPRIA - PANIFICAÇÃO".
- **Pedido ao estoque (P-75 n.º 5):** três modos.
  - Automático: abaixo do mínimo, a ordem sai sozinha.
  - Semiautomático: a ordem nasce e espera o aval do responsável do setor do produto.
  - Manual: sem sugestão.
  - Fonte: resposta 9.
- **Ordem da massa do base (P-75 n.º 6):** sai exata, somada das fichas técnicas dos finais pedidos. As batidas da masseira são só informadas.
  - Fonte: respostas 1 e 3.
- **Preço guardado do base (P-75 n.º 2):** fica guardado e não aparece. O base não é vendido.
  - Fonte: resposta 1 e a regra "nunca apagar dados".
- **Um cadastro só (call 04/12):** a porta de entrada é MER - Produtos → Novo produto, onde se escolhe terceiros ou fabricação própria. "MER - Ficha do Produto" deixa de ser porta: os fabricados viram um filtro da lista de produtos.
- **Vários equipamentos (call 04/12):** um equipamento principal define o mínimo e os ciclos. Os outros entram na Etapa 5, por etapa do processo.
  - Fonte: RN08 e a Etapa 5.
- **Quem pede ao estoque (call 04/12):** um setor da árvore de áreas e setores. O cargo entra quando houver a Gestão de Pessoas.
  - Fonte: resposta 9 e a call.
- **Duas regras de pedido (call 04/12):**
  - Loja → estoque: de quanto em quanto a loja pede (padrão: de 1 em 1).
  - Estoque → produção: o utensílio da Etapa 1 (ex.: caixa de 48).
- **Peso da unidade (call 04/12):** é a mesma gramatura (quantidade individual) do cadastro, que entra na descrição e no nome final. É um campo só.
- **Repetição do pedido direto (call 04/12):** usa o "agendar pedido" que a Produção já tem, com repetição e tarefa na Agenda.

### Itens que são recomendação, com base nas ideias do Rodrigo
- **Venda sem a Etapa 1 (RN01, P-75 n.º 1):** não trava agora. A lista marca com "!" e tem o filtro "Fabricados sem a Etapa 1". A trava liga quando todos estiverem feitos. Fabricado novo já nasce na Ficha.
  - Fonte: é o mesmo caminho que ele escolheu na resposta 6.
- **Equipamento de produção (resposta 10, P-75 n.º 4):** é o bem marcado "É utilizado na produção? = Sim" no Patrimônio, ou com o local num setor da área de produção (nome começando por PROD, nele ou acima na árvore). Deixa de valer a categoria MAC. Bem de antes da pergunta, com ciclo ou capacidade, conta como Sim (é o que a tela do Patrimônio já mostra).
- **"Pede do estoque?" por unidade × os 3 modelos (P-75 n.º 7):** vale o modelo da Ficha. Sai o "pede do estoque" por unidade (o valor antigo fica guardado e não é mais lido); fica só a conferência por unidade.
  - Fonte: a regra de precedência do documento da Ficha.
- **Equipamento sem utensílio (P-75 n.º 8):** se o ciclo é em kg ou litro (masseira 40 kg, fritadeira 20 L), dispensa utensílio, e a Ficha pede a unidade e o mínimo digitado e informa quantas batidas o máximo dá. O ciclo contado em utensílios exige utensílio.
  - Fonte: call ("fritadeira, não vai nenhum utensílio") e a planilha.
- **Freezer:** o processo "Armazena" é cadastrado pela empresa. O freezer é o equipamento e a caixa é o utensílio (ex.: coxinha, 48 por caixa).
- **Estoque de horário no dia a dia (P-74, itens 1 a 5):**
  - O pedido automático é gerado à meia-noite, para o dia, um por janela.
  - O pedido manual é feito pelo responsável do setor até o horário limite. Depois disso o sistema avisa, não trava.
  - A loja puxa pelo celular: vê só o que tem saldo na janela atual e pede pelo utensílio padrão.
  - No fim da janela, alguém lança a sobra (como a coluna SOBRA da planilha), e o sistema aplica a regra do estoque: próximo, reaproveitamento (baixa com esse motivo) ou perda.
  - O cadastro continua em MER - Estoques de Horário, e há o "+" na Ficha.
- **Cadastro geral, seção 9 (P-74, itens 6 a 13):**
  - MI = 1.000 unidades.
  - CX passa a ser só embalagem.
  - O que era vendido por dúzia passa a preço por unidade = preço da dúzia ÷ 12.
  - O peso variável junta com o "aproximado". A balança (TNP) continua separada. O peso real entra na conferência do recebimento.
  - Revenda vira "vendido" e transformação vira "insumo" (pode ter os dois).
  - O PDV continua com a descrição; o nome final fica à parte.
  - O arredondamento do preço sugerido vai no cabeçalho de "Preços por canal" e vale por empresa.
  - O reajuste automático só muda o preço se estiver ligado; senão, avisa.
  - Nome comum do insumo e TACO são editados no próprio produto e gravam em MER - Ingredientes.
  - Transferível: só o campo, por enquanto.
  - **Qualquer migração em massa tem o SQL aprovado pelo Zé antes.**

### Dependem de gente da produção, não do Rodrigo
- **Conferência dos 72 pães da planilha** (`docs/ficha-produto/conferencia-etapa1-panificacao.csv`).
- **Receita real do pão de sal**, para a Etapa 5.

### Onde está no sistema
- **Parte 1 (ramo `feat/decisoes-p76-parte1`):**
  - equipamento de produção pelo uso na produção ou pelo local;
  - masseira e fritadeira por batida, sem utensílio;
  - vale o modelo da Ficha para todas as unidades;
  - um cadastro só: os fabricados são um filtro de MER - Produtos, e o cartão "MER - Ficha do Produto" saiu;
  - equipamento principal, setor responsável e peso da unidade na Ficha.
- **Parte 2 (ramo `feat/decisoes-p76-parte2`, migration 0044):**
  - a reposição segue o modo da Ficha: o automático sai sozinho (para hoje, na janela sugerida, quando a tela de Pedidos ou o Mapa abre e depois do abastecimento); o semiautomático vira sugestão que espera o aval; o manual não sugere;
  - a loja pede ao estoque de N em N (`pedido_loja`, vazio = de 1 em 1); o estoque pede à produção pela regra da Ficha;
  - no pedido direto, a Ficha leva à MER - Agenda de Produção (repetição e tarefa na Agenda).
  - **Limite conhecido:** o aval do semiautomático mostra o setor responsável, mas qualquer responsável da lista pode dar o aval. Restringir ao responsável do setor precisa ligar a pessoa ao setor (Gestão de Pessoas, ainda não existe).
- **Parte 3 (ramo `feat/decisoes-p76-parte3`, migration 0045; o Zé decidiu em 07/12/2026 gravar o dia a dia em tabela):**
  - pedido do dia por estoque de horário, criado a partir da meia-noite (quando a Produção abre no dia):
    - automático: vai direto à produção com a quantidade fixa;
    - manual: fica "para fazer" e, depois do horário limite, a tela avisa e não trava;
  - o abastecimento do pedido põe o real no estoque da janela (servidor; sem internet, manda depois);
  - tela nova MER - Estoque de Horário do Dia (celular):
    - a loja vê só o que tem saldo na janela de agora e puxa pelo utensílio padrão;
    - no fim da janela, alguém conta a sobra: a contagem vale e a diferença fica registrada;
    - a sobra segue a regra do estoque.
  - **Limites conhecidos:**
    - Com mais de uma unidade (Configurações › Empresa), o pedido automático não sabe qual unidade pede: fica "para fazer", com o motivo.
    - Na regra "passa para o próximo", sem próximo estoque no dia, quem lança escolhe reaproveitamento ou perda.
    - "Gerado à meia-noite" quer dizer: na primeira vez que a Produção abre no dia (não há tarefa no servidor).
- **Parte 4 (ramo `feat/decisoes-p76-parte4`, migration 0046), seção 9 com dados medidos em produção em 07/12/2026:**
  - **O que o produto é (G2.01 a G2.03) e transferível (G2.08):** quatro marcações novas.
    - A regra "revenda vira vendido, transformação vira insumo" **não foi usada**: na prática, revenda/transformação era só comprado/fabricado (1.931 comprados como revenda; 449 dos 458 fabricados como transformação).
    - O Zé decidiu em 07/12 preencher **pela origem e pelo uso**: vendido = fabricado final ou comprado com preço de venda (2.378 ativos); insumo = fabricado base (0 hoje).
    - O comprado que é ingrediente de ficha técnica também seria insumo, mas hoje não há ficha técnica cadastrada. Material de uso fica para quem marcar (ex.: bandejas e copos sem preço).
    - O tipo antigo fica guardado.
  - **Só 3 unidades de estoque (UN, KG e LT):**
    - DZ, MI e CX não aparecem em nenhum produto real. DZ e MI saíram das escolhas; CX continua como embalagem.
    - Os 11 produtos com G ou ML como unidade de estoque eram vendidos por unidade (ex.: BRAHMA LATA 350 ML). O Zé decidiu em 07/12 passá-los a **UN**; o conteúdo e o preço não mudam, e não havia saldo nem movimento.
    - O servidor e a importação do app seguem a regra.
  - **Peso variável:** é o "aproximado" (nenhum produto usa hoje). O peso real entra na quantidade recebida, na conferência do recebimento. A balança (TNP) continua separada.
  - **Preço sugerido (G3.05):** arredonda para cima em múltiplos do valor da empresa (1 a 100 centavos; o padrão 1 é só nos centavos). ~~Fica no topo de MER - Produtos~~ **SUPERADA em 08/12/2026**: fica no bloco de preços do cadastro do produto, junto do V. Venda calculado e dos preços por canal, como a decisão da seção 9 pedia ("vai no cabeçalho de Preços por canal"). No topo da lista ficava solto (Zé: "isso tá perdido aí"). Só o administrador muda; quem não é vê o valor da empresa.
  - **Fica para depois:**
    - reajuste automático quando o custo muda na conferência (hoje nenhum produto tem o cálculo automático ligado);
    - nome comum e TACO editados no próprio produto (MER - Ingredientes está vazio em produção).
- **Cadastro de produtos sem campo repetido (Zé, 08/12/2026):** o que o cadastro básico já diz não se digita de novo.
  - **Sai o bloco Transformação** (precisão, quantidade, unidade, produto e ref. receituário): o peso é o de "Cada unidade tem quanto?" (call 04/12: "um campo só"), o aproximado é o "Peso variável?" e o ingrediente da receita vem de MER - Ingredientes. A Produção já convertia pelo peso do cadastro.
  - **Sai a escolha Revenda/Transformação:** vale "O que é este produto?". O tipo de antes fica guardado; o produto novo ganha "transformação" só quando é insumo e não é vendido.
  - **Saem as Conversões de unidade:** o recebimento oferece a embalagem do Como se compra (ex.: CX = 360 UN) quando o que vem dentro é a unidade do estoque.
  - **Nada é apagado:** transformação e conversões já salvas continuam no produto; a Produção ainda lê a transformação onde falta o peso, e o recebimento ainda aceita as conversões de antes.
  - ~~**Total da embalagem:** a frase do Como se compra mostra a conta (360 unidades de aproximadamente 56 G = total aproximado de 20,16 KG).~~ **SUPERADA em 09/12/2026** → ver "Como se compra encadeado" abaixo.
- **Como se compra encadeado, referências de compra e de venda (Zé, 09/12/2026; regras em `servidor/shared/src/produto/compra.ts`):**
  - **Um select só** para "Como este produto é comprado?": UN, KG, LT, UN/CX, UN/FD, UN/PCT, UN/SC, UN/PLT. Depois, a cada nível, "Dentro da UN/PLT de <produto> tem?" (outra embalagem, UN, KG ou LT) e "Quantos?", até chegar em KG/LT (aceita decimal: 500 g = 0,500 KG) com "exatos ou aproximados" (peso variável), ou numa UN sem nada dentro. G e ML não entram mais na compra.
  - **Referências de compra:** cada nível (menos o KG/LT do fim) é uma forma de comprar, ex.: "UN/PLT DE LEITE EM PÓ C/ 5 UN/CX C/ 40 UN/PCT C/ 0,400 KG". A loja marca as que compra (1 ou mais) e uma é a **principal**: o custo da embalagem de compra é dela.
  - **Unidade de estoque: a regra de antes.** UN antes do KG/LT (ovo, garrafa) conta em UN; embalagem antes do KG/LT (pacote, saco) conta em KG/LT. Produto já cadastrado não troca a unidade.
  - **Referência de venda:** campo próprio (conteúdo + UN, KG, LT, G ou ML) e nome final = nome + conteúdo, **sem a marca** ("CX DE OVOS 360 UN", não "CX DE OVOS YANA 360 UN"). Sem conteúdo, é só o nome. A marca continua no campo Marca. *(No **produto base** de fabricação própria: **SUPERADA em 10/12/2026** → ver P-85, resposta 6: o nome da base leva a marca da empresa.)*
  - **"Para que serve este produto?"** é a mesma pergunta de antes (vendido/insumo), num select (Produção/transformação, Venda, Ambos) na etapa 1, com "Embalagem ou material de uso?". Não é obrigatória (produto importado sem marcação continua salvando).
  - **Nada convertido em massa:** o produto de antes é lido pelos campos de antes e passa ao formato novo quando é salvo. Os campos de antes (embalagem, quantidade, medida de compra, conteúdo) continuam gravados pela referência principal, e o Compras e a Produção seguem lendo os mesmos. Compra pela metade não trava o salvar: o produto liberado fica pendente em "como se compra", como antes.
  - **Recebimento:** aceita receber em qualquer referência marcada, com o fator dela.
  - **Pedido de compra escolhe a referência (09/12/2026, PR 2):** "Fazer o pedido" e o pedido urgente têm **Comprar em** (as referências marcadas e a unidade de estoque). Vem na principal; no produto de antes, na unidade de estoque, como era. A quantidade é digitada na referência e vira unidade de estoque ("= 160 KG no estoque"). O item da solicitação, da rodada e do pedido guarda `compraEm`; fornecedor, cotação e recebimento mostram "Pedimos 2 UN/PLT (160 KG)". **Teto, estoque e preço continuam na unidade de estoque** (nenhuma conta de dinheiro mudou).

## P-77 — Capacitação: o quiz só registra, sem nota mínima (decidida em 09/12/2026, Marco; DP bloco 15.1)
As fontes pedem o treinamento com vídeo e quiz e o registro de "quem fez, quando e com que nota", mas não dizem **nota mínima**, **quantas
tentativas** nem se o resultado **marca sozinho** o item "Capacitação inicial" do checklist da admissão.
- **Decisão (Marco, 09/12: "Sem nota mínima"):** só registra. O servidor corrige e grava a nota (0–100, acertos de total); cada tentativa
  é um registro novo, sem limite; nada é aprovado ou reprovado. SQL da 0061 aprovado no mesmo dia ("Ok, aprovo o SQL"), sem `nota_minima`.
- **Continua aberto:** ligar o resultado ao item "Capacitação inicial" do checklist da admissão (hoje marcado à mão pelo DP). Nota mínima
  ou limite de tentativas, se um dia vierem, pedem coluna nova em `dp_treinamentos` (migration).

## P-78 — Ponto pelo AFD da Portaria 671 (10/12/2026, Marco; DP bloco 10)
O ponto sai do aparelho (`dist/ponto.js`, CSV) e vai para o servidor lendo o **AFD** (leiaute oficial da Portaria MTP 671/2021, qualquer
relógio). SQL da 0063 e as decisões abaixo aprovados pelo Marco em 10/12 ("Aprovado, pode seguir"; confirmado pela sessão principal do DP: "Sim, os recomendados"). **Substitui a P-39**: o "ponto
manual — Cicluz" e o relatório em CSV saíram junto com a tela antiga; o ajuste agora é a camada separada abaixo.
- **D1:** batida de **relógio** nunca muda nem some (o banco recusa UPDATE, DELETE e TRUNCATE); o **arquivo de exemplo** (simulado, para
  testar) pode ser apagado inteiro, com os ajustes dele.
- **D2:** o dia é **ambíguo** quando o número de batidas difere do número de posições previstas: o encaixe pela proximidade (PLT §4.6) é só
  sugestão até alguém ajustar.
- **D3:** o leiaute antigo da Portaria 1510 (PIS) **não é lido**; a tela avisa "leiaute antigo".
- **D4:** o previsto vem do **posto do colaborador no servidor** (posto → horário, com `porDia`); o documento do aparelho
  `cicluz-jornadas-v1` não entra. Escala 12x36 e turno que passa da meia-noite ficam "não calculado".
- **R1 — pergunta ao Rodrigo:** qual o **prazo para justificar** uma pendência de ponto (e quem justifica)? Até a resposta, a lista de
  pendências do dia só mostra o que falta, sem prazo nem cobrança.
- **Também em aberto (revisão de 10/12):** (a) **batida a mais** (ex.: 06:00 e 06:01): hoje o dia só deixa de ser ambíguo com as quatro
  posições ajustadas; falta decidir se existe "descartar batida" ou se ajustar a posição de onde ela saiu basta (Marco/Rodrigo);
  (b) conferir o **CNPJ do cabeçalho** com o da empresa (hoje não confere: falta a fonte do CNPJ) e recusar o AFD com aviso de CRC/hash (hoje só avisa); (c) guardar as linhas
  "divergentes" (mesmo NSR, conteúdo diferente) numa quarentena (pede migration); (d) impedir que o **aprovador ajuste o próprio
  ponto** (Rodrigo).
- **Garantias da entrega:** relógio e exemplo não se misturam no mesmo dia (importar relógio em dia de exemplo é recusado, e o exemplo
  não entra em dia que já tem relógio); ajuste feito antes de importar é de relógio e nunca sai com o exemplo; batida com data depois
  de hoje vira linha com erro e o período do arquivo não passa de hoje.
- **Continua fora (para depois):** 10.7 horas extras e banco de horas (dinheiro); a API do relógio REP-P (entra como outra fonte em
  `servidor/api/src/dp/ponto-fontes.ts`); ligar o ponto à folha; justificativa pelo colaborador; ocorrência sugerida pela falta; espelho
  de ponto e AEJ. Os dados antigos de `cicluz-ponto-v1` ficam só no navegador onde foram digitados; nada foi migrado.
- **Revisão da #283 (10/12, Marco: "termine tudo que tem que terminar"; branch `fix/dp-10b-ponto-revisao-20261210`):** batida no fuso
  de São Paulo (o relógio de outro fuso é convertido; `fuso` guarda o original); "Gerar exemplo" dentro da trava e na mesma transação,
  com UMA gravação de ponto por vez na empresa; o período do cabeçalho é conferido contra os dias de exemplo; Importar AFD desligado
  enquanto envia; o Mapa da Loja lê as batidas do relógio do dia (simulado só sem ponto do relógio, com "(simulado)" no resumo);
  fontes de batidas num lote único (`ponto-fontes.ts`: arquivo, exemplo e, depois, a API).
- **Migration 0068 (SQL aprovado pelo Marco em 10/12: "Aprovo a 0065 (Recomendado)", inclusive apagar o exemplo; renumerada de 0065 para 0068 com o mesmo SQL porque a main recebeu 0065–0067 das Fichas antes):** **cadastro de
  relógios** (`dp_ponto_relogios`: nome, CNPJ/CPF do empregador como vem no cabeçalho, nº do REP com 17 dígitos e o **lugar** da árvore
  onde fica; cadastrar = quem importa; desativar = só o administrador, nunca apagar). A importação exige o relógio e **confere CNPJ/CPF e
  REP do cabeçalho** (resolve o item (b) acima: o CNPJ vem do relógio cadastrado, não da empresa). Chave da batida = **relógio + NSR**
  (no REP-P o nº do REP é igual em toda instalação); o exemplo usa CNPJ + REP de exemplo. Hash da linha e do arquivo = **HMAC** com a
  subchave de busca dos dados pessoais; hash do REP-P **cifrado** (com o SHA-256 puro dava para achar o CPF por força bruta). O exemplo
  antigo foi apagado pela migration (levava CPF real com hash sem chave); se houvesse ponto de relógio gravado, ela parava sem mudar nada.
  **Cobertura do dia por pessoa** (`shared/src/dp/ponto-cobertura.ts`): cobre a pessoa o relógio do lugar do posto dela ou de um lugar
  acima; o dia só está coberto quando todo relógio que a cobre (ativo, ou que mandou arquivo do dia) mandou arquivo; arquivo gerado no
  próprio dia cobre **até a hora da geração** (depois disso a posição fica "Aguardando arquivo", sem pendência). O Mapa da Loja usa a
  mesma cobertura: sem arquivo do relógio da loja da pessoa, ou depois da hora da geração, ela fica "ainda não é a hora", nunca "sem
  entrada". Decisões técnicas desta entrega (não de negócio): o rótulo do campo é "Documento do empregador" porque o site põe máscara de
  CPF em todo campo com "CPF" no rótulo; relógio com o mesmo CNPJ e REP em duas lojas não é recusado (o REP-P repete o número): quem
  importa escolhe o relógio, e escolher o errado não tem como ser detectado.
- **O que falta SÓ por causa do aparelho (relógio novo, semana que vem):** (1) **modelo e fabricante** do REP-P e se é REP-P, REP-C ou
  REP-A (muda o tipo de marcação: 7 ou 3); (2) **como a API entrega**: o AFD inteiro (o melhor: entra como `loteDoTexto`) ou marcações
  soltas (aí `loteDaApi` monta as linhas do leiaute 671), com endereço, autenticação, limite de chamadas e se tem webhook ou só
  consulta; (3) os **dados do relógio** para o cadastro que já existe (0068): CNPJ/CPF do empregador que ele grava, número do REP (no
  REP-P, o registro no INPI, igual em toda instalação), em qual loja fica e nome; (4) **de quanto em quanto tempo** buscar (o dia de hoje fica "aguardando
  arquivo" depois da última busca); (5) onde guardar o **segredo da API** (variável de ambiente no Coolify, nunca no código); (6) o
  **fuso** que o aparelho grava (o leitor converte, mas é bom conferir); (7) o **certificado/assinatura** do AFD (.p7s): hoje a linha de
  assinatura é ignorada; conferir a assinatura pede a cadeia do fabricante.
- **Continuam pendentes e NÃO foram inventados:** horas extras e banco de horas (dinheiro, 10.7) e o prazo para justificar (R1, Rodrigo).

## P-78 — Operação do setor: avaliação do patrimônio, insumo e rotina (decidida em 10/12/2026, Marco; DP bloco 14c)
As fontes (conversa Rodrigo × Marco de 03/12, L410–441; Fase 9, L1123–1131; `DP-O-QUE-FALTA` 14.5–14.7) pedem os 4 estados do bem, a
manutenção com prazo, o insumo faltando virando solicitação a Compras e a agenda do colaborador nascida da ficha, mas não dizem quem
escolhe o prazo, como Compras recebe a solicitação nem o que fazer com o esboço "Vínculos do setor".
- **D1 (prazo):** quem confirma (DP ou gerente) escolhe a data; não há prazo padrão por motivo.
- **D2 (insumo):** vira o **pedido urgente** de Compras já preenchido (produto, quantidade na unidade de estoque, observação com o setor);
  o gerente escolhe o fornecedor e envia. Só depois de enviado a pendência fica confirmada, com a rodada (`solicitacao_ref`). Nada sai sozinho.
- **D3 (esboço):** sai só "Vínculos do setor" de `dist/avaliacoes.js` (bens e produtos ligados ao setor no aparelho). Individual, Equipe,
  Geral e Salvas ficam; Equipe › Produto passa a listar os produtos ativos do cadastro. Os vínculos antigos continuam no documento
  `cicluz-avaliacoes-v1` (não se apagou dado), sem uso.
- **D4:** SQL da 0064 aprovado ("Aprovo").
- **D5 (14.5, próxima entrega):** a rotina do setor vai para a lista "Rotina do setor" da Agenda, todo dia, sem hora, pelo modelo
  `rotina_area` que já existe (sem migration).
- **Continua aberto:** foto do bem avaliado (depende do armazenamento R2); se o bem parado deve mudar sozinho para "em manutenção" no
  Patrimônio (hoje não muda: a manutenção entra agendada e o selo da lista do Patrimônio avisa quando está próxima ou vencida); como fechar a
  aquisição de um bem faltando (hoje fica "aquisição até o prazo", sem estado de concluída); o mesmo bem apontado em duas avaliações gera
  duas pendências (não há junção automática; o DP descarta a repetida).
- **Dívidas técnicas conhecidas (revisão de 10/12):** a regra "insumo só confirma depois do pedido enviado" é garantida pela tela, não
  pelo servidor (Compras ainda guarda as rodadas no documento do aparelho; o servidor não tem como conferir a rodada); se o pedido sair e
  a confirmação falhar por rede, a pendência fica aberta e um segundo clique pode mandar outro pedido (a tela relê antes de abrir, o que
  só cobre o caso de outra pessoa já ter decidido). Os CHECKs da 0064 não exigem prazo no bem confirmado, referência no insumo confirmado
  nem motivo no descarte (o servidor exige; reforçar no banco pede migration nova).

## P-80 — Plano de cargos: degrau = cargo, faixa só avisa, progressão só sugere (decidida em 10/12/2026, Marco; DP item 3.8)
As fontes pedem plano de cargos com faixas e progressão (CONV L275), mas o salário no sistema é do **cargo** (não da pessoa), a folha é da
ConPlus e não dizem quantos degraus, se a faixa bloqueia, nem o que conta para subir.
- **Decisão (Marco, 10/12: "Aprovo a opção A"; as perguntas 2 a 13 seguem as recomendações do plano):**
  1. Cada degrau é um cargo do cadastro; subir = trocar o posto pelo Cadastro Simples (o caminho de sempre). Sem salário por pessoa.
  2. Degraus livres, de 1 a 10 por carreira.
  3–5. Faixa opcional, só de referência: avisa quando o salário do cargo sai dela, não bloqueia e não acompanha o dissídio.
  6. Convenção coletiva e piso ficam para o item 3.6.
  7. Conta o tempo no degrau atual (postos seguidos do mesmo cargo somam), não o tempo de casa.
  8. Avaliação fica fora da regra de subida (bloco 15: "nada vira punição"; as individuais ainda estão no aparelho).
  9. Capacitação entra: treinamentos exigidos por degrau com nota mínima (vale a maior nota da pessoa). Não muda a P-77: o quiz continua
     sem nota mínima própria; a nota mínima é do degrau.
  10. Falta de posto ou de vaga do próximo cargo no setor só gera aviso.
  11. Tela em Cadastros Geral Colaboradores, depois da Atualização Salários; vê e grava quem tem `cargos_salarios_editar` ou é admin.
  12. Um cargo em uma carreira ativa só.
  13. Não exige exame de mudança de função ao subir.
- **Nada muda sozinho:** o plano não grava salário nem posto; a lista de quem pode subir é sugestão. SQL no plano aprovado (gerado como 0068; entrou como 0069, mesmo SQL, porque a 0068 do ponto entrou antes).
- **Continua aberto:** convenção e piso (3.6); salário por pessoa dentro da faixa (opção B, outra entrega e outra migration).

## P-73 — Transição para o padrão técnico novo (CLAUDE.md seção 7, 02/12/2026)
O padrão do Rodrigo (React + TS em tela nova, dado novo em tabela, sem Vercel) está registrado no CLAUDE.md e no doc 12. **Falta decidir:**
1. como e quando sair da Vercel sem o site ficar fora do ar (**em parte respondido em 02/12/2026:** até lá, o `/novo/` é publicado na Vercel);
2. ~~se o `servidor/web` (Nuxt, só Lançamentos) vira React agora ou na vez dele~~ **DECIDIDO (Rodrigo, 25/12/2026): apagar.** O app tinha sobrado só com o início e um aviso de Entradas (os Lançamentos já eram telas do site desde 24/11). Saíram a pasta, a montagem no `Dockerfile`, a entrega em `/app/` no `app.ts`, o repasse `/app/*` do `vercel.json` e o caminho morto `route("launch")`;
3. quando o servidor passa a NestJS (os módulos atuais são Fastify puro);
4. se a Produção e o Patrimônio vão para tabelas antes da Ficha (recomendado no relatório da P-72).

**Decidido pelo Zé em 08/12/2026 (telas dele, Mercadorias e Retiradas):** na migração para React, **tela e tabela juntas**. Cada tela vai para React e os dados dela vão do documento para uma tabela própria na mesma entrega, com o SQL mostrado antes e sem apagar o documento. Plano e ordem: `docs/PLANO_MIGRACAO_REACT_ZE.md`.
- Entrega 1, MER - Parâmetros de Custo (0052): **quem grava os parâmetros é quem edita produtos** (Zé, 08/12/2026). Antes, no documento da Produção, qualquer conta ativa gravava. Valores antigos com mais casas que a coluna (2 em horas e encargos, 4 em kWh e gás) são arredondados na cópia (aprovado com o SQL).

### P-66 — Abertura: hardware só com o nome, horário em linha própria, 01/12/2026
**Quem decidiu:** Washington (viu o hardware com a hora na Abertura e o subgrupo sem horário no cadastro); o Rodrigo ainda não confirmou.

- **Hardware = só o nome da máquina**, sem horário e sem a letra do turno (o 1M/1T já aparece na linha do subgrupo). **Horário de funcionamento** vira linha própria, conferida pelo dia: segunda a domingo e **feriado**. **Feito** (segunda a domingo); ~~feriado não: falta o cadastro de feriados~~ **SUPERADO em 01/12/2026**: ver "Feriados: cadastro geral" abaixo.
- No cadastro do subgrupo, a seção Horário de funcionamento passa a dizer que, sem horário escolhido, vale o de Horários Empresa (era a causa de "não tem o horário" no cadastro).
- ~~Pergunta aberta: criar o cadastro de feriados~~ **RESPONDIDA (01/12/2026)**: criar, em Configurações › Empresa › Feriados. A parte "a faixa do feriado substitui a do dia da semana" (dúvida 6) segue **sem resposta**; implementei a leitura mais natural (a faixa Feriado vence no dia do feriado; sem faixa de feriado, vale o dia da semana).

### P-66 — Feriados: cadastro geral, 01/12/2026
**Quem decidiu:** Washington ("o cadastro de feriado não é vinculado a colaborador, ele é geral"); o Rodrigo ainda não confirmou.

- **Onde:** Configurações › Empresa › Feriados, ao lado de Horários Empresa (que já tem a coluna Feriado). Data e nome; cancelar não apaga; sem datas repetidas.
- **Substitui:** o bloco "Feriados" no pé de DES - Escala Individual (**removido**: nada de dois caminhos). Os feriados já cadastrados continuam valendo: os dados ficam onde estavam (`cicluz-jornadas-v1.holidays`), **sem migração**.
- **Quem lê:** DES - Escala Individual (marca o dia) e a Abertura de Caixa (faixa "Feriado" de Horários Empresa ou do horário do subgrupo).
- ~~Leitura minha, a confirmar (dúvida 6): no dia do feriado vale a faixa Feriado; se o turno não tem faixa de feriado, vale o dia da semana.~~ **SUPERADA em 01/12/2026**: ver "Dúvida 6 respondida" abaixo. Antes de produção: decidir se os dados de feriado devem sair do armazenamento das escalas para o da empresa (exigiria migração com flag; não feito).

### P-66 — Carga de feriados 2026 a 2030 (Juiz de Fora/MG), 01/12/2026
**Quem decidiu:** Washington (prompt com a tabela); o Rodrigo ainda não confirmou.

- **Feito:** 60 feriados (12 por ano) cadastrados em Configurações › Empresa › Feriados por carga inicial (uma vez por navegador; só acrescenta; sem duplicar; o cancelado não volta). Nenhum ponto facultativo e nenhuma das quatro datas excluídas (31/05, 16/07, 15/08, Páscoa) entrou.
- **Conferência legal (01/12/2026), sem divergência na tabela:** nacionais pela Lei 662/1949, Lei 6.802/1980, Lei 10.607/2002 e Lei 14.759/2023 (20/11); municipais de Juiz de Fora (Corpus Christi e Santo Antônio, 13/06) pela Lei municipal 8.733/1995 (calendário de feriados locais do TRT-3); Sexta-feira da Paixão pela Lei 9.093/1995, art. 2º. Dezesseis de julho (Dia de Minas) é data cívica, não feriado nem ponto facultativo estadual. As datas móveis (Sexta-feira Santa, Corpus Christi, e as referências de Carnaval) **batem com o cálculo da Páscoa** nos cinco anos.
- **Ressalvas:** (1) a Lei 9.093 trata a Sexta-feira da Paixão como feriado religioso municipal; na prática vale em todo o país. (2) Datas de 2027 a 2030 são projeção das regras de hoje. (3) **Efeito visível:** a Escala Individual passa a marcar esses dias (contagem de feriados trabalhados e de folga) e a Abertura de Caixa usa a faixa "Feriado" nesses dias, se houver. (4) Data na tela: DD/MM/AA (padrão do sistema), não DD/MM/AAAA. (5) Pontos facultativos (Carnaval, Dia do Servidor, vésperas de Natal e Ano-Novo) **não** estão no sistema; dependem de decreto anual.

### P-64, dúvida 6 respondida — feriado vence o dia da semana, 01/12/2026
**Regra:** primeiro o sistema olha o dia; se for feriado cadastrado, vale o horário cadastrado para o **feriado**, nos **dois turnos** (Manhã e Tarde). O horário do dia da semana não entra.
**Quem decidiu:** Washington (o Rodrigo ainda não confirmou).
**Substitui:** a leitura minha de 01/12/2026 (feriado sem faixa de turno caía no dia da semana).
**Efeito no código:** `faixaDoDia` e `faixaDoHorario` (Abertura de Caixa) com feriado devolvem só a faixa Feriado; a linha Feriado de Horários Empresa deve ter Manhã e Tarde (o Washington disse que sempre terá). Se não tiver, a Abertura mostra "Feriado (nome): sem horário cadastrado" e um aviso para cadastrar; o horário do dia da semana **não** aparece. Horário próprio do subgrupo sem faixa de feriado não vale no feriado: vale a linha Feriado de Horários Empresa.

### P-66 — Horário de funcionamento dos caixas PDV, 01/12/2026
**Regra:** para cada caixa PDV (1M a 4T), o horário de funcionamento tem três faixas, tiradas de Horários Empresa: a comum de segunda a sexta, a de sábado e a de feriado.
**Quem decidiu:** Washington (o Rodrigo ainda não confirmou).
**Substitui:** em parte a regra de 30/11/2026 ("traga o horário cadastrado em Empresa; só um PDV específico muda no subgrupo"): agora **todo** caixa PDV tem horário próprio, copiado de Horários Empresa.
**Consequências a saber:** (1) é **cópia**: mudar Horários Empresa depois não muda os caixas; (2) domingo não está nas faixas (vale a linha Domingo de Horários Empresa); (3) só gera quando Horários Empresa está completo (cinco dias úteis, sábado e feriado, no turno); (4) com o horário próprio ligado, a Vendas dos PDVs ainda lê primeiro o início e o fim antigos do subgrupo (dúvida 5, peça 1, **ainda não feita**).

### P-64, dúvida 5 (peça 1) respondida e feita — Vendas dos PDVs usa o horário do caixa, 01/12/2026
**Regra:** a Vendas dos PDVs passa a ler o horário novo dos caixas (a mesma regra da Abertura: horário do caixa, senão Horários Empresa do turno; feriado vale a faixa Feriado). **Quem decidiu:** Washington (o Rodrigo ainda não confirmou). **Substitui:** a leitura do início e fim antigos do subgrupo.
- **"Mantendo a regra se existe a primeira venda no PDV":** a regra da **Abertura** (hora de abertura = primeira venda do PDV na API; sem venda, a hora do sistema) **não mudou**. ~~Na Vendas dos PDVs eu não apliquei a primeira venda à janela.~~ **RESPONDIDO (01/12/2026): aplicar também na Vendas dos PDVs. FEITO** (ver "Vendas dos PDVs: primeira venda" abaixo).
- **Início e fim antigos do subgrupo:** nada mais os lê. O Washington disse que **não precisa guardar** e, perguntado, aprovou **"mover para cópia"** (01/12/2026): **FEITO**: copiados para `cicluz-subgrupos-horario-antigo-v1` e tirados do subgrupo (ver doc 04).
- **VND - Computadores:** o Washington disse que pode excluir. Antes é preciso que **nenhum subgrupo dependa só do computador** (a lista aparece no alto da Vendas dos PDVs); depois, a exclusão tira a tela, o menu, os dados e a leitura de reserva.
- **Sem mudança (decisões de 01/12/2026):** pergunta 13: "só em testes ainda", segue em aberto; leitura por IA: **leitura fictícia por enquanto**; conferência de cartão (tela do PR #160): **aguardar**; saídas do turno: só em memória, sem migration; pontos facultativos: fora do sistema.
- **Feriados do DES (escala) são "outra coisa":** o Washington disse que os feriados ligados ao DES de colaboradores não têm a ver com o cadastro de feriados da empresa. ~~Hoje os dois usam a mesma lista.~~ **RESOLVIDO no mesmo dia: duas listas separadas** (ver "Feriados: separação das listas" abaixo).

### Para o Rodrigo confirmar — lista de 01/12/2026
Tudo abaixo foi **decidido pelo Washington**; o Rodrigo ainda não confirmou. Responder Sim, Não ou "mudar para…".

**Dinheiro e fechamento do caixa**
1. **Quebra:** ao aceitar, vira despesa em DES - Quebra de caixa e o desconto chega à folha por DES - Folha de Pagamento; só quem abriu o caixa aceita; sobra só avisa; quem fecha vê antes o valor que será descontado. **O aceite é dado na etapa 4 do Fechamento, logo abaixo do alerta da falta, antes de encerrar** (decidido pelo Washington em 01/12/2026; antes era depois de fechar).
2. **Voucher** é venda de cartão e fica fora do dinheiro do caixa.
3. **Saídas do turno:** só o pago com dinheiro do caixa reduz o saldo e o esperado.
4. **Divergências:** tolerância zero, só informando.
5. **Troca de maquininha:** registrar hora e motivo (leitura minha: a hora não passa de agora nem fica antes da abertura; motivo em texto livre).
6. **Correção ou cancelamento de lançamento do turno:** só o administrador, ciente de que foi lançado errado; o administrador age como operador e gerente.
7. **Hora de abertura:** a da primeira venda do PDV na API; sem venda, a hora do sistema; **sem limite de 60 minutos** (a R-224 deixa de valer).
8. **Alerta de comanda:** acima da média das comandas pagas do dia, sem margem.
9. **Fechamento sem conta ligada a colaborador:** bloqueia, **exceto para o administrador**, que assume como gerente responsável (decidido pelo Washington em 01/12/2026 por travar os testes; ver "Fechamento: administrador assume como gerente" abaixo).
10. **Administrador nunca é conta de posto** (o servidor recusa).
11. **Casos do P-52:** o 3293 não foi fechamento parcial; o PDV 4 pode ser de suporte (abrir sem vender é normal).

**Equipamento e horários**
12. **Nome da máquina** vem do Patrimônio (obrigatório em Informática); VND - Computadores sai quando nenhum subgrupo depender dele.
13. **Um equipamento por subgrupo**; o mesmo equipamento pode atender 1M e 1T.
14. **Cada caixa PDV tem horário próprio**, copiado de Horários Empresa: faixas Normal (Seg a Sex), Sábado e Feriado; domingo vale Horários Empresa; mudar Horários Empresa depois **não** muda os caixas.
15. **Abertura:** o Hardware mostra só o nome da máquina; o horário vem em linha própria.
16. **Feriado:** sendo feriado, vale só a linha Feriado, nos dois turnos, sem cair no dia da semana.
17. **Vendas dos PDVs** usa o horário do caixa.

**Feriados**
18. **Cadastro geral** em Configurações › Empresa › Feriados, com a **carga de 60 feriados** de 2026 a 2030 de Juiz de Fora/MG (nacionais, Sexta-feira Santa, Corpus Christi e Santo Antônio, pela Lei municipal 8.733/1995); pontos facultativos ficam de fora.

### P-66 — Feriados: separação das listas, 01/12/2026
**Regra:** a lista de feriados da **empresa** (Configurações › Empresa › Feriados) e a lista de feriados do **DES - Escala Individual** são **independentes**. **Quem decidiu:** Washington ("separar em duas listas"); o Rodrigo ainda não confirmou.
**Substitui:** a regra de hoje mais cedo ("o cadastro é geral e a Escala lê a mesma lista") e o bloco de feriados que eu tinha **tirado** da Escala Individual (voltou).
**Onde ficam:** empresa em `cicluz-compras-v1.feriadosEmpresa`; DES em `cicluz-jornadas-v1.holidays`.
**Quem lê a da empresa:** Abertura de Caixa, Vendas dos PDVs e o prazo em dias úteis do convite de fornecedor. **A do DES:** só a Escala Individual (e quem usa a escala, como a Rotina da Agenda).
**Migração (aprovada pelo Washington, uma vez por aparelho, sem perda):** copiou para a empresa o que as escalas tinham (sem repetir id nem data ativa) e tirou das escalas **só** os 60 da carga de 2026 a 2030. O que já era do DES **continua no DES** e, por não dar para saber qual foi cadastrado onde, também aparece na empresa: dá para cancelar de um lado sem afetar o outro.

### P-64, dúvida 5 — Vendas dos PDVs: primeira venda, 01/12/2026
**Regra:** na Vendas dos PDVs, com um dia só e um grupo de vendas escolhido, o **início** da janela é a **primeira venda do PDV** no dia (como na Abertura); sem venda, o "abre" do horário do caixa; o **fim** é o "fecha" do horário do caixa. **Quem decidiu:** Washington (o Rodrigo ainda não confirmou).
**Leituras minhas, a confirmar:** (1) no turno da **tarde** o piso é o "fecha" do turno da **manhã** do mesmo PDV (a Vendas dos PDVs não conhece o fechamento do caixa anterior, que é do Caixa); (2) em **vários dias** não se usa a primeira venda (a API aceita uma janela só, igual para todos os dias); (3) primeira venda **depois** do "fecha" vale o horário inteiro.
**Rota usada:** `/api/vendas-pdv/primeira` (a mesma da Abertura; vale para quem tem "vendas_pdv_visualizar"). Rota fora do ar ou sem permissão: vale o horário do caixa, sem erro.

### P-66 — Fechamento: administrador assume como gerente, 01/12/2026
**Regra:** no Fechamento, se o organograma não resolve o gerente responsável e a sessão é de **administrador**, o administrador assume como gerente responsável e o fechamento segue. **Quem decidiu:** Washington (a trava estava travando os testes); o Rodrigo ainda não confirmou.
**Substitui:** em parte a resposta da pergunta 9 de 30/11/2026 ("não há caminho alternativo de fechamento"): continua valendo para quem **não** é administrador.
**Efeito:** `resolverGerente` (`caixa/fechamento.js`): `gerentePorAdministrador`, `gerente` = nome do administrador logado, `gerenteId` vazio; a revisão final e o registro do fechamento mostram esse nome; a tela avisa o motivo original. O administrador age como operador e gerente no Caixa (decisão de 30/11/2026).
**Leitura minha, a confirmar:** vale para **qualquer** elo que falte no organograma (não só conta sem colaborador); com **mais de um** candidato continua a escolha da lista.

### P-66 — Quebra: o aceite na etapa 4, 01/12/2026
**Regra:** quando a falta aparece pela primeira vez no Fechamento (etapa 4, Esperado × contado), o texto da quebra e o botão **Aceitar** ficam logo abaixo dela; **sem aceitar não encerra**. **Quem decidiu:** Washington (o Rodrigo ainda não confirmou).
**Substitui:** o Aceitar da tela final, depois de fechar o caixa (P-66, primeira leva, pergunta 1, e a especificação, item 4.7).
**Efeito:** `f.quebraAceita` guarda quem aceitou, a hora e o **valor**; se a falta mudar (nova contagem), o aceite não vale mais. `fecharCaixa` recusa sem aceite válido e, ao fechar, lança a despesa de colaborador (DES - Quebra de caixa) com a hora do aceite. Só aceita a conta de quem abriu o caixa (`podeAceitarQuebra`); em "Ver como: Gerente" a tela manda trocar para Operador.
**Leitura minha, a confirmar:** o aceite fica **antes** do fechamento, então o lançamento só nasce no fechamento (não existe quebra aceita de um caixa que não fechou).

## P-79 — Rotina do setor na Agenda: regras da entrega 14.5 (10/12/2026, DP bloco 14c)
Base aprovada pelo Marco (P-78, D5): a rotina vai para a lista "Rotina do setor" da Agenda, todo dia, sem hora, pelo modelo `rotina_area`
que já existe, sem migration. O que a entrega decidiu dentro disso (registrado aqui para não voltar a ser discutido; Marco confirma ou muda):
1. **Só as atividades primárias** vão para a rotina. As secundárias, pontuais e eventuais não são de todo dia.
2. **As etapas do setor (14a) entram pela ficha**, não direto: a 14b decidiu que só sugere e o DP inclui uma a uma, porque nem todo cargo
   do setor faz todas as etapas (conversa de 03/12). Somar todas as sugestões na rotina contrariaria isso.
3. **Um modelo por cargo e setor**; o gestor é o administrador (dono da lista do sistema), como nas "Tarefas das telas". Quem leva,
   atualiza ou tira é quem edita pessoas (a regra de "marcar rotina da área").
4. **Nada vai sozinho:** a ficha vive no aparelho, então o servidor não sabe quando ela muda. O bloco compara e avisa "a ficha mudou
   depois: atualize". Ficha desativada não leva; "Tirar da Agenda" continua disponível.
5. **A ficha manda no modelo:** o que for mudado à mão na Agenda (título, atividades, área, cargos, repetição) volta ao que a ficha diz na
   próxima atualização. As pessoas que só veem o modelo e o tipo de avaliação ficam.
6. **Atividade com texto mudado é atividade nova:** quem já tinha marcado a antiga naquele dia perde a marca dela (o id vem do texto).
   Mudar só acento, maiúscula ou a ordem não perde a marca.
7. **Setor dentro de outro marcado na ficha não ganha rotina própria:** a rotina de um lugar já chega a quem está nele e nos de baixo
   (ficha Caixa de referência: loja + caixa + locais do caixa). Assim cada pessoa recebe uma vez só; o bloco avisa quantos setores ficaram
   cobertos pelo de cima.
8. **A ficha manda também no que a Agenda guarda por atividade** (executor, supervisores, ações, subatividades): volta ao padrão.
9. **Prova por foto mantida (decisão do Marco, 10/12/2026):** a rotina segue a regra da Agenda para atividade sem tela ligada: **cada
   atividade se marca com foto ou arquivo de prova** (compromissos.service.ts, marcarSubtarefa), uma por atividade, por pessoa, todo dia.
   Nada muda na Agenda.
- **Continua aberto (Rodrigo):** "todo dia" inclui sábado e domingo (repetição "dia"); se a loja não abre algum dia, trocar para "dias
  úteis" é uma mudança de uma linha. Hora ou prazo por atividade e rotina semanal das secundárias não foram pedidos.
- **Dívida técnica:** o servidor não confere se o `cargoId` existe no cadastro de Cargos (o documento vive no aparelho); um id errado só
  gera uma rotina que ninguém recebe. O nome do cargo no título também vem do aparelho (fica na auditoria, com o texto das atividades).
  O administrador ainda pode criar à mão na Agenda outra rotina para o mesmo cargo e setor; nada avisa.
- **Para o Marco (10/12/2026, tela mais rica):** o bloco da Ficha mostra agora o selo de cada setor, quantas pessoas recebem, as
  atividades e o atalho para a Agenda. **O progresso do dia por pessoa e por setor não aparece**: `GET /api/dp/rotina-setor/:cargoId`
  só devolve quantas cópias estão abertas. Mostrar "Ana fez 5 de 8 hoje" pede um campo novo nessa resposta (por cópia: a pessoa e
  quantas atividades marcou hoje), lido das cópias na Agenda — sem migration. Não foi feito (a regra é não inventar campo).
- **Feito (11/12/2026, pedido do Marco "continue de onde parou"; decisões tomadas pela regra "escolha o recomendado"):** as
  respostas de `GET /api/dp/rotina-setor/:cargoId` e `GET /api/dp/rotina-vaga/:postoId` ganharam, em cada rotina, `hoje` e
  `progresso` (uma linha por cópia aberta: a conta, o nome do Acesso, `situacao`, `feitas`/`total`, `dia`, `concluidaEm`). **Sem
  migration**: sai da cópia da pessoa (a data da ocorrência em aberto e as atividades marcadas) e do retrato que a Agenda grava ao
  concluir o dia (`origem_id` + `ocorrencia`). Regras (`shared/src/dp/rotina-setor-regras.ts`, `progressoDaCopia`): cópia em hoje =
  **não começou** ou **em andamento**; cópia num dia depois de hoje = **feita** (com a hora do retrato de hoje); cópia num dia antes
  de hoje = **atrasada desde** aquele dia (a Agenda não pula o dia que ninguém fez). "Hoje" é o dia no fuso da empresa
  (`diaNegocio`). Quem vê pessoas vê o progresso de todos (é a mesma regra de ver a rotina); só leitura, nada muda na Agenda.
  A tela mostra a linha "Hoje, 11/12: 3 de 5 pessoas concluíram · 1 atrasada" (âmbar se houver atrasada) e, ao abrir, cada pessoa
  com o setor e o selo, a atrasada primeiro (`telas/fichas/ProgressoDoDia.tsx`), no bloco do cargo e no da vaga.

## P-81 — Ficha do cargo ou da vaga (decidida em 10/12/2026, Marco; DP, ESP §1 e §2.5)
Pedido: a ficha vale para o cargo inteiro (como era) ou para uma vaga (posto). Marco: "pode manter como selecionar os 2" e, sobre o
plano, "Sim, os recomendados". Valem:
- **D1:** duas entregas completas. A (sem migration): textos e listas da ficha da vaga. B (com migration): uniformes e exames da vaga.
- **D2:** a vaga pode ter próprios atividades, qualidade, respeito, KPIs, condições, autonomia, valores, uniformes e exames. O resto é
  sempre do cargo (dinheiro, carreira, hierarquia — o Caixa acha o gerente pelo líder do cargo —, exigências).
- **D3:** o item próprio **substitui** o do cargo (não soma).
- **D4:** a rotina na Agenda passa a ser **por vaga**. Ao fazer, apareceu que a Agenda escolhe quem recebe pelo cadastro de Acesso
  (área + cargo), sem o posto: precisa guardar a vaga no modelo da rotina. **Marco (10/12/2026): na entrega B**, com a coluna
  `agenda_compromissos.rotina_posto_id` na migration dela (o SQL inteiro volta para aprovação antes de aplicar). Na entrega A, a vaga
  com primárias próprias avisa que a rotina na Agenda ainda usa as do cargo.
- **D5:** uniformes e exames da vaga editados na ficha da vaga (entrega B).
- **D6:** SQL da entrega B aprovado (três tabelas novas: `posto_exames`, `uniforme_postos`, `uniforme_posto_pecas`), com o número livre
  na hora do merge.
- **D7:** as sugestões das etapas (14b) entram nas primárias da vaga.
- **Entrega B aprovada (Marco, 10/12/2026: "Aprovo a 0071 (Recomendado)")**, migration **0071** (`posto_exames`, `uniforme_postos`,
  `uniforme_posto_pecas` e `agenda_compromissos.rotina_posto_id`), com três regras: **exames** — quem está no posto usa o da vaga;
  gravar recalcula o vencimento dos APTO do posto e a tela mostra quantos são; **uniformes** — o kit da vaga substitui o do cargo;
  **rotina** — quem está num posto com rotina própria recebe só a da vaga e sai da rotina do cargo naquele setor. Detalhe no BRAIN 04
  ("Ficha de Cargos: ficha do cargo OU da vaga").
- **Aberto (Marco):** ficha da vaga num cargo **sem ficha** ou com a ficha **desativada**. Hoje a tela deixa criar e avisa (os itens
  não próprios ficam vazios / vêm da ficha desativada). Alternativa: exigir a ficha do cargo ativa antes da ficha da vaga.
- **Fora (para o Rodrigo):** patrimônio e produtos da vaga (ESP blocos 6 e 7), hierarquia e capacidades por vaga, a fonte dupla "onde o
  cargo trabalha" (`unitIds` da ficha × postos) e as telas que leem só o cargo (Escalas, Contratos, Horas extras, Avaliações, Caixa).

## P-82 — WhatsApp da empresa pela Evolution API, só TESTE (decidida em 10/12/2026, Marco; DP 09a, 09b e 11)
Pedido do Marco: "vamos usar o evolution API pra testar". A D-05 (só `wa.me`) passa a "**Evolution em teste**" (atualizada também no
repositório pralis-s2-novo). Aprovado pelo Marco ("Sim, os recomendados"):
1. **O SQL da 0070** (gerado como 0068; renumerado porque a 0068 e a 0069 entraram antes; SQL igual) (mensagens, chamados e convites de cobertura e `ocorrencias.aviso_mensagem_id`).
2. **A hora do aviso é a do WhatsApp** (`whatsapp_em`), com volta à hora de chegada no servidor (`criado_em`).
3. **A reserva que aceitou cobre a vaga no Mapa** ("Cobre a vaga · aceitou às HH:MM"); o primeiro SIM fica com ela.
4. **O texto das mensagens fica gravado cifrado**; o número, só como hash.
5. **Só teste:** chip de teste, envio só para a lista `EVOLUTION_NUMEROS_TESTE`, desligado por padrão; desligado, os botões abrem o
   `wa.me` de sempre (um botão só por ato).
- **Continua aberto (Rodrigo):** usar em produção, com qual número, e se o convite à reserva vale para intermitente e freelancer
  (dependem do contador). Foto do atestado pelo canal fica para depois.

## P-83 — Telas de Exames e Uniformes mais ricas: decisões tomadas pela recomendação (10/12/2026, ordem do Marco da noite)
Ordem do Marco: "aceite tudo que for recomendado". Decidido sem perguntar, pela opção recomendada (PR das telas ricas de Exames e Uniformes):
1. **Sem custo e Sem valor de venda** (Estoque › DES - Uniformes) contam só a peça **em uso** (com estoque inicial ou saldo). Contar
   o catálogo inteiro deixava o alerta sempre aceso (55 de 56 peças sem custo).
2. **Valor em estoque** só exibido: saldo positivo × custo (ou × valor de venda) de cada peça. Nenhuma fórmula de dinheiro ou de
   desconto mudou; preço de venda não é inventado (peça sem valor fica fora da conta e aparece no resumo).
3. O prazo de **A vencer** é o aviso de exames de **DES - Parâmetros do DP** (o mesmo dos alertas do ASO); sem permissão de dado de
   saúde, o relatório não mostra vencidos nem a vencer.
4. Explicação de uso só no **"?"** de cada tela (sem "Como funciona" na página), um caminho só.
- ~~**Estoque baixo** precisa de um estoque mínimo por peça~~ → **feito em 11/12/2026** (P-90). Continua aberto: a tela de **compras de
  uniforme** (`showUniformPurchases`) não tem cartão no menu.

## P-84 — Telas de pessoas do DP mais ricas: decisões tomadas pela recomendação (10/12/2026, ordem do Marco da noite)
Ordem do Marco: "aceite tudo que for recomendado". Decidido sem perguntar, pela opção recomendada (PR das telas ricas de pessoas:
Simples, Completo, Cadastro Colaborador, Admissão, Período de Teste e Demissão):
1. **Só dado que a API já devolve.** Nenhum endpoint, campo ou migration novos; nenhuma regra de negócio mudou (ativação continua
   pela mesma regra `podeAtivar`, decisão do período continua do DP).
2. **Um número por linha**, o mesmo que o título promete; nada de contagem repetida (a frase da lista do Cadastro e a contagem das
   Etapas do Simples saíram porque o Resumo já mostra). O âmbar só acende quando o número é maior que 0.
3. Na Admissão e na Demissão, o **Resumo geral some quando uma pessoa é escolhida**: a ficha dela é a decisão da tela (em 390 px
   ficava abaixo da dobra).
4. A frase ao lado da barra de progresso fala **só do que pede ação** (sem responsável, prazo vencido); a barra já diz quantos faltam.
5. As Etapas do Simples **não são numeradas** (as notas das telas do site numeram as etapas de outro jeito) e o "Abrir" só aparece
   com gente na etapa.
6. A **Pasta** do colaborador respeita o acesso a dado de saúde (exames viram "—" com o aviso, não "nenhum").
7. Explicação de uso só no **"?"** (P-83): a ajuda das 6 telas foi atualizada com Resumo, barra, Mostrar e Pasta.
- **Continua aberto (Marco/Rodrigo):** **prazo do contrato de experiência (45+45)** (feito depois: P-89) e **devolução de crachá/chave/EPI** (feito depois: P-91) fora do
  Uniformes não têm dado na API; não foram feitos. O teste antigo `tests/desligamento-telas.mjs` já dá timeout na main no clique de
  "Desligar colaborador" da ficha (não é desta PR).

## P-85 — Ficha do Produto: Estrutura e Processos (PDF de 09/12/2026) — respostas de 10/12/2026
Perguntas da seção 3 de `docs/ficha-produto/estrutura-e-processos.md` (fonte única do trabalho, blocos A a E). Respondidas pelo Zé em 10/12/2026:
- **1. Tempo da etapa: por ciclo.** O ciclo (tempo e capacidade) é cadastrado no Patrimônio; a quantidade define o número de ciclos;
  tempo da etapa = nº de ciclos × tempo do ciclo. **Aberta (1a):** etapa sem equipamento de ciclo (pré-pesar, picar, montar): tempo informado na etapa, por lote?
- **3. O nível profissional muda o tempo da etapa: sim** (o iniciante demora mais que o experiente). **Aberta (3a):** quanto muda por
  nível e de qual nível é o tempo cadastrado. Sem esse número, nada altera o tempo.
- **6. Nome do produto base com a marca da empresa: sim** ("Arroz Pralis 200 g" = nome + marca + gramatura da ficha). Substitui, só na
  base, o "nome final sem a marca" de 09/12 (referência de venda, PR #276); comprado e fabricado final continuam sem a marca.
  **Código feito em 21/12/2026** (`montarNomeDaBase`, servidor/shared/src/produto/regras.ts): a marca do campo Marca do cadastro (a da
  empresa já vem sugerida no fabricado) entra entre o nome e a gramatura; a que já está no nome não se repete. As bases gravadas antes
  mudam de nome quando alguém mexe no nome ou na gramatura do cadastro.
- **Continuam abertas (Rodrigo):** 2 (minutos presos no acompanhamento parcial), 4 (embalagem na estrutura), 5 (quando a ficha é
  "básica"; prazo padrão e o que acontece ao vencer), 7 (de 5 para 3 níveis), 8 (salário do custo de mão de obra sem cargo na etapa),
  9 (Receber e Higienizar fora do catálogo de 19 processos).

## P-86 — Patrimônio: móvel sem energia dispensa a potência (decidida em 11/12/2026, Zé)
**Regra:** o equipamento da produção de categoria móvel (MOB) marcado "Não consome" energia não fica pendente por falta de potência
(`faltasDoEquipamento`, servidor/shared/src/patrimonio.ts). Máquina continua tendo de dizer a energia e a potência (PT.02).
**Quem decidiu:** Zé (11/12/2026), ao completar o Patrimônio publicado (armário de assadeiras e mesa de panificação).
**Substitui:** PT.02 "potência obrigatória" valia para todo equipamento da produção, inclusive o que não usa energia.
**Motivo:** armário e mesa nunca teriam potência e ficavam pendentes para sempre, fora da escolha da Ficha.

## P-87 — Regex sem a barra invertida: vagas do Organograma e dois "s" trocados (decidida em 11/12/2026, pela recomendação)
Ordem do Marco da noite: "aceite tudo que for recomendado". Bug achado na revisão do DP: em DES - Organograma Multifuncional a
conferência das **Vagas previstas** era `/^d{1,2}$/` (sem a barra; aceitava só a letra "d") e recusava qualquer número — o cargo
não gravava no setor. Decidido pela opção recomendada:
1. **Vagas:** volta a `/^\d{1,2}$/` — de 0 a 99, como a roleta já mostrava e a mensagem já dizia. Nenhuma regra nova.
2. **Mesma falta em mais dois lugares, corrigida junto** (busca em `dist/` inteiro): o nome do horário de funcionamento criado por
   código (`horario-funcionamento.js`, rotina dos caixas PDV) e a sigla sugerida do identificador (`bakery-icons.js`) usavam
   `/s+/g`, que tira a letra "s" em vez de juntar os espaços. Agora `/\s+/g`. Só muda o que for criado daqui em diante; nada gravado
   é alterado (sem UPDATE, sem migration).
3. Teste de navegador `tests/organograma-vagas-telas.mjs` (no `test:telas`): grava o cargo com 12 vagas, recusa vazio com o aviso,
   edita para 0 e confere o nome do horário criado por código. Falha sem o conserto.

## P-88 — WhatsApp (Evolution, TESTE): os 4 ajustes da revisão de segurança da #295, pela recomendação (11/12/2026, ordem do Marco)
Ordem do Marco ("continue de onde parou todos os chats"): escolher o recomendado, seguir sem perguntar e registrar. Sem migration.
1. **Texto das mensagens recebidas só com "Dado de saúde"** (`dp_saude_visualizar`, como o CID): o texto é livre e pode ter dado de
   saúde. Quem só edita pessoas vê a hora e escolhe o aviso por ela; só a leitura do texto vai à auditoria ("visualizou").
2. **O SIM/NÃO vale para o convite certo:** o convite que a pessoa citou ao responder (Responder na mensagem); sem citação, só quando
   ela tem um convite só em aberto no dia. Dois ou mais e sem citação: nada muda e ela recebe "Toque em Responder na mensagem do convite".
   Citou outra mensagem: nada muda. **O número é comparado inteiro** (55 + DDD + número), não por DDD + 8 últimos dígitos; o celular
   antigo sem o 9 ganha o 9, o fixo fica como está.
3. **A resposta pelo WhatsApp não tem autor falso:** a mudança do convite fica no próprio convite (`resposta_mensagem_id`,
   `respondido_em`) e não vai à auditoria em nome do gerente que convidou; a resposta automática fica sem `enviado_por`.
4. **Webhook:** só grava mensagem de número que está na lista de teste **e** no cadastro (um dono só); o resto é ignorado sem decifrar
   nada. O cadastro é decifrado no máximo uma vez a cada 2 minutos (número trocado vale em até 2 min). Limite próprio de 120 pedidos
   por minuto por IP. **Retenção LGPD: o texto das mensagens (enviadas e recebidas) vale 90 dias** e depois vira vazio,
   automaticamente (na subida da API e uma vez por dia); ficam a hora, os 4 últimos dígitos, o hash do número e os vínculos.
- **Continua aberto (Rodrigo/Marco):** os 90 dias podem mudar (é uma constante, `DIAS_TEXTO_WHATSAPP`); guardar um hash do WhatsApp no
  cadastro (migration) só faz sentido se o canal for para produção.

## P-89 — Contrato de experiência 45 + 45 no servidor (decidida em 11/12/2026, pela recomendação)
Ordem do Marco da noite: "aceite tudo que for recomendado". Item que ficou de fora da P-84 (PR #302). Decidido pela opção recomendada:
1. **Um caminho só para registrar:** os dias continuam em **DES - Contrato de Trabalho** (React desde 23/12/2026, em `servidor/telas-site/src/telas/contrato-trabalho/`), mas gravam no
   servidor (`PUT /api/dp/colaboradores/:id/experiencia`), com versão e auditoria. O localStorage da experiência
   (`cicluz-contratos-v1.experience` e `alertDays`) é **descartado** ao abrir a tela: a data de admissão nunca era preenchida no site
   e a experiência nunca calculava prazo.
2. **Migration aditiva `0074_dp_contrato_experiencia`:** tabela nova `colaborador_contrato_experiencia` (um por colaborador): `inicio`
   (a admissão, o campo que faltava), `primeira_etapa_dias` (1 a 90), `prorrogacao_dias` (0 a 89, 0 = sem prorrogação), soma até
   90 (CLT art. 445, parágrafo único; uma prorrogação só, art. 451), observações, versão. Nada existente é alterado. Rollback em
   `servidor/db/rollback/`.
3. **Prazos como a planilha de contratos:** 1ª etapa termina em início + dias − 1; a prorrogação começa no dia seguinte. Regra única em
   `servidor/shared/src/dp/experiencia-regras.ts` (cópia do site gerada em `dist/dp/experiencia-regras.js`).
4. **Aviso de vencimento = parâmetro do DP `aviso_experiencia_dias`** (grupo novo "Contrato de experiência", padrão 10, de 1 a 45),
   no lugar do "Alertar quando faltarem" que era só do aparelho. Olha o fim da **etapa em curso** (na 1ª etapa é quando o DP decide se
   prorroga). O sistema não decide nada: só avisa.
5. **DES - Período de Teste mostra** (só leitura): a seção "Contrato de experiência" com os prazos, a linha "Experiência vencendo" no
   Resumo e o aviso junto dos avisos do período, com atalho para o Contrato de Trabalho da pessoa. A lista de vencimentos saiu do
   Contrato de Trabalho (não fica em dois lugares).
6. **Quem grava:** quem edita colaboradores; vale para candidato e ativo; inativo não recebe contrato.
- **Continua aberto (Rodrigo):** se o contrato de experiência passa a ser obrigatório na ativação (hoje não trava nada) e se a
  prorrogação precisa de assinatura registrada no sistema.

## P-90 — Estoque mínimo por peça de uniforme e o aviso "Estoque baixo" (decidido em 11/12/2026, ordem do Marco: "aceite o recomendado")
Pedido do Marco (pela sessão do DP): o estoque mínimo que ficou de fora da P-83. Decidido pela opção recomendada:
1. **Migration aditiva 0075**: `uniforme_pecas.estoque_minimo integer` que aceita vazio, com CHECK `IS NULL OR >= 0`. Vazio = **sem mínimo** (não
   avisa). Nenhum dado existente muda: toda peça começa sem mínimo, e ninguém inventa valor.
2. **Estoque baixo** = a peça tem mínimo e o **saldo atual chegou nele ou ficou abaixo** (`saldo <= mínimo`, `lowStock` em
   `shared/dp/uniformes-saldo.ts`, a mesma regra no servidor e na tela). O saldo é o de sempre (nenhuma fórmula muda).
3. **Só aviso**: não bloqueia entrega, venda nem compra. Aparece no Resumo do Estoque (com **Ver** e o filtro "Só com estoque
   baixo") e embaixo do saldo da linha ("Estoque baixo · mín. N", âmbar; acima do mínimo, só "mín. N").
4. Informa-se na janela **Configurar** da peça (campo **Estoque mínimo**, vazio = sem mínimo). Tela antiga em cache que não manda o
   campo **mantém** o gravado; `null` apaga. A mudança entra na auditoria da peça.

## P-91 — Devolução de crachá, chave e EPI fora do Uniformes no desligamento (decidida em 11/12/2026, pela recomendação)
Ordem do Marco da noite: "aceite tudo que for recomendado". Segundo item que ficou de fora da P-84 (PR #302). Decidido pela opção
recomendada:
1. **Lista de devolução por pessoa, no servidor:** migration aditiva `0076_dp_devolucoes`, com a tabela nova `colaborador_devolucoes`
   (tipo: crachá, chave, EPI fora do Uniformes ou outro item da empresa; descrição; identificação; situação a devolver / devolvido
   (com data) / não devolvido (com motivo); versão). Nada existente é alterado. Rollback em `servidor/db/rollback/`.
2. **Só o que fica fora do DES - Uniformes:** uniforme e EPI entregues por lá continuam no item "Uniformes devolvidos" (não conta duas
   vezes).
3. **Checklist da demissão:** item novo **"Crachá, chave e EPI devolvidos"**, que sai da lista: pendente enquanto há item a devolver;
   feito quando tudo está devolvido ou não devolvido com o motivo (o texto conta o que não voltou); sem nada lançado, o DP marca
   "não aplicável". O item manual **"Patrimônio e crachá devolvidos" passa a "Patrimônio devolvido"** (mesmo id `patrimonio`: o que já
   foi marcado continua valendo, sem UPDATE).
4. **Onde:** em DES - Demissão / Desligamento, a seção "Crachá, chave e EPI" logo abaixo da situação, com "Lançar item a devolver",
   o visto para registrar a devolução e a lixeira para **retirar** o item lançado por engano (só enquanto a devolver; fica na
   auditoria como "desativou", nunca é apagado). O Resumo ganhou a linha "Crachá, chave e EPI a devolver".
5. **Mesma regra do checklist da demissão:** quem edita colaboradores; só com desligamento em andamento ou concluído.
6. **O sistema não decide desconto:** item não devolvido fica registrado para o DP analisar na rescisão.
- **Continua aberto (Rodrigo):** registrar a entrega do crachá e da chave já na admissão (hoje a lista nasce no desligamento) e se
  item não devolvido gera desconto (com o contador).

## P-92 — Entradas · Vendas / Faturamento inteira em React + TypeScript (decidida em 12/12/2026, Rodrigo)
Pedido do Rodrigo: passar toda a área do menu Entradas · Vendas / Faturamento (Criar / Lançar, Relatórios, Cadastros Geral, Pastas
Documentos e API) de JavaScript puro para React + TypeScript, **só nas telas** (sem servidor, sem banco). Respostas às 4 perguntas:
1. **Motor dos cadastros (`groups.js`):** migra **inteiro**, com todas as origens (VND, DES, MER, RET, CNT), para não haver dois
   editores do mesmo cadastro. A chave `cicluz-financial-hierarchy-v1` e as demais continuam com o mesmo formato.
2. **Caixa (Abertura, Turno, Fechamento, Fechamentos):** as contas de dinheiro (diferença, quebra, sangria, voucher) **podem mudar de
   lugar** (saem da tela e vão para regras em TypeScript compartilhadas). Portadas **idênticas**, com teste que compara com as de
   hoje: mudar o lugar não muda o resultado. Mudança de fórmula, se aparecer, volta a ser perguntada (regra 3.6).
3. **Clientes:** migra **junto com Fornecedores** (mesmo cadastro `cicluz-compras-v1`, mesmas peças `cadastros.js`/`dominio.js`).
4. **Telas vazias** (Pastas Documentos de Entradas e o relatório "VND - Vendas"): **o visual fica como está**, mas passam a ser
   desenhadas em React, para a área inteira ficar numa linguagem só.
- Ordem: API Vendas Geral → Cartões Stone → Horário de Funcionamento → motor dos cadastros → Clientes + Fornecedores → Caixa. Uma PR
  por entrega, com teste de navegador da tela antiga antes de trocar.
- Andamento do item 1 (12/12/2026): **parte 1 feita** — teste de navegador da versão antiga (`tests/grupos-telas.mjs`), regras idênticas em
  `servidor/telas-site/src/telas/grupos/regras.ts` com prova contra o código antigo, e a carga da hierarquia + `groupConfig` +
  `CicluzGruposVendas` já em TypeScript. **Parte 2 feita (12/12/2026):** as telas (lista e cadastro de todas as origens, taxas da bandeira,
  etapas da operadora) em React (`servidor/telas-site/src/telas/grupos/`); `dist/groups.js` e `dist/financeiro/operadoras-etapas.js` saíram.
  Item 1 concluído. Próximo da ordem: Clientes + Fornecedores.

## P-93 — Design System: o que as referências de 13/12/2026 não cobrem (aberta em 13/12/2026, revisão da noite)
Levantado na passagem das telas para o padrão de referência (relatório `RELATORIO_NOITE_2026-12-13_DESIGN_SYSTEM.md`). Nada foi
inventado: estas telas ficaram como estavam.
1. **Cor da letra do cabeçalho** sobre amarelo (VND) e verde (MER): o branco da referência fica abaixo do contraste AA.
2. **Janela "linha por linha"** (`.transferencia-tela`: Caixa, Feriados, Horários Empresa, Perfis, Salário mínimo, Nova
   Transferência): continua no padrão dela ou passa ao formulário do Novo cliente?
3. **Painéis, tabelas e abas** (API: cartões Stone, comandas, Conplus, extrato TNP, vendas PDV; MER - Catálogo e Preço-Base; Agenda):
   as referências não têm painel de números nem tabela com abas.
4. **Campos de data e caixa de marcar dentro do cartão** (Mapa de Produção, relatório MER - Produção): seguem o desenho antigo.
5. **Listas de grupos** (CNT/DES/MER/RET - Grupos): alça de arrastar e setinha antes do ícone, nome quase colado no ícone, selo de
   texto no cabeçalho, subgrupos de 40.
6. **"Adicionar faixa"/"Remover"** com o círculo à direita (Horário de Funcionamento, Pedido urgente) e filtro "Fornecedor" encostado
   no fio em Pedidos a Receber: já eram assim antes.
7. **Telas antigas do DP** (exames, uniformes, ocorrências…): não usam as peças; passam ao padrão só reescritas ou na ida para React.
8. **Nome `padrao-piloto`:** deixou de ser piloto; renomear (ex.: `padrao-referencia`) quando for conveniente.
9. **Fornecedor nas barrinhas:** fica até a migração para React (outra sessão).

## P-94 — Lançamentos: preenchimento pela foto e dúvidas da calculadora (aberta em 14/12/2026)
Ligada à **P-66, pergunta 15 (Leitura por IA)** e à **P-47** (fotos dos lançamentos sem lugar para gravar). Aberta na entrega "Lançamentos
no padrão de referência" (`DESIGN_SYSTEM.md`, topo). **Nada foi inventado nem simulado.**
1. **Preenchimento automático pela foto:** o botão **Foto** do quadro "Anexar" (Nova Mercadoria, Nova Despesa, Nova Transferência) só anexa.
   O gancho é um só, `aoAnexarFoto` em `dist/transferencias/transferencias.js`, e hoje mostra o aviso "Foto anexada. O preenchimento automático
   liga quando a Leitura por IA for configurada.". Para ligar faltam as decisões da P-66 (provedor, contrato, custo, onde guardar a chave) e
   dizer **quais campos** a leitura preenche e se o usuário confirma antes.
2. **Notas e Moedas "sem marcar":** na tela as duas abrem desmarcadas (pedido de 14/12/2026), mas a conta **não mudou**: valor fechado sem
   escolha entra como Notas (regra do Washington, 25/11/2026). Confirmar se "sem marcar" deve ser um terceiro estado na conta (é fórmula de
   dinheiro: não foi mexido).
3. **Calculadora nos lançamentos de Saídas:** Despesa, Mercadoria e Retirada digitavam o valor num campo; agora usam a calculadora da
   Transferência (o valor precisa ser fechado com "=", Notas ou Moedas antes do Salvar, que avisa "Clique em = para fechar o valor."; o servidor recebe o mesmo formato). Confirmar se é isso mesmo ou se o campo de digitar
   deve conviver.
4. **Para qual anexo vai a foto:** hoje entra na lista do quadro, ao lado de "Recibo / Boleto / Nota" e "Nota / interno". Confirmar se o Foto
   deve substituir um dos dois.
5. **Retirada:** continua sem anexos. Confirmar se também ganha o "Anexar".
6. **Gravação:** fotos e anexos seguem **sem gravar** (P-47; depende de R2 e migration, que precisam de autorização).
## P-92 — Chamada com o Rodrigo de 11/12/2026: cadastro de produtos, Como se pede, Patrimônio e nível profissional (número repetido: a outra P-92 é a de Vendas/Faturamento, de 12/12; nos comentários do código, P-92 = esta chamada)
Detalhes, horários e prints em `docs/ficha-produto/call-rodrigo-20261211.md`. **Quem decidiu:** Rodrigo (chamada gravada).
1. **Quatro caminhos do produto:** terceiros (compra e vende, sem mudar a forma) ou fabricação própria (fabrica, criando a
   estrutura); depois **Venda / final** e/ou **Transformação / ingrediente** (terceiros) ou **Transformação / base** (fabricação
   própria). **Pode ser os dois.** Substitui a P-72 resposta 1 ("não existe ambos") para o fabricado.
2. **Ordem do cadastro básico:** código de barras → como se compra (a embalagem) → marca → nome (o nome estruturado vai se montando).
3. **Equipamento chave:** o Patrimônio pergunta se o equipamento entra na matriz do Como se pede; só os chave aparecem como
   "equipamento principal", e escolhe-se um só.
4. **Pede ao estoque em dois blocos:** como o estoque pede à produção (de X em X; automático, semiautomático ou manual) e como a loja
   pede ao estoque (de quanto em quanto; dias da semana, até 7, e horário).
5. **Custo:** o como se compra só divide o custo até a unidade. Preço automático = custo + margem do grupo; outro preço por ponto de
   venda com margem pontual (a confirmar: digitar a margem em vez do preço).
6. **Ingrediente:** o cadastro pergunta o nome comum do ingrediente (TACO) e o peso da unidade (ovo = 50 g); no fim em KG/LT do como
   se compra, o peso drenado (volume útil).
7. **Nível profissional:** ficam os 5 níveis (responde a pergunta 7 do plano da Ficha). Em Cargos, a vinculação nível → cargos; vale o
   **maior salário** dos cargos ligados no custo de mão de obra (responde a pergunta 8).

## P-95 — Nível profissional no cargo, quem faz a etapa e o custo pelo nível (Bloco E do PDF "Estrutura e Processos", 13 e 14/12/2026)
**Decisão:** Marco aprovou a proposta do nível no cargo (pelo Zé, 13/12/2026); Zé aprovou o SQL e o plano do E2/E3; Rodrigo respondeu as
perguntas 7 e 8 na chamada de 11/12 (P-92 da chamada, item 7).
1. O cargo ganha o campo **"Nível profissional"**, opcional (vazio = "não se aplica"), com os **5 níveis** (ajudante, iniciante, intermediário,
   avançado, especialista; **pergunta 7: ficam os 5**). Fica no cadastro do cargo, depois de "Categoria", e é **separado do degrau da
   carreira** (P-80). Migration **0080**: cargos.nivel (com CHECK) e cargos.cargo_id (o id que os postos do DP guardam, para ligar por id).
2. **Quem pode fazer a etapa** = os cargos com posto (DP) no setor responsável do produto ou nos lugares dele, com nível **igual ou maior**
   que o mínimo da etapa. A Ficha Técnica mostra a lista; o cronograma escolhe a pessoa entre eles; o Mapa mostra "nível: cargos".
3. **Custo da mão de obra (pergunta 8):** um nível pode ter vários cargos; vale **sempre o maior salário vigente entre os cargos daquele
   nível** (o nível mínimo da etapa), na fala do Rodrigo: "o critério é o maior salário". O cargo fixo da etapa saiu da tela.
**Decisões técnicas no caminho (Zé confere na PR):** etapa sem nível mínimo = qualquer cargo ligado faz, e o custo da mão de obra fica em
falta ("nível da etapa"); nível sem cargo com salário = falta ("salário de um cargo com o nível …"); com mínimo, cargo sem nível não faz;
só o próprio lugar conta (posto num subsetor liga ao produto que está nele); ninguém ligado = o cronograma não espera por gente. A ordem
gravada antes continua com o cargo dela; o cargo antigo das etapas continua guardado na tabela, sem uso.
**Continua aberta (Rodrigo):** 3a (quanto o nível muda o tempo). Coluna "Nível" na lista de cargos: o Marco decide.

## P-96 — O que faltava da chamada de 11/12/2026: decidido pela recomendação (14/12/2026, pedido do Zé: "resolva tudo, pode usar recomendações suas")
**Quem decidiu:** o Zé autorizou as recomendações. **A confirmar com o Rodrigo** (regra de negócio); todas têm volta sem perder dado.
1. **Peso drenado no custo:** a ficha pesa o que se aproveita (milho sem o líquido). Cada embalagem rende o drenado, e não o conteúdo; na
   conta, a quantidade do estoque cresce na razão conteúdo ÷ drenado (lata de 200 g que rende 130 g: 130 g na ficha = 1 lata). Vale para a
   ficha em peso ou volume; o drenado tem de ser menor que o conteúdo. A nutrição continua pelos gramas da ficha (o que se come).
2. **Margem pontual por ponto de venda:** no "Preço por canal", cada canal tem também "Margem (%)". Digitar a margem calcula o preço
   (custo da unidade × (1 + margem), com o arredondamento da loja); o que fica gravado continua sendo o preço do canal.
3. **Nome estruturado com a marca:** continua **sem** a marca no nome (a marca tem campo próprio e entra no produto base, P-85). O
   "CX DE OVOS YANA" do print foi o nome digitado com a marca; a ajuda do campo já diz "sem a marca".
4. **Pergunta 3a (o nível muda o tempo da etapa?):** o tempo cadastrado é o do nível mínimo da etapa e **não muda** com o nível de quem
   faz, até existir a métrica de produtividade do plano de cargos (fala do Rodrigo na chamada: o critério de nível é plano de cargos com
   métrica de produtividade, "não de trás da orelha").
5. **"Pode ser pedido por unidade?":** não vira pergunta. A unidade do pedido vem do cadastro (o que se vende por quilo já diz quilo), sem
   campo repetido.
6. **Coluna "Nível" na lista DES - Cargos C/Salários:** entra, recolhível como as outras (o nível é o do Bloco E, cargos.nivel).
7. **Dias e horário da loja (2º bloco do pede ao estoque):** viram um compromisso que se repete na Agenda (lista "Pedidos ao estoque"):
   "Pedir ao estoque: PRODUTO (de N em N)", nos dias e na hora escolhidos, ligado ao produto. A Produção não gera o pedido sozinha (o
   pedido da loja ao estoque é feito por alguém; o automático do estoque à produção segue pelo estoque mínimo).
8. **Coluna "Corte"** (planilha do Rodrigo: peneirada, pomada, gema para pincelar): campo opcional em cada linha da estrutura da ficha
   técnica (migration 0082), mostrado na ficha discriminada.
9. **Litro na nutrição e no peso:** o que vai em litro ou ml na ficha pesa pela densidade do ingrediente (campo novo no cadastro, óleo
   0,92 g/ml); sem densidade, 1 g/ml. Antes o litro "não pesava" e a nutrição dizia que faltava o peso. A água da padaria fica por quilo
   (1 L = 1 kg).

## P-97 — Demanda da Ficha de Produção: nome comum, TBCA, 5S, tempo por equipamento, layout, pedidos e relatórios (aberta em 15/12/2026)
Pedido do Rodrigo de 14/12/2026 (PDF e três áudios), organizado e comparado com o sistema em
`docs/ficha-produto/demanda-20261215/README.md`, com a transcrição ao lado. Ao lado de cada pergunta está a **recomendação**, que ainda
não foi aplicada. As perguntas 1, 2, 5 e 7 mudam conta de custo ou de tempo: precisam do sim antes do código (regra 3.6).
**Entrega 1 — RESPONDIDA (15/12/2026, Zé, no chat; corrige a recomendação inicial):**
- **O nome comum é o da TACO** (vem de lá): o ingrediente escolhe o item da TACO e o nome é o dele; um item da TACO = um nome comum
  (ingredientes repetidos no mesmo item viram um só, com todas as marcas). Sem item na TACO (água, melhorador), fica o nome digitado
  até a TBCA (entrega 2).
- **Na ficha técnica entra o nome comum**, não o nome do produto cadastrado. Produto feito por nós (base: massa, recheio) continua
  apontando para o produto.
- **Custo = a compra mais barata entre as recentes:** as compras **recebidas** nos últimos **90 dias** (o número fica em Parâmetros de
  Custo) de todas as marcas do nome comum, em R$ por kg ou litro do conteúdo; vale a mais barata. Sem compra no período, a compra mais
  recente (de qualquer marca); sem compra nenhuma, o custo do cadastro. A marca barata que não se compra mais não entra.
  Motivo (Zé): "podemos ter produtos baratos mas que já não compramos mais".
- O custo de produção é calculado em cima desse preço e muda sozinho com compra nova; a linha mostra marca, preço e data da compra.
- **Baixa do estoque:** a ordem de produção guarda a marca que deu o preço no dia em que foi criada e baixa dela.
- Fichas existentes: a marca de cada linha vira o nome comum dela; a marca antiga fica guardada na linha.
- Detalhes de implementação (Zé aprova código, 15/12/2026): sem compra no período, a linha fica com a própria marca se ela tem custo no
  cadastro ("como hoje"); marca inativa não é escolhida; o recebimento de pedido cancelado depois continua contando; nome comum em uso
  numa ficha não se exclui (inativa-se); ligar uma marca ao nome comum leva junto as linhas de ficha que estavam só com ela.
- Ficou para decidir, se aparecer: produto que trocou de unidade de estoque depois da compra (a compra não guarda a unidade; hoje é lida
  na unidade atual) e marca que muda de um nome comum para outro (as linhas ficam no nome comum de antes).

1. ~~"Última compra mais barata": para cada marca ligada ao nome comum, vale o preço da última compra dela…~~ **SUPERADA em 15/12/2026**
   → ver "Entrega 1 — RESPONDIDA" acima (janela de 90 dias).
2. ~~O custo da ficha segue essa marca?~~ **RESPONDIDA (15/12/2026): sim**, pela regra acima.
3. ~~Linha da ficha que é produto base~~ **RESPONDIDA (15/12/2026): continua apontando para o produto.**
4. **TBCA:** de onde vêm os dados (o site da TBCA/USP não oferece, até onde se sabe, uma planilha oficial para baixar; é preciso conferir a
   licença) e, quando o ingrediente tiver as duas, qual vale. *Recomendação: importar por arquivo, como a TACO importada; a TBCA vale
   quando houver, senão a TACO.*
   **Andamento (15/12/2026, Zé: "preparar já"):** a TBCA 7.3 (tbca.net.br) não tem download da tabela inteira. Os termos dizem que "não é
   permitida a reprodução total ou parcial do material" e que, para fins comerciais, é preciso contatar os coordenadores. Por isso o sistema
   foi **preparado sem nenhum dado da TBCA** (entrega 2, migration 0084):
   - a TBCA entra por arquivo (aba "Tabela TBCA" em MER - Ingredientes);
   - o ingrediente liga ao código dela (ex.: BRC0001C);
   - com ela ligada, a nutrição e o **nome comum** vêm da TBCA, senão da TACO. O nome pela TBCA é recomendação, a confirmar com o
     Rodrigo.
   **Falta:** o Zé ou o Rodrigo pedirem a autorização a tbca.contato@usp.br (rascunho do e-mail no chat de 15/12) e importarem o arquivo
   que receberem.
5. **Tempo do 5S proporcional:** no ambiente o tempo é fixo por etapa; nos equipamentos e utensílios é **por unidade usada** (ex.: 1 min
   por assadeira, vezes as assadeiras do pedido). *Recomendação: assim, com a opção "fixo" também para equipamento e utensílio.*
   **RESPONDIDA (15/12/2026, Zé aprovou na entrega 3, 0085):** o tempo do 5S é **fixo** ou **por ciclo da etapa** (vezes os ciclos:
   fornadas, batidas), que cresce com o pedido. O ambiente fica só fixo. "Por assadeira" ficou para quando todas as fichas tiverem quanto
   cabe em cada utensílio.
6. **"Ingredientes" como lugar do 5S:** hoje a tarefa de apoio pode ser sobre ingredientes ("separar"). Os áudios citam só ambiente,
   equipamentos e utensílios. *Recomendação: manter "ingredientes" (a pré-pesagem separa os ingredientes, senso de utilização).*
   **RESPONDIDA (15/12/2026, Zé): manter.** Os lugares são ambiente, equipamentos, utensílios e ingredientes.
7. **Etapa com vários equipamentos:** o tempo da etapa é o do **maior** (rodam juntos, ex.: duas batedeiras) ou a **soma** (um depois do
   outro)? *Recomendação: cada equipamento diz se roda junto com o anterior ou depois; sem marcar, depois (soma).*
   **RESPONDIDA (15/12/2026, Zé aprovou na entrega 4, 0086):**
   - Cada equipamento ou utensílio tem o próprio tempo: por ciclo ou independente do pedido.
   - Cada um tem o próprio acompanhamento: com, sem ou parcial (em % ou em minutos).
   - Quem marca "junto com o anterior" conta pelo maior tempo do grupo; sem marcar, soma.
   - O tempo da pessoa é a soma do tempo em que ela fica presa em cada equipamento, mais o 5S.
   - A energia conta cada equipamento pelo tempo dele (antes, só o principal).
   - A etapa sem equipamento com tempo continua com o tempo da própria etapa.
8. **Lista de pedidos da produção (PDF 6):** o que muda em relação à MER - Pedidos de Produção de hoje (o pedido vira ordem com as
   etapas da ficha)? Sem a resposta, a entrega 6 não começa.
   **RESPONDIDA (15/12/2026, Zé, no chat):** passar a tela para React, mantendo o mesmo funcionamento de hoje. O "como o produto é pedido" já
   existe (Como se pede, no cadastro do produto) e a lista também (MER - Pedidos de Produção). A entrega 6 é a migração dessa tela: as
   entregas 7 (Agenda) e 8 (Pedidos + Abastecimento) do `docs/PLANO_MIGRACAO_REACT_ZE.md`. Segue a regra de 08/12, tela e tabela juntas:
   agendas, ocorrências, pedidos e ordens saem do documento `cicluz-producao-v1` para tabelas. Em 15/12 o documento de produção não tinha
   nenhum desses registros.
9. **Relatório por profissional (PDF 7):** o tempo gasto vem do início e do fim que a pessoa marca em cada etapa da ordem (os campos
   já existem na ordem). Quem marca e onde (Mapa de Produção, celular)? *Recomendação: a pessoa toca "Começar" e "Terminar" na etapa.*
   **RESPONDIDA (17/12/2026, Zé, no chat):** no Mapa de Produção, quem toca Iniciar ou Concluir fica como responsável da etapa: por padrão
   a pessoa da conta logada; num iPad compartilhado dá para escolher outra pessoa da lista antes de marcar. O relatório por profissional
   lê o início, o fim e o responsável de cada etapa da ordem.
   **Custos no relatório (17/12/2026, Zé):** a mesma conta da Ficha Técnica (ingredientes, mão de obra, energia, total e por etapa),
   refeita para a quantidade de cada ordem; nenhuma fórmula nova de dinheiro. Por profissional, o custo das etapas que a pessoa fez.
10. **Ideias para depois** (pagar pela entrega, prioridade da lista pelo que mais vende/lucra, mapa por IA, empreitada): ficam fora
    desta demanda. *Recomendação: assim, registradas no README.*

## P-98 — Quem pode movimentar cada conta (decidido pelo Rodrigo em 16/12/2026; tela feita, banco só desenhado)

**Decidido (Rodrigo, 16/12/2026):**
1. **Onde se marca:** em Configurações › Permissões › Acesso por Tela, começando pela **área**. Se for preciso, afunila até o cargo ou o colaborador. Vale a mais específica, como nas outras permissões (`resolverConfig`).
2. **Como se marca:** em Cadastros Geral, cada grupo abre embaixo a lista dos seus itens, com as mesmas permissões ao lado (Lançar, Discriminar, Editar, Ver, Pagar…). Os grupos são CNT Contas, VND Vendas, DES Despesas, MER Mercadorias e RET Retiradas.
   - **Contas:** a marcação tem lado. Cada toque troca: **−** (só origem: o dinheiro sai), **+** (só destino: entra), **±** (os dois), e volta ao vazio.
   - **Outros grupos:** o check de sempre.
3. **Sem marcação:** a pessoa **não vê** a conta. O administrador vê todas.
4. **Conta única:** nos lançamentos que só têm um campo de conta (DES, MER, RET), a conta é a **origem**, porque o dinheiro sai dela. Por isso, só aparecem as contas com − ou ±.
5. **Ordem:** primeiro a tela (feito), depois o servidor e o banco. Por enquanto o banco fica só desenhado, para não perder o raciocínio.

**Como está feito agora (só no aparelho):**
- **Onde fica gravado:** num campo novo, `itens`, em cada configuração de `cicluz-acessos-telas-v1`. O formato é `{ 'ti-contas': { 'NOME DA CONTA': { lan: 'o' | 'd' | 'od' } }, 'ti-despesas': { 'NOME': { lan: 's' } } }`.
  - O campo é opcional: as configurações antigas continuam valendo como estavam.
  - O servidor (`configTelaSchema`) ignora o campo por enquanto.
- **Começo das colunas:** a coluna nova começa **sem** nenhum item marcado. Cargo e pessoa começam como cópia da coluna de cima.
- **Filtro:** `CicluzHierarquia.contasLiberadas(lado)` e `filtrarContas(nomes, lado, manter)`.
  - Usado na Origem e no Destino da Transferência (tela real e modelo) e na Conta dos Lançamentos (lado origem).
  - Na edição, a conta já gravada nunca some.
  - Administrador ou sem sessão: todas as contas.
- **Vínculo pelo nome:** é a única chave que o cadastro de contas tem hoje (`tiGroups.contas` + `accountDetails[nome]`).
  - **Risco:** renomear uma conta perde as marcações dela. O banco abaixo resolve isso com um id por conta.

**Desenho do banco (NÃO é migration, só o raciocínio; criar quando o Rodrigo autorizar o backend):**

```sql
-- cada conta ganha um id fixo (o nome pode mudar sem perder nada)
create table contas_financeiras (
  id uuid primary key, empresa_id uuid not null, nome text not null,
  situacao text not null check (situacao in ('ATIVA','INATIVA')),
  icone text, cor text, criado_em timestamptz not null default now(),
  unique (empresa_id, nome)
);
-- o que cada configuração (área, cargo na área, pessoa) libera em cada item de Cadastros Geral
create table acessos_itens (
  empresa_id uuid not null,
  chave_config text not null,          -- 'area:ID' | 'cargo:AREA|CARGO' | 'pessoa:ID' (o mesmo do acesso por tela)
  grupo text not null check (grupo in ('contas','vendas','despesas','mercadorias','retiradas')),
  item_id uuid not null,               -- contas_financeiras.id, ou o id do grupo de vendas/despesas…
  permissao text not null,             -- lan, dis, edA, veA, pag, edD, veD
  lado text not null check (lado in ('o','d','od','s')),
  primary key (empresa_id, chave_config, grupo, item_id, permissao)
);
```

**Migração do aparelho, quando houver backend:**
- Cada nome de conta vira um id.
- As marcações passam para `acessos_itens`.
- A chave do aparelho não é apagada.
- A API da Transferência e a dos Lançamentos passam a recusar conta fora do lado liberado.

**Em aberto:**
- Nos grupos de Vendas, Despesas, Mercadorias e Retiradas, a marcação já fica gravada, mas nenhuma tela filtra por ela ainda.
- Falta decidir **onde** esses filtros entram (por exemplo, na lista de grupos de despesa do lançamento).

## P-98 — DP: a fala do Rodrigo de 15/12/2026 (decidido pelo Marco em 15/12)
Fonte: transcrição do Rodrigo sobre o DP, comparada com a main. Decidido, em entregas separadas (uma PR cada):
1. **Parâmetros do DP nas telas onde valem (feito, entrega 1):** a tela e o cartão "DES - Parâmetros do DP" saíram. Aviso de ausência e
   reincidência → DES - Tipos de Ocorrência; tolerâncias → Ponto; descontos de uniforme → Tipos de Uniforme; aviso do periódico → Exames;
   aviso do fim da experiência → Período de Teste. Mesmo servidor, mesma vigência.
2. **Admissão, Período de Teste e Demissão:** saem de Lançamentos e ficam em **Saídas · Despesas › Relatórios** (Marco, 15/12; feito em
   22/12/2026). O menu próprio "Gestão de Pessoas" de 21/12 foi retirado a pedido do Marco: o DP fica em Saídas · Despesas (DESIGN_SYSTEM.md).
    O passo a passo ("Como funciona") saiu de DES - Área / Setor e da Atualização de Salários em 23/12/2026 (Rodrigo, vídeo de 21/12; Marco,
    23/12); a explicação de uso fica no botão "?".
   **DES - Contrato de Trabalho** continua no menu, em Lançamentos Colaboradores (aprovado pelo Marco em 21/12): sem o cartão não há como
   registrar a experiência que o Período de Teste acompanha. Para confirmar com o Rodrigo: o Período de Teste não está nos 7 passos da
   admissão da especificação, mas hoje é obrigatório no sistema.
3. **Exames (feito em 21/12/2026):** Emissão da Guia · Resultado de Exames (Lançamentos) + cadastro **Tipos de Exame** (Cadastros) com código
   do eSocial, preparatório, clínica e os exames por cargo (migration 0093, SQL aprovado pelo Marco). Supera a seção "Exames por cargo" dentro de
   Exames (06/12). As **clínicas** abrem só de dentro de Tipos de Exame: o cartão de Prestadores segue fora do menu (P-33); para o Rodrigo
   confirmar. O sistema não preenche código nem preparatório: faltam os da clínica e do PCMSO.
4. **DES - Vinculação Rápida (feito em 22/12/2026):** Cadastros Geral Colaboradores, com as abas Cargo×Uniforme, Cargo×EPI, Cargo×Risco e
   Cargo×Exame, gravando nos dados de hoje, sem tabela nova. A matriz saiu de Tipos de Uniforme. **Para confirmar com o Rodrigo:** o cargo que
   ganha um risco pela tabela recebe as medidas e o EPI que o perigo já tem quando são iguais em todos os cargos; se não, ficam em branco para
   completar no PGR. A especificação cita também **documento** por cargo: hoje não existe esse dado no sistema, então não entrou.
5. **Despesas Colaboradores (feito, PR #333):** o cartão lista as despesas de cada colaborador gravadas em DES - Despesas (credor
   Colaborador, migration 0088, P-47); a hora extra entra como despesa com o valor digitado. Só quem tem acesso ao DP vê de quem é
   cada despesa (decisão do Marco). **Apagada em 16/12/2026 (decisão do Marco):** a tela de Horas Extras (`dist/overtime.js`, só no navegador e fora do menu desde
   19/11), com a rota e o estilo dela; a hora extra fica só como despesa.
6. **Contabilidade:** na ficha, um botão baixa o .txt da ConPlus e abre o e-mail já endereçado.
7. **Link com prazo** (o mesmo de Clientes, `CicluzConviteLink`) no Simples e no Completo.
8. **Contrato de teste de 3 dias**, que pede só o cadastro simples e o exame — depois das respostas abaixo.

**Perguntas ao Rodrigo:** teste de 3 dias (paga como freelance ou é o começo da experiência? quem assina? contabilidade e jurídico
liberaram?); o PGR real da Julimara; os exames de cada função (PCMSO); a clínica (nome, endereço, e-mail, agenda online); a lista de
custos de uniforme da Bianca; o e-mail da analista da ConPlus.

## P-99 — Ficha técnica: Como se pede, unidade, tempo em 3 modos e sub-etapas (gravações e desenhos do Rodrigo, 21/12/2026)
Demanda em `docs/ficha-produto/demanda-20261221/` (README com as 10 perguntas; plano da entrega 4 em `entrega4-plano.md`).
**Respondidas pelo Zé em 21/12/2026:**
- **3.** A sub-etapa Ingredientes só marca em qual etapa entra cada linha da estrutura; a quantidade fica só na estrutura.
- **5.** Pelo desenho: cada sub-etapa entra pelo "+" (sem a pergunta Sim/Não e sem "início e final"). Quem precisa higienizar no fim
  adiciona outra sub-etapa com a tarefa Higienizar.
- **7.** As fichas já salvas são convertidas: Organização → Organizar, Higiene → Higienizar, bens → sub-etapa Patrimônio; Utilização,
  Padronização e Disciplina ficam guardadas como texto. Nada se apaga.
- **8.** A unidade da linha da estrutura é escolhida entre as que o cadastro do produto converte (entrega 1).
- **9.** Tempo em hora:minuto:segundo ("1:30" = 1 h 30 min; "0:05:15" = 5 min 15 s).
- **10.** O tempo da máquina trabalhando sozinha (forno, câmara) fica na sub-etapa Patrimônio, com "Sem acompanhamento" (conta energia,
  não mão de obra); o bloco separado do processo sai.
**Respondidas pelo Zé em 22/12/2026:**
- **1.** O rendimento da ficha é o **pedido mínimo do Como se pede**. Na ficha nova ele vem de lá, só para ler; o servidor recusa outro.
  A ficha já salva com outro rendimento não muda sozinha: mostra o aviso e um botão que passa a receita para o mínimo (quantidades da
  estrutura e peso final na mesma proporção), e a pessoa confere e salva. Produto sem mínimo: continua digitado.
  Leitura nossa: a cópia (Duplicar) é uma ficha nova e nasce ajustada; na base, o mínimo passa para a unidade do estoque, e sem conversão
  o rendimento continua digitado.
- **2.** A embalagem e o material de limpeza das sub-etapas **entram no custo** (total, por unidade e por etapa), e não na nutrição nem no
  peso. Custo = quantidade na unidade do estoque × custo da unidade, a mesma fonte dos ingredientes. O produto que já está na estrutura
  como Embalagem conta só lá, e a tela avisa. Item sem quantidade ou sem custo: conta parcial, com o que falta.
  **Leitura nossa (para o Rodrigo confirmar):** a quantidade segue o **mesmo modo do tempo** da sub-etapa: fixo conta uma vez, por unidade
  multiplica pela quantidade pedida, por ciclo multiplica pelos ciclos.
- **4.** O tempo de fazer duas vezes **depende da tarefa**: lavar duas assadeiras é o dobro; bater duas receitas pode levar o mesmo tempo
  se couber na máquina. Os modos que já existem atendem ("por unidade" e "por ciclo", com a capacidade): nada mudou, só ganhou teste.
**Entrega 4 feita (21/12/2026):** as sub-etapas no lugar do 5S, migration 0091 com a conversão das fichas salvas.

## P-100 — Unidades de Medida no servidor: quem grava e o que conta como "em uso" (aberta em 21/12/2026, migração entrega 11)

**Escolhido pelo código (para o Rodrigo confirmar):**
1. **Quem grava:** quem edita produtos (Solicitar, Cotar, Aprovar ou Receber compra; o administrador sempre). **Quem vê:** qualquer conta
   da empresa, porque o cadastro do produto e o do patrimônio oferecem a lista. Antes, no aparelho, qualquer pessoa com o Compras aberto
   gravava.
2. **Em uso:** a sigla conta como usada se aparece na embalagem, na medida de compra, na unidade individual, nas conversões (como antes) e
   também na unidade de estoque, na unidade de venda e nos níveis da compra. Assim nenhuma sigla que um produto usa some da lista.
3. **Unidades iniciais:** quem não tinha lista no aparelho recebe as 11 do Compras (UN, KG, CX, FD, PC, SC, MI, LT, DZ, G, ML). As 4 que
   só o formulário novo do produto oferecia (PCT, BAND, POTE, EMB) não nascem sozinhas; quem precisar cadastra.

**Perguntas para o Rodrigo:**
- "Quem pode criar, mudar ou excluir uma unidade de medida: só quem mexe com compras, ou qualquer pessoa?"
- "Uma sigla usada só na unidade de venda ou num nível da compra pode ser excluída?" (hoje não pode)
- "As siglas PCT, BAND, POTE e EMB devem nascer em toda empresa?"

## P-101 — Catálogo e Preço-Base: os dados ficam no documento do Compras até a cotação ir para o servidor (aberta em 21/12/2026, migração entrega 12)

**Escolhido pelo código (para o Rodrigo confirmar):**
1. **Onde ficam os dados:** a tela é React e quem grava é o servidor. Os vínculos, o preço-base e o histórico continuam no documento do
   Compras (`cicluz-compras-v1`), no formato de sempre. A cotação do site antigo usa essas listas a cada rodada: abre com o preço-base,
   compra sozinha quando a oferta fica até ele e baixa o preço-base ao fechar. A sugestão do fornecedor também grava ali. Uma tabela agora
   deixaria duas fontes para o mesmo dado. As tabelas entram com a entrega 15 (Pedido de Compra + Cotação). É o mesmo caminho do
   Abastecimento (decisão do Zé de 16/12/2026).
2. **Quem grava** (vincular, aprovar ou rejeitar a sugestão, preço-base manual): quem edita produtos (Solicitar, Cotar, Aprovar ou Receber
   compra; o administrador sempre). **Quem vê:** quem vê compras. Antes, no aparelho, qualquer pessoa com o Compras aberto gravava.
3. **Vincular** só aceita fornecedor e produto ativos e existentes (a tela antiga só oferecia os ativos, mas não conferia ao gravar).

**Perguntas para o Rodrigo:**
- "O preço-base decide a compra automática na cotação. Quem pode mudar o preço-base: quem mexe com compras, ou só quem aprova compra?"
- "Um vínculo aprovado pode ser desfeito? (hoje não há como; só o pendente do fornecedor é rejeitado)"

## P-102 — Contagem de Estoque e estoque por produto no servidor: os dados ficam no documento do Compras, quem aprova e quem grava (aberta em 21/12/2026, migração entrega 13)

**Escolhido pelo código (para o Rodrigo confirmar):**
1. **Onde ficam os dados:** as telas são React e quem grava é o servidor. Os agendamentos de conferência, as conferências, o saldo
   (`produtos[].saldo`) e os movimentos do extrato continuam no documento do Compras (`cicluz-compras-v1`), no formato de sempre. O
   recebimento do site antigo (Pedidos a Receber), a Produção e o Abastecimento mexem no mesmo saldo e nos mesmos movimentos; tirar só a
   contagem do documento deixaria dois saldos. O estoque vai para tabelas quando o recebimento for para o servidor (entrega 16). É o mesmo
   caminho do Abastecimento e do Catálogo e Preço-Base (P-101).
2. **Contagem cega no servidor:** enquanto se conta, a resposta não leva o saldo do sistema; na recontagem, nem a 1ª contagem. Antes, o
   saldo estava no aparelho (só a tela escondia).
3. **Quem aprova:** uma pessoa ativa da empresa, diferente de quem contou (como antes). Quem gravou a decisão fica registrado
   (`decididaPor`, a conta logada), além de quem aprovou.
4. **Quem grava** (agendar, gerar, contar, aprovar, recusar): quem edita produtos (Solicitar, Cotar, Aprovar ou Receber compra; o
   administrador sempre). **Quem vê** (contagens, estoque e extrato): quem vê compras. Antes, no aparelho, qualquer pessoa com o Compras
   aberto gravava.
5. **O agendador** roda quando alguém que pode gravar abre a tela (como a Agenda de Produção): cria as contagens vencidas e congela o saldo
   daquele momento. Sem nada vencido, abrir a tela não grava nada.

**Perguntas para o Rodrigo:**
- "Quem pode aprovar a contagem de estoque (o que ajusta o saldo): qualquer pessoa de Compras, ou só quem tem 'Aprovar compra'?"
- "A contagem deve ser criada sozinha no horário mesmo sem ninguém abrir a tela? (hoje nasce quando alguém de Compras abre a tela)"

## P-103 — Agenda de Pedidos no servidor: os dados ficam no documento do Compras, o agendador é do servidor e quem agenda (aberta em 21/12/2026, migração entrega 14)

**Escolhido pelo código (para o Rodrigo confirmar):**
1. **Onde ficam os dados:** a tela é React e quem grava é o servidor. Os agendamentos, as datas que viraram pedido (`ocorrencias`) e as
   solicitações sem quantidade continuam no documento do Compras (`cicluz-compras-v1`), no formato de sempre: o MER - Pedido de Compra
   (ainda no site antigo) lê e envia o pedido a partir deles. Vão para tabelas quando o Pedido de Compra e a Cotação forem para o servidor
   (entrega 15). É o mesmo caminho da Contagem de Estoque (P-102) e do Catálogo e Preço-Base (P-101).
2. **O agendador é do servidor:** roda quando alguém que pode agendar abre a MER - Agenda de Pedidos ou o MER - Pedido de Compra (antes
   rodava no aparelho, ao abrir o Pedido de Compra). As datas que chegaram (data e hora da loja) viram pedido uma vez só; sem nada vencido,
   nada é gravado. Se nasceu pedido ao abrir o Pedido de Compra, a página traz o documento novo sozinha (com algo esperando para subir, só
   avisa, para não perder o que foi digitado). Desde a entrega 15 (P-104) o Pedido de Compra também é tela nova: o agendador roda quando
   ela abre, e a porta do site antigo saiu.
3. **A tarefa na Agenda** ("Fazer o pedido de compra: grupo", ligada ao MER - Pedido de Compra) nasce no servidor, para o responsável (como
   antes, só quem tem conta). Enviar o pedido continua concluindo a tarefa.
4. **Quem agenda** (criar, editar, mudar ou excluir data, gerar agora, encerrar): quem grava no Compras (Solicitar, Cotar, Aprovar ou Receber
   compra; o administrador sempre). **Quem vê:** quem vê compras. Antes, no aparelho, qualquer pessoa com o Compras aberto gravava.
5. **O responsável** tem que ser uma pessoa ativa da empresa (as "Pessoas com Acesso" de antes), escolhido pelo id. Editar um
   agendamento encerrado ou que não existe responde "não existe mais" (404).

**Perguntas para o Rodrigo:**
- "Quem pode criar e mudar a agenda de pedidos de compra: qualquer pessoa de Compras, ou só quem tem 'Solicitar compra'?"
- "O pedido agendado deve nascer sozinho no horário mesmo sem ninguém abrir o sistema? (hoje nasce quando alguém de Compras abre a Agenda de Pedidos ou o Pedido de Compra)"

## P-104 — Pedido de Compra no servidor: os dados ficam no documento do Compras, quem envia e a página do fornecedor (aberta em 21/12/2026, migração entrega 15)

**Escolhido pelo código (para o Rodrigo confirmar):**
1. **Onde ficam os dados:** a tela do MER - Pedido de Compra é React e quem grava é o servidor. O envio continua gravando no documento do
   Compras (`cicluz-compras-v1` › `solicitacoes`, `ocorrencias`, `rodadas`, `convites` e `catalogo`), no formato de sempre, porque a MER -
   Cotação por Fornecedor e a página do fornecedor (`rodada.html`), ainda no site antigo, leem e gravam a partir deles. Vão para tabelas
   quando a Cotação e o recebimento forem para o servidor. É o mesmo caminho das P-101 a P-103.
2. **Quem envia o pedido:** quem grava no Compras (Solicitar, Cotar, Aprovar ou Receber compra; o administrador sempre). **Quem vê:** quem
   vê compras. Antes, no aparelho, qualquer pessoa com o Compras aberto enviava.
3. **As mesmas recusas de antes** (sem quantidade, passa do estoque máximo, produto fora do agendamento, fornecedor que não pode receber
   cotação, produto sem fornecedor) e mais uma, que a tela não deixa acontecer: o mesmo produto duas vezes no envio.
4. **O link do fornecedor** passou a ser imprevisível (gerado no servidor; antes era um número comum gerado no aparelho). "Abrir como
   fornecedor" passa pela entrada do site para trazer a cotação nova ao aparelho.
5. **A página do fornecedor e a MER - Cotação por Fornecedor ficam no site antigo (parte 2 da entrega 15).** A página do fornecedor ainda é a
   simulação de antes: só funciona no mesmo navegador de quem envia (lê o documento do aparelho, sem login), porque o WhatsApp é simulado.
   Levá-la para o servidor pede rotas públicas por link, sem login, com prazo e com limite de tentativas — uma decisão de segurança.

**Perguntas para o Rodrigo:**
- "Quem pode enviar o pedido de compra aos fornecedores: qualquer pessoa de Compras, ou só quem tem 'Solicitar compra'?"
- "Como o fornecedor vai responder a cotação de verdade: só pelo link do WhatsApp, sem senha (o link vale até a cotação fechar), ou com um acesso próprio do fornecedor?"

## P-105 — Pedidos a Receber no servidor: os dados ficam no documento do Compras e quem recebe (aberta em 21/12/2026, migração entrega 16)

**Escolhido pelo código (para o Rodrigo confirmar):**
1. **Onde ficam os dados:** a tela do MER - Pedidos a Receber é React e quem grava é o servidor. Receber e cancelar continuam gravando no
   documento do Compras (`cicluz-compras-v1` › `pedidos`, `produtos[].saldo` e `movimentos`), no formato de sempre, porque a MER - Cotação por
   Fornecedor (site antigo) cria os pedidos e a Produção e o Abastecimento mexem no mesmo saldo e no mesmo extrato. Vão para tabelas quando
   a Cotação for para o servidor (P-104). É o mesmo caminho das P-101 a P-104.
2. **Quem recebe e cancela:** quem grava no Compras (Solicitar, Cotar, Aprovar ou Receber compra; o administrador sempre). **Quem vê:** quem
   vê compras. Antes, no aparelho, qualquer pessoa com o Compras aberto recebia.
3. **Quem conferiu** (no extrato e no histórico do pedido) passa a ser o nome de quem gravou. Antes era um nome fixo de exemplo.
4. **As mesmas regras de antes:** recebido + devolvido não passa do que falta; a devolução pede o motivo e fecha o item; receber em outra
   unidade (caixa, fardo) entra no estoque pela unidade do estoque e o extrato guarda como chegou; cancelar só o que está a caminho, e o que
   já foi recebido continua no estoque.

**Perguntas para o Rodrigo:**
- "Quem pode conferir o recebimento e cancelar um pedido: qualquer pessoa de Compras, ou só quem tem 'Receber compra'?"
- "Cancelar um pedido que já chegou em parte deve avisar o fornecedor, ou só tirar da lista?"

## P-106 — Dados no Servidor: só o administrador também no servidor (aberta em 21/12/2026, migração entrega 17)

**Escolhido pelo código (para o Rodrigo confirmar):**
1. A tela Configurações › Usuários › Dados no Servidor é React (`/novo/dados-servidor`) e mostra os mesmos oito assuntos de antes, com os
   mesmos textos.
2. **Só o administrador vê**, como a tela antiga já dizia. A diferença: antes só a tela conferia; o servidor entregava a situação a qualquer
   pessoa logada que pedisse `/api/projecoes`. Agora o servidor também confere e responde 403 a quem não é administrador. A tela antiga
   era a única que pedia essa rota.
3. A tela nova de Configurações usa o roxo de Configurações (#7c3aed) e, no selo do cabeçalho, o ícone de Configurações do site (sem
   sigla), porque Configurações não tem sigla no menu.

**Pergunta para o Rodrigo:**
- "A situação dos dados no servidor deve continuar só para o administrador, ou outra pessoa (por exemplo, quem cuida do financeiro) também
  deve ver?"

## P-107 — Dados pessoais da empresa e dos fornecedores no servidor: a criptografia campo a campo (aberta em 21/12/2026, relatório da migração)

**O que o código fez:** nada mudou nesses dados. **Dados da Empresa** (CPF, RG e endereço dos responsáveis legais e dos representantes),
**Salário Mínimo Vigente** e os **Fornecedores** (CPF, WhatsApp, e-mail e dados do responsável) continuam nas telas antigas e no documento do
Compras, como estão hoje. A migração para React parou aqui porque a regra 7.5 do `CLAUDE.md` pede esses dados criptografados campo a campo
no servidor, com a chave fora do banco e do código. Essa chave ainda não existe, e sem ela não dá para gravar do jeito certo. Os Contratos
(Compras) usam os Dados da Empresa e cadastram o Salário Mínimo no meio do preenchimento, então essas telas vão juntas, na migração do Compras
(a última, `CLAUDE.md` 7.8).

**Perguntas para o Rodrigo:**
- "Os CPF, RG e contatos dos responsáveis da empresa e dos fornecedores podem ir para o servidor, criptografados campo a campo?"
- "Quem cria e guarda a chave: uma variável de ambiente no Coolify ou um cofre de chaves? Quem mais tem acesso a ela?"
- "Busca por CPF (hash) é necessária nesses cadastros, ou basta abrir pela lista?"

## P-108 — Campo obrigatório configurável em cada cadastro (Rodrigo, 25/12/2026; plano, nada feito)
**Decidido (Rodrigo, 25/12/2026):**
1. **Sem tela nova de configuração.** Em Configurações aparece a lista de todos os formulários de cadastro; tocar num deles abre **a própria tela oficial em modo de configurar**, com um botão em cada campo. Marca e salva; nesse modo o Salvar grava só a configuração, nunca um cadastro.
2. **Nomes dos botões:** **Obrigatório** (Sim / Não) em todo campo; **Anexo obrigatório** (Sim / Não) a mais nos campos de documento, foto ou arquivo; **Obrigatório fixo**, com cadeado e sem poder mudar, nos campos que o sistema precisa para funcionar (ex.: nome, CPF ou CNPJ).
3. **Vale para todos os formulários de cadastro** (Rodrigo, 25/12/2026: "todos os formulários vai ter essa parte de configuração").
4. **Obrigatório fixo** (Rodrigo, 25/12/2026): o **nome**, o **CPF ou CNPJ** e o **grupo** de cada cadastro ficam travados como obrigatórios.
5. **Igual para todos** (Rodrigo, 25/12/2026: "para todos"): a marcação de cada campo vale para a empresa inteira, sem variar por área, cargo ou pessoa.
6. **Cadastro salvo incompleto aparece na lista como pendente**, com o aviso do que falta (Rodrigo, 25/12/2026).
7. Pedido de origem: "o que a gente iria autorizar desses cadastros a pessoa salvar sem preencher, ou sem arquivar o documento" (Fornecedor, Produto e todos os outros cadastros).

**Cuidados do plano (não são regra de negócio):** o modo de configurar só para quem tem permissão; campos escondidos (abas, etapas, condicionais) aparecem todos abertos; a configuração vai para tabela no servidor (SQL mostrado antes, CLAUDE.md 7.4) e o servidor confere a mesma regra da tela; o "Anexo obrigatório" só tem efeito onde o anexo já é gravado no servidor (hoje não é no Patrimônio, nos lançamentos nem no Cadastro Completo); as telas do DP em JavaScript antigo ficam de fora (congeladas pelo Rodrigo).

**Inventário (25/12/2026):** 23 cadastros (Fornecedores, Produtos, Clientes, Colaborador Simples e Completo, Cargos, Grupos e Tipos de Venda/Bandeiras/Operadoras, Contas, Patrimônios e Tipos, Ingredientes, Ficha Técnica, Unidades, Empresa, Feriados, Salário Mínimo, Usuários e outros) e as telas com anexo (DES/MER/RET, ASO, Receber Documentos, Assinatura, Agenda). Hoje o obrigatório da tela é o rótulo terminado em " *" (`base/ui/avisos-do-campo.ts`) e o do servidor é o Zod do `shared`, separados.

**Em aberto (perguntar ao Rodrigo):**
- ~~Por qual cadastro começar~~ respondido: "pode fazer tudo" (base no servidor feita no ramo `feat/campos-obrigatorios-base-20261225`, fora da main).
- ~~Quem pode configurar~~ **respondido (Rodrigo, 25/12/2026): só o administrador** (ele chamou de "gestor" e, perguntado, confirmou "Administrador"). Sem permissão nova; é o que o servidor da base já confere.
- ~~A Categoria do Fornecedor fica como Obrigatório fixo?~~ **respondido (Rodrigo, 25/12/2026): sim**, ela é o grupo do Fornecedor (decide etapas e vínculos). Já é assim no catálogo da base.
- ~~Na Foto do Produto, fica só o botão Anexo obrigatório?~~ **respondido (Rodrigo, 25/12/2026): "pode ser da opção do botão"**: a foto não fica travada; tem um botão só, o Anexo obrigatório, que o administrador liga ou desliga (no catálogo, `soAnexo`).
- **Campos que hoje só são obrigatórios em certos casos** (ex.: "Para que é este produto?", só quando é fabricado): a marcação passa a valer sempre que o campo aparece? **Fica pendente por decisão do Rodrigo (25/12/2026): "deixa como pendente, porque eu vou fazer uma alteração lá".** Até lá, esses campos mantêm a regra de hoje e não entram no modo de configurar.
- ~~Precisa de um botão para voltar um campo ao padrão?~~ **respondido (Rodrigo, 25/12/2026): "pode acrescentar"**: no modo de configurar, cada campo configurado ganha um botão que desfaz a marcação e volta ao comportamento de hoje (apaga a linha da configuração e registra no histórico).

## P-109 — Respostas do Rodrigo em 25/12/2026 (várias telas)
- **Modelo de Avaliações** (Design System): por enquanto só o título no menu, tela vazia. **Agenda › Avaliações** fica como está.
- **Conversas:** continuam dentro da Agenda (aba Mensagens); sem tela própria.
- **Salvar com documento pendente:** o lançamento salva mesmo com anexo sem conferir e avisa qual ficou pendente (DESIGN_SYSTEM.md).
- **P-98, filtro dos grupos:** o filtro entra no lançamento (começando por Despesas) e a marcação continua em Configurações › Permissões › Acesso por Tela. O Rodrigo quer que **todo** filtro, visualização e opção só apareça para quem tem a permissão (ex.: Visualizar antes de pagar / depois de pagar). **Estudo de 25/12/2026:** hoje as 7 permissões por tela não são lidas fora da tela de configuração, "Visualizar antes/depois de pagar" não escondem nada (o servidor tem um único "ver"), e quem trava de verdade são as 9 permissões antigas dos cargos de acesso, que não conversam com o Acesso por Tela. **Em aberto:** grupo sem marcação fica escondido? Vale também em Mercadorias e Retiradas? Unificar numa fonte só (o Acesso por Tela), com plano e SQL antes.
- **App em Vue (`servidor/web`):** apagado (P-73 n.º 2).
- **Ramo local `claude/ds-react-be8787`:** superado pela main ("vale o mais novo"); não entra.
