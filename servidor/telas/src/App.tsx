import { useEffect, useState, type ComponentType } from "react";
import { rotaDoCaminho } from "./navegacao";
import { Conplus } from "./paginas/conplus/Conplus";
import { Fichas } from "./paginas/Fichas";
import { Inicio } from "./paginas/Inicio";
import { NaoEncontrada } from "./paginas/NaoEncontrada";
import { ParametrosDp } from "./paginas/dp/ParametrosDp";
import { QuadroLotacao } from "./paginas/dp/QuadroLotacao";
import { ReajusteSalariosTela } from "./paginas/dp/ReajusteSalarios";
import { CargosTela } from "./paginas/dp/Cargos";
import { ColaboradoresTela } from "./paginas/dp/Colaboradores";
import { Produtos } from "./paginas/Produtos";
import { ProducaoProduto } from "./paginas/ProducaoProduto";
import { EstoquesHorario } from "./paginas/EstoquesHorario";
import { TiposProcesso } from "./paginas/TiposProcesso";
import { ProvedorSessao } from "./sessao/sessao";

// Tabela de rotas: "" é /novo/. Cada tela nova entra aqui com o seu endereço.
const ROTAS: Record<string, ComponentType> = {
  "": Inicio,
  "tipos-processo": TiposProcesso,
  fichas: Fichas,
  produtos: Produtos,
  "producao-produto": ProducaoProduto,
  "estoques-horario": EstoquesHorario,
  "parametros-dp": ParametrosDp,
  conplus: Conplus,
  "quadro-lotacao": QuadroLotacao,
  "reajuste-salarios": ReajusteSalariosTela,
  cargos: CargosTela,
  colaboradores: ColaboradoresTela,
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
