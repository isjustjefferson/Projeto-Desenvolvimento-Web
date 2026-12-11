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

  it("POST /chamados aceita foto em base64 acima do limite padrão", async () => {
    const foto = `data:image/jpeg;base64,${"A".repeat(500 * 1024)}`;
    const res = await request(app.getHttpServer())
      .post("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .send({
        titulo: "Com foto grande",
        descricao: "Foto em base64 de aproximadamente 500kb",
        categoria: "OUTROS",
        local: { predio: "Bloco B" },
        foto,
      })
      .expect(201);
    expect(res.body.chamado.foto).toBe(foto);
  });

  it("POST /chamados permite síndico e bloqueia prestador", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .send({
        titulo: "X",
        descricao: "Y",
        categoria: "OUTROS",
        local: { predio: "Bloco A" },
      })
      .expect(201);
    await request(app.getHttpServer())
      .post("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .send({
        titulo: "X",
        descricao: "Y",
        categoria: "OUTROS",
        local: { predio: "Bloco A" },
      })
      .expect(403);
  });

  it("POST /chamados valida payload", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .send({
        titulo: "",
        descricao: "",
        categoria: "INVALIDA",
        local: { andar: "1º" },
      })
      .expect(400);
  });
});
