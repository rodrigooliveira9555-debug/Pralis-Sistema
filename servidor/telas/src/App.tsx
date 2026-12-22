import { useEffect, useState, type ComponentType } from "react";
import { rotaDoCaminho } from "./navegacao";
import { Fichas } from "./paginas/Fichas";
import { Inicio } from "./paginas/Inicio";
import { NaoEncontrada } from "./paginas/NaoEncontrada";
import { Produtos } from "./paginas/Produtos";
import { ProducaoProduto } from "./paginas/ProducaoProduto";
import { EstoquesHorario } from "./paginas/EstoquesHorario";
import { EstoqueHorarioDia } from "./paginas/EstoqueHorarioDia";
import { EstoqueEmCascata } from "./paginas/EstoqueEmCascata";
import { TiposProcesso } from "./paginas/TiposProcesso";
import { ParametrosCusto } from "./paginas/ParametrosCusto";
import { LocaisProducao } from "./paginas/LocaisProducao";
import { TiposPatrimonio } from "./paginas/TiposPatrimonio";
import { Ingredientes } from "./paginas/Ingredientes";
import { Patrimonios } from "./paginas/Patrimonios";
import { AgendaProducao } from "./paginas/AgendaProducao";
import { PedidosProducao } from "./paginas/PedidosProducao";
import { Abastecimento } from "./paginas/Abastecimento";
import { RelatorioProducao } from "./paginas/RelatorioProducao";
import { MapaProducao } from "./paginas/MapaProducao";
import { ArquiteturaSoftware, PadraoCadastroCliente } from "./paginas/DocumentosDesenvolvimento";
import { ProcessoDesenvolvimento, QuadroTarefas } from "./paginas/quadro-tarefas/QuadroTarefas";
import { ProvedorSessao } from "./sessao/sessao";

// Tabela de rotas: "" é /novo/. Cada tela nova entra aqui com o seu endereço.
const ROTAS: Record<string, ComponentType> = {
  "": Inicio,
  "tipos-processo": TiposProcesso,
  fichas: Fichas,
  produtos: Produtos,
  "producao-produto": ProducaoProduto,
  "estoques-horario": EstoquesHorario,
  "estoque-horario-dia": EstoqueHorarioDia,
  "estoque-cascata": EstoqueEmCascata,
  "parametros-custo": ParametrosCusto,
  "locais-producao": LocaisProducao,
  "tipos-patrimonio": TiposPatrimonio,
  ingredientes: Ingredientes,
  patrimonios: Patrimonios,
  "agenda-producao": AgendaProducao,
  "pedidos-producao": PedidosProducao,
  abastecimento: Abastecimento,
  "relatorio-producao": RelatorioProducao,
  "mapa-producao": MapaProducao,
  "arquitetura-software": ArquiteturaSoftware,
  "padrao-cadastro-cliente": PadraoCadastroCliente,
  "quadro-tarefas": QuadroTarefas,
  "processo-desenvolvimento": ProcessoDesenvolvimento,
};

export function App() {
  const [rota, setRota] = useState(() => rotaDoCaminho(window.location.pathname));

  useEffect(() => {
    const aoNavegar = () => setRota(rotaDoCaminho(window.location.pathname));
    window.addEventListener("popstate", aoNavegar);
    return () => window.removeEventListener("popstate", aoNavegar);
  }, []);

  const Pagina = ROTAS[rota] ?? NaoEncontrada;
  return (
    <ProvedorSessao>
      <Pagina />
    </ProvedorSessao>
  );
}
