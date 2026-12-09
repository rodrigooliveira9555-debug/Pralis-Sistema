// As unidades da empresa (Configurações › Empresa), do documento do Compras: a lista "empresas"; sem lista mas com a empresa cadastrada,
// a matriz ("emp-matriz"), como o site e o servidor (idsDasUnidades) fazem. Fonte única das telas novas.
export type Unidade = { id: string; nome: string; vinculo: string };

export function unidadesDoCompras(compras: unknown): Unidade[] {
  const c = compras as {
    empresas?: unknown;
    empresa?: { nomeFantasia?: string; razaoSocial?: string; cnpj?: string };
  } | null;
  if (Array.isArray(c?.empresas))
    return (c.empresas as { id?: unknown; nomeFantasia?: string; razaoSocial?: string; vinculo?: string }[])
      .filter((e) => e.id != null && e.id !== "")
      .map((e) => ({ id: String(e.id), nome: e.nomeFantasia || e.razaoSocial || "Empresa", vinculo: e.vinculo ?? "" }));
  return c?.empresa
    ? [{ id: "emp-matriz", nome: c.empresa.nomeFantasia || c.empresa.razaoSocial || "Matriz", vinculo: "matriz" }]
    : [];
}
