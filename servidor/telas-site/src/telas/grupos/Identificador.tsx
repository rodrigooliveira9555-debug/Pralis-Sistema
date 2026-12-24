import { useLayoutEffect, useRef } from "react";
import { site } from "../../site/globais.ts";
import { opcoesDeIcone } from "./icones.ts";
import * as R from "./regras.ts";
import type { Controle } from "./tela.tsx";

// O quadro Identificador do cadastro dos Grupos (Rodrigo, 24/12/2026: "copiar o campo do jeito que está lá"): é a PEÇA ÚNICA do
// Identificador (dist/compras/identificador.js, U.identificador), a mesma do Modelo de Lançamento, sem a Cor (vale a da origem) e com o
// nome só mostrado (ele se digita em "Dados do grupo"). Os ícones são os do cadastro (o menu, a padaria, os de computador e os da
// biblioteca) e, nas Operadoras, as logomarcas; os Ícones novos achados na internet entram na biblioteca do sistema.

/** O que o salvar lê do Identificador; validar() cobra os 3 caracteres no modo letras. */
export type LeituraDaIdentidade = (() => { identityMode: string; sigla: string; color: string; icon: R.Icone }) & {
  validar?: () => boolean;
};

type Props = {
  ctl: Controle;
  item: R.No | null;
  pai: R.No | null;
  /** O nome como está no campo de Dados (a linha acompanha). */
  nome: string;
  registrar: (ler: LeituraDaIdentidade) => void;
};

type Peca = ReturnType<NonNullable<NonNullable<ReturnType<typeof site>["CicluzComprasUI"]>["identificador"]>>;

export function Identificador({ ctl, item, pai, nome, registrar }: Props) {
  const { chave, cfg, p, pintor } = ctl;
  const caixa = useRef<HTMLDivElement>(null);
  const peca = useRef<Peca | null>(null);
  const cor = R.itemColor(item, cfg.color);
  const rotuloNome = cfg.flat
    ? "Nome " + (chave === "tipos-venda" ? "do Tipo de Venda" : chave === "bandeiras" ? "da Bandeira" : "da Operadora")
    : pai
      ? "Nome do " + (chave === "computadores" ? "computador" : "subgrupo")
      : "Nome do grupo";

  useLayoutEffect(() => {
    const U = site().CicluzComprasUI;
    if (!U?.identificador || !caixa.current) return;
    const icones: { id: string | number; label: string; path?: string; html?: string }[] = opcoesDeIcone(chave).map(
      ({ id, label, path }) =>
        path
          ? { id: id as string | number, label: String(label || ""), path }
          : {
              id: id as string | number,
              label: String(label || "Padrão"),
              html: pintor.html({ icon: id, name: nome }),
            },
    );
    if (chave === "operadoras")
      for (const [rotulo, marca] of Object.entries(p.paymentOperatorPrefixes))
        icones.push({
          id: "operator:" + marca,
          label: p.formatFinancialName(rotulo),
          html: '<img class="payment-logo" alt="" src="' + p.paymentMarks[marca] + '">',
        });
    peca.current = U.identificador({
      icones,
      valor: {
        modo: item?.identityMode || "icon",
        icone: item?.icon ?? 0,
        letras: item?.sigla || "",
        cor,
      },
      comCor: false,
      nomeNaLinha: false,
      rotuloNome,
      compactar: (t) => R.compactText(t),
      gravar: true,
      aberto: !item,
      caixa: caixa.current,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    peca.current?.definirNome(nome, ctl.formatName(nome, pai));
  }, [nome, pai, ctl]);

  const ler = (() => {
    const v = peca.current!.ler();
    // Fora do modo letras guarda-se o que já se guardava: as letras do item (ou as do nome) e, no novo, nada.
    const sigla = v.modo === "text" ? v.letras : item ? item.sigla || item.name || "" : "";
    return { identityMode: v.modo, sigla: R.compactText(sigla), color: cor, icon: v.icone as R.Icone };
  }) as LeituraDaIdentidade;
  ler.validar = () => peca.current!.validar();
  registrar(ler);

  return <div ref={caixa} className="lancamento-blocos-colados" />;
}
