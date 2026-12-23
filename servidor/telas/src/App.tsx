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
import { CatalogoPrecoBase } from "./paginas/CatalogoPrecoBase";
import { ContagemEstoque } from "./paginas/ContagemEstoque";
import { AgendaPedidos } from "./paginas/AgendaPedidos";
import { PedidoCompra } from "./paginas/PedidoCompra";
import { PedidosReceber } from "./paginas/PedidosReceber";
import { DadosServidor } from "./paginas/DadosServidor";
import { MinhaSenha, SenhaOutraPessoa } from "./paginas/Senhas";
import { PerfisComportamentais } from "./paginas/PerfisComportamentais";
import { HorariosEmpresa } from "./paginas/HorariosEmpresa";
import { Feriados } from "./paginas/Feriados";
// Compras/Empresa (migração para React, 22/12/2026)
import { Cotacao } from "./paginas/compras-empresa/Cotacao";
import { CadastroFornecedorPublico } from "./paginas/compras-empresa/CadastroFornecedorPublico";
import { FornecedoresDes, FornecedoresMer } from "./paginas/compras-empresa/Fornecedores";
import { PaginaFornecedor } from "./paginas/compras-empresa/PaginaFornecedor";
import { SalarioMinimo } from "./paginas/compras-empresa/SalarioMinimo";
import { DadosEmpresa } from "./paginas/compras-empresa/DadosEmpresa";
import { EstruturaEmpresa } from "./paginas/compras-empresa/EstruturaEmpresa";
import {
  ContratosClientes,
  ContratosFornecedoresDes,
  ContratosFornecedoresMer,
} from "./paginas/compras-empresa/PastaContratos";
// fim Compras/Empresa
import { LeituraIa } from "./paginas/LeituraIa";
import { CatalogoElementos } from "./paginas/CatalogoElementos";
import { EstoqueMercadorias } from "./paginas/EstoqueMercadorias";
import { Ingredientes } from "./paginas/Ingredientes";
import { Patrimonios } from "./paginas/Patrimonios";
import { AgendaProducao } from "./paginas/AgendaProducao";
import { PedidosProducao } from "./paginas/PedidosProducao";
import { Abastecimento } from "./paginas/Abastecimento";
import { RelatorioProducao } from "./paginas/RelatorioProducao";
import { MapaProducao } from "./paginas/MapaProducao";
import { UnidadesMedida } from "./paginas/UnidadesMedida";
import { ArquiteturaSoftware, PadraoCadastroCliente } from "./paginas/DocumentosDesenvolvimento";
import { ProcessoDesenvolvimento, QuadroTarefas } from "./paginas/quadro-tarefas/QuadroTarefas";
import { PecasDesignSystem } from "./paginas/PecasDesignSystem";
import { Agenda } from "./paginas/agenda/Agenda";
import { Configuracoes as ConfiguracoesAgenda } from "./paginas/agenda/Configuracoes";
import { ProvedorSessao } from "./sessao/sessao";
// Transferências/Lançamentos (migração para TypeScript, 22/12/2026): DES, MER e RET (e, depois, CNT).
import { Lancamentos } from "./paginas/lancamentos/Lancamentos";
import { Transferencias } from "./paginas/transferencias/Transferencias";
import { GruposContas } from "./paginas/contas/GruposContas";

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
  "catalogo-preco-base": CatalogoPrecoBase,
  "contagem-estoque": ContagemEstoque,
  "agenda-pedidos": AgendaPedidos,
  "pedido-compra": PedidoCompra,
  "pedidos-receber": PedidosReceber,
  "dados-servidor": DadosServidor,
  "minha-senha": MinhaSenha,
  "senha-outra-pessoa": SenhaOutraPessoa,
  "perfis-comportamentais": PerfisComportamentais,
  "horarios-empresa": HorariosEmpresa,
  feriados: Feriados,
  "leitura-ia": LeituraIa,
  "catalogo-elementos": CatalogoElementos,
  "estoque-mercadorias": EstoqueMercadorias,
  ingredientes: Ingredientes,
  patrimonios: Patrimonios,
  "agenda-producao": AgendaProducao,
  "pedidos-producao": PedidosProducao,
  abastecimento: Abastecimento,
  "relatorio-producao": RelatorioProducao,
  "mapa-producao": MapaProducao,
  "unidades-medida": UnidadesMedida,
  "arquitetura-software": ArquiteturaSoftware,
  "padrao-cadastro-cliente": PadraoCadastroCliente,
  "quadro-tarefas": QuadroTarefas,
  "processo-desenvolvimento": ProcessoDesenvolvimento,
  "pecas-design-system": PecasDesignSystem,
  agenda: Agenda,
  "agenda-configuracoes": ConfiguracoesAgenda,
  // Transferências/Lançamentos: DES - Despesas, MER - Mercadorias e RET - Retiradas (?categoria=despesas|mercadorias|retiradas).
  lancamentos: Lancamentos,
  transferencias: Transferencias,
  "grupos-contas": GruposContas,
  // Compras/Empresa (migração para React, 22/12/2026)
  "salario-minimo": SalarioMinimo,
  "dados-empresa": DadosEmpresa,
  "estrutura-empresa": EstruturaEmpresa,
  "contratos-fornecedores-des": ContratosFornecedoresDes,
  "contratos-fornecedores-mer": ContratosFornecedoresMer,
  "contratos-clientes": ContratosClientes,
  cotacao: Cotacao,
  fornecedores: FornecedoresMer,
  "fornecedores-servico": FornecedoresDes,
  // fim Compras/Empresa
};

/** Páginas abertas por link, SEM login (a autorização é o token do link): não passam pela sessão. Nada mais entra aqui. */
const ROTAS_PUBLICAS: Record<string, ComponentType> = {
  // Compras/Empresa: a página do fornecedor na cotação (P-104).
  "cotacao-fornecedor": PaginaFornecedor,
  // Compras/Empresa: o cadastro que o próprio fornecedor preenche (P-29).
  "cadastro-fornecedor": CadastroFornecedorPublico,
};

export function App() {
  const [rota, setRota] = useState(() => rotaDoCaminho(window.location.pathname));

  useEffect(() => {
    const aoNavegar = () => setRota(rotaDoCaminho(window.location.pathname));
    window.addEventListener("popstate", aoNavegar);
    return () => window.removeEventListener("popstate", aoNavegar);
  }, []);

  const Publica = ROTAS_PUBLICAS[rota];
  if (Publica) return <Publica />;
  const Pagina = ROTAS[rota] ?? NaoEncontrada;
  return (
    <ProvedorSessao>
      <Pagina />
    </ProvedorSessao>
  );
}
