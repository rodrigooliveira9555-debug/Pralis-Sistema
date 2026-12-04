import { Conplus } from "@cicluz/shared";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Campo } from "../../componentes/Campos";
import { JanelaPessoa, QuadroProntidao } from "./AdmissaoCadastro";
import {
  conferirAdmissao,
  formularioDasLinhas,
  formularioDoModelo,
  formularioVazio,
  mudarValor,
  nomeDoArquivoAdmissao,
  TABELAS_DA_ADMISSAO,
  valorFixo,
  type Formulario,
} from "./admissao";
import { Conferencia, Previa } from "./Conferencia";
import { useConplus } from "./contexto";
import {
  agenciaCom,
  baixarTxt,
  carimbo,
  conferirCom,
  opcoesDaTabela,
  pessoasDoAparelho,
  type PessoaAparelho,
} from "./dados";
import { RegistroBloco } from "./RegistroBloco";

// Aba Admissão: uma pessoa por arquivo (A e B obrigatórios; C só com dado; uma linha D por dependente). Conferência ao vivo
// e download do .txt em Windows-1252. O formulário não é guardado. Na homologação, só dados fictícios; numa empresa real, a
// pessoa pode vir do Cadastro completo deste aparelho (só leitura), com o quadro do que falta.

type Pronto = { nome: string; pendencias: Conplus.Pendencia[] } | null;

export function AbaAdmissao({
  linhasLidas,
  aoUsarLinhas,
}: {
  linhasLidas: Conplus.LinhaLida[] | null;
  aoUsarLinhas: () => void;
}) {
  const { empresas, tabelas, carregarTabelas, contratos } = useConplus();
  const [form, setForm] = useState<Formulario>(() =>
    linhasLidas ? formularioDasLinhas(linhasLidas) : formularioVazio(),
  );
  const [cnpj, setCnpj] = useState(Conplus.CNPJ_HOMOLOGACAO);
  const [pronto, setPronto] = useState<Pronto>(null);
  const [escolhendo, setEscolhendo] = useState<PessoaAparelho[] | null>(null);
  const [aviso, setAviso] = useState("");
  // Marco, 04/12/2026: com o formulário vazio nada fica vermelho. O problema de um campo aparece depois que a pessoa
  // passou por ele, ou de uma vez quando o formulário veio pronto (modelo, cadastro, arquivo lido) ou ao tentar baixar.
  const [mostrarTudo, setMostrarTudo] = useState(Boolean(linhasLidas));
  const [vistos, setVistos] = useState<ReadonlySet<string>>(() => new Set());
  const [pedidoParaAbrir, setPedidoParaAbrir] = useState(0);

  useEffect(() => {
    if (linhasLidas) aoUsarLinhas();
  }, [linhasLidas, aoUsarLinhas]);
  useEffect(() => {
    void carregarTabelas(TABELAS_DA_ADMISSAO);
  }, [carregarTabelas]);

  const empresa = empresas.find((e) => e.cnpj === cnpj) ?? empresas[0];
  const adiado = useDeferredValue(form);
  const resultado = useMemo(() => {
    if (!empresa) return null;
    const cpfs = new Set(contratos.filter((x) => !x.dataDemissao).map((x) => x.cpf.replace(/\D/g, "")));
    return conferirAdmissao(adiado, empresa, {
      conferir: conferirCom(tabelas, empresa.cnpj),
      agenciaDoBanco: agenciaCom(tabelas),
      cpfComContrato: (cpf) => cpfs.has(cpf),
    });
  }, [adiado, empresa, tabelas, contratos]);

  const raiz = useRef<HTMLDivElement>(null);
  const mudar = useCallback((chave: string, n: number, v: string) => setForm((f) => mudarValor(f, chave, n, v)), []);
  const sair = useCallback(
    (chave: string, n: number) =>
      setVistos((s) => {
        const k = chave + ":" + n;
        return s.has(k) ? s : new Set(s).add(k);
      }),
    [],
  );

  function recomecar(novo: Formulario, mostrar: boolean) {
    setForm(novo);
    setMostrarTudo(mostrar);
    setVistos(new Set());
  }

  function irPara(bloco: string, coluna: number) {
    // Procura dentro da própria aba: a área mora numa sombra (Shadow DOM) dentro da moldura do S2.
    const det = raiz.current?.querySelector<HTMLDetailsElement>(`details[data-bloco="${bloco}"]`);
    if (!det) return;
    det.open = true;
    const campo = det.querySelector<HTMLElement>(`[data-coluna="${coluna}"] :is(input, select)`);
    const suave = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    campo?.scrollIntoView({ block: "center", behavior: suave ? "smooth" : "auto" });
    campo?.focus({ preventScroll: true });
  }

  function trocarEmpresa(novo: string) {
    const alvo = empresas.find((e) => e.cnpj === novo);
    if (pronto && alvo?.homologacao) {
      setAviso("Dados reais não vão para a homologação. Limpe o formulário antes.");
      return;
    }
    setAviso("");
    setCnpj(novo);
  }

  function doCadastro() {
    if (!empresa || empresa.homologacao) {
      setAviso('Escolha a empresa real em "Empresa do arquivo": dados reais não vão para a homologação da ConPlus.');
      return;
    }
    setAviso("");
    setEscolhendo(pessoasDoAparelho());
  }

  function preencher(p: PessoaAparelho) {
    if (!empresa) return;
    const r = Conplus.montarDaPessoa(p, empresa.cnpj.replace(/\D/g, ""), tabelas);
    recomecar({ a: r.a, b: r.b, c: r.c, d: r.d }, true);
    setPronto({ nome: p.name ?? "", pendencias: r.pendencias });
    setEscolhendo(null);
    setAviso(`${r.pendencias.length} pendência(s): veja "O que falta".`);
  }

  function baixar() {
    if (!resultado || !empresa) return;
    if (resultado.conferencia.erros.length) {
      // Mostra tudo, abre a lista e leva ao primeiro campo com pendência.
      setAviso("");
      setMostrarTudo(true);
      setPedidoParaAbrir((x) => x + 1);
      const primeiro = resultado.conferencia.erros.find((a) => a.coluna && resultado.blocoDaLinha[a.linha - 1]);
      const bloco = primeiro && resultado.blocoDaLinha[primeiro.linha - 1];
      if (primeiro && bloco) irPara(bloco, primeiro.coluna);
      return;
    }
    const problema = baixarTxt(nomeDoArquivoAdmissao(empresa, carimbo()), resultado.texto);
    setAviso(
      problema || "Arquivo baixado em Windows-1252. Mande para a analista da ConPlus por e-mail depois de conferir.",
    );
  }

  if (!empresa) return null;
  const fixos = (c: Conplus.Coluna) => valorFixo(c, empresa, form);
  const opcoes = (c: Conplus.Coluna) => opcoesDaTabela(tabelas, c.tabela, empresa.cnpj);
  const vazio = new Map<number, string>();
  const todosDe = (bloco: string) => resultado?.problemas.get(bloco) ?? vazio;
  const problemasDe = (bloco: string) =>
    mostrarTudo ? todosDe(bloco) : new Map([...todosDe(bloco)].filter(([n]) => vistos.has(bloco + ":" + n)));
  const temDado = (v: Conplus.Valores) => Object.values(v).some((x) => String(x ?? "").trim() !== "");
  const semDados = !mostrarTudo && !vistos.size && !form.d.length && ![form.a, form.b, form.c].some(temDado);

  return (
    <div className="bloco" ref={raiz}>
      <p className="texto-suave">
        Uma pessoa por arquivo. A e B são obrigatórios; C só vai se tiver algum dado e cada dependente vira uma linha D.
        O formulário não é guardado.
      </p>
      <Campo rotulo="Empresa do arquivo" dica="As empresas reais vêm da tabela Empresas da ConPlus (aba Códigos).">
        {(p) => (
          <select {...p} value={empresa.cnpj} onChange={(e) => trocarEmpresa(e.target.value)}>
            {empresas.map((e) => (
              <option key={e.cnpj} value={e.cnpj}>
                {e.homologacao ? e.nome : `${e.nome} · código ${e.codigo}`}
              </option>
            ))}
          </select>
        )}
      </Campo>
      <div className="botoes conplus-acoes">
        <button type="button" className="botao" onClick={doCadastro}>
          Preencher a partir do cadastro
        </button>
        <button
          type="button"
          className="botao"
          onClick={() => {
            setCnpj(Conplus.CNPJ_HOMOLOGACAO);
            setPronto(null);
            recomecar(formularioDoModelo(), true);
            setAviso("");
          }}
        >
          Preencher com o modelo da ConPlus
        </button>
        <button
          type="button"
          className="botao"
          onClick={() => {
            recomecar(formularioVazio(), false);
            setPronto(null);
            setAviso("");
          }}
        >
          Limpar
        </button>
        <button type="button" className="botao botao-cheio" disabled={!resultado} onClick={baixar}>
          Baixar .txt
        </button>
      </div>
      {aviso ? (
        <p className="aviso aviso-alerta" role="status">
          {aviso}
        </p>
      ) : null}
      {pronto ? <QuadroProntidao nome={pronto.nome} pendencias={pronto.pendencias} irPara={irPara} /> : null}

      <div className="conplus-formulario">
        {(["A", "B", "C"] as const).map((r) => (
          <RegistroBloco
            key={r}
            registro={r}
            chave={r}
            valores={form[r === "A" ? "a" : r === "B" ? "b" : "c"]}
            fixos={fixos}
            opcoes={opcoes}
            problemas={problemasDe(r)}
            pendentes={todosDe(r).size}
            aberto={r === "A"}
            aoMudar={(n, v) => mudar(r, n, v)}
            aoSair={(n) => sair(r, n)}
          />
        ))}
        {form.d.map((dep, i) => (
          <RegistroBloco
            key={"D" + i}
            registro="D"
            chave={"D" + i}
            titulo={"Dependente " + (i + 1)}
            valores={dep}
            fixos={fixos}
            opcoes={opcoes}
            problemas={problemasDe("D" + i)}
            pendentes={todosDe("D" + i).size}
            aoMudar={(n, v) => mudar("D" + i, n, v)}
            aoSair={(n) => sair("D" + i, n)}
          >
            <button
              type="button"
              className="botao botao-perigo"
              onClick={() => setForm((f) => ({ ...f, d: f.d.filter((_, j) => j !== i) }))}
            >
              Remover dependente {i + 1}
            </button>
          </RegistroBloco>
        ))}
        <button
          type="button"
          className="botao"
          onClick={() => setForm((f) => ({ ...f, d: [...f.d, { 5: String(f.d.length + 1) }] }))}
        >
          + Adicionar dependente
        </button>
      </div>

      {resultado ? (
        <section aria-labelledby="conplus-adm-arquivo">
          <h2 id="conplus-adm-arquivo" className="secao-titulo">
            Conferência e arquivo
          </h2>
          <Conferencia
            conferencia={resultado.conferencia}
            igualAoModelo={resultado.igualAoModelo}
            semDados={semDados}
            pedidoParaAbrir={pedidoParaAbrir}
            aoEscolher={(a) => {
              const bloco = resultado.blocoDaLinha[a.linha - 1];
              if (bloco) irPara(bloco, a.coluna);
            }}
          />
          <Previa linhas={resultado.linhas} />
        </section>
      ) : null}

      {escolhendo ? (
        <JanelaPessoa pessoas={escolhendo} aoEscolher={preencher} aoFechar={() => setEscolhendo(null)} />
      ) : null}
    </div>
  );
}
