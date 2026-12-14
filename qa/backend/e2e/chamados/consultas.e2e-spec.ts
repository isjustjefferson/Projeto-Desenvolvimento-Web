import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, beforeEach, describe, it } from "vitest";
import { cookieDeUsuario, criarApp, type App } from "../helpers.js";

describe("Chamados (e2e) — Consultas", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("GET /chamados/:id não expõe chamado alheio ao condômino", async () => {
    await request(app.getHttpServer())
      .get("/api/chamados/3")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .expect(200);
    await request(app.getHttpServer())
      .get("/api/chamados/3")
      .set('Cookie', await cookieDeUsuario(app, 2))
      .expect(404);
  });
});
