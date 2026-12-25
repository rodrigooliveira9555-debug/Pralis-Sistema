# Telas novas (React + TypeScript) — `/novo/`

Padrão decidido pelo Rodrigo (CLAUDE.md, seção 7): **toda tela nova** é feita aqui, em React +
TypeScript montado com Vite. As telas antigas (`dist/`, JavaScript puro) continuam como estão até a vez
delas. O app Nuxt (`servidor/web`, em `/app/`) foi apagado em 25/12/2026 (Rodrigo).

## Como funciona
- **Endereço:** `/novo/<tela>`, no mesmo domínio do site. A sessão (cookie do Better Auth) é a mesma:
  quem está logado no site está logado aqui. Sem sessão, a tela vai para `/entrar.html?voltar=/novo/...`,
  a tela de entrada única do site.
- **Publicação:** o `Dockerfile` do servidor gera as telas (`npm run build --workspace @cicluz/telas`,
  que confere os tipos antes) e a API serve `telas/dist` em `/novo/`. A Vercel só repassa `/novo/*`
  para a API (`vercel.json`), como já faz com `/api/*`. Nenhum arquivo gerado vai para o git.
- **Tema:** `src/tema/tema.css` é o tema único das telas React, com os tokens copiados do visual atual
  (`dist/ui-foundation.css`, `dist/theme-surfaces.css`). Luz/Sombra usa a mesma chave do site
  (`cicluz-tema`).
- **Moldura:** toda tela usa `<Tela origem=... titulo=...>`, com o cabeçalho na cor da origem e o
  conteúdo e o rodapé em três retângulos. A seta do cabeçalho volta para a tela do site que abriu
  esta (`?volta=/caminho`, só caminho do próprio site) ou para o início do sistema.
- **Tipos e regras:** importados de `@cicluz/shared`, o mesmo pacote da API (Zod, dinheiro em centavos,
  permissões). Regra de negócio fica no `shared` e no servidor, nunca só na tela.
- **Rotas:** a tabela `ROTAS` em `src/App.tsx`. Tela nova = um arquivo em `src/paginas/` + uma linha ali.

## Abrir uma tela nova a partir do site
```js
location.href = '/novo/tipos-processo?volta=' + encodeURIComponent(location.pathname + location.hash);
```

## Comandos (na pasta `servidor/`)
| Comando | O que faz |
| ------- | --------- |
| `npm run dev:telas` | desenvolvimento em http://localhost:3200/novo/ (precisa da API local em :4200, `npm run dev`) |
| `npm run build:telas` | confere os tipos e gera `telas/dist` |
| `npm run test:telas` | testes das regras (Vitest) |
| `npm run check` | tipos de todos os pacotes, inclusive as telas |
| `npm run lint` | ESLint (inclui as regras dos hooks do React) |
| `npm run formato` | confere o Prettier nas telas (`npm run formatar --workspace @cicluz/telas` corrige) |

Teste de tela (Playwright), na raiz do repositório, depois do build:
`node tests/telas-novas.mjs` (ou `NAVEGADOR=webkit node tests/telas-novas.mjs` para o motor do Safari).

## Regras que valem aqui também
Sem `!important`, sem `<style>` inline, sem `MutationObserver` para estilo; campos com fonte 16 px e 42 px
de altura; 320/390/1024 nos dois temas sem rolagem horizontal; vínculo por id, nunca por nome; dado novo
vai para tabela no servidor, nunca para o `localStorage`.
