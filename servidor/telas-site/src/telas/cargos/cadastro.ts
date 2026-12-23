import { flushSync } from "react-dom";
import { nivelProfissional } from "@cicluz/shared/dp/cargos.ts";
import { criarLoja } from "../../site/loja.ts";
import { janela, type CargoDaLista, type PecasDosCargos } from "./site.ts";

// O andamento do cadastro do cargo (antes o editJob, em oito camadas, e o envio do #job-form no script do dist/index.html). Os campos não
// são controlados pelo React, porque o site também escreve neles (nome no formato do sistema, biblioteca de ícones, escolha em botões):
// daqui se preenchem ao abrir e se leem ao salvar. No estado fica só o que a tela desenha com eles.

const COR = "#7c3aed";
const DICA = "Salário e referência vêm de Atualização salarial. Valores antigos do arquivo são referências históricas.";
const CAMPOS = [
  ["job-name", "nome"],
  ["job-category", "categoria"],
  ["job-cbo", "cbo"],
  ["job-cbo-title", "titulo"],
  ["job-value", "valor"],
  ["job-year", "ano"],
  ["job-aliases", "sinonimos"],
  ["job-description", "descricao"],
] as const;

export type EstadoDoCadastro = { vez: number; nome: string; modo: string; icone: string; sigla: string; dica: string };
type Escolha = HTMLSelectElement & { cicluzChips?: { atualizar(valor: string): void } };

const campo = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const texto = (id: string) => campo(id).value.trim();

export function criarCadastro(p: PecasDosCargos, voltar: () => void) {
  const loja = criarLoja<EstadoDoCadastro>({ vez: 0, nome: "", modo: "icon", icone: "inherit", sigla: "", dica: DICA });
  /** O cargo aberto; null é cargo novo. */
  let chave: string | null = null;
  // O nome reduzido acompanha o nome até a pessoa escrever nele.
  let reduzidoDigitado = false;
  const reduzir = (nome: string) => p.formatar(nome).slice(0, 15).trimEnd();
  /** Até 3 caracteres, em maiúsculas. */
  const siglaDe = (t: string | undefined) => janela().CicluzIdentity!.compact(t).toLocaleUpperCase("pt-BR");

  return {
    loja,
    abrir(item: CargoDaLista | null) {
      const j = item?.j;
      chave = item?.key ?? null;
      for (const [id, dado] of CAMPOS) campo(id).value = j?.[dado] || "";
      campo("job-name").setCustomValidity("");
      campo("job-level").value = nivelProfissional(j?.nivel) || "";
      campo("job-short-name").value = reduzir(j?.nomeReduzido || j?.nome || "");
      reduzidoDigitado = !!j?.nomeReduzido;
      const icone = campo<HTMLSelectElement>("job-icon");
      icone.value = j?.icon || "inherit";
      const modo = campo<Escolha>("job-identity-mode");
      modo.value = j?.identityMode || "icon";
      modo.cicluzChips?.atualizar(modo.value);
      flushSync(() =>
        loja.mudar({
          vez: loja.ler().vez + 1,
          nome: campo("job-name").value,
          modo: modo.value,
          icone: icone.value,
          sigla: siglaDe(j?.sigla),
          dica: j?.vigencia
            ? "Salário vigente desde " +
              j.vigencia.split("-").reverse().join("/") +
              ". Alterações são feitas em Atualização salarial."
            : DICA,
        }),
      );
    },
    digitouNome(c: HTMLInputElement) {
      c.setCustomValidity("");
      if (!reduzidoDigitado) campo("job-short-name").value = reduzir(c.value);
      loja.mudar({ nome: c.value });
    },
    digitouReduzido() {
      reduzidoDigitado = true;
    },
    digitouSigla(c: HTMLInputElement) {
      c.value = siglaDe(c.value);
      loja.mudar({ sigla: c.value });
    },
    mudarModo: (modo: string) => loja.mudar({ modo }),
    mudarIcone: (icone: string) => loja.mudar({ icone }),
    formatarAoSair(c: HTMLInputElement) {
      c.value = p.formatar(c.value);
    },
    salvar() {
      const nome = p.formatar(texto("job-name"));
      if (!nome) return;
      if (p.nomeRepetidoAtivo(nome, chave)) {
        campo("job-name").setCustomValidity("Já existe um cargo ativo com esse nome.");
        campo("job-name").reportValidity();
        return;
      }
      try {
        p.gravar(
          {
            identityMode: campo("job-identity-mode").value,
            sigla: loja.ler().sigla,
            icon: campo("job-icon").value,
            color: COR,
            nome,
            nomeReduzido: reduzir(texto("job-short-name")),
            categoria: texto("job-category"),
            cbo: texto("job-cbo"),
            titulo: texto("job-cbo-title"),
            valor: texto("job-value"),
            ano: texto("job-year"),
            sinonimos: texto("job-aliases"),
            descricao: texto("job-description"),
            nivel: campo("job-level").value,
            origem: "local",
          },
          chave,
        );
        chave = null;
        voltar();
      } catch {
        alert("Não foi possível salvar neste navegador.");
      }
    },
  };
}
export type ControleDoCadastro = ReturnType<typeof criarCadastro>;
