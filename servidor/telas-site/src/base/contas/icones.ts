// Os ícones das contas (CNT - Grupos de Contas): a marca do banco, o desenho da biblioteca ou a sigla.
import { site, type IconeDaBiblioteca } from "./site.ts";

export const accountBankIcons = [
  { id: "bank-bb", label: "Banco do Brasil", src: "assets/banks/bb.ico" },
  { id: "bank-bradesco", label: "Bradesco", src: "assets/banks/bradesco.ico" },
  { id: "bank-btg", label: "BTG Pactual", src: "assets/banks/btg.png" },
  { id: "bank-itau", label: "Itaú", src: "assets/banks/itau.ico" },
  { id: "bank-nubank", label: "Nubank", src: "assets/banks/nubank.ico" },
  { id: "bank-pagbank", label: "PagBank", src: "assets/banks/pagbank.ico" },
  { id: "bank-safra", label: "Safra", src: "assets/banks/safra.ico" },
  { id: "bank-santander", label: "Santander", src: "assets/banks/santander.png" },
  { id: "bank-visa", label: "Visa", src: "assets/banks/visa.png" },
  { id: "bank-mastercard", label: "Mastercard", src: "assets/banks/mastercard.png" },
  { id: "bank-getnet", label: "Getnet", src: "assets/banks/getnet.png" },
  { id: "bank-cielo", label: "Cielo", src: "assets/banks/cielo.png" },
  { id: "bank-stone", label: "Stone", src: "assets/banks/stone.png" },
  { id: "bank-mercadopago", label: "Mercado Pago", src: "assets/banks/mercadopago.png" },
  { id: "bank-inter", label: "Inter", src: "assets/banks/inter.png" },
  { id: "bank-sicoob", label: "Sicoob", src: "assets/banks/sicoob.png" },
];

/** Os desenhos do cadastro; o cadastro do cargo acrescenta aqui os ícones que a pessoa criou. */
export const accountFinanceIcons: IconeDaBiblioteca[] = [
  {
    id: "transfer",
    label: "Padrão (sigla CNT)",
    path: '<path d="M7 2v20M11 5H5a3 3 0 0 0 0 6h3a3 3 0 0 1 0 6H2M16 3v6m-3-3h6M14 21l5-10M19 18h4"/>',
  },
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
  ...site().CicluzBakeryIcons,
];
