import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cookieDeUsuario, criarApp, type App } from "../helpers.js";

describe("Chamados (e2e) — Abertura", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("POST /chamados cria em AGUARDANDO_APROVACAO e ignora prioridade", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .send({
        titulo: "Torneira pingando",
        descricao: "Cozinha do ap 204",
        categoria: "HIDRAULICA",
        local: { predio: "Bloco A", andar: "2º andar", sala: "204" },
        prioridade: "CRITICA",
      })
      .expect(201);
    expect(res.body.chamado).toMatchObject({
      status: "AGUARDANDO_APROVACAO",
      prioridade: null,
      prestadorId: null,
      criadoPorId: 1,
    });
    expect(res.body.chamado.historico).toHaveLength(1);
  });
});
