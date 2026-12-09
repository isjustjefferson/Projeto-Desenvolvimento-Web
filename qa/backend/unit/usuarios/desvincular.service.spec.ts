import { beforeEach, describe, expect, it } from "vitest";
import { StoreService } from "../../../../backend/src/dados/store.service.js";
import { UsuariosService } from "../../../../backend/src/usuarios/usuarios.service.js";

function auth(overrides: Partial<any> = {}) {
  return { id: 6, role: "ADMINISTRADOR", condominioId: null, ...overrides } as any;
}

describe("UsuariosService.desvincular", () => {
  let store: StoreService;
  let service: UsuariosService;

  beforeEach(() => {
    store = new StoreService();
    const repo = { find: async () => [], findOne: async () => null, manager: { getRepository: () => ({}) } } as any;
    service = new UsuariosService(store, repo);
  });

  it("sindico lista apenas usuarios do proprio condominio", async () => {
    const res = await service.listar(auth({ id: 5, role: "SINDICO", condominioId: 1 }));
    expect(res.usuarios.length).toBeGreaterThan(0);
    expect(res.usuarios.every((u) => u.condominioId === 1)).toBe(true);
  });

  it("retorna impacto de chamados ativos do prestador", async () => {
    const res = await service.impactoDesvinculacao(4, auth()); // prestador do chamado 2 (EM_ANDAMENTO)
    expect(res.chamadosAtivos).toBe(1);
    expect(res.chamados[0].id).toBe(2);
  });

  it("bloqueia desvinculo com chamados ativos sem forcar", async () => {
    await expect(service.desvincular(4, auth(), false)).rejects.toThrow("chamados ativos");
    expect(store.getUsuarioInternoPorId(4)?.condominioId).toBe(1);
  });

  it("desvincula prestador e reabre chamados ativos quando forcar", async () => {
    const res = await service.desvincular(4, auth(), true);
    expect(res.usuario.condominioId).toBeNull();
    expect(res.usuario.role).toBe("PRESTADOR");
    expect(res.chamadosReabertos).toBe(1);
    const chamado2 = store.getChamadoPorId(2)!;
    expect(chamado2.status).toBe("REVISADO");
    expect(chamado2.prestadorId).toBeNull();
    const ultimo = chamado2.historico[chamado2.historico.length - 1];
    expect(ultimo.para).toBe("REVISADO");
    expect(ultimo.de).toBe("EM_ANDAMENTO");
    expect(ultimo.observacao).toContain("desvinculado");
  });

  it("desvincula sindico, rebaixa para condominio e remove gestor", async () => {
    const res = await service.desvincular(5, auth(), false);
    expect(res.usuario.condominioId).toBeNull();
    expect(res.usuario.role).toBe("CONDOMINO");
  });

  it("sindico nao pode desvincular outro sindico nem a si mesmo", async () => {
    // cria outro sindico no mesmo condominio para o caso "outro sindico"
    store.salvarUsuario({ id: 99, nome: "Outro Sindico", email: "outro@x.com", role: "SINDICO" as any, condominioId: 1, ativo: true, senhaHash: "x" } as any);
    await expect(service.desvincular(99, auth({ id: 5, role: "SINDICO", condominioId: 1 }))).rejects.toThrow();
    await expect(service.desvincular(5, auth({ id: 5, role: "SINDICO", condominioId: 1 }))).rejects.toThrow();
  });
});
