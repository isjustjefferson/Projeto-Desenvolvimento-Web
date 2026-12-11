import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cookieDeUsuario, type App } from "../helpers.js";
import { criarAppComRespostaDaIndicacao, responderIndicacao } from "./helpers.js";

describe("Chamados (e2e) — Atendimento", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarAppComRespostaDaIndicacao();
  });

  afterEach(async () => {
    await app.close();
  });

  it("iniciar: síndico inicia REVISADO; prestador não atribuído é bloqueado; fora de REVISADO 400", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/4/iniciar")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .expect(403);

    const res = await request(app.getHttpServer())
      .post("/api/chamados/4/iniciar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .expect(201);
    expect(res.body.chamado.status).toBe("EM_ANDAMENTO");

    await request(app.getHttpServer())
      .post("/api/chamados/3/iniciar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .expect(400);
  });

  it("concluir: prestador atribuído conclui com solução; outrem bloqueado; sem solução 400", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/2/concluir")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .send({ descricao: "S", materiais: "M" })
      .expect(403);
    await request(app.getHttpServer())
      .post("/api/chamados/2/concluir")
      .set('Cookie', await cookieDeUsuario(app, 4))
      .send({ descricao: "", materiais: "" })
      .expect(400);

    const res = await request(app.getHttpServer())
      .post("/api/chamados/2/concluir")
      .set('Cookie', await cookieDeUsuario(app, 4))
      .send({ descricao: "Vazamento resolvido", materiais: "vedante" })
      .expect(201);
    expect(res.body.chamado).toMatchObject({
      status: "CONCLUIDO",
      solucao: { descricao: "Vazamento resolvido", materiais: "vedante" },
    });
  });

  it("prestador indicado aceita, inicia e conclui; outros perfis não podem aceitar", async () => {
    const indicado = await request(app.getHttpServer())
      .post("/api/chamados/3/aprovar")
      .set('Cookie', await cookieDeUsuario(app, 6))
      .send({ prioridade: "MEDIA", prestadorId: 3 })
      .expect(201);
    expect(indicado.body.chamado.status).toBe("AGUARDANDO_ACEITE");

    const bloqueado = await request(app.getHttpServer())
      .post("/api/chamados/3/iniciar")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .expect(400);
    expect(bloqueado.body.message).toBe("Apenas chamados revisados podem ser iniciados.");

    for (const usuarioId of [1, 4, 5, 6]) {
      await responderIndicacao(app, 3, usuarioId, 403);
    }

    const aceito = await responderIndicacao(app, 3, 3, 201);
    expect(aceito.body.chamado).toMatchObject({
      status: "REVISADO",
      prioridade: "MEDIA",
      prestadorId: 3,
    });
    expect(aceito.body.chamado.historico[0]).toMatchObject({
      usuarioId: 3,
      de: "AGUARDANDO_ACEITE",
      para: "REVISADO",
      observacao: "Prestador aceitou a indicação.",
    });
    expect(aceito.body.chamado.historico[1]).toEqual(indicado.body.chamado.historico[0]);
    const repetido = await responderIndicacao(app, 3, 3, 400);
    expect(repetido.body.message).toBe("Chamado não está aguardando aceite.");

    const iniciado = await request(app.getHttpServer())
      .post("/api/chamados/3/iniciar")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .expect(201);
    expect(iniciado.body.chamado.status).toBe("EM_ANDAMENTO");

    const res = await request(app.getHttpServer())
      .post("/api/chamados/3/concluir")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .send({ descricao: "Válvula trocada", materiais: "1 válvula nova" })
      .expect(201);
    expect(res.body.chamado.status).toBe("CONCLUIDO");
    expect(res.body.chamado.solucao).toEqual({
      descricao: "Válvula trocada",
      materiais: "1 válvula nova",
    });
    expect(res.body.chamado.historico.map((evento: { para: string }) => evento.para)).toEqual([
      "CONCLUIDO", "EM_ANDAMENTO", "REVISADO", "AGUARDANDO_ACEITE", "AGUARDANDO_APROVACAO",
    ]);
  });
});
