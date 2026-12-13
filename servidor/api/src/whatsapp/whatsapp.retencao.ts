import { Whatsapp as W } from "@cicluz/shared";
import * as repo from "./whatsapp.repository.ts";

// Retenção LGPD das mensagens do WhatsApp (P-88, 11/12/2026). O texto (enviado ou recebido; o recebido pode ter dado de saúde) vale
// W.DIAS_TEXTO_WHATSAPP dias: depois disso vira vazio. Ficam a hora (que sustenta o aviso de ausência), os 4 últimos dígitos, o hash do
// número e os vínculos com a ocorrência e o convite. Roda na subida da API e uma vez por dia; não segura a subida nem o desligamento.

const DIA_MS = 24 * 60 * 60 * 1000;

export const limiteDoTexto = (agora: Date) => new Date(agora.getTime() - W.DIAS_TEXTO_WHATSAPP * DIA_MS);

export async function aplicarRetencao(agora = new Date()) {
  return repo.apagarTextosAntes(limiteDoTexto(agora));
}

export function iniciarRetencao(avisar: (mensagem: string) => void, falhou: (erro: unknown) => void) {
  const rodar = () =>
    void aplicarRetencao()
      .then((n) => {
        if (n) avisar(`[whatsapp] retenção: texto apagado de ${n} mensagem(ns) com mais de ${W.DIAS_TEXTO_WHATSAPP} dias`);
      })
      .catch(falhou);
  rodar();
  setInterval(rodar, DIA_MS).unref();
}
