import { idDoCaminho } from "../navegacao";
import { ProdutoForm } from "./produto/ProdutoForm";

// MER - Produtos: /novo/produtos/novo abre o cadastro de um produto novo e /novo/produtos/<id> o do produto. A lista continua no
// site (Saídas · Mercadorias › MER - Produtos) e abre esta tela; o "Voltar" volta para ela (?volta=).
export function Produtos() {
  const id = idDoCaminho(window.location.pathname);
  return <ProdutoForm key={id || "novo"} produtoId={id && id !== "novo" ? id : null} />;
}
