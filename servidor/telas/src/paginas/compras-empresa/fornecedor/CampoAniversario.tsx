import { Clientes, Fornecedores as F } from "@cicluz/shared";
import { useState } from "react";
import { Campo } from "../../../componentes/Campos";

// Data de aniversário: dia e mês, sem ano, num campo só DD/MM (pedido do Rodrigo, 17/11/2026). Guarda "MM-DD"; pela metade, guarda o que foi
// digitado para a conferência recusar (não vira vazio em silêncio). O dado antigo continua legível.
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export function CampoAniversario(p: { rotulo: string; valor: string; aoMudar: (v: string) => void }) {
  const { dia, mes } = F.aniversarioPartes(p.valor);
  const [texto, setTexto] = useState(dia && mes ? dia + "/" + mes : "");
  const erro = Clientes.aniversarioRuim(p.valor);
  return (
    <Campo
      rotulo={p.rotulo}
      aviso={erro || undefined}
      dica={!erro && dia && mes ? Number(dia) + " de " + MESES[Number(mes) - 1] : undefined}
    >
      {(a) => (
        <input
          {...a}
          inputMode="numeric"
          autoComplete="off"
          placeholder="DD/MM"
          maxLength={5}
          value={texto}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, "").slice(0, 4);
            setTexto(d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d);
            p.aoMudar(d.length === 4 ? d.slice(2) + "-" + d.slice(0, 2) : d);
          }}
        />
      )}
    </Campo>
  );
}
