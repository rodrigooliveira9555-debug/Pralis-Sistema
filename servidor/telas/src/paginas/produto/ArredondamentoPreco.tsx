import { ProdutoRegras, type ParametrosProdutos } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Campo } from "../../componentes/Campos";
import { useSessao } from "../../sessao/sessao";

// G3.05 (P-72 resposta 11; P-74: "vai no cabeçalho de Preços por canal e vale por empresa"): o arredondamento do preço sugerido,
// junto do preço que ele arredonda (V. Venda calculado e preços por canal). Até 08/12/2026 ficava solto no topo da lista de produtos.
// Vale para a empresa toda; só o administrador muda. Salvar recalcula o V. Venda da tela na hora (aoMudar).
const exemplo = (passo: number) =>
  ProdutoRegras.arredondarPrecoParaCima(7.31, passo).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
const explicacao = (passo: number) =>
  passo === 1
    ? "Hoje: só nos centavos (1)."
    : `Hoje: para cima em múltiplos de ${passo} centavos (7,31 vira ${exemplo(passo)}).`;

export function ArredondamentoPreco({ valor, aoMudar }: { valor: number; aoMudar: (passo: number) => void }) {
  const admin = useSessao().papel === "administrador";
  const [texto, setTexto] = useState(String(valor));
  const [aviso, setAviso] = useState<string | undefined>();
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => setTexto(String(valor)), [valor]);

  if (!admin) {
    return <p className="campo-dica">Preço sugerido da empresa: {explicacao(valor)} Só o administrador muda.</p>;
  }

  async function salvar() {
    const v = Number(texto);
    if (!(Number.isInteger(v) && v >= 1 && v <= 100)) {
      setAviso("De 1 a 100 centavos (5 = R$ 0,05).");
      return;
    }
    setAviso(undefined);
    setOcupado(true);
    try {
      const p = await chamarApi<ParametrosProdutos>("/produtos/parametros", {
        metodo: "PUT",
        corpo: { arredondamentoPreco: v },
      });
      aoMudar(p.arredondamentoPreco);
    } catch (e) {
      setAviso(e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setOcupado(false);
    }
  }

  const mudou = texto !== String(valor);
  return (
    <Campo
      rotulo="Arredondar o preço sugerido para cima em múltiplos de (centavos)"
      aviso={aviso}
      dica={`Vale para todos os produtos desta empresa. ${explicacao(valor)}`}
    >
      {(p) => (
        <span className="campo-linha">
          <input
            {...p}
            inputMode="numeric"
            value={texto}
            onChange={(e) => setTexto(e.target.value.replace(/\D/g, "").slice(0, 3))}
          />
          {mudou ? (
            <button type="button" className="botao" disabled={ocupado} onClick={() => void salvar()}>
              Salvar arredondamento
            </button>
          ) : null}
        </span>
      )}
    </Campo>
  );
}
