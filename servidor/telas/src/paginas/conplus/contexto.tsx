import type { Conplus } from "@cicluz/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { chamarApi } from "../../api/cliente";
import { empresasDoArquivo, type EmpresaArquivo, type Tabelas } from "./dados";

// O que as abas da área ConPlus dividem: o resumo das tabelas de códigos, as tabelas já carregadas e os contratos.
type Valor = {
  resumo: Conplus.ResumoTabelaCodigos[];
  tabelas: Tabelas;
  /** Carrega (uma vez) as tabelas pedidas que já foram importadas. */
  carregarTabelas: (lista: readonly Conplus.TabelaCodigos[]) => Promise<void>;
  aoImportarCodigos: (resposta: Conplus.CodigosResposta, tabela: Conplus.TabelaCodigos) => void;
  contratos: Conplus.ContratoConplus[];
  recarregarContratos: () => Promise<void>;
  empresas: EmpresaArquivo[];
};

const Contexto = createContext<Valor | null>(null);

export function useConplus(): Valor {
  const v = useContext(Contexto);
  if (!v) throw new Error("useConplus fora da área ConPlus");
  return v;
}

export function ProvedorConplus({ inicial, children }: { inicial: Conplus.CodigosResposta; children: ReactNode }) {
  const [resumo, setResumo] = useState(inicial.tabelas);
  const [tabelas, setTabelas] = useState<Tabelas>({});
  const [contratos, setContratos] = useState<Conplus.ContratoConplus[]>([]);
  const pedidas = useRef(new Set<Conplus.TabelaCodigos>());

  const carregarTabelas = useCallback(
    async (lista: readonly Conplus.TabelaCodigos[]) => {
      const importadas = new Set(resumo.map((r) => r.tabela));
      const faltam = lista.filter((t) => importadas.has(t) && !pedidas.current.has(t));
      faltam.forEach((t) => pedidas.current.add(t));
      const lidas = await Promise.all(
        faltam.map((t) => chamarApi<Conplus.ItensCodigosResposta>(`/conplus/codigos/${t}`).catch(() => null)),
      );
      const novas: Tabelas = {};
      lidas.forEach((r, i) => {
        const t = faltam[i];
        if (r && t) novas[t] = r.itens;
        else if (t) pedidas.current.delete(t);
      });
      if (Object.keys(novas).length) setTabelas((atual) => ({ ...atual, ...novas }));
    },
    [resumo],
  );

  const aoImportarCodigos = useCallback((resposta: Conplus.CodigosResposta, tabela: Conplus.TabelaCodigos) => {
    setResumo(resposta.tabelas);
    pedidas.current.delete(tabela);
    setTabelas((atual) => {
      const copia = { ...atual };
      delete copia[tabela];
      return copia;
    });
  }, []);

  const recarregarContratos = useCallback(async () => {
    setContratos(await chamarApi<Conplus.ContratoConplus[]>("/conplus/contratos"));
  }, []);

  useEffect(() => {
    void carregarTabelas(["empresas"]);
  }, [carregarTabelas]);
  useEffect(() => {
    recarregarContratos().catch(() => setContratos([]));
  }, [recarregarContratos]);

  const empresas = useMemo(() => empresasDoArquivo(tabelas.empresas), [tabelas.empresas]);
  const valor = useMemo<Valor>(
    () => ({ resumo, tabelas, carregarTabelas, aoImportarCodigos, contratos, recarregarContratos, empresas }),
    [resumo, tabelas, carregarTabelas, aoImportarCodigos, contratos, recarregarContratos, empresas],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
