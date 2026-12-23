import { afterEach, expect, it, vi } from "vitest";
import { ligarEmOrdem } from "./em-ordem.ts";

afterEach(() => vi.useRealTimers());

it("liga na ordem; a peça que falha não para as seguintes e o erro continua aparecendo", () => {
  vi.useFakeTimers();
  const ligadas: string[] = [];
  ligarEmOrdem(
    () => ligadas.push("a"),
    () => {
      throw new Error("peça com defeito");
    },
    () => ligadas.push("c"),
  );
  expect(ligadas).toEqual(["a", "c"]);
  expect(() => vi.runAllTimers()).toThrow("peça com defeito");
});
