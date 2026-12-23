// Os desenhos do menu principal: o ícone de cada item (icons), o cifrão com o sinal da origem (moneyMark) e o ícone de cada submenu (subIcone).
// Outras telas leem estes nomes por window (Design System, catálogo de ícones, cabeçalhos). Vieram do script do dist/index.html (23/12/2026).

export const icons: Record<string, string> = {
  overview:
    '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  launch:
    '<path d="M20 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-3"/><path d="M18 12h4v4h-4a2 2 0 0 1 0-4Z"/>',
  groups: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
  team: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  process: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  records: '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="9"/>',
  settings:
    '<polygon points="12.00,4.30 13.95,2.19 15.83,2.76 16.28,5.60 17.44,6.56 20.31,6.44 21.24,8.17 19.55,10.50 19.70,12.00 21.81,13.95 21.24,15.83 18.40,16.28 17.44,17.44 17.56,20.31 15.83,21.24 13.50,19.55 12.00,19.70 10.05,21.81 8.17,21.24 7.72,18.40 6.56,17.44 3.69,17.56 2.76,15.83 4.45,13.50 4.30,12.00 2.19,10.05 2.76,8.17 5.60,7.72 6.56,6.56 6.44,3.69 8.17,2.76 10.50,4.45"/><circle cx="12" cy="12" r="3.2"/>',
  desenvolvimento: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
};

/** Qual desenho de icons cada menu usa, na ordem de sections (secoes.ts). */
export const glyph = [
  "overview",
  "launch",
  "groups",
  "groups",
  "launch",
  "overview",
  "settings",
  "desenvolvimento",
  "team",
] as const;

export const dollar = '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>';
const moneyGlyph = ["M6.5 8.5v7M3 12h7", "M6.5 4v7M3 7.5h7M3 16.5h7", "M3 12h7", "M3 9.8h7M3 14.2h7"];
/** O cifrão com o sinal da origem: 0 = mais, 1 = transferência, 2 = menos, 3 = igual. */
export const moneyMark = (i: number) =>
  '<svg class="lucide money-glyph" viewBox="0 0 24 24"><path d="M17 3.5v17M20.2 7.2H16a2.6 2.6 0 0 0 0 5.2h2a2.6 2.6 0 0 1 0 5.2H13.4"/><path d="' +
  moneyGlyph[i] +
  '"/></svg>';

export const revisarIcone =
  '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.6h.01"/></svg>';
const subLanc = '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>';
export const subIcone: Record<string, string> = {
  Colaboradores:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1a6.5 6.5 0 0 1 13 0v1M16 4.9a3.5 3.5 0 0 1 0 6.2M18.5 14.3a6.5 6.5 0 0 1 3 4.7v1"/>',
  "Ponto Eletrônico": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  Processos: '<path d="m3 6 1.5 1.5L7.5 4.5M3 12.5 4.5 14l3-3M3 19l1.5 1.5 3-3M11 6h10M11 12.5h10M11 19h10"/>',
  Avaliações: '<path d="M9 4h6v3H9zM7 5H5v16h14V5h-2M9 14l2 2 4-4"/>',
  "Pastas e Documentações":
    '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  "Arquitetura de Software / Stack Tecnológica": '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',
  "Arquitetura de Design / Design System":
    '<path d="M3 5h18v6H3zM7 5v3M11 5v3M15 5v3M19 5v3M5 21l2-6 8-8 4 4-8 8zM13 9l4 4"/>',
  "Modelos de Tela": '<path d="M3 5h18v6H3zM7 5v3M11 5v3M15 5v3M19 5v3M5 21l2-6 8-8 4 4-8 8zM13 9l4 4"/>',
  "Componentes de Tela": '<path d="M3 5h18v6H3zM7 5v3M11 5v3M15 5v3M19 5v3M5 21l2-6 8-8 4 4-8 8zM13 9l4 4"/>',
  "Equipe de Desenvolvedores": '<path d="M3 4h18v16H3zM9 4v16M15 4v16"/>',
  Lançamentos: subLanc,
  "Lançamentos Produção": subLanc,
  Relatórios: '<path d="M3 3v16a2 2 0 0 0 2 2h16M8 17v-3M13 17V9M18 17V5"/>',
  "Cadastros Geral":
    '<path d="M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 11h6M9 15h6"/>',
  "Cadastros Geral Produção":
    '<path d="M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 11h6M9 15h6"/>',
  Cadastros:
    '<path d="M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 11h6M9 15h6"/>',
  Permissões: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10zM9 12l2 2 4-4"/>',
  Usuários:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  Diversos: '<path d="M4 5h16v14H4zM8 12h.01M12 12h.01M16 12h.01"/>',
  Senhas: '<path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2"/>',
  Empresa: '<path d="M3 21V8l6-4v4l6-4v4l6-4v17ZM7 17h2m4 0h2"/>',
  "Pastas Documentos":
    '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  API: '<path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/>',
  Estoque: '<path d="M12 2.5 3.5 6.8v10.4l8.5 4.3 8.5-4.3V6.8zM3.5 6.8 12 11.1l8.5-4.3M12 11.1v10.4"/>',
  Estoques: '<path d="M12 2.5 3.5 6.8v10.4l8.5 4.3 8.5-4.3V6.8zM3.5 6.8 12 11.1l8.5-4.3M12 11.1v10.4"/>',
};

/** O cifrão das seis origens de dinheiro (Entradas a Resultados), pela posição do menu. */
export const marcaDaOrigem = (i: number) => moneyMark(i === 0 ? 0 : i === 1 ? 1 : i === 5 ? 3 : 2);
/** O desenho (só o miolo) do menu que não é origem de dinheiro. */
export const desenhoDoMenu = (i: number) => icons[glyph[i] ?? ""];
