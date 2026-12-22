# Migração para TypeScript: relatório de DP/Acessos (22/12/2026)

As duas telas de Acessos estão em React. As telas do DP **não** foram migradas: em 22/12 o Zé decidiu que elas são do Marco, e o trabalho
nelas parou. Nada foi juntado na `main` nem publicado.

## PRs
| PR | O que é | Migration | Situação |
| -- | ------- | --------- | -------- |
| #399 | Pessoas com Acesso e Acesso por Tela em React | nenhuma | para publicar com o lote; não depende do #396 |
| #396 | 10 peças pequenas do DP em TypeScript | nenhuma | aberto, parado; só entra se o Zé ou o Marco decidirem |

## #399: o que mudou
- Fontes em `servidor/telas-site/src/telas/acessos/`. Saíram `dist/acessos/usuarios.js`, `telas.js` e `telas-dados.js`.
- Os dados não mudaram: as contas já moravam no servidor, e o Acesso por Tela continua guardando no aparelho, no mesmo formato.
- O HTML ficou igual ao da tela antiga em 18 estados de Pessoas com Acesso e 24 de Acesso por Tela. Imagem não foi comparada.
- Testes novos: `tests/acessos-pessoas-telas.mjs`, `tests/acessos-telas-telas.mjs` (320/390/1024, claro e escuro) e 18 testes de regra.

## #396: para o Marco aproveitar, se quiser
- Ramo `feat/mig-dp-pecas-ts-20261222`. Fontes em `servidor/telas-site/src/pontes/`; o arquivo do site é gerado por
  `node servidor/scripts/gerar-pecas-dp.mjs`.
- Peças: `admissao-api`, `ocorrencias-api`, `ocorrencias-catalogo-api`, `ocorrencias-escala-tela`, `parametros-dp`, `setor-etapas`,
  `uniformes-api`, `uniformes-boneco-desenho`, `uniformes-devolucao-tela` e `uniformes-epi-tela`.
- Foi interrompido antes da conferência final, e a sessão DP/Acessos não revisou o código: revisar antes de usar.
- No GitHub, os testes do servidor passaram. O de telas falhou em `tests/ponto-telas.mjs` (envio do arquivo AFD chegou vazio ao teste). Essa
  tela não é uma das 10 peças, mas a causa não foi investigada.

## O que ficou com o Marco (cerca de 600 KB de JavaScript em `dist/`)
Folha e Despesas de Colaboradores, Avaliações, Ocorrências e referências de pagamento, Documentos, Contratos, Horários, Uniformes, Pessoas,
Prestadores, Exames (ASO) e Estrutura (áreas e hierarquia). Em Folha e em Avaliações o trabalho chegou a ser aberto, mas parou antes de mudar
qualquer arquivo: não há ramo com código para aproveitar.

`dist/interviews.js` não é carregado por nenhuma página. Não foi migrado nem apagado; o Marco pode confirmar se ele pode sair.

## Para publicar o #399
Se houver conflito em `dist/dp/react/telas-dp.js`, gere de novo com `node servidor/scripts/gerar-telas-dp.mjs`. Em `dist/index.html`, mantenha a
versão da base sem as três tags antigas e rode `node scripts/atualizar-versoes.cjs`.
