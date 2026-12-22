# Decisões e perguntas: peças do Design System em React e a Agenda (22/12/2026)

Arquivo combinado com a sessão principal da migração. Ela passa estas decisões para o `PROJECT_BRAIN/11_DECISOES_PENDENTES.md` e para o
topo do `DESIGN_SYSTEM.md` ao publicar. Cada item diz o que foi decidido pelo código e pelos documentos e, quando cabe, a pergunta para o
Rodrigo.

## Peças do Design System em React
1. **Fonte das medidas.** As peças React (`servidor/telas/src/ds/`) copiam as medidas dos Modelos de Tela do site
   (`dist/acessos/ds-modelos.js`), medidas na tela em uso. O teste `tests/pecas-design-system-navegador.mjs` abre os dois Modelos e
   compara peça por peça: 15 peças do preenchimento e 7 da calculadora, todas iguais. Se o Design System do site mudar, o teste acusa.
2. **Regra para o DESIGN_SYSTEM.md (a escrever ao publicar):** "Toda tela React usa as peças de `servidor/telas/src/ds/` (Quadro, Linha,
   CampoTexto, Redondo, Chave, Barra, CartoesEscolha, CampoData, CampoHora, CartaoEtapas, CartaoValor, BotoesDoFim, Nota). Peça nova entra
   ali e no teste lado a lado."
3. **Calculadora.** A conta saiu de `dist/transferencias/transferencias.js` e foi para `servidor/shared/src/calculadora.ts`, em centavos
   e com testes. Até a Transferência e os Lançamentos migrarem (outra sessão), o site antigo segue com a cópia dele: são dois caminhos só
   durante a transição.
4. **Achado: o toque perdido no Salvar com a calculadora aberta.**
   - Na calculadora do site, o toque fora dela a fecha logo no começo do toque (`pointerdown`). O cartão encolhe, e o botão tocado (ex.:
     Salvar) sai de baixo do dedo antes do toque terminar, então o toque se perde.
   - A peça React fecha só no fim do toque (`click`).
   - **Para a sessão de Transferências + Lançamentos:** corrigir igual ao migrar.
5. **Data e hora.**
   - O redondo da linha abre o calendário e o relógio do próprio aparelho. A folha de baixo do site (com as roletas) ainda não está em
     React.
   - O que se digita segue a regra do site: DD/MM/AA e HH:MM, com aviso da data ou da hora que não existe.
   - **Pergunta P-nova para o Rodrigo:** "Nas telas novas, o calendário e o relógio podem ser os do aparelho (iPhone/Android), ou precisam
     ser a folha de baixo com roletas, como no site?"
6. **Ano de dois dígitos.** DD/MM/AA vira sempre 20AA: o sistema começou em 2026, e nenhuma data dele é do século passado.
   - **Pergunta P-nova para o Rodrigo:** "Alguma data do sistema pode ser antes de 2000 (ex.: nascimento de colaborador)? Se sim, a data
     de nascimento precisa de quatro dígitos no ano."
   - Até a resposta, o campo de nascimento das telas novas continua como hoje em cada tela.
