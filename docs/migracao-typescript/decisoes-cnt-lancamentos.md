# Transferências e Lançamentos — decisões da migração para TypeScript (22/12/2026)

Área desta sessão: **CNT - Transferências**, os **Lançamentos DES, MER e RET** e os **Grupos de cada menu** (Despesas, Mercadorias,
Retiradas e Contas). O Zé mandou não parar para perguntar: onde faltou regra, segui o que o código e os documentos já mostravam e anotei
aqui, com a pergunta para o Rodrigo quando ela existe. Nada aqui foi escrito no doc 11 nem no topo do `DESIGN_SYSTEM.md`.

## Antes de começar: o trabalho do Marco (P-73)
- PRs abertos do Marco em 22/12: #371, #376, #385 e #388, todos do DP. Nenhum mexe em Lançamentos, Transferências ou Grupos.
- Ramos com "lanc", "grupo", "transf", "financ" ou "hierar" no nome: todos já estão na `main` (nenhum commit fora dela).
- Por isso nada aqui atropela trabalho em andamento. Onde as regras dele e as desta área se encontram, ficaram as duas (D1, D3).

## D1. Grupos de Despesas, Mercadorias e Retiradas: já estão em TypeScript (não refeitos)
- **O que existe:** as telas dos grupos (lista e cadastro de VND, DES, MER, RET, Tipos de Venda, Bandeiras, Operadoras e Computadores) já
  são React + TypeScript desde a P-92 (12/12/2026, Marco), em `servidor/telas-site/src/telas/grupos/`, publicadas no site por
  `dist/dp/react/telas-dp.js`. Os dados moram no documento `cicluz-financial-hierarchy-v1` (sincronizado) e o servidor já reconstrói a
  tabela `fin_grupos` a cada gravação (projeção "financeiro"), que é a que a API (`/api/financeiro/grupos`) e os Lançamentos leem.
- **Por que não refiz:** é um motor só para oito cadastros, e cinco deles são de Vendas (área do Rodrigo). Trocar a fonte da verdade do
  documento para a tabela só para DES, MER e RET deixaria dois caminhos para o mesmo documento (regra 3.1) e quebraria o motor do Marco e as
  telas de Vendas. Copiar o motor para `/novo/` deixaria duas telas para o mesmo cadastro.
- **Pergunta para o Rodrigo e o Marco:** a hierarquia financeira inteira (grupos, tipos de venda, bandeiras, operadoras e taxas) passa a ter
  a tabela como fonte da verdade, numa entrega só, com o motor dos grupos lendo e gravando pela API? Até lá ela continua como está.

## D2. Lançamentos DES, MER e RET: a tela vira React; o servidor já existia
- A tela `/novo/lancamentos?categoria=despesas|mercadorias|retiradas` substitui `dist/lancamentos/lancamentos.js` (apagado). Os dados já
  estavam em tabela (`lancamentos`, `lancamentos_itens`, `lancamentos_recorrencias`) e a conta de dinheiro já estava no `shared`: **nenhuma
  migration**.
- As contas da tela (juros, discriminação, desconto do item e da nota, juros pelo total pago, a soma que tem de bater) foram copiadas, iguais,
  para `servidor/telas/src/paginas/lancamentos/modelo.ts`, com testes. A calculadora foi para `servidor/shared/src/lancamentos/calculadora.ts`.
- **A porta do site:** `dist/lancamentos/lancamentos-porta.js` mantém os nomes `CicluzLancamentos.abrir` e `editar`. Assim os cartões do menu,
  os atalhos do cabeçalho e a DES - Despesas Colaboradores (do Marco) continuam iguais e passam a abrir a tela nova.
- **O Voltar:** pelo cartão do menu, volta aos cartões do grupo; de dentro de outra tela (ex.: Despesas Colaboradores), volta a ela.
  "Salvar" grava e volta (o site mostra o aviso); "Salvar e criar" grava e abre a próxima em branco, com o mesmo credor pronto.
- **Continuam só de tela, como antes (P-47):** o credor Fornecedor e o Sócio, as fotos e os arquivos, e a leitura por IA. A tela avisa.
- **Não vieram (eram só desenho, nada era guardado):** gravar áudio e ditar texto na observação, e as opções "Texto" e "Localização" do
  "Anexar outros", que só avisavam "ainda é só o desenho".
- **Achado na tela antiga:** desde o commit 823d1af9 (13/12/2026, ajustes da Nova Mercadoria) a Nova Despesa **não mostrava** os quadros
  Pagamento e Discriminação. Na linha 506 de `lancamentos.js`, um comentário novo entrou antes do `else corpo.append(gPag, gDisc, itensBox)`
  e o deixou dentro do comentário. O commit só queria mudar a ordem da Mercadoria. A tela nova mostra os dois quadros na Despesa, como era
  antes.

## D3. Contas liberadas para cada pessoa: o site calcula, a tela nova filtra
- A regra do Rodrigo (16/12/2026): na conta de onde o dinheiro sai, só as contas marcadas para a pessoa no Acesso por Tela › Cadastros Geral
  › CNT - Grupos de Contas (− ou ± = origem; + ou ± = destino).
- Essa configuração mora **só no aparelho** (`cicluz-acessos-telas-v1`, com o cadastro de pessoas do DP). O servidor não recebe os itens
  (o `configTelaSchema` só guarda telas e ações).
- **Como ficou:** antes de abrir a tela nova, a porta do site calcula as contas liberadas com `CicluzHierarquia.contasLiberadas` e deixa o
  resultado nesta aba (`sessionStorage`, chave `cicluz-contas-liberadas-v1`, com o id de quem entrou). A tela nova filtra por ele.
  - O administrador vê todas.
  - Aberta direto pelo endereço, sem passar pelo site, a tela pede para abrir pelo menu.
  - Conta já gravada no lançamento nunca some da escolha.
- **Pergunta para o Rodrigo e o Marco:** as contas liberadas por pessoa vão para o servidor junto com o Acesso por Tela (área do DP)? Só
  assim o servidor também recusa uma conta não liberada; hoje ele confere que a conta existe.

## D4. P-48 (a): a Transferência grava em tabela própria
- Tabelas `transferencias`, `transferencias_destinos` e `transferencias_retornos` (migration **0110**, com volta). API `/api/transferencias`.
- O esboço nunca gravou nada: não há dado do aparelho para copiar.
- A tela só **cria**, como o esboço. Editar, cancelar e listar não existiam e dependem de regra (o relatório CNT - Transferências está "em
  definição"). A API já devolve a lista e cada transferência.

## D5. Dinheiro (P-48 h)
- Tudo em centavos, inteiro. Guarda o total **e** as somas de Notas e de Moedas da calculadora; o banco confere que as duas somam o total.

## D6. Quem lança e quais contas (P-48 b)
- Lança quem tem **Lançar transferência** (`transferencias_lancar`); vê quem tem essa ou **Ver as transferências**. As duas já existiam no
  catálogo de permissões, sem uso; agora valem no servidor. Conta antiga sem cargo já tinha as duas pelo catálogo: não mudei.
- Origem e destino: as contas ativas do cadastro, filtradas pelas liberadas para a pessoa (D3). A conta é ligada pelo **nome**, que é a chave do
  cadastro de contas (não existe outro id), como nos lançamentos. A origem nunca é destino.

## D7. Múltiplo destino, lacres e retornos (P-48 f, g)
- **Múltiplo destino:** guarda o valor total e a lista de contas. **Pergunta para o Rodrigo:** o valor se divide entre as contas (como?) ou cada
  conta recebe o valor inteiro? Não inventei divisão.
- **Lacres:** com lacre, o número é obrigatório, e os números são diferentes entre si dentro da mesma transferência (regra do esboço). Repetir
  um lacre em outra transferência não é recusado: não há regra escrita.
- **Retornos:** sem limite da regra de negócio (Rodrigo, 28/11/2026); o servidor aceita até 100 por segurança. Guarda só com ou sem lacre e o
  número (P-51: se o retorno é outra transferência no sentido contrário continua em aberto).

## D8. Tempo de aceite, recebimento e saldo (P-48 c, d; P-51)
- O tempo de aceite (dias, horas ou os dois) é guardado, e só. Nada acontece quando ele vence.
- Não há confirmação de recebimento nem conferência de saldo: não há regra. A transferência gravada **não** movimenta saldo de conta nenhuma.

## D9. O que sobrou de `dist/transferencias/`
- A tela antiga saiu. As **peças de formulário** que moravam no mesmo arquivo foram para `dist/transferencias/pecas.js`: cerca de 15 telas
  antigas ainda usam (Agenda, Caixa, DP, Organograma, Uniformes, Ocorrências, Documentos, Design System…). Saem quando elas virarem React.
- Saíram também `dist/lancamentos/regras.js`, o gerador dela e `regras-site.ts`: a última tela antiga que usava essa cópia saiu.
- Os anexos continuam só de tela (P-47); gravar áudio dentro do Anexar não veio (nada era guardado). O ícone de cada conta na escolha não veio.

## D10. CNT - Grupos de Contas: a tela vira React; o servidor grava nos documentos e na tabela
- A lista e o cadastro da conta moravam dentro do `dist/index.html`. Agora são `/novo/grupos-contas`, com o servidor em `/api/contas/cadastro`.
- **Onde os dados ficam:** nos documentos de sempre (`cicluz-ti-groups-v1` e `cicluz-ti-account-details-v1`), e a tabela `contas` é refeita na
  **mesma transação**. Vendas, Caixa e Acesso por Tela ainda leem os documentos no aparelho; por isso a fonte não mudou e não há migration.
  Nada do aparelho se perde: não há formato novo nem cópia.
- **As regras são as de antes:** nome formatado e único, referência documental, situação e identificador. Conta não se exclui, fica Inativa. Quem
  edita também é quem editava: qualquer conta de acesso, menos a de posto do caixa. **Pergunta para o Rodrigo:** só o administrador deveria
  mexer no cadastro de contas?
- **Trocar o nome** de uma conta não muda o que já foi gravado com o nome antigo nem as contas liberadas no Acesso por Tela. Já era assim; a
  tela nova agora avisa.
- **A ordem:** A–Z ou "Minha ordem", com subir e descer no lugar de arrastar (funciona no toque e no teclado).
- **O ícone:** os de finanças, dos bancos, da padaria e os já importados na Biblioteca. Importar um ícone novo continua na Biblioteca de
  Ícones do site, que ainda é uma janela dos formulários antigos.
- **Ao voltar para o site** depois de gravar aqui, ele mostra "Há dados novos salvos em outro aparelho" e o botão Atualizar, como nas outras telas
  migradas que gravam em documento. A tela Transferência e os Lançamentos leem do servidor e não precisam disso.
