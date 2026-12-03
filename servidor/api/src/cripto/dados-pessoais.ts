import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

// Dado pessoal criptografado campo a campo (D-02): CPF, telefone, e-mail, dados bancários e salário ficam no banco
// ilegíveis. A chave mestra vem do Coolify (DADOS_PESSOAIS_CHAVE), nunca do repositório nem do banco.
//
// - Cifra: AES-256-GCM, IV aleatório de 12 bytes por valor, e o "contexto" (ex.: "colaboradores.cpf") como dado
//   autenticado: um valor copiado para outra coluna não abre.
// - Busca: HMAC-SHA256 do valor normalizado (ex.: CPF só com dígitos). O banco guarda o hash ao lado da cifra e
//   procura por igualdade, sem nunca ver o CPF.
// - As duas subchaves saem da mestra por HKDF: a de busca não abre nada, e a de cifra não gera hash.
// - Formato gravado: "v1:<idChave>:<iv>:<tag>:<cifra>" (base64url). O id da chave deixa trocar a chave no futuro
//   sem perder o que já está gravado.

const VERSAO = "v1";
const BYTES_CHAVE = 32;
const BYTES_IV = 12;
const BYTES_TAG = 16;
const ID_CHAVE = /^[a-z0-9]{1,16}$/;

export type ChavesDadosPessoais = {
  readonly id: string;
  readonly cifra: Buffer;
  readonly busca: Buffer;
};

export class ErroCifra extends Error {}

// Lê a chave mestra do jeito que ela é gerada (`openssl rand -base64 32`): 44 caracteres em base64 padrão.
export function lerChaveMestra(texto: string): Buffer {
  const limpo = texto.trim();
  if (!/^[A-Za-z0-9+/]{43}=$/.test(limpo)) {
    throw new ErroCifra("A chave de dados pessoais precisa ter 32 bytes em base64 (gere com: openssl rand -base64 32)");
  }
  const chave = Buffer.from(limpo, "base64");
  if (chave.length !== BYTES_CHAVE) throw new ErroCifra("A chave de dados pessoais precisa ter 32 bytes");
  return chave;
}

export function derivarChaves(mestra: Buffer, id = "k1"): ChavesDadosPessoais {
  if (mestra.length !== BYTES_CHAVE) throw new ErroCifra("A chave de dados pessoais precisa ter 32 bytes");
  if (!ID_CHAVE.test(id)) throw new ErroCifra("Id de chave inválido");
  const sub = (uso: string) => Buffer.from(hkdfSync("sha256", mestra, Buffer.alloc(0), `cicluz:dados-pessoais:${uso}:v1`, BYTES_CHAVE));
  return { id, cifra: sub("cifra"), busca: sub("busca") };
}

function conferirContexto(contexto: string) {
  if (!contexto.trim()) throw new ErroCifra("Informe o contexto do campo (ex.: colaboradores.cpf)");
}

export function cifrar(chaves: ChavesDadosPessoais, texto: string, contexto: string): string {
  conferirContexto(contexto);
  const iv = randomBytes(BYTES_IV);
  const cifrador = createCipheriv("aes-256-gcm", chaves.cifra, iv, { authTagLength: BYTES_TAG });
  cifrador.setAAD(Buffer.from(contexto, "utf8"));
  const corpo = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final()]);
  const tag = cifrador.getAuthTag();
  return [VERSAO, chaves.id, iv.toString("base64url"), tag.toString("base64url"), corpo.toString("base64url")].join(":");
}

// Aceita as chaves em uso e as antigas (troca de chave): escolhe pelo id gravado no próprio valor.
export function decifrar(chaveiro: ChavesDadosPessoais | readonly ChavesDadosPessoais[], gravado: string, contexto: string): string {
  conferirContexto(contexto);
  const partes = gravado.split(":");
  if (partes.length !== 5 || partes[0] !== VERSAO) throw new ErroCifra("Valor cifrado em formato desconhecido");
  const [, id, ivTexto, tagTexto, corpoTexto] = partes as [string, string, string, string, string];
  const chaves = (Array.isArray(chaveiro) ? chaveiro : [chaveiro]).find((c) => c.id === id);
  if (!chaves) throw new ErroCifra(`Chave "${id}" não está configurada`);
  const iv = Buffer.from(ivTexto, "base64url");
  const tag = Buffer.from(tagTexto, "base64url");
  if (iv.length !== BYTES_IV || tag.length !== BYTES_TAG) throw new ErroCifra("Valor cifrado em formato desconhecido");
  try {
    const decifrador = createDecipheriv("aes-256-gcm", chaves.cifra, iv, { authTagLength: BYTES_TAG });
    decifrador.setAAD(Buffer.from(contexto, "utf8"));
    decifrador.setAuthTag(tag);
    return Buffer.concat([decifrador.update(Buffer.from(corpoTexto, "base64url")), decifrador.final()]).toString("utf8");
  } catch {
    // Não diz se foi chave, contexto ou adulteração: para quem tenta, as três falhas são iguais.
    throw new ErroCifra("Não foi possível abrir o valor cifrado");
  }
}

export type TipoBusca = "cpf" | "email" | "telefone";

// A mesma pessoa digitada de jeitos diferentes ("123.456.789-09" e "12345678909") precisa dar o mesmo hash.
export function normalizarParaBusca(tipo: TipoBusca, valor: string): string {
  if (tipo === "email") {
    const email = valor.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) throw new ErroCifra("E-mail inválido para busca");
    return email;
  }
  const digitos = valor.replace(/\D/g, "");
  if (tipo === "cpf" && digitos.length !== 11) throw new ErroCifra("CPF precisa ter 11 dígitos");
  if (tipo === "telefone" && (digitos.length < 10 || digitos.length > 13)) throw new ErroCifra("Telefone inválido para busca");
  return digitos;
}

// O tipo entra no HMAC: o mesmo número como CPF e como telefone não dá o mesmo hash.
export function hashBusca(chaves: ChavesDadosPessoais, tipo: TipoBusca, valor: string): string {
  return createHmac("sha256", chaves.busca)
    .update(`${tipo}\u0000${normalizarParaBusca(tipo, valor)}`)
    .digest("hex");
}

export function mesmoHash(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
