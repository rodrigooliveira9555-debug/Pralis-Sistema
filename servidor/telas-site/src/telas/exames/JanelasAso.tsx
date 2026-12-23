import { useRef, useState } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { CampoData, Rotulo, useCampoData } from "../../componentes/Campos.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { valorInicial } from "../../componentes/JanelaDoSite.tsx";
import { dataBR, hoje } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import type { ControleExames } from "./controle.ts";
import * as R from "./regras.ts";
import type { ExameGravado } from "./tipos.ts";

/** Receber ASO: a foto e o que consta no documento; com a conferência marcada, já conclui o exame. */
export function ReceberAso({ ctl, x }: { ctl: ControleExames; x: ExameGravado }) {
  const antes = x.aso;
  const [aoAbrir] = useState(hoje);
  const emissao = useCampoData(antes?.issuedAt),
    recebimento = useCampoData(antes?.receivedAt || aoAbrir),
    proximo = useCampoData(antes?.nextPeriodicAt);
  const origem = useRef<HTMLSelectElement>(null),
    aptidao = useRef<HTMLSelectElement>(null),
    arquivo = useRef<HTMLInputElement>(null),
    medico = useRef<HTMLInputElement>(null),
    crm = useRef<HTMLInputElement>(null),
    conferi = useRef<HTMLInputElement>(null);
  return (
    <Janela
      titulo={"Receber ASO — " + x.personName + " · " + R.tipoBonito(x.type)}
      porExtenso
      rotuloSalvar="Salvar ASO"
      salvar={() =>
        ctl.receberAso(x, {
          origin: origem.current!.value,
          arquivo: arquivo.current!.files?.[0],
          issuedAt: emissao.iso(),
          receivedAt: recebimento.iso(),
          doctor: medico.current!.value.trim(),
          crm: crm.current!.value.trim(),
          aptidao: aptidao.current!.value,
          nextPeriodicAt: proximo.iso(),
          conferido: conferi.current!.checked,
        })
      }
      aoFechar={ctl.fecharJanela}
      depois={ctl.repintar}
    >
      <p className="profiles-note">
        Lançamento manual do ASO recebido. Anexar a imagem não torna o colaborador apto: o resultado é o que consta no
        ASO assinado pelo médico e só vale depois da sua conferência.
      </p>
      <Rotulo nome="Como o ASO chegou *">
        <select ref={origem} defaultValue={antes?.origin || "Físico"} aria-label="Como o ASO chegou">
          <option value="Físico">Recebimento físico</option>
          <option value="WhatsApp">WhatsApp da empresa</option>
        </select>
      </Rotulo>
      <Rotulo nome="Foto ou arquivo do ASO *">
        <input
          ref={arquivo}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          aria-label="Foto ou arquivo do ASO *"
        />
      </Rotulo>
      <CampoData nome="Data de emissão do ASO *" campo={emissao} />
      <CampoData nome="Data de recebimento *" campo={recebimento} />
      <Rotulo nome="Médico emissor">
        <input ref={juntar(medico, antes?.doctor)} aria-label="Médico emissor" maxLength={80} />
      </Rotulo>
      <Rotulo nome="CRM do médico">
        <input ref={juntar(crm, antes?.crm)} aria-label="CRM do médico" maxLength={20} data-texto-livre="1" />
      </Rotulo>
      <Rotulo nome="Resultado de aptidão que consta no ASO *">
        <select ref={aptidao} defaultValue={antes?.aptidao || ""} aria-label="Resultado de aptidão que consta no ASO">
          <option value="">Selecione</option>
          <option value="APTO">APTO</option>
          <option value="NÃO APTO">NÃO APTO</option>
        </select>
      </Rotulo>
      <CampoData nome="Próximo exame periódico previsto (conforme o PCMSO)" campo={proximo} />
      <label className="jornada-check">
        <input ref={conferi} type="checkbox" />
        <span>
          Conferi o ASO: o resultado acima é o que consta no documento. (Sem conferir, o ASO fica aguardando
          conferência.)
        </span>
      </label>
      {antes?.file ? (
        <p className="profiles-note">
          {"Já há um arquivo anexado (" + antes.file.name + "). Anexe outro só se for substituir."}
        </p>
      ) : null}
    </Janela>
  );
}

/** A ref do campo com o valor inicial (campo não controlado: o site mexe nele). */
const juntar =
  (ref: { current: HTMLInputElement | null }, valor: string | undefined) => (n: HTMLInputElement | null) => {
    ref.current = n;
    valorInicial(valor || "")(n);
  };

/** Conferir ASO: quem confere abre o arquivo e confirma o resultado lançado. */
export function ConferirAso({ ctl, x }: { ctl: ControleExames; x: ExameGravado }) {
  const conferi = useRef<HTMLInputElement>(null);
  const a = x.aso;
  if (!a) return null;
  return (
    <Janela
      titulo={"Conferir ASO — " + x.personName}
      porExtenso
      rotuloSalvar="Concluir conferência"
      salvar={() => ctl.conferirAso(x, conferi.current!.checked)}
      aoFechar={ctl.fecharJanela}
      depois={ctl.repintar}
    >
      <p className="profiles-note">
        {"ASO recebido " +
          (a.origin === "WhatsApp" ? "por WhatsApp" : "fisicamente") +
          " em " +
          dataBR(a.receivedAt) +
          ", emitido em " +
          dataBR(a.issuedAt) +
          (a.doctor ? " por " + a.doctor + (a.crm ? " (CRM " + a.crm + ")" : "") : "") +
          ". Resultado lançado: " +
          a.aptidao +
          "."}
      </p>
      <Botao secundario onClick={() => site().CicluzGP?.viewFile("ASO — " + x.personName, a.file)}>
        Ver arquivo do ASO
      </Botao>
      <label className="jornada-check">
        <input ref={conferi} type="checkbox" />
        <span>{"Conferi o documento: o resultado " + a.aptidao + " é o que consta no ASO assinado pelo médico."}</span>
      </label>
    </Janela>
  );
}
