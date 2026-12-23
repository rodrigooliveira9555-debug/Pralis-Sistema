// Dados da Empresa — porta do site para /api/empresas. Era dist/acessos/empresa-api.js; migração para TypeScript, 23/12/2026. Os dados
// pessoais de quem assina pela empresa ficam cifrados no servidor (migration 0100); o documento guarda de cada assinante só id, cargo e nome.
// A etapa Contrato do cadastro de cliente e a Produção pedem a lista por CicluzEmpresa.todas() (empresa.ts), que usa a daqui quando ela já
// chegou: os assinantes vêm completos para quem pode ver os dados pessoais e só com o nome para os outros.
// Só é pedida quando um contrato precisa dela: abrir o site não traz CPF de ninguém para o aparelho. Depois disso, é lida de novo quando a
// aba volta a ficar visível. Se a leitura falhar, erro() diz por quê: o contrato avisa em vez de sair com o CPF em branco. ocultos() = quem
// está logado não pode ver os dados pessoais dos assinantes.
import { site } from "./site.ts";

type Empresas = Record<string, unknown>[];
type Resposta = {
  title?: string;
  data?: { empresas?: Empresas; podeVerDadosPessoais?: boolean; semChave?: boolean };
} | null;

let lista: Empresas | null = null; // as empresas de /api/empresas, ou null antes da primeira resposta (ou sem acesso)
let pedindo: Promise<Empresas | null> | null = null;
let pedida = false;
let falha = "";
let ocultos = false;
export const empresasDoServidor = () => lista;

async function buscar() {
  try {
    const r = await fetch("/api/empresas", { credentials: "same-origin" });
    const corpo: Resposta = await r.json().catch(() => null);
    if (!r.ok) {
      falha = r.status === 503 && corpo?.title ? corpo.title : "";
      return lista;
    }
    const d = corpo?.data;
    if (d && Array.isArray(d.empresas)) lista = d.empresas;
    ocultos = Boolean(d) && d?.podeVerDadosPessoais === false;
    falha = d?.semChave
      ? "O servidor está sem a chave dos dados pessoais: os dados de quem assina pela empresa não aparecem. Avise o administrador."
      : "";
  } catch {
    /* sem conexão: fica a lista que havia (ou a do documento) */
  }
  return lista;
}
async function atualizar() {
  if (pedindo) return pedindo;
  pedindo = buscar();
  try {
    return await pedindo;
  } finally {
    pedindo = null;
  }
}
function preparar() {
  if (pedida) return pedindo || Promise.resolve(lista);
  pedida = true;
  return atualizar();
}

export function ligarEmpresaServidor() {
  document.addEventListener("visibilitychange", () => {
    if (pedida && document.visibilityState === "visible") void atualizar();
  });
  site()["CicluzEmpresaServidor"] = {
    atualizar,
    preparar,
    todas: empresasDoServidor,
    erro: () => falha,
    ocultos: () => ocultos,
  };
}
