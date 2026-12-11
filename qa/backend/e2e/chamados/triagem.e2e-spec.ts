import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cookieDeUsuario, type App } from "../helpers.js";
import { criarAppComRespostaDaIndicacao, responderIndicacao } from "./helpers.js";

describe("Chamados (e2e) — Triagem e indicação", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarAppComRespostaDaIndicacao();
  });

  afterEach(async () => {
    await app.close();
  });

  it("aprovar indica prestador, registra a espera pelo aceite e bloqueia condômino", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/3/aprovar")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .send({ prioridade: "CRITICA", prestadorId: 3 })
      .expect(403);

    const res = await request(app.getHttpServer())
      .post("/api/chamados/3/aprovar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .send({ prioridade: "CRITICA", prestadorId: 3 })
      .expect(201);
    expect(res.body.chamado).toMatchObject({
      status: "AGUARDANDO_ACEITE",
      prioridade: "CRITICA",
      prestadorId: 3,
    });
    expect(res.body.chamado.historico[0]).toMatchObject({
      usuarioId: 5,
      de: "AGUARDANDO_APROVACAO",
      para: "AGUARDANDO_ACEITE",
      observacao: "Indicação enviada ao prestador (pendente de aceite). Prioridade: CRITICA.",
    });
  });

  it("aprovar com prestador não-prestador retorna 400; fora de AGUARDANDO retorna 400", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/3/aprovar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .send({ prioridade: "ALTA", prestadorId: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .post("/api/chamados/1/aprovar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .send({ prioridade: "ALTA", prestadorId: 3 })
      .expect(400);
  });

  it("recusar: síndico recusa AGUARDANDO_APROVACAO e condômino é bloqueado", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/5/recusar")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .send({ motivo: "Sem permissão" })
      .expect(403);

    await request(app.getHttpServer())
      .post("/api/chamados/5/recusar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .send({ motivo: "" })
      .expect(400);

    const res = await request(app.getHttpServer())
      .post("/api/chamados/5/recusar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .send({ motivo: "Problema já atendido em outro chamado" })
      .expect(201);

    expect(res.body.chamado.status).toBe("RECUSADO");
    expect(res.body.chamado.historico[0].observacao).toContain(
      "Problema já atendido em outro chamado",
    );
  });

  it("recusa da indicação pelo prestador remove a atribuição e registra histórico", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/3/aprovar")
      .set("Cookie", await cookieDeUsuario(app, 5))
      .send({ prioridade: "MEDIA", prestadorId: 3 })
      .expect(201);

    const recusado = await responderIndicacao(app, 3, 3, 201, false);
    expect(recusado.body.chamado).toMatchObject({
      status: "RECUSADO_PELO_PRESTADOR",
      prestadorId: null,
    });
    expect(recusado.body.chamado.historico[0]).toMatchObject({
      usuarioId: 3,
      de: "AGUARDANDO_ACEITE",
      para: "RECUSADO_PELO_PRESTADOR",
      observacao: "Prestador recusou a indicação.",
    });

    await request(app.getHttpServer())
      .post("/api/chamados/3/iniciar")
      .set("Cookie", await cookieDeUsuario(app, 5))
      .expect(400);
  });
});
