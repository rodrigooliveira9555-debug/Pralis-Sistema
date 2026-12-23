import { cpfValido } from "@cicluz/shared/cpf-cnpj.ts";

// O que o Cadastro Simples confere antes de gravar (o servidor confere de novo: servidor/shared/src/dp/colaboradores.ts).

export type CamposDoSimples = {
  nome: string;
  /** Só os números. */
  cpf: string;
  whatsapp: string;
  email: string;
  /** AAAA-MM-DD; vazia quando a data digitada não existe. */
  nascimento: string;
  turno: string;
};

/** DDD sem zero e celular (9 + 8 números) ou fixo (começa de 2 a 5), como a máscara do site confere. */
const TELEFONE = /^[1-9]{2}(9\d{8}|[2-5]\d{7})$/;

/** Tudo o que falta ou está errado, na ordem da tela. repetido: só é perguntado com um CPF certo. */
export function conferirSimples(
  c: CamposDoSimples & { dataDigitada: boolean },
  hoje: string,
  repetido: () => boolean,
): string[] {
  const erros: string[] = [];
  if (!c.nome) erros.push("Informe o nome completo.");
  if (!cpfValido(c.cpf)) erros.push(c.cpf ? "CPF inválido." : "Informe o CPF.");
  else if (repetido()) erros.push("CPF já cadastrado: abra o registro existente em vez de criar outro.");
  if (!c.whatsapp) erros.push("Informe o WhatsApp.");
  else if (!TELEFONE.test(c.whatsapp))
    erros.push("WhatsApp inválido. Use DDD + número, ex.: (32) 99999-9999.");
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email)) erros.push("E-mail em formato inválido.");
  if (!c.dataDigitada) erros.push("Informe a data de nascimento.");
  else if (!c.nascimento) erros.push("Data de nascimento inválida (DD/MM/AAAA).");
  else if (c.nascimento > hoje) erros.push("A data de nascimento não pode ser futura.");
  if (!c.turno) erros.push("Selecione o turno.");
  return erros;
}
