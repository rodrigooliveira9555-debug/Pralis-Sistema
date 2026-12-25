# 15 — Usuários, cargos de acesso e permissões (Configurações)

> Pedido do Marco (06/11/2026): telas de Permissões, Usuários (criar contas pelo próprio sistema,
> gravando no banco), cargos e postos do caixa, como no Sistema Pralis principal, **com uma tela de
> permissões menos complexa que a do principal**. Branch `feat/usuarios-cargos-permissoes-20261106`.

## Onde está

- Menu **Configurações** (OUTROS, roxo #7c3aed): Usuários → *Pessoas com Acesso*, *Dados no
  Servidor*; Permissões → *Acesso por Tela* (as telas *Cargos de Acesso* e *Acessos por Pessoa* foram removidas em 23/11/2026, ver item 10); Senhas → *Minha Senha*,
  *Senha de Outra Pessoa*. Código em `dist/acessos/`; endereço próprio `#/configuracoes/<item>/acessos-<tela>`
  (o nome no rodapé do menu lateral abre `#/configuracoes/senhas/acessos-senhas`).
- Servidor: `servidor/api/src/acessos/` (cargos de acesso e exceções) e `servidor/api/src/usuarios/`.
  Catálogo de permissões e cálculo do acesso efetivo em `servidor/shared/src/acessos.ts`.
- Banco (migration `0004_cargos_acesso_e_postos`): `cargos_acesso`, `cargos_acesso_permissoes`,
  `usuarios_cargos_acesso`, `usuarios_permissoes`, `cargos_acesso_auditoria`; em
  `perfis_usuarios`, `posto_pdv` + `posto_turno` (únicos por empresa).
- **Removido:** `dist/usuarios.html/.js/.css` (Minha senha, pessoas com acesso e situação dos dados
  foram para as telas acima). (O app `/app/`, que tinha um link "Usuários", foi apagado em 25/12/2026 (Rodrigo).)

## Decisões (Marco, 06/11/2026, a confirmar com o Rodrigo onde for regra de negócio)

1. **Cargo de acesso ≠ cargo do DP.** O S2 já tem "Cargos" (CBO, salário, ficha). O que libera tela
   e ação chama-se *cargo de acesso* (Caixa, Tesouraria, Gerência…). Uma Balconista pode ter o
   cargo de acesso Caixa.
2. **Modelo simples (menos que o principal):** cargo de acesso libera; exceção por pessoa libera ou
   bloqueia; o resto é negado. Sem camada de setor, sem montagem de menu, sem matriz. Uma pessoa
   pode ter vários cargos (vale a soma dos ativos).
3. **Um caminho por ato:** os cargos da pessoa são escolhidos só em *Pessoas com Acesso*; os ajustes
   (exceções) estavam só em *Acessos por Pessoa* (tela removida, item 10); senha de outra pessoa só em *Senhas*.
4. **Administrador** tem todas as permissões. Só ele cria/edita outro administrador e define a senha
   de outra pessoa (regra que já existia).
5. **Ninguém sobe o próprio nível** (quem não é administrador): toda mudança confere o **resultado
   final** da pessoa — o que ela ganha precisa estar no que o autor tem; não mexe nos próprios
   cargos nem nos próprios ajustes; não altera conta de quem tem acesso que ele não tem; só edita,
   ativa ou desativa cargo que está todo dentro do que ele tem.
6. **Contas de hoje não perdem acesso:** as contas que já existiam (marca
   `perfis_usuarios.acessos_configurados_em` nula, migration `0005`) continuam com o acesso de
   antes (tudo, menos pagar/editar pago/recorrência/cancelar série/pagamento retroativo e
   Configurações) — é o que o papel `usuario` fazia (P-12). A marca é preenchida na primeira vez que
   a conta recebe cargo ou ajuste e **nunca volta**: tirar os cargos ou desativar o cargo deixa a
   pessoa sem acesso, não com o acesso amplo. Conta criada pela tela já nasce marcada (sem cargo =
   entra mas não acessa nada). Corrigido depois da revisão de segurança de 06/11.
7. **Postos do caixa:** conta de posto = PDV × turno (PDV1–PDV4 × Manhã/Tarde, como o doc 73 do
   principal), uma conta por posto na empresa. Criar a conta pelo posto já marca o cargo Caixa.
8. **Cargos sugeridos** (opcionais, editáveis): Caixa, Tesouraria, Gerência, **Líder** (DP bloco 02), Compras, DP, Financeiro,
   Diretor de Operações, Diretor Geral — inspirados em `db/src/referencia-permissoes.ts` do
   principal. **Precisa do Rodrigo:** conferir o que cada um libera.

9. **Acesso por Tela (esboço, Washington, 19 e 23/11/2026):** terceiro cartão de Permissões. Menu inteiro (lido do próprio menu: módulo novo entra desligado) com **sete permissões por tela** (← Lançar, ← Discriminar, ← Editar, ← Visualizar, ↔ Pagar, → Editar, → Visualizar), só ícones, mais o "!" que abre as 16 ações especiais da coluna (significado do "!" por tela pendente, P-41 item 6); telas à esquerda e uma coluna para cada escolha (colaborador do DP, cargo de DES - Cargos C/Salários ou área de DES - Área / Setor / Local), aberta pelo "+". **Só esboço**: sem backend, nada gravado. Ver DESIGN_SYSTEM.md e P-41 no doc 11. Não substitui os cargos de acesso atuais.
10. **Telas Cargos de Acesso e Acessos por Pessoa removidas (Washington, 23/11/2026):** o cartão de Permissões ficou só com *Acesso por Tela*. Saíram `cargos.js`, `pessoa.js` e o CSS delas; **o servidor (`servidor/api/src/acessos/`), as tabelas e os dados de cargos de acesso e exceções por pessoa não foram mexidos**, e *Pessoas com Acesso* ainda escolhe cargos já cadastrados. **Consequência a decidir (P-41):** hoje ninguém consegue criar ou editar um cargo de acesso nem uma exceção pela tela, e o *Acesso por Tela* ainda é só esboço sem backend; até haver o modelo novo e a conversão dos cargos, o que já está gravado continua valendo, mas não há tela para mudar.

## O que a permissão bloqueia hoje (honesto)

- **Bloqueia de verdade (API):** Lançamentos financeiros (9 ações) e Configurações (ver usuários,
  gerenciar usuários, montar cargos e acessos). As telas de Lançamentos do site também travam os campos
  pelas mesmas permissões (o app `/app/lancamentos`, que fazia o mesmo, foi apagado em 25/12/2026 (Rodrigo)).
- **Fica guardada, a tela ainda não confere:** Caixa, Transferências, Compras, Produção, Pessoas,
  Relatórios. Esses módulos ainda gravam no aparelho (ou são casca); a tela mostra o aviso na área.
  Ligar cada um é entrega própria, junto do backend daquele módulo.
- O menu ainda mostra tudo para todos (esconder item sem permissão é a próxima entrega).

## Falta

- Rodrigo confirmar os cargos sugeridos e o que cada um libera (P-12).
- Esconder no menu o que a pessoa não pode e ligar as permissões das áreas "a tela ainda não confere".
- Produção: aplicar as migrations `0004` e `0005` (só depois do merge, com autorização própria).
  As duas só acrescentam (tabelas e colunas novas que aceitam nulo); nenhum dado existente muda.
- **Pergunta para o Marco:** quem só tem "Criar, editar e desativar usuários" pode criar conta
  comum com senha inicial que ele mesmo define (a conta nasce com no máximo o acesso dele)?
- `servidor/web/` (com o build antigo versionado que citava `/usuarios.html`) foi apagado em 25/12/2026 (Rodrigo).

## Usuário = colaborador e trava de acesso (24–25/11/2026)
- **Decidido (Rodrigo):** usuário e colaborador são o mesmo cadastro. Ao servidor vão só nome, cargo, áreas e situação do
  colaborador (nunca CPF, filiação ou salário) mais as configurações do Acesso por Tela e o pai de cada área.
- Servidor: tabelas `colaboradores_acesso` e `acessos_por_tela` (migration 0007, só acrescenta; plano de volta em
  `servidor/db/rollback/0007_*.sql`). `PUT /api/acessos-por-tela/sincronizar`, `GET /api/acessos-por-tela`.
- Conta ligada a colaborador sem permissão (dele, do cargo ou da área) recebe 403 `NO_PERMISSIONS`; administrador nunca é barrado;
  conta sem colaborador (posto ou de antes) segue como estava.
- Aparelho: em "Pessoas com Acesso" a conta escolhe o colaborador e, ao salvar, `enviarAcessos()` manda o mínimo ao servidor.
- **Falta:** mapear as permissões do Acesso por Tela para as chaves de permissão da API (trava fina por tela); envio automático
  ao mudar uma configuração; colaborador desligado barrar a conta (confirmar com o Rodrigo).

## Conta de posto: o que ela vê (30/11/2026, Washington, P-66)

A conta de **posto** (PDV × turno; `perfis_usuarios.posto_pdv/posto_turno`, migration 0004, sem migration nova) chega ao navegador em `perfil.posto` (`manha`/`tarde`). No aparelho, ela vê só **Entradas › Criar / Lançar**, só o **grupo e subgrupo do próprio posto** (o nome do subgrupo `1M`…`4T` dá o PDV e o turno) e opera como Operador, sem o "Ver como". Código: `index.html` (monta só esse menu e põe `conta-posto` no corpo), `dist/caixa/dados.js` (`postoDaSessao`, filtro em `gruposDeVendas`), `caixa-ui.js` (faixa). **Não é barreira de segurança:** as permissões `caixa_*` continuam `aplicada:false` e a API não recusa por posto; a conta de posto só não grava (B1, Q14). Parte B (pessoa que vê vários caixas por vínculo usuário × caixa) **não foi feita**: pede migration e a decisão de quem vê o quê (P-66).

**Administrador com posto gravado (30/11/2026):** o menu de posto só vale para quem não é administrador (`CicluzSessao.posto`); antes, uma conta administradora com posto no banco perdia o menu inteiro e as Configurações. **Feito em 01/12/2026 (decisão do Washington):** o servidor recusa posto em conta administradora (409 `ADMIN_WITH_POSTO`, em `usuarios.service.ts`), e o formulário de Pessoas com Acesso esconde o tipo de conta para administrador. Sem migration.

## O perfil da sessão traz o colaborador da conta (30/11/2026, P-66)

`PerfilSessao.colaboradorId` (opcional, `perfis_usuarios.colaborador_id`, sem migration) vai ao navegador no mesmo perfil que já leva o posto. Quem usa: o Caixa, para achar o gerente responsável pelo fechamento (líder direto do cargo do colaborador). Administrador, conta de posto e conta ainda sem ligação vêm com `null`.

## Administrador também pode ligar o colaborador (30/11/2026, P-66)

Em Pessoas com Acesso o colaborador da conta deixa de ser forçado a vazio para o administrador (só a conta de posto continua sem). O servidor já aceitava. Motivo: o Caixa acha o gerente responsável do fechamento pelo colaborador de quem abriu o caixa; um administrador que abre caixa e não tem colaborador ligado fica sem gerente e não fecha. Quem já entrou precisa sair e entrar de novo para o perfil da sessão trazer o `colaboradorId`.

## Dado de saúde só para o perfil DP (06/12/2026, DP bloco 02)

Fonte: plano GP §0.6 ("Atestado, CID, ASO e afastamento: só o perfil DP vê, com log de cada acesso") e PDF §6 (perfis Colaborador,
Líder, DP, Direção). Marco mandou fazer o bloco 02 seguindo o recomendado; decisões abaixo, registradas também no doc 11.
- **Regra (API):** exames e ASO (`/api/dp/exames`, ler e gravar) exigem **editar pessoas E `dp_saude_visualizar`** ("Ver atestados,
  CID e exames"); o administrador sempre. Recusa: 403 `DP_SEM_ACESSO_SAUDE`. A lista de colaboradores diz `podeVerSaude`. Atestado e
  CID usarão a mesma regra quando forem ao servidor (bloco 08). Exames por cargo (configuração, não é dado de saúde) continua com editar.
- **Log de cada acesso:** toda leitura de exames grava na auditoria `visualizou` (entidade `colaborador_exames`, id `lista`, quantos
  exames e pessoas vieram). Recusa não grava. **Ainda não há tela para ler a auditoria** (só o banco).
- **Conta antiga sem cargo (legado) NÃO herda saúde** (`dp_saude_visualizar` entrou em `SO_ADMINISTRADOR_ANTES`, como o faturamento
  em 24/11): o administrador entrega.
- **Cargos sugeridos:** novo **Líder** (só `pessoas_visualizar`: vê as pessoas, sem saúde); **DP** continua com tudo de pessoas,
  saúde incluída; **Diretor Geral** passa a vir **sem saúde**. Valem só para cargos criados pelos sugeridos daqui em diante; cargo já
  gravado não muda.
- **Ficou para depois:** perfil **Colaborador** (a própria pasta) depende de login do colaborador, que não existe; o Líder ver **só a
  equipe dele** depende do vínculo líder ↔ setor (hoje vê todos, sem saúde); `dp_ponto_aprovar` entra com o bloco 10.
  `dp_ocorrencias_confirmar` entrou em 08/12/2026 (bloco 08b) como **"Formalizar suspensão e justa causa (DP)"**: decisão do Marco,
  "sempre é o DP". Entrou em `SO_ADMINISTRADOR_ANTES` (conta antiga sem cargo não herda) e saiu do Diretor Geral sugerido; o cargo
  sugerido DP continua com tudo de pessoas. Cargo já gravado não muda.
- ~~Não há tela para dar a permissão de saúde a quem não é administrador.~~ **Resolvido em 08/12/2026 (decisão do Marco, entre
  três opções: conta da pessoa, Acesso por Tela ou ligar no cargo DP):** a permissão se dá **na conta da pessoa**, em Configurações ›
  Usuários › Pessoas com Acesso › editar, grupo "Dado de saúde" (Não vê · Vê). Grava como **ajuste da pessoa** (`PUT /api/usuarios/:id/acessos`,
  que já existia, com auditoria `alterou_acessos`); "Não vê" grava sempre o bloqueio na conta (mesmo que nenhum cargo dê saúde: se um cargo ganhar depois, continua bloqueado); "Vê" só vira ajuste quando nenhum cargo da pessoa dá saúde. Mesmas travas do servidor:
  não na própria conta, não em administrador, e quem não é administrador só libera se também vê saúde. Conta de antes dos cargos
  precisa ter os cargos salvos antes (o ajuste encerraria o acesso de antes). Quando o Acesso por Tela valer na API (P-41), este ajuste
  precisa ser convertido junto com os outros.
- **Conta de posto do caixa nunca vê dado de saúde (decisão do Marco, 08/12/2026).** É login compartilhado por quem opera o PDV no
  turno. Regra no servidor (`NUNCA_EM_POSTO` em `shared/src/acessos.ts`, aplicada em `resolverPermissoes`): a conta com posto perde
  `dp_saude_visualizar` venha de cargo, de ajuste ou do acesso de antes; o resto do cargo continua. Liberar a saúde por ajuste numa
  conta de posto responde 409 `POSTO_SEM_SAUDE`. A tela nem mostra o grupo em conta de posto.
