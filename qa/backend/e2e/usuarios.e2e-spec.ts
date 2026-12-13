import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { INestApplication } from "@nestjs/common";
import { cookieDeUsuario, criarApp, type App } from "./helpers.js";

describe("Usuários por condomínio (e2e)", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("GET /usuarios exige sessão e restringe o síndico ao próprio condomínio", async () => {
    await request(app.getHttpServer()).get("/api/usuarios").expect(401);
    await request(app.getHttpServer())
      .get("/api/usuarios")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .expect(403);
    const res = await request(app.getHttpServer())
      .get("/api/usuarios")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .expect(200);
    for (const usuario of res.body.usuarios) {
      expect(usuario).not.toHaveProperty("senha");
      expect(usuario).not.toHaveProperty("senhaHash");
    }
    expect(res.body.usuarios.length).toBeGreaterThan(0);
    expect(
      res.body.usuarios.every((u: { condominioId: number | null }) => u.condominioId === 1),
    ).toBe(true);
  });
});
