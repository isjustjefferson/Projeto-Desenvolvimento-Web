import { beforeEach, describe, expect, it } from "vitest";
import bcrypt from "bcrypt";
import { StoreService } from "../../../../backend/src/dados/store.service.js";
import { UsuariosService } from "../../../../backend/src/usuarios/usuarios.service.js";

describe("UsuariosService", () => {
  let store: StoreService;
  let service: UsuariosService;

  beforeEach(() => {
    store = new StoreService();
    const repo = { find: async () => [], findOne: async () => null } as any;
    service = new UsuariosService(store, repo);
  });

  it("cria usuário PRESTADOR com especialidade e hash da senha inicial", async () => {
    const senha = "fixture-Fabio-2026";
    const res = await service.criar({
      nome: "Fábio Manutenção",
      email: "fabio@predial.com",
      senha,
      role: "PRESTADOR",
      especialidade: "Climatização",
    });
    expect(res.usuario).toMatchObject({
      id: 11,
      role: "PRESTADOR",
      especialidade: "Climatização",
      ativo: true,
    });
    const interno = store.getUsuarioInternoPorId(11);
    expect(bcrypt.compareSync(senha, interno!.senhaHash)).toBe(true);
  });

  it("bloqueia rebaixar/excluir o último administrador", async () => {
    await expect(
      service.alterarRole(6, { role: "SINDICO" }, 5),
    ).rejects.toThrow("Não é possível remover o último administrador.");
    await expect(service.excluir(6, 5)).rejects.toThrow(
      "Não é possível excluir o último administrador.",
    );
  });
});
