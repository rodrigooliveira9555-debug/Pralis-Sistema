import { idDoCaminho } from "../navegacao";
import { ListaProdutos } from "./produto/ListaProdutos";
import { ProdutoForm } from "./produto/ProdutoForm";

// MER - Produtos: /novo/produtos é a lista, /novo/produtos/novo o cadastro de um produto novo e /novo/produtos/<id> o do produto.
// O menu do site (Saídas · Mercadorias › Cadastros Geral) abre a lista; o "Voltar" de cada tela volta para quem a abriu (?volta=).
export function Produtos() {
  const id = idDoCaminho(window.location.pathname);
  if (!id) return <ListaProdutos />;
  return <ProdutoForm key={id} produtoId={id !== "novo" ? id : null} />;
}
