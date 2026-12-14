# Processo de alterações de interface

## Matriz — Lançamentos no padrão de referência (14/12/2026, Rodrigo)
Telas afetadas: Nova Mercadoria, Nova Despesa, Nova Retirada (dist/lancamentos/lancamentos.js) e Nova Transferência (dist/transferencias/transferencias.js), pelas mesmas peças (calculadora, quadroAnexar, padrao). CSS: um bloco no fim de dist/compras/compras.css; saiu o teclado antigo e as linhas de retorno antigas. Efeito fora delas: as linhas de todo quadro do padrão passam a ter o canto redondo comum (corrige o fio apagado no canto, no escuro). Não afetadas: as outras janelas com transferencia-tela (Caixa, Agenda, Perfis, Feriados, Horários, Design System), que seguem com as peças antigas. Conferir: tests/lancamentos-telas.mjs (320/390/1024, claro e escuro), compras-telas, grupos-telas, agenda-telas, menu-rapido-atalhos. Regra completa no topo do DESIGN_SYSTEM.md.

## Matriz — módulo Compras (04/11/2026)
Novas estruturas: compras-agendamento, compras-solicitacao, compras-cotacao, compras-pedidos, compras-conferencias, compras-estoque, compras-cadastro, compras-fornecedores e compras-produtos, mais rodada.html (fora do shell). Conferir as 9 telas em 320/390/1024px e dois temas (npm run test:telas) e as estruturas antigas (tests/footer-toolbar.py). Alteração compartilhada nesta etapa: altura e conteúdo dos diálogos adaptados pelo shell (people-header-pilot.css); conferir diálogos de Ficha de Cargos, Produtos e Cotação no desktop e no celular.
## Matriz — ícones das linhas e ações Editar/Excluir (04/11/2026)
Telas afetadas: toda lista com `.card-inherited-icon`, `.location-icon` ou `.job-icon` dentro de linha (Gestão de Pessoas, Diretor de Operação, Cargos, localização) e as ações laterais de `.account-row-actions` e `.job-actions`. Inclui os ícones do menu principal (Gestão, Agenda e Outros), as linhas de Atualização salarial, as bandeiras de Taxas, o seletor de ícones dos formulários de edição e a faixa única de hover de Visão geral (claro e escuro). Mudança só nos tokens e declarações existentes de `ui-foundation.css`, `mobile-forms.css` e `unified-layout.css` (nenhum `!important` novo). Conferir: ícone quadrado arredondado nas linhas e círculo preservado em cabeçalho, rodapé, atalhos e seletor de ícones; Editar/Excluir redondos 32px, glifo recortado no claro e no escuro; sem rolagem horizontal em 320px; seta, status e nome continuam visíveis com as ações abertas.

## Complemento — sete botões preparados (04/11/2026; CNT acrescentado depois dos seis)
Usuário confirmou criar botões primeiro e conectar telas depois: VND/Lançar vendas/amarelo; CNT/Lançar transferências/laranja; DES/Lançar despesas/vermelho; RET/Lançar retiradas/azul; MER/Lançar mercadorias/verde; CAR/Lançar cartões/roxo; PDV/Lançar PDV/roxo. Disponíveis na configuração, sem inclusão automática. Respeitar liga/desliga, inclusão individual, cores no compacto/rápido e persistência. Ao executar, informar que a tela ainda não está disponível; não redirecionar a cadastros de grupos nem gravar lançamentos fictícios.

## Matriz — quatro métricas com cores próprias (04/11/2026)
VND amarelo, COM verde, LUC azul e RES preserva roxo. Primeiro clique mostra + e ordena maiores primeiro; segundo mostra − e ordena menores primeiro, por controle. Sem dados numéricos, alternar o modo e informar que não há valores para ordenar. Preservar grupos ao ordenar. Conferir todos os quatro na lista de atalhos e no rápido, claro/escuro, três larguras, estado por botão, ausência de dados e regressões de ativação/fixação. Novos botões aguardam o áudio separado.

## Matriz — Lançamentos de Uniformes (04/11/2026)
Nova view isolada; impacto restrito ao cartão novo em Formulários → Gestão de Pessoas, três scripts novos e um bloco CSS novo ao fim de ui-foundation.css (sem alterar regras existentes). Conferir: entrada pelo menu real e retorno; três abas; formulário, histórico, estoque e referência; diálogos de configurar/detalhes/confirmar; 375/390/1024px, claro/escuro, sem overflow horizontal fora das tabelas; Cadastro simples, Cadastro completo, Cargos e Ficha de Cargos continuam abrindo. Regras de saldo testadas em tests/uniforms-stock.cjs. Somente dados fictícios no navegador de teste.

## Matriz — busca e adicionar fixos, posição nos atalhos (04/11/2026)
Esquerda: início, busca, ordenação, data, adicionar (+). Posição da barra volta à personalização/atalhos, preservando seleção e ativação. Direita: voltar, fechar, salvar, Mais atalhos, ocultar (segundo a partir da direita é Mais atalhos). Adicionar delega à ação nativa da tela, sem duplicá-la na lista, e fica sem ação quando indisponível. Conferir20 telas, dois temas/três larguras, ambas as posições, novos cadastros, busca, seleção individual e persistência.

## Correção — inclusão liga a função e cliques isolados (04/11/2026)
Marca inclui e liga somente o item escolhido; se já fixado porém desligado, a marca religa sem remover. Remover do rápido mantém ligado. Funções desligadas não aparecem no rápido nem na lista compacta. Mais atalhos mostra apenas disponíveis, ligados e não fixados. Configuração expandida mantém todos. Atualizar linha no lugar, sem reposicioná-la durante o clique; conferir que outros itens não mudam e que várias escolhas continuam permitidas. Mais atalhos na extremidade direita, depois de ocultar cabeçalho. Conferir persistência e20 estruturas/dois temas/três larguras.

## Correção — marca recortada e ordem dos fixos (04/11/2026)
Marca do seletor de atalhos vira recorte monocromático na superfície do tema, com corpo na cor dos demais controles. Selecionado fica acinzentado/apagado, preservando a leitura do recorte. Esquerda: início, posição, ordenação, data, busca. Direita começa com Mais atalhos, seguido de voltar, fechar, salvar e ocultar. Preservar ativação/fixação independentes, duas posições e persistência. Conferir20 telas nos dois temas e três larguras.

## Matriz — controles fixos, interruptor e marca (04/11/2026)
Fixos à esquerda: início, posição, três pontos de configuração, data, busca. Direita: voltar, fechar, salvar, ocultar cabeçalho. Ordenação permanece disponível na personalização. Refinar símbolo de posição. Separar dois estados por função: interruptor liga/desliga execução; marca CICLUZ em círculo roxo inclui/remove do menu rápido. Manter funções desativadas visíveis e inoperantes quando fixadas, sem confundir seleção com ativação. Migrar preferências antigas, persistir por tela e em importação/exportação. Conferir20 telas,320/390/1024px, dois temas, duas posições, teclado, recarga e ações nativas.

## Matriz — posição superior/inferior da barra (04/11/2026)
Controle Posição da barra na configuração do menu rápido alterna rodapé/abaixo do cabeçalho sem duplicar os controles. Atalhos, busca, personalização, filtros e período abrem para dentro da tela, conforme posição. Preservar funções, foco, preferência por tela, recarga e importação/exportação. Conferir20 estruturas,320/390/1024px e dois temas, com cabeçalho visível/oculto, clique externo e diálogo. Seis pontos usam o mesmo marcador20px das linhas, centralizado no botão.

## Complemento — visibilidade refinada em todos os menus (04/11/2026)
Olho compartilhado com curvas suaves, pupila central e traço1,5px, sem alterar função de ocultar/restaurar. Controle30px alinhado ao marcador de seleção; SVG18px centralizado. Conferir todas as20 estruturas, dois temas e320/390/1024px, incluindo estado oculto e menu compacto/configuração.

## Correção — indicador da ordem atual (04/11/2026)
O botão representa a ordem aplicada: seis pontos iguais ao marcador das linhas na ordem original, A/Z na crescente e Z/A na decrescente. Eliminar barra e pontos duplicados. Texto acessível e tooltip refletem o estado atual; descrever próxima ação separadamente. Conferir três estados, restauração do layout manual e os dois temas.

## Matriz — rodapé fixo e menu rápido (03/11/2026)
Marca central abre/fecha segunda faixa de atalhos sem aumentar a marca; clique externo/Escape oculta. Esquerda: início, busca, ordenação A–Z/Z–A/original e data. Direita: voltar, fechar, salvar, três pontos e ocultar/restaurar cabeçalho. Fixos ausentes da lista de personalização. Lista compacta mostra apenas disponíveis não escolhidos; configuração expandida inclui escolhidos e ocultos, com seleção para menu rápido, visibilidade e ordem persistentes por tela. Data sem registros datados permanece colorida e sem ação. Conferir20 estruturas/320/390/1024px/dois temas, foco/teclado, salvar com validação, retorno, busca nativa, ordenação/restauração, estado por tela/reload, lista/configuração/atalhos, diálogos e navegação.

## Complemento — fotografia e etapas do cadastro completo (03/11/2026)
Fotografia e indicadores numéricos maciços na cor da origem, símbolo/número na superfície do tema. Etapa selecionada com acento100%; demais com mistura38% na superfície, sem reduzir opacidade dos números. Conferir todas as etapas, dependentes e dois temas; preservar indisponibilidade da fotografia e validação de avanço.

## Complemento — diâmetro dos identificadores superiores (03/11/2026)
Revisar todos os cabeçalhos: título principal16px, seção14px e subtítulo11px pelos tokens compartilhados. Identificadores esquerdos, inclusive Taxas e classificações da operadora, limitados à circunferência padrão30px; caixa interna inscrita evita que os cantos do desenho excedam o círculo sem recortar a arte. Conferir20 estruturas em320/390/1024px e dois temas, SVG simples/compostos e textos.

## Matriz — contornos dos editores de Operações (03/11/2026)
Revisar os oito cadastros, incluindo subgrupos e campos de taxas abertos: Abrir Tipo de Venda deve seguir contorno neutro e raio compartilhado dos campos. Conferir claro/escuro em320/390/1024px, repouso/foco, campos simples, seletores, datas, texto longo e ações secundárias. Preservar cores dos cabeçalhos, ícones e quadros de classificação, estados ativos/inválidos e navegação.

## Complemento — cabeçalhos internos de operadora (03/11/2026)
Estender o padrão superior a Taxas por bandeira e títulos de classificação no cadastro de operadora: texto/símbolo na superfície do tema, sem placa/borda, símbolos ampliados ao diâmetro anterior38/30px. Preservar cores das faixas, marcas, campos e ações. Conferir320/390/1024px em claro/escuro, expansão, busca e classificação.

## Complemento — datas sem ícone (03/11/2026)
Remover o acionador de calendário de dentro dos campos; manter entrada DD/MM/AA, valores ISO, validação, dimensões, preenchimento e restauração. Conferir salário, admissão/dependentes e vigências nos dois temas.

## Matriz — texto e símbolo superiores (03/11/2026)
Cabeçalhos superiores: texto na superfície do tema, mantendo fundo colorido. Remover placa/borda do identificador e ampliar o símbolo para30px, diâmetro anterior. Conferir20 estruturas em320/390/1024px, claro/escuro, texto principal/caminhos, geometria e ícones SVG; manter menu inicial, rodapés e conteúdo.

## Matriz — contorno da aba e inversão dos ícones (03/11/2026)
Correção do usuário: arredondamento externo pertence ao contorno da aba, sem cantos pretos acima/abaixo dos cabeçalhos; menu inicial excluído. Ícones de menus/conteúdo voltam a preenchimento na própria cor e símbolo na superfície clara/escura; controles dos rodapés ficam maciços na cor do cabeçalho com símbolo na superfície (confirmação posterior do usuário). Preservar os três controles superiores cinza vazados e os identificadores dos cabeçalhos como estão. Conferir20 estruturas em320/390/1024px nos dois temas, pixels externos, cabeçalho recolhido/restaurado, cores personalizadas, biblioteca e realce de menus. Não alterar máscaras, dados nem validação.

## Matriz — realce, ícones vazados e cabeçalhos retangulares (03/11/2026)
Cinco demandas: realce de menu e texto pela cor do item em ambos os temas; identificadores e controles com contorno/símbolo coloridos e centro na superfície do tema; Situação do Grupo acompanhando o tema nos oito editores; somente os três controles circulares do menu inicial com contorno/símbolo cinza e centro transparente; cabeçalhos superior/inferior como retângulos com quatro cantos arredondados e largura integral. Usuário confirmou manter o cabeçalho superior colorido. Matriz:20 estruturas em320/390/1024px, claro/escuro, seis origens de menu, oito editores, hover/foco e busca, rolagem e retorno. Remover sobreposições/cantos côncavos na fonte compartilhada. Preservar marca, cores de origem, datas e dados.

## Complemento final — ícones maciços e datas DD/MM/AA (02/11/2026)
Última orientação substitui o vazado do círculo: controles de contorno cinza passam a preenchimento cinza, com símbolo recortado na cor da superfície por trás; títulos continuam cinza e a arte da marca preservada. Datas exibem8 caracteres DD/MM/AA com barras automáticas e calendário, mantendo valor ISO completo para filtros, históricos e persistência. Conferir datas inválidas, digitação parcial, alteração programática, calendário, min/max, formulário completo salvo/restaurado e datas históricas. Novas datas usam00–49=2000–2049 e50–99=1950–1999; datas existentes mantêm seu século. Confirmar o exemplo02/11/26 como2026-11-02.

## Complemento — cinza dos cabeçalhos e seletores abertos (02/11/2026)
Última orientação inclui cabeçalhos: títulos/caminhos/símbolos antes brancos passam a --navigation-ink; placas brancas dos identificadores passam a cinza, com símbolo vazado na cor de origem. Também conferir cabeçalho interno de taxas, títulos de classificação e ícones dos cartões. Seletores: conferir caixa fechada e opções em todos os oito cadastros de Diretor de Operação, com color-scheme sincronizado no html e fundo das opções explícito por tema; não verificar somente o campo fechado.

## Matriz — respiro vertical da marca (02/11/2026)
Somente menu principal: reduzir topo e faixa mantendo a arte no mesmo tamanho. Usar12px de referência visual entre topo útil/marca, face inferior da marca/faixa e faixa/Gestão. A imagem contém respiros próprios:4px externos acima e nenhum padding adicional abaixo do bloco64px produzem aproximadamente12px visuais em ambas as pontas. Controles acompanham a faixa, mantendo centro e intervalos8px. Conferir320/390/1024px, claro/escuro, busca fechada/aberta e safe-area, preservando8px da busca e Gestão fixo.

## Matriz — campos nativos e controles vazados (02/11/2026)
Pedido atual substitui círculos cinza maciços/símbolos brancos dos rodapés. Conferir todas as20 estruturas em claro/escuro: controles inferiores transparentes, borda/símbolo cinza de navegação, avatar igual, marca preservada. Datas: simples, etapas/dependentes, patrimônio, salários, vigências de operadoras e calendário; caixas nativas contidas. Formulários: repouso/foco/rolagem, select/checkbox/status, taxas/busca, Cancelar/Voltar transparentes e Salvar/Avançar preenchidos somente quando ativos. Contas herda o laranja do cartão anterior sem acento residual. Busca inicial: limites horizontais da linha colorida e8px acima/abaixo até Gestão. Testar Chromium e WebKit quando disponível; emulação não substitui aparelho físico.

## Correção móvel e tema escuro — 02/11/2026
Reabrir validação anterior: data salarial cortada em120px; títulos dos grupos16px comparados ao cabeçalho interno Taxas14px; Gestão ainda dentro da área rolável; rótulos de formulário repintados no escuro. Matriz:320/390/1024px, claro/escuro, rolagem por toque, busca e expansão do menu, data e valor com estilos/geometria compartilhados, títulos comparados ao cabeçalho interno correto, formulários simples/completo/patrimônio e foco contido, Voltar vazado/Avançar preenchido na cor da origem. Cor segue o ícone clicado, incluindo itens financeiros com cor personalizada. Versionar URLs de assets alterados por conteúdo para evitar reutilização da versão anterior.

## Matriz — alinhamentos, opções e origem (02/11/2026)
Atualização salarial: alinhar data e coluna monetária em390/1024px. Operadoras: títulos dos dois grupos de classificação usam os mesmos tokens do cabeçalho, com subtítulo separado. Rodapé compartilhado: conferir todas as20 estruturas, Gestão de Pessoas e Diretor de Operação, opções de personalização completas, marca à esquerda e ações à direita, mesmo recuo do identificador superior. Origem: navegar pelos grupos de Gestão e descendentes, preservando cor do destino quando o próprio item tem identidade específica. Verificar temas, busca, reabertura, ausência de erros e validação nativa sem salvar dados reais.

## Matriz — menu principal (02/11/2026)
Escopo: marca/faixa, fileira dos três círculos e seta, Gestão fixo na rolagem. Conferir menu em390px/1024px, claro/escuro, busca aberta/fechada, expansão/recolhimento e usuário fixo. Fonte compartilhada: navigation-layout.js/css; não altera telas internas. Faixa sobe de132px para92px. Correção solicitada: controles acima da faixa, à direita de CICLUZ, centro46px entre topo0 e faixa92px, intervalos8px. Gestão mantém posição ao rolar.

## Revisão309 — alinhamento pontual
Matriz restrita ao menu principal em390px e1024px: alinhar avatar à origem esquerda da faixa/antigo primeiro controle; mover três círculos à direita até a extremidade roxa. Verificar medidas, busca e preservação do rodapé58px/ícones32px.

## Revisão308 — tema e rodapé do menu
Concluir pedidos posteriores à307: mesmo tema Luz/Sombra em todas as20 estruturas e diálogos, mantendo cabeçalhos por origem, texto branco e cores de identificação; rodapé do usuário com a mesma altura mínima58px e símbolo32px/centro horizontal do rodapé interno, recuos14px desktop e8px móvel. Conferir alternância pelo botão real, navegação com tema ativo, busca e rodapés. Manter as correções de307 para formulários/etapas/calendário.

## Matriz307 — cadastros, etapas e calendário
Revisar os20 shells, oito editores financeiros e diálogos compartilhados, além das quatro etapas do cadastro completo. Corrigir gap herdado de form-demo no painel, preservar recorte arredondado sem permitir pintura de campos na faixa de identidade. Etapas em quatro colunas iguais com círculos estáveis e nomes contidos. Calendário disponível em todas as abas internas; sem datas explícitas, informar ausência de registros datados. Recuos14px desktop/8px celular a partir da barra inferior e lateral, respeitando safe-area e viewport visual. Testar cabeçalho aberto/oculto, rolagem, calendário abrir/limpar/fechar e claro/escuro.

## Revisão306 — abertura, alinhamento e contraste
Matriz:20 estruturas de tela,31 destinos, oito editores financeiros e diálogos; celular/desktop e tema claro/escuro. Nova regra: personalização abre sempre compacta, independente de preferência anterior; expandir vale apenas enquanto aberta. Grupo de ações ancorado à direita mesmo sem busca. Busca nativa ou de navegação dentro da barra, com foco e contenção. Título e caminho do cabeçalho em branco puro e opacidade1; ícones internos com traço compartilhado2,2px, preservando marcas e animações. Menu principal excluído.

Verificação:31 destinos móveis/desktop, oito editores financeiros, diálogo Área e seis modelos de busca. Compacto60px ao reabrir; recuos8/14px; barra58px; campo móvel337x32px; lupa desktop sem deslocamento; contorno na largura do campo; branco255/255/255 e opacidade1. Registros detalhados em docs/VALIDACAO_INTERFACE.md.

## Padrão compartilhado de Gestão de Pessoas —305
Autorização: estender toda a dinâmica aprovada às telas internas, excluindo o menu principal. Fonte inicial: publicação303, complementada pelo ajuste de busca304. Matriz antes da implementação:20 views (19 estáticas e Ficha de Cargos dinâmica), destinos de sector-view (navegação,8 cadastros financeiros, localização, organograma, editores), diálogos de cadastro/histórico/confirmação. Reutilizar o componente do piloto; preservar ações nativas, validações, dados, hierarquias e cores por origem. Registrar inventário, especificação e limites em docs/DOSSIE_INTERFACE.md. Conferência por estrutura e navegação real; não confundir número de estruturas com número de registros.

Conferência305:31 destinos em390x844 e1024x844, cobrindo20 estruturas; um rodapé por tela,58px, sem overflow lateral do conteúdo. Oito editores financeiros também abertos no móvel. Busca nativa, validação de Salvar, calendário8px/8px, personalização e compacto60px testados. Tabelas largas contidas e margens negativas de cabeçalhos de diálogos corrigidas. Dossiê e validação em docs/. Nenhum dado real gravado ou excluído; sem aparelho físico.

## Busca do menu —304
Somente espaçamento vertical da busca no menu principal. Distâncias de referência medidas antes:16px acima/4px abaixo. Corrigir para8px/8px, preservando dimensões, filtro, cores e navegação. Demais mudanças de interface solicitadas em seguida excluem o menu principal.

## Recuo do menu de data —300
Matriz restrita a Gestão de Pessoas: menu de data aberto/fechado, celular e desktop. Usar o mesmo --footer-inset do menu de personalização para afastamento da lateral direita e da linha superior do cabeçalho inferior. Preservar campos, dimensões, ícones e funções. Conferir medidas e estabilidade ao rolar.

Verificação300: prévia390×844 com afastamentos direito/inferior8px; prévia1024×844 com14px em ambos. Posição computada fixed preservada, campos sem sobreposição na captura móvel e fechamento confirmado. Sintaxe JS e diff sem erros; sem aparelho físico.

## Fonte única

Antes de editar: ler DESIGN_SYSTEM.md e este processo. Reutilizar o componente existente; não copiar seu HTML/CSS e criar uma variante. Novas decisões substituem a regra anterior no componente compartilhado. Não alterar uma dimensão fora do pedido para resolver outra.

## Referências por função

- Cabeçalhos: normalização compartilhada, ícone + título + atalhos, nome com reticências e título completo acessível.
- Consultas: lupa para busca; chevron para filtros; abrir na mesma grade. Não inventar busca de registros dentro de uma ficha de edição.
- Formulários: Montserrat, título16/20 e peso600; subtítulo11/14; campo14/20 peso400; label12/18 peso500 neutro; notas11/16; controle42px/raio8. Textarea cresce para texto livre.
- Ícones: SVG da biblioteca comum; símbolo18px em botão circular32px. Ícones de lista30px. Preservar marca e cores próprias de logomarcas.
- Cores: acento do menu de origem; cabeçalho14% acento + branco, borda25%, hover8%, foco14%. Tema escuro segue DESIGN_SYSTEM.md. Excluir mantém vermelho semântico.

## Execução

1. Identificar o componente e todas as telas que o reutilizam; registrar a matriz de impacto antes de mudar.
2. Comparar a referência aprovada com a tela divergente, incluindo estilo computado e comportamento.
3. Alterar a fonte compartilhada. Remover a regra conflitante quando identificada; não criar uma exceção local para cada tela.
4. Conferir: título/subtítulo/labels/texto; raio/altura/padding; cor de origem; ícones; estados normal/foco/hover; busca e filtro fechados e abertos; rolagem sem deslocar cabeçalho; volta e fechamento; tela estreita e tema escuro quando afetados.
5. Abrir todas as telas da matriz de impacto. Para componentes globais, inventariar todas as instâncias e validar exemplos de cada estrutura legada. Dizer exatamente o que foi conferido; não tratar inventário estrutural como inspeção visual completa.
6. Testar ações alteradas com dados fictícios na prévia. Preservar dados reais e seus IDs. Verificar sintaxe e regressões relevantes.
7. Publicar apenas depois das conferências. Confirmar a publicação pelo resultado da ferramenta. Relatar limitações que permaneçam; não prometer uniformidade não verificada.

## Matriz inicial — formulários

Cadastro do cargo, Cadastro de patrimônio, Cadastro simples, Cadastro completo com dependentes, Configurar, Atualização salarial, fichas financeiras e formulário dos níveis de localização.

Cada alteração futura acrescenta telas relacionadas à matriz conforme o componente afetado.

- Matriz biblioteca de ícones: Cargos, Contas, DES/MER/RET/VND (grupo e subgrupo), tipos de venda/bandeiras/operadoras, Área/Setor/Local e Organograma; fonte compartilhada icon-library-manager.js/ui-foundation.css.

## Matriz — alinhamento da biblioteca
Cargos, Contas, grupos e subgrupos DES/MER/RET/VND, tipos de venda/bandeiras/operadoras, diálogo Área/Setor/Local e Organograma: identificação em coluna única, nome seguido da escolha de ícones, grade alinhada à esquerda em largura integral. Fonte: bloco “One layout for identification” em ui-foundation.css. Conferência estrutural dos seletores e sintaxe; inspeção visual de todas as telas ainda pendente nesta alteração.

## Matriz — menu inicial em tela inteira (31/10/2026)
Componente compartilhado: mobile-menu e navigation-layout. Impacto: menu principal (Gestão, Agenda, Outros), abertura/fechamento em todas as larguras; acesso às telas Mercadorias, Configurações e Formulários; retorno ao menu. Controles de expansão global e tema acima de Gestão, cinza das setas. Usuário fixo no rodapé sem barra divisória.

- Revisão dos controles: incluir toggleMenu na mesma fileira acima de Gestão; três círculos32px/ícone16px, cor computada dos títulos. Conferir expansão/recolhimento, tema e rolagem independente.

## Matriz — nitidez da marca
Marca compartilhada no menu aberto e recolhido; temas claro e escuro. Subtítulo em grade com altura própria e margem superior-5px para aproximar7px do nome CICLUZ, sem posicionamento absoluto sobre a arte. Recorte exclui Gestão de Obra; contraste das letras reforçado.

## Matriz — paleta neutra da navegação
Gestão/Agenda/Outros, suas setas, setas de cada opção, recolher/abrir no canto e atalho de abrir menu nas telas, expansão global e sol/lua. Fonte única --navigation-ink nos temas claro/escuro. Preservar cores semânticas dos módulos e ações internas.

- Matriz cor das letras: marca expandida nos temas claro e escuro; verificar alternância do tema e restauração. Cor branca do filtro aplicada apenas às letras, preservando símbolo colorido.

## Piloto restrito — Diretor de Operação
A revisão global226 foi rejeitada e restaurada para225. Aplicar novo padrão somente à tela inicial Diretor de Operação, identificada pelo título exato. Cabeçalho intenso roxo, conteúdo branco arredondado, linhas próximas com divisória cinza, texto/ícones/voltar cinza em repouso; interação na cor original de cada cartão. Classe operations-layout-pilot removida ao mudar o título; subcadastros financeiros e demais telas preservam225.

- Última correção do piloto: somente inversão de cores do cabeçalho no Diretor de Operação. Fundo roxo escuro#5520ad; texto/ícones/contornos roxo claro#f0e8ff, sem placa branca. Mantida a geometria publicada227; descartada a proposta não publicada de alterar os cantos inferiores.

- Paleta final do piloto: cabeçalho usa o roxo padrão de origem --panel-color (#7c3aed), não#5520ad. Textos e controles claros derivados da mesma cor (14% roxo+branco). Ícones de cada cartão preservam fundo na cor original --card-color e símbolo branco em repouso e seleção. Sem alterações nos demais módulos.

- Menus iniciais de navegação: remover A/Z de todas as grades de atalhos record-grid (Diretor de Operação, Gestão de Pessoas e equivalentes). Ordenação por arrastar permanece. A/Z de listas de registros como Cargos, Contas e grupos permanece. A fábrica menu-order.js deixa de criar o controle em grades de navegação.

- Menus iniciais em área integral: ao abrir uma grade de navegação, ocultar a barra lateral recolhida e ocupar100% da largura disponível. O botão Abrir menu restaura a navegação. Seis pontos de arraste integrados à mesma linha antes do ícone, sem quadro separado nem sobreposição. Marcação data-navigation-menu somente em grades de atalhos; listas financeiras preservadas. Conferir entrada, saída e reabertura.

## Layout aprovado compartilhado — revisão232
Substitui o escopo restrito do piloto: todas as abas usam cabeçalho intenso na cor de origem, texto claro, quadro branco arredondado, separadores cinza e fundo de respiro cinza claro #f5f5f7 (mesmo cinza do canvas). Ícones com largura e altura iguais e sem encolhimento; ícone do cabeçalho com contorno branco. Grades de navegação são listas compactas; cadastros preservam sua hierarquia, formulários e ações. Matriz:19 views existentes (17 com panel direto, painel de prioridades de people e cartões process), navegação, cadastros financeiros, cargos/salários, fichas simples/completa/patrimônio/configuração, resumo e relatórios. Validar geometrias compartilhadas de todas as views e interação em navegação, grupos, Cargos e formulário antes de publicar.

- Menu: rolagem vertical nativa dentro de .nav, com pan-y nas opções e arraste somente nas alças. Reconciliar abertura mesmo se o estado foi interrompido. Arraste cancelado ao perder foco/ocultar aba limpa ouvintes e animação e restaura a ordem. Na prévia, rolagem do menu foi145→0 sem erro do app; congelamento relatado no iPad não foi reproduzido no navegador remoto.

## Abrangência completa — revisão233
Estender o padrão aprovado ao menu principal (grupos brancos, separação cinza #f5f5f7, marca sobre roxo com letras brancas), quadros aninhados, tabelas e diálogos. Diálogos nativos de localização, organograma, biblioteca de ícones, histórico e transferência, além do modal legado, herdam o acento da aba aberta via unified-dialogs.js. Preservar cores dos ícones, dados, controles e hierarquias. Matriz adicional: menu aberto em dois temas, localização/editor, histórico/transferência e modal legado.

## Correção de escopo — revisão234
O usuário excluiu explicitamente o menu principal do novo modelo. Restaurar somente o visual do menu anterior à233 (marca sem faixa roxa, opções sem novos quadros brancos e temas originais). Manter integralmente o padrão novo em abas, quadros internos, formulários, tabelas e diálogos e as correções funcionais de rolagem/arraste. Remover regras da233 na origem, sem sobrepor outra versão. Matriz: menu nos dois temas e tela interna Diretor de Operação.

## Controles do cabeçalho — revisão235
Botão Abrir menu com três pontos em SVG, círculo32px, sozinho no extremo esquerdo da fileira. Demais atalhos em sequência à direita, preservando a ordem existente Voltar/Fechar e controles da tela, sem alterar o menu principal. Cabeçalho e destaques herdam a cor do módulo. Matriz: todas as .view>.panel>.head>.shortcut-actions; verificar landing Diretor e grupo Mercadorias com muitos controles, abertura do menu.

- Correção antes de publicar235: substituir os três pontos pela casinha simples em SVG de contorno, rótulo Menu inicial, mantendo a mesma ação de abrir a navegação e posição isolada à esquerda. Esta decisão substitui a proposta de três pontos.

- Espaçamento compacto acrescentado à235: intervalo4px entre itens nas listas internas e linhas financeiras52px (subgrupos40px). Grades de navegação já agrupadas mantêm divisórias sem lacunas. Não alterar o menu principal excluído pelo usuário. Verificar Mercadorias com casinha e lista compacta.

- Última orientação235: casinha, voltar, fechar e demais controles/setas no mesmo --navigation-ink cinza da navegação. Cabeçalho/destaques continuam na cor do módulo; ícones identificadores de grupos preservam as cores originais anteriormente solicitadas.

- Exceção explícita235: Editar e Excluir acompanham a cor da aba atual, inclusive os painéis de ações financeiros e de Cargos. Substitui, para esses controles, a regra anterior de lixeira sempre vermelha. Confirmações e preservação de histórico continuam obrigatórias.

## Biblioteca no cinza padrão — revisão236
Correção solicitada a partir da captura IMG_2467.jpeg, Cadastro do grupo no painel direito: ícones de escolha, bordas/seleção e ações da biblioteca não devem herdar amarelo da aba. Fonte única --library-accent em ui-foundation.css passa a --navigation-ink. Inclui favoritos, mais ícones, busca/importação e removidos, em views e diálogos. Cabeçalho e editar/excluir preservam a cor da aba. Não alterar espaçamento entre letras sem especificação. Verificar Cadastro do grupo VND e estilo computado de .icon-choice/.account-icon-dot.

- Confirmação236: contornos dos campos de seleção e foco/hover usam o cinza padrão de navegação, incluindo formulários e diálogos; cabeçalho e ações Editar/Excluir mantêm a cor da aba.

- Espaçamento236: bibliotecas e seletores de ícones4px; blocos de identificação e formulários8px. Bandeiras, tipos de venda e operadoras reutilizam account-list-row52px e record-grid4px; seções de taxas por bandeira com4px entre blocos. Verificado cadastro de bandeira, ícones cinza e selects neutros.

## Cabeçalhos brancos e espaços de Despesas — revisão237
Usuário confirmou ícones de cabeçalho brancos (casinha e ações incluídas). Demais ícones cinza, Editar/Excluir na cor da aba. Encontrado em Despesas: gap4px da grade somava margem inferior4px e borda duplicada do wrapper financial-group; subgrupos mantinham gap10px/margens10–14px. Remover margem/borda do wrapper e usar somente gap4px, inclusive nos subgrupos, preservando recuo hierárquico e altura52/40px. Matriz: Despesas fechadas e Benefícios expandido, cabeçalho e biblioteca.

- Orientação final237 substitui gap4px nas listas: moldura única externa para toda a lista, gap0 e margens0; linhas sem molduras individuais, separadas apenas por divisor cinza1px. Aplicar grades de registros, listas financeiras (todos os grupos, bandeiras e operadoras), Cargos e Salários. Subgrupos sem espaçamento vertical, com recuo hierárquico preservado.

## Exclusão vermelha e edição uniforme — revisão238
Usuário restaura Excluir sempre vermelho; Editar continua na cor da aba. Substitui exceção235/237 para Excluir. Formulários: superfície de respiro cinza clara uniforme entre os blocos de informação brancos; remover fundo branco contínuo do form que causava alternância irregular nos intervalos. Campos/estado agrupados em blocos brancos com contorno cinza. Cabeçalho/ícones brancos preservados. Matriz: edição de subgrupo Despesas e ações em Mercadorias (cor distinta do vermelho).

## Revisão final dos editores —239
Ícones das bibliotecas de edição voltam à cor da aba de origem por orientação atual; cabeçalho branco, Excluir vermelho e outros controles cinza preservados. Linhas financeiras fixas52px/subgrupos40px com ações internas absolutas, texto truncado sem quebrar ao abrir ações. Revisão de alcance encontrou .form-fields em div e #job-form fora do seletor anterior limitado a form.form-fields; incluir esses formatos e formulários de diálogos no mesmo respiro cinza e contornos neutros. Verificar Mercadorias antes/depois de abrir ações, biblioteca de edição e formulário Cargos.

## Botões de confirmação —240
Continuar e Cancelar da janela de exclusão/transferência: duas colunas iguais,44px de altura, mesmo padding e alinhamento. Rótulo final Confirmar transferência conserva a geometria. Preservar cores, cancelamento e duas etapas; verificar dimensões sem confirmar exclusão.

- Ajuste240: editores usam uma única moldura cinza externa por bloco de campos. Remover bordas internas duplicadas de input/select/textarea dentro desses blocos; foco indicado na moldura externa sem mudar medidas.

## Taxas de bandeira —241
Cabeçalho Taxas vermelho intenso#ef4444 e ícones brancos. Moldura única cinza, bandeiras consecutivas sem margens verticais, divisórias1px; summary52px preservado ao expandir. Regras de vigência com fundo de respiro cinza e campos brancos com moldura externa única, sem contorno interno duplicado. Preservar cálculo, vínculos e histórico.

## Área / Setor / Local —242
Lista contínua sem vãos verticais entre áreas ou seus descendentes; uma moldura externa cinza e divisórias entre áreas, fundo branco. Preservar recuo da hierarquia, expandir/recolher, movimentação e ações. Verificar áreas vizinhas e ramo expandido.

- Confirmação242: ícones cinza inclusive nas bibliotecas dentro da edição; cabeçalhos brancos. Área/Setor/Local: ícones e controles cinza, molduras neutras também no editor. Substitui cor de biblioteca239. Excluir vermelho preservado.

- Editor de Área/Local: o espaço de respiro em volta dos blocos também cinza claro; conectores da hierarquia cinza neutro.

## Atualização salarial e subgrupos —243
Busca salarial recolhida, aberta apenas pela lupa do cabeçalho; usar componente compartilhado. A/Z ordena as linhas existentes preservando valores digitados. Atualizar lista relê os cargos e preserva valores por chave, sem registrar vigência. Subgrupos expandidos em cartões: respiro e conectores cinza com linhas brancas. Verificar abrir/recolher busca, filtragem, A/Z e atualizar sem salvar valores.

## Salvar pelo cabeçalho —244
Check circular branco no cabeçalho das telas de cadastro/edição com ação Salvar e da Atualização salarial. O atalho aciona o botão Salvar existente, conserva validações e estado desabilitado e não muda a ação inferior. Remover ao sair do editor. Verificar cadastro de grupo, diálogo de Área/Local e validação salarial sem gravar dados.

## Sem Editar no cabeçalho —245
Remover o alternador Editar organograma do cabeçalho; ações de editar permanecem por posição e o organograma inicia com essas ações disponíveis. Check Salvar no cabeçalho preservado. Verificar cabeçalho sem Editar e formulário de posição.

## Revisão transversal —246
Busca somente pela lupa que abre/recolhe campo. Listas sem vãos entre linhas, molduras cinza, nomes cinza e escala tipográfica compartilhada. Movimento cinza; cabeçalho branco; biblioteca de seleção de ícones na cor do cabeçalho (substitui242). Campo com uma informação: remover moldura externa, preservar contorno do input/select/textarea; blocos compostos mantêm agrupamento. Sem Editar no cabeçalho; Salvar onde houver ação existente, inclusive diálogo de posição. Ordem visual de controles: navegação, Fechar, expandir/recolher, Atualizar, Salvar, A/Z, busca e específicos; casa isolada à esquerda. Matriz: Cargos e editor, Atualização salarial, Área/Setor/Local e diálogo, grupos/subgrupos financeiros e editor de operadora/taxas, formulários simples/completo. Não alterar dados, regras de cálculo ou confirmações.

## Decisões vigentes confirmadas — varredura 01/11/2026
- Botões inferiores: Cancelar branco com X à esquerda; Salvar (incluindo cargo, atualização e rascunho) no acento da tela, com check à direita. Preservar rótulos e funções existentes.
- Taxas por bandeira: intervalo de 12px entre quadros, marcas em círculos, cabeçalho vermelho intenso, cifrão com contorno cinza, lupa com contorno no cabeçalho. Campos de taxa em grade sem sobreposição. Grupo de Despesa com moldura vermelha #ef4444 e Grupo de Contas com moldura laranja #f97316, alinhados e com mesma altura.
- Atualização salarial: identidade de cargo e coluna de valores alinhadas, usando o padrão Cargos. Atualizar lista preserva os valores digitados e não grava vigência.
- Área/Setor/Local: ícones respeitam a cor escolhida; Editar roxo da aba e Excluir vermelho. Abrir ações preserva largura/altura da linha. Tocar no nome ou fora fecha o painel; Escape também fecha. Não altera dados ou hierarquia.
- O modal legado de lançamento deve vincular Cancelar pelo elemento explícito, sem usar a propriedade global window.close.

## Busca no menu principal — 01/11/2026
Matriz: apenas menu principal, controles ao lado do sol/lua, navegação de ida/retorno, temas claro/escuro. Lupa alterna campo de busca recolhido, foco ao abrir, pesquisa sem acentos nos destinos do menu. Ao sair ou voltar, campo recolhido e consulta limpa, com expansão/estado dos menus restaurados. Não alterar buscas das fichas ou dados.

Verificação: abertura com foco, busca sem acento, navegação por resultado e retorno com campo vazio/fechado, ausência de resultados e Escape passaram no navegador. Corrigido conflito do unificador de expandir/recolher para preservar a lupa. Sintaxe JS e git diff --check passaram.

## Lua contornada —252
Impacto: apenas símbolo da lua no controle de tema do menu. Crescente com contorno SVG fechado e traço mais definido; preservar círculo externo, cor, dimensão e alternância claro/escuro.

Verificado no navegador: lua sem preenchimento e contorno cinza de 2px, crescente definido, alternância para sol e retorno à lua funcionando.

## Lua crescente delicada —253
Escopo: somente lua do alternador de tema. Arco externo concêntrico ao botão e curva interna longa, seguindo a referência enviada; traço fino 1,3px. Sol, tamanho e cor do botão preservados. Verificar desenho e alternância de tema.

## Revisão dos cadastros —254
Matriz: Cargos/lista/editor/prévia e Área/Setor/Local/editor; identificador do cabeçalho com contorno circular branco; setas laterais no cinza de navegação; Salvar cargo → Salvar. Cadastro completo: rodapé sem Voltar na primeira etapa, Voltar/Avançar nas intermediárias e Voltar/Salvar+check na última; check circular no cabeçalho final. O encerramento legado era somente prévia: salvar campos no navegador com validação e restauração, informar limite de anexos. Sem transmissão externa.

Validação254: sintaxe de todos os scripts inline e scripts alterados passou; 7 transições de etapa passaram (incluindo ida/volta da última); salvamento, recuperação, bloqueio por campo obrigatório e falha de quota passaram em teste de lógica com DOM simulado. Revisão visual pelo navegador não repetida após bloqueio da revisão automática no fluxo anterior.

## Botões nomeados do cadastro —255
Somente rodapé do cadastro completo: Voltar com seta à esquerda do texto e Avançar com seta à direita. Manter primeira etapa sem Voltar e última com Salvar/check. Cabeçalho circular preservado.

## Cadastro de Operadora / Taxas —256
Matriz: componente de taxas compartilhado pelos cadastros de operadora, bandeiras fechadas/expandidas e estado sem/com condições. Pedido atual substitui espaçamento12px/contorno cinza: ícone do título com contorno branco, linhas consecutivas sem vãos, botão inicial Adicionar vigência/condição com recuos horizontal e vertical iguais ao padding12px do summary. Preservar campos, marcas, cores de classificação e ações.

Verificação256: removido CSS crítico duplicado após confirmar conteúdo idêntico na folha compartilhada; conferidos seletores dos estados fechado/aberto, botão inicial e margens de12px. Sintaxe de groups.js, script inline e git diff --check passaram. Conferência visual no navegador não realizada nesta revisão; persiste o limite da revisão automática anterior.

## Moldura das bandeiras —257
Matriz: Taxas por bandeira no Cadastro de Operadora, linhas fechadas/expandidas, lista ordenada ou filtrada. Restaurar moldura cinza contínua em todas as linhas; primeira visível com borda superior/cantos superiores12px, última visível com cantos inferiores12px. Sem vãos e sem bordas duplas. Título com cantos inferiores14px, simétricos aos superiores do painel. Preservar contorno branco e recuo do botão256.

Escopo257 ampliado pelo usuário: ícones na relação de taxas reutilizam a mesma resolução de identificador de Tipos de Bandeiras Cartões (marca, SVG escolhido ou3 caracteres), dimensão circular30px e padding4px.

Verificação257: sintaxe de groups.js e git diff --check passaram. Teste da resolução compartilhada passou para marca de bandeira, SVG personalizado, fallback, marca escolhida de operadora e3 caracteres. Seletores de primeira/última linha visível conferidos estruturalmente; inspeção visual pendente pelo limite anterior de navegador.

## Cores nas taxas —258
Matriz: ícones da relação Taxas por bandeira e quadros Grupo de Despesa/Grupo de Contas nas condições novas ou existentes. Anel/símbolos de bandeiras em vermelho#ef4444 no padrão de Tipos de Bandeiras; marcas preservam cores originais. Quadros maciços vermelho#ef4444/laranja#f97316, títulos/subtítulo/símbolos brancos e anel branco. Seletores internos brancos, medidas e vínculos preservados.

Verificação258: diff conferido, alterações restritas às cores do componente de taxas e versões dos estilos; git diff --check passou. Regras de ambos os estados de label (incluindo single-field-block) atualizadas, mantendo seletores legíveis. Conferência visual pendente pelo limite anterior do navegador.

## Taxas —259
Matriz: somente cabeçalho secundário e círculos identificadores nas linhas de Taxas por bandeira, fechado/expandido. Círculos maciços vermelhos, símbolos brancos. Base do cabeçalho com recorte côncavo voltado para baixo, como a sobreposição arredondada do conteúdo no cabeçalho principal. Preservar os cadastros amarelos cancelados pelo usuário.

Escopo259 ampliado: títulos Grupo de Despesa/Grupo de Contas nas condições usam tokens centrais de título (16px/20px, peso600), subtítulo11px/14px peso400. Encontrado: herdavam fonte de label14px peso400, com subtítulo10px local.

Verificação259: diferença de herança tipográfica identificada no código e ligada aos tokens centrais. Diff revisado; git diff --check passou. Ícones e geometria restritos a Taxas; nenhuma lógica/dados alterados. Conferência visual no navegador pendente pelo limite anterior.

## Matriz — revisão móvel260
Componentes: tipografia de inputs compartilhada, busca do menu/cabeçalhos/bibliotecas, grades de formulários, diálogos e controles de taxas. Impacto: menu Gestão/Agenda/Outros e submenus, Cargos/Salários, cadastros simples/completos, Contas e grupos financeiros, Operadoras e vigências, localização/biblioteca. Preservar ordem DOM e hierarquia; empilhar somente campos em telas estreitas. Verificação estrutural de seletores e interações da prévia; navegador remoto não fornece controle de viewport nem Safari/iPhone físico, portanto não declarar teste real móvel concluído.

Verificado260 na prévia Chrome1363px: menu/lupa e filtragem, expansão Configuração, navegação pelo ícone Diretor→Operadoras, busca Cielo com1/10 resultados, ações/edição, expansão da bandeira pelo ícone e adicionar condição sem salvar registro. Sem overflow da página nessa largura. Código responsivo revisado, mas testes visuais≤600px e teclado/zoom Safari permanecem pendentes por ausência de controle de viewport no navegador disponível.

## Matriz — Ficha de Cargos261
Nova consulta em Configurações / Gestão de Pessoas; matriz por área e ficha individual usam um cadastro local único. Reutiliza panel/head, addShortcuts, botões, formulários e tokens de ui-foundation. Impacto restrito: novo atalho, nova view, diálogos de vínculo de cargo/exigência e ficha. Não alterar cadastros existentes nem atribuir exigências de exemplo a cargos reais. Conferir inclusão por cargo existente/nome reduzido/CBO, áreas existentes, edição de exigências, checks persistentes, ficha e retorno; rolagem horizontal com primeira coluna e cabeçalho fixos, tema escuro e largura estreita. Limite da frase principal provisório de240 caracteres visível e revisável.

Verificado261 na prévia Chrome1363px: navegação por Gestão de Pessoas, criação de área de teste, vínculo com cargo existente/CBO4211-25, cadastro e marcação de exigência, persistência após recarregar, ficha com os itens marcados e inclusão de entrega com retorno à ficha. Dados de teste restritos ao navegador da prévia; nenhum exemplo no código. Sintaxe JavaScript e diff verificados. Tema escuro e Safari/iPad físico não testados visualmente nesta sessão.

## Conclusão da revisão móvel —262
Matriz: busca do menu; navegação Diretor de Operação; lista/edição de Operadoras; busca das taxas; expansão de bandeira e inclusão de condição sem salvar. As regras responsivas260 já estão no código. Verificação real de CSS em iframe375px, distinto de aparelho físico: busca cabe na tela, campos16px e sem overflow horizontal no editor/condição. Encontrado conflito no unificador: “Recolher busca” era confundido com recolher bandeiras após atualizar condições. Excluir controles de busca e alternadores já unificados da seleção; preservar lupa e expansão independentes. Conferir regressão antes de publicar. Safari/iPhone físico e teclado virtual não disponíveis.

Verificado262: prévia Chrome com iframe375×812, busca do menu16px e limites18–356px; navegação pelo ícone Operadoras; busca Cielo1/10; ações/edição; busca das taxas40–335px; expansão Visa Débito; adicionar condição e todos os controles visíveis16px/sem transbordamento. Regressão reproduzida antes e resolvida após excluir busca do unificador: lupa permanece e recolhe após criar condição. Cancelar retorna à lista sem gravar. Não equivale a testar todos os módulos, tamanhos ou Safari real.

## Correção263 — movimento e seleção
Página e cadastros não devem deslizar horizontalmente; rolagem vertical preservada. Conter conteúdo no painel e limitar larguras dos formulários. Menu: apenas última opção tocada marcada; expansão de ancestrais não equivale a seleção. Matriz: Cadastro simples/completo, editor de cargo, menu principal e submenus. Preservar dados e ordem.

Verificação263: prévia375px, Cadastro simples e primeira etapa do completo com página375/375px e conteúdo349/349px, overflow horizontal oculto no painel e vertical preservado. Menu alternado Configuração→Formulários: uma única marcação persistente. Safari físico e todas as etapas/cadastros não validados nesta revisão. Sintaxe e diff verificados.

## Matriz264 — cabeçalho em duas faixas
Todas as views, incluindo dashboard Pessoas, Processos e Ficha de Cargos dinâmica. Componente header-normalize: identidade (ícone/título/caminho) acima dos comandos. Botão sem círculo à direita da identidade; recolher oculta identidade, preserva comandos e botão de reabrir. Painel mantém cabeçalho fora do conteúdo rolável. Conferir inventário completo, alternância nos cadastros e menus, largura375px e desktop, comandos e rolagem.

Verificado264: inventário no DOM20/20 views com cabeçalho e botão únicos, incluindo ficha dinâmica. Prévia375px: Ficha de Cargos120px expandido/66px recolhido; título e ícone display:none, comandos flex e reabertura funcionais; busca e retorno preservados. Cargos: conteúdo rolou936px com cabeçalho no topo7px. Menus internos e Cargos abertos. Não foi realizada inspeção visual individual das20 views nem Safari físico.

## Correção265 — título fixo e comandos centralizados
Contêiner do aplicativo fixo no viewport; documento sem rolagem, conteúdo interno preservado. Cabeçalho não aceita gesto de arraste vertical. Recolhido: uma linha de grade (eliminar segunda linha vazia e gap), centro vertical comum aos comandos e controle; padding equilibra12px de sobreposição do conteúdo. Matriz:20 cabeçalhos via regra compartilhada; conferir Cargos com rolagem e ficha em375px.

Regra265: ao entrar, retornar ou selecionar novamente uma aba pelo menu, título e ícone começam abertos; mudança de destino na view compartilhada também reabre. Não preservar recolhimento entre visitas.

Verificação265:80 casos (20 views ×375/1024px ×claro/escuro) na prévia, expondo cada view e acionando seu botão real. Em todos: identidade/ícone ocultos ao recolher, centros dos comandos e seta coincidentes (delta0px), deslocamento de cabeçalho0px ao rolar conteúdo sintético, conteúdo rolável e página emscrollY0, sem overflow lateral da raiz. Corrigidas team/pre sem content; fixture fora do deploy em tests/header-layout.html. Navegação real Gestão de Pessoas→Ficha→Voltar→Ficha confirmou reabertura automática após recolher. Safari físico segue sem teste.


## Correção266 — camada do menu interceptando toques
Matriz: abrir menu, expandir grupos, selecionar Gestão de Pessoas/Diretor de Operação/Formulários e retornar. Reproduzido: app fixo cria contexto de empilhamento; backdrop filho do body com z-index100 cobre inclusive side z-index101 dentro do app. Clique físico no menu fecha a camada e retorna à view anterior. Mover backdrop para dentro do app, compartilhando o contexto com side, preservando cores e ações. Verificar cliques por coordenadas (acessibilidade pode ignorar a intercepção), expansão e navegação.

Verificação266: antes, captura cinza e clique por coordenadas no item fechava o menu sem navegar. Depois, menu branco sem sobreposição, clique por coordenadas expande Configuração e seleção abre Diretor de Operação; Operadoras abre sua lista de10 registros. Sintaxe e diff passaram. Safari/iPad físico não disponível.

## Gestão de Pessoas — cabeçalhos invertidos e tela móvel
Matriz restrita: #sector-view quando o título é Gestão de Pessoas; cabeçalho superior aberto/oculto, faixa inferior, busca aberta/fechada, A/Z, retorno ao menu, desktop e largura375px. Alterar a fonte people-header-pilot.css: círculos inferiores cinza maciço com símbolos brancos; identificador/controles superiores brancos com símbolos na cor da aba. Preservar marca colorida animada e seta de recolher sem círculo. Em telas até600px remover margens externas e reserva inferior da main apenas durante este piloto; manter safe-area e rolagem central.

Verificação: prévia desktop mostrou círculo superior branco/símbolo roxo e controles inferiores cinza/símbolos brancos; cores confirmadas por estilo computado. Iframe375×812: painel375×812 em(0,0), cabeçalho58px no topo e faixa58px na base812. Busca aberta cabe359px, fonte16px; ocultar cabeçalho funciona e faixa permanece na base, sem overflow lateral. Safari/aparelho físico não testado. git diff --check passou.

## Gestão de Pessoas — personalização dos cabeçalhos
Matriz restrita ao piloto Gestão de Pessoas: contorno superior contínuo acompanhando curvas, mesma cor/1px da borda inferior; símbolo sem círculo e32px; A/Z da fábrica existente com restauração; seletor de controles persistido por botão em três pontos antes da seta final; busca com espectro/luz compartilhados; centros das faixas alinhados. Verificar desktop,375px, dois temas, busca/ordem/personalização persistente/ocultar e retorno. CicluzBeam ganha método opt-in de contorno; marca e linha originais preservadas.

Verificação desta alteração: prévia375×812 ocupou375×812, sem overflow lateral; controles32px alinhados no mesmo centro, logo32×32 sem borda. Contorno superior SVG computado#dedee3/1px igual à borda inferior. Personalização ocultou A/Z e manteve a escolha após recarregar; reativação funcionou. A/Z ordenou os5 cartões e segundo clique restaurou exatamente a sequência original. Busca por cargos filtrou3 cartões, campo359px contido e limpeza restaurou5. Ocultar/restaurar cabeçalho manteve faixa inferior fixa. Desktop1024px/tema escuro: todos os8 centros inferiores em765,5px. Tema claro e móvel inspecionados por captura. Animação reutiliza perfil/relógio existentes. Sem aparelho físico. Fixture mantida fora de dist.


## Gestão de Pessoas — finalização do menu294
Impacto restrito ao seletor da faixa inferior: aberto/fechado, expandido/compacto, todos os checks, claro/escuro e375px/desktop. Reutilizar recuo14px do conteúdo externo, bordas1px --layout-line e nenhum sombreado. Seta lateral única invertida por estado; checks30px iguais aos círculos da esquerda, sempre desenhados, com opacidade no inativo. Três pontos controlam abertura completa, sem deixar quadro residual; fechamento remove foco/interação e preserva modo compacto. Verificar ações, seleção e retorno.

Verificação294: desktop e iframe375×812; menu aberto e fechado em ambos os modos, seta única invertida,13 checks visíveis30×30px com bordas direitas coincidentes e símbolos30×30px. Seleção ativo/inativo confirmou opacidade1/.35; borda1px e padding14px iguais ao conteúdo externo, box-shadow:none. Segundo clique nos três pontos confirmou display:none e0 retângulos, botão volta ao cinza; reabrir preserva compacto. A/Z executado pelo modo compacto ordenou a lista e fechou o menu; tema alternado e aparência móvel conferida por captura. Sintaxe JS e git diff --check passaram; sem aparelho físico.


## Refinamento295 — personalização de Gestão de Pessoas
Matriz restrita ao menu de personalização: desktop/móvel, expandido/compacto, claro/escuro. Cabeçalho cinza padrão com círculo branco de três pontos e título “Botões do cabeçalho inferior”; descrições de métricas com +/−; filtro roxo RES por valores existentes, sem inventar indicadores ausentes. Salvar apenas texto na descrição, com símbolo separado e alinhado. Busca fixa como primeiro controle do grupo direito, após a marca isolada. Preservar checks, organização, abertura/fechamento e busca móvel na faixa branca.

Verificação295: prévia desktop1363px e iframe375×812/1024px. Título e ícone no cabeçalho cinza, quatro métricas com +/−. Todas as14 descrições possuem o mesmo X (113px móvel,743px desktop); Salvar sem classe de formulário ou ícone extra no texto, ação confirmou “Configuração salva”. Compacto60px oculta descrições; fechar produz0 retângulos. Busca móvel322px dentro da barra375px, só a lupa permanece. Tema escuro conferido; busca é o primeiro controle do grupo direito. Sintaxe dos3 scripts alterados e diff passaram. Sem aparelho físico.

## Refinamento296 — contorno, período e A/Z
Matriz antes da alteração: somente Gestão de Pessoas, menu de personalização expandido/compacto, intervalo de datas aberto/fechado, desktop/375px e temas claro/escuro. Cabeçalho cinza deve repetir o recorte branco arredondado inferior do cabeçalho externo. Novo calendário com início/fim, validação de intervalo e busca explícita; navegação sem data não recebe datas inventadas. A/Z alterna crescente/decrescente com descrição Organizar de A a Z / de Z a A. Preservar ocultação, ordem e ações existentes.

Verificação296: prévia desktop1363px e iframe375/1024px. Lupa desktop permaneceu emx679px fechada/aberta; campo abriu à esquerda. Em375px, campo8–330px e lupa335–367px, único botão visível. Menu com recorte12px/raio20px e sem sombra; modo compacto e fechamento0retângulos preservados; alternância de tema conferida. Calendário nativo exposto pelos campos date; validação bloqueou final anterior ao início. Dados fictícios em31/10,1/11,2/11 e sem data: intervalo1–2/11 exibiu exatamente2 registros e ocultou os demais. Limpar restaurou o filtro; atalhos reais sem data exibem explicação. A/Z confirmou as ordens crescentes e decrescentes. Fixture temporária removida de dist. Sintaxe e diff passaram; nenhum aparelho físico/Safari foi testado.

## Correção301 — topo móvel e cabeçalho oculto
Matriz: menu principal, Gestão de Pessoas aberta/oculta, Contas laranja; desktop e iframe390px. Corrigir especificidade do margin-top:0 do conteúdo oculto, conservar padding compartilhado. No celular, reservar a faixa superior mínima6px ou safe-area antes do conteúdo oculto. Fonte de cor acompanha tela mesmo com cabeçalho oculto; html/body e faixa fixa superior usam a mesma cor e base branca. Faixa fixa com mínimo6px inclusive safe-area0. Limite: prévia Chrome não valida pintura da interface do Safari físico.

Verificação301: prévia390px: menu inicial branco; Pessoas com body/faixa roxos e base branca; oculto display:none, margin-top6px, padding14px, primeiro registro21px a partir do painel (6px de faixa + borda1px + recuo14px). Antes: margin-top−12px prevalecia. Conferência desktop anterior identificou sobreposição; nova especificidade remove conflito. Sintaxe JS e diff passaram. Sem Safari físico; não confirmar tom vinho resolvido no aparelho.

## Menu de datas —302
Matriz antes da alteração: janela de datas de Gestão de Pessoas aberta/fechada, desktop e375px, temas claro/escuro. Substituir cores na fonte people-header-pilot.css: fundo acompanha --menu-accent/--panel-color do cabeçalho; rótulos e mensagens brancos; apenas campos brancos com texto neutro; círculos e símbolos brancos vazados, fundo transparente. Preservar dimensões compactas, posição fixa, recuos, SVG e ações.

Verificação302: prévia375×812 e1024×812/tema escuro. Janela232×134px, fixed, campos32px separados, fundo#7c3aed igual ao cabeçalho; labels e três contornos/símbolos brancos, botões transparentes, campos brancos em ambos os temas. Limpar e fechar acionados; funções de busca não modificadas. Sem aparelho físico. Fixture temporária removida antes de empacotar; diff sem erros.

## Correção303 — faixa residual e ícones de data
Matriz: Gestão de Pessoas, cabeçalho aberto/recolhido/restaurado, menu inicial, largura375px e1024px, tema claro/escuro; calendário aberto, limpar/fechar. Reutilizar mobile-edge-colors.js para tornar branco o preenchimento quando people-top-hidden estiver ativo, preservando safe-area e o afastamento do conteúdo. Os três botões de data seguem a referência superior: círculo branco maciço e símbolo vazado revelando a cor do cabeçalho, com32px e espaçamento existentes.

Verificação303: reproduzida faixa roxa6px após ocultar; corrigida para branca na prévia375px, com retorno#7c3aed ao reabrir. Padding do conteúdo14px preservado, margem superior móvel6px/safe-area e desktop0px. Três botões de data32px com fundo branco e símbolo#7c3aed; limpar/fechar confirmados. Tema alternado e retorno ao menu conferidos. Sintaxe e diff sem erros. Sem aparelho físico para validar a interface externa do Safari.

## 05/11/2026 — menu reorganizado por origem (supera "menu Outros em cinco tópicos")
Impacto: `sections` e `menuTree` em `index.html`, `agenda-menu.js`, trilhas e Voltar de todas as telas movidas (Cargos, Atualização salarial, Ficha de Cargos, Organograma, Área/Setor/Local, Cadastro simples/completo, Colaboradores, Exame, Período de Teste, Uniformes, Compras de Uniformes, Ocorrências, Documentações, grupos financeiros, Patrimônios, Fornecedores e Produtos). Verificar em 320/390/1024, claro e escuro.

## 05/11/2026 — menu Outros em cinco tópicos (superada)
Impacto: menu principal (OUTROS), `sections` em `index.html`, `agenda-menu.js`, trilhas e botões voltar de Cargos, Área/Setor/Local, Organograma, Ficha de Cargos, Colaboradores, Exame, Entrevista, Ocorrências, Período de Teste, Uniformes e Compras de Uniformes, e Configurações do Diretor de Operações. Verificado em localhost: estrutura do menu e abertura de cada item. Não verificado: celular e tema escuro nessa área; `tests/footer-toolbar.py` não roda neste PC.
