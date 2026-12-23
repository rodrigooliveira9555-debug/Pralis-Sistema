import type { ContasCadastroResposta } from "@cicluz/shared";
import padaria from "./icones-padaria.json";

// Os ícones da conta (CNT - Grupos de Contas), com os MESMOS ids que o site grava e desenha (dist/index.html, paintAccountIcon): a sigla CNT
// (padrão), os de finanças, as marcas dos bancos (/assets/banks), os da padaria (conferidos contra base/pecas/icones-da-padaria.ts no teste) e os
// importados na Biblioteca de Ícones. "text:ABC" é o identificador escrito. O desenho entra como imagem (data:), nunca como HTML da página.
export type Icone = { id: string; label: string; path?: string; src?: string };

const FINANCAS: Icone[] = [
  { id: "transfer", label: "Padrão (sigla CNT)" },
  {
    id: "terminal",
    label: "Máquina de cartão",
    path: '<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M8 5h8v5H8zM8 14h1m3 0h1m3 0h1M8 18h1m3 0h1m3 0h1"/>',
  },
  { id: "dollar", label: "Cifrão", path: '<path d="M12 2v20M17 5H9a4 4 0 0 0 0 8h6a3 3 0 0 1 0 6H6"/>' },
  { id: "bank", label: "Banco", path: '<path d="m3 8 9-5 9 5H3Zm2 3v7m5-7v7m4-7v7m5-7v7M3 21h18M3 18h18"/>' },
  {
    id: "pig",
    label: "Porquinho",
    path: '<path d="M5 10 3 7l5 1a8 8 0 0 1 11 3h3v5h-3l-2 4h-3v-3H9v3H6l-2-5a5 5 0 0 1 1-5Zm4-4h5M1 10v3h3"/><circle cx="16" cy="11" r=".6"/>',
  },
  {
    id: "wallet",
    label: "Carteira",
    path: '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="m4 6 13-4v4m4 6h-6v5h6"/>',
  },
  { id: "card", label: "Cartão", path: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M5 15h4"/>' },
  {
    id: "safe",
    label: "Cofre",
    path: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="4"/><path d="M12 8v8m-4-4h8M5 21v2m14-2v2"/>',
  },
];
const banco = (id: string, label: string, arquivo: string): Icone => ({
  id: "bank-" + id,
  label,
  src: "/assets/banks/" + arquivo,
});
const BANCOS: Icone[] = [
  banco("bb", "Banco do Brasil", "bb.ico"),
  banco("bradesco", "Bradesco", "bradesco.ico"),
  banco("btg", "BTG Pactual", "btg.png"),
  banco("itau", "Itaú", "itau.ico"),
  banco("nubank", "Nubank", "nubank.ico"),
  banco("pagbank", "PagBank", "pagbank.ico"),
  banco("safra", "Safra", "safra.ico"),
  banco("santander", "Santander", "santander.png"),
  banco("visa", "Visa", "visa.png"),
  banco("mastercard", "Mastercard", "mastercard.png"),
  banco("getnet", "Getnet", "getnet.png"),
  banco("cielo", "Cielo", "cielo.png"),
  banco("stone", "Stone", "stone.png"),
  banco("mercadopago", "Mercado Pago", "mercadopago.png"),
  banco("inter", "Inter", "inter.png"),
  banco("sicoob", "Sicoob", "sicoob.png"),
];
export const PADARIA = padaria as Icone[];
export const iconesDaConta = (biblioteca: ContasCadastroResposta["biblioteca"]): Icone[] => [
  ...FINANCAS,
  ...BANCOS,
  ...PADARIA,
  ...biblioteca,
];

const imagem = (path: string) =>
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      path +
      "</svg>",
  );

/** O selo da conta: o desenho branco no laranja do menu; a marca do banco no branco; sem desenho conhecido, a sigla CNT. */
export function SeloDaConta({ icone, lista }: { icone: string; lista: Icone[] }) {
  const texto = icone.startsWith("text:") ? icone.slice(5) : "";
  const i = texto ? null : lista.find((x) => x.id === icone);
  return (
    <span className={"conta-selo" + (i?.src ? " conta-selo-banco" : "")} aria-hidden="true">
      {i?.src ? <img src={i.src} alt="" /> : i?.path ? <img src={imagem(i.path)} alt="" /> : texto || "CNT"}
    </span>
  );
}
