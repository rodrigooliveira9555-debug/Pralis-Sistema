import { describe, expect, it } from "vitest";
import { Clientes } from "@cicluz/shared";
import { LOTE_TRANSFERENCIA_CLIENTES } from "./servidor.ts";

describe("ponte dos clientes", () => {
  it("o lote da cópia é o mesmo que o servidor aceita", () => {
    expect(LOTE_TRANSFERENCIA_CLIENTES).toBe(Clientes.LOTE_TRANSFERENCIA_CLIENTES);
  });
});
