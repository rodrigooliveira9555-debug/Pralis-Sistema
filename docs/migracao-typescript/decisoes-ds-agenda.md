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

## Agenda em React
7. **Onde mora.** `/novo/agenda` (Listas, Calendário, Kanban, Mapa mental, Mensagens e Desempenho) e `/novo/agenda-configuracoes`. Outra
   tela abre direto num ponto pelo endereço: `?item=<id>`, `?lista=<id>`, `?aba=mensagens` ou `?novo=1&tela=…&titulo=…&data=…&hora=…&notas=…`.
8. **A porta do site.** `window.CicluzAgenda` continua com `abrir`, `editar` e `novo` (o DP usa `abrir("lista-rotina-do-setor")`) e
   só monta o endereço. A volta tira o `#/agenda/…`: senão, voltar repetiria o clique do menu e abriria a Agenda de novo.
9. **Sem internet.** A Agenda antiga mostrava a última cópia guardada no aparelho. A nova é uma página do servidor: sem internet, ela não
   abre. A cópia do aparelho continua servindo aos alertas do site.
   - **Pergunta P-nova para o Rodrigo:** "Vocês consultam a Agenda sem internet? Se sim, guardamos uma cópia para ver nas telas novas."
10. **Editor aberto e novidade do servidor.** O editor mostra o compromisso sempre atual (a nota registrada aparece na hora), mas salva com
    a versão de quando abriu: se outra pessoa mudou nesse meio tempo, o servidor avisa em vez de gravar por cima.
11. **Telas do menu.** A escolha da tela no compromisso usa `telasDoSite.ts`, gerado do menu do site. Quando o menu mudar, rodar
    `node servidor/scripts/gerar-telas-do-site.mjs`. As telas dos grupos de vendas dependem do cadastro da empresa e não entram na lista.
12. **O que saiu do site.** `telas.js`, `calendario.js`, `kanban.js`, `mapa.js`, `mapa-mental.js`, `conversa.js` e `transferencia.js`;
    a parte de telas do `rotina.js`; as gravações do `dados.js` que só elas usavam; e o estilo delas no `agenda.css`. Nenhum dado
    guardado no aparelho mudou de formato nem foi apagado.
13. **O #405 e o #409 refazem uma parte desta entrega.** O #409 leva a Agenda para o servidor (aqui já é tela nova, dentro da Agenda). O #405
    passa só a aba Desempenho para `/novo/agenda-desempenho`. Os dois deixam o resto da Agenda parado na P-108 (o menu do site e o cadastro do DP não são vistos de `/novo/`). Aqui as duas coisas têm saída:
    - o menu vem de `telasDoSite.ts`, gerado do próprio `index.html`;
    - as pessoas vêm das contas do servidor. O cadastro de colaboradores do DP só existe no aparelho e não é lido: nas Configurações, a
      conta ligada mostra "Escala do colaborador ligado", sem o nome dele (o site antigo mostrava o nome quando o cadastro estava no
      aparelho). Ligar e trocar continua em Pessoas com Acesso.
    - o que eles tinham a mais já veio para cá: o calendário no selo, o tipo da prévia no `shared` e a prévia lida de novo na recusa.
    - **Sugestão ao publicar:** ficar com a Agenda inteira (#407) e fechar o #405 e o #409 sem juntar. Quem decide é quem publica.
