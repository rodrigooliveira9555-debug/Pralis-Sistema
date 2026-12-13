# Pendências para a manhã de 14/12/2026 (Rodrigo)

Resumo da noite de 13/12/2026. Nada foi publicado, nada foi para a `main` e o banco de produção não foi tocado.
Cada relatório completo está no ramo indicado.

## 1. Os ramos da noite

| Ramo | O que tem | Relatório |
| ---- | --------- | --------- |
| `claude/react-clientes-fornecedores-caixa-0a79fc` (37 commits, nasceu do `feat/react-motor-cadastros-20261212`) | 0078 com a sua regra: dados pessoais de clientes/fornecedores só com liberação do administrador (bloco em Pessoas com Acesso); clientes no servidor, cifrados; tela antiga de Clientes, contratos e Dados da Empresa lendo do servidor | `PROJECT_BRAIN/RELATORIO_NOITE_2026-12-13_MIGRACAO.md` |
| `claude/design-system-todas-as-telas-416589` (nasceu do `feat/cliente-rotulo-no-campo-20261210`) | As 3 referências (Cadastros Geral, VND - Clientes, Novo cliente) como definitivas no `DESIGN_SYSTEM.md`; padrão aplicado nos submenus, Produção, Configurações (Horários Empresa, Feriados, Salário mínimo) e MER - Produção | `PROJECT_BRAIN/RELATORIO_NOITE_2026-12-13_DESIGN_SYSTEM.md` |

**Atenção:** os dois ramos **conflitam** entre si. Arquivos em conflito:
- os documentos `DESIGN_SYSTEM.md`, brain 09 e brain 11;
- `dist/compras/clientes.js`, `contratos.js` e `dist/index.html`;
- `horario-funcionamento.js`, `operadoras-etapas.js` e `groups.js`. Estes três foram apagados no ramo da migração, que já passou essas telas para React, e alterados no ramo do Design System.

A ordem dos merges precisa ser decidida antes. Sugestão:
1. `feat/react-motor-cadastros-20261212`;
2. `feat/cliente-rotulo-no-campo-20261210`;
3. o Design System;
4. a migração, resolvendo os conflitos nesse último passo.

## 2. O que depende da sua autorização

1. **Abrir os PRs.** O `gh` desta máquina não está logado; rode `gh auth login` ou abra pelos links:
   - https://github.com/rodrigooliveira9555-debug/Pralis-Sistema/compare/main...feat/react-motor-cadastros-20261212
   - https://github.com/rodrigooliveira9555-debug/Pralis-Sistema/compare/main...feat/cliente-rotulo-no-campo-20261210
   - https://github.com/rodrigooliveira9555-debug/Pralis-Sistema/compare/main...claude/design-system-todas-as-telas-416589
   - https://github.com/rodrigooliveira9555-debug/Pralis-Sistema/compare/main...claude/react-clientes-fornecedores-caixa-0a79fc
2. **Merges na `main`**, na ordem acima.
3. **Confirmar o 0078.** O arquivo ainda está marcado "aguardando aprovação"; a troca do marcador foi negada durante a noite.
4. **Aplicar o 0078 em produção e publicar.**
5. **Limpar os clientes do documento antigo do aparelho.** Até essa limpeza, quem tem acesso a Compras ainda chega ao CPF pelo documento antigo.
6. **Aprovar a migration de fornecedores.** Sem ela, a permissão "Dados pessoais dos fornecedores" aparece na tela mas ainda não protege nada.

## 3. Perguntas abertas

**Migração (a–g, detalhes no relatório)**
- (a) O que entra no contrato do item 13?
- (b) Razão social de empresa é dado pessoal? Hoje está protegida.
- (c) A liberação de dados pessoais é fixa ou tem prazo?
- (d) Conta de posto (balcão) pode cadastrar cliente? Hoje não pode.
- (e) O cliente que só existe num aparelho entra sozinho no servidor quando o administrador abre a tela? Hoje é assim.
- (f) Quem não tem a permissão pode gerar contrato de pessoa física? Hoje não pode.
- (g) O link de cadastro externo grava direto no servidor, ou continua como simulação até a P-30?

**Caixa (React):** não foi começado, porque tem regras de dinheiro para conferir com você antes.

**Design System (P-92 no brain 11)**
1. Cor da letra do cabeçalho sobre amarelo (VND) e verde (MER): o branco não passa no contraste.
2. Janela "linha por linha" (Caixa, Feriados, Horários Empresa, Perfis, Salário mínimo, Nova Transferência): fica como está ou vira o formulário do Novo cliente?
3. Painéis, tabelas e abas (API, MER - Catálogo e Preço-Base, Agenda): não têm referência.
4. Campos de data e caixa de marcar dentro do cartão (Mapa de Produção, MER - Produção).
5. Listas de grupos (CNT/DES/MER/RET - Grupos).
6. "Adicionar faixa"/"Remover" e o filtro de Pedidos a Receber.
7. Telas antigas do DP: só passam ao padrão reescritas em React.
8. Renomear `padrao-piloto` para `padrao-referencia`.

**Anexar:** a Câmera tira foto ou grava vídeo? O que faz o botão Texto?

## 4. O que ainda falta fazer (sem precisar de autorização)

- **Telas que o Design System não alcançou:** Pessoas com Acesso, Senhas, Acesso por Tela, Perfis e Leitura por IA.
- **Clientes e Fornecedores em React:** esperam o visual de referência chegar à `main`, para não criar um segundo padrão.
- **Fora das sessões da noite:**
  - liberar o acesso por cargo pela tela (hoje é só por pessoa);
  - a busca por CPF;
  - MER - Pedidos a Receber, que tem rolagem lateral em 320 (já era assim antes).

## 5. O que não foi verificado

- Compartilhar com áudio num iPhone/iPad de verdade; Safari em geral.
- As telas React (`/novo/`) não estão compiladas aqui. Por isso não rodaram `agenda-telas` nem a parte React da bateria da API.
- `dp-pessoas-rico-telas` e `avaliacao-setor-telas` gravam em `D:\DevCaches\tmp`, e esta máquina não tem disco D:. Passaram com outra pasta.
- Três testes do servidor falharam, sem relação com a noite:
  - Ficha Técnica, que já falhava antes;
  - dois do aviso por WhatsApp, que dependem do relógio.
- A animação do vendas-pdv é janela, não folha, e não foi mexida.
