# Decisões da migração DP/Acessos (22/12/2026)

O Zé mandou não perguntar. Estas são as escolhas feitas, com o motivo.

1. **Acessos dentro do site, e não no `/novo/`.** Pessoas com Acesso e Acesso por Tela leem o menu, os cargos, as áreas e as pessoas, que só
   existem na página do site. Ficam em `servidor/telas-site/src/telas/acessos/`, no mesmo padrão das telas do DP.
2. **Nenhum dado mudou de lugar.** A configuração do Acesso por Tela continua no aparelho (`cicluz-acessos-telas-v1`). Levar para tabela é
   decisão à parte: a pergunta para o Rodrigo é "a permissão montada nesta tela deve passar a valer pelo servidor para todos os aparelhos?".
3. **Telas do DP ficam com o Marco** (decisão do Zé, 22/12/2026, repassada pela sessão principal).
