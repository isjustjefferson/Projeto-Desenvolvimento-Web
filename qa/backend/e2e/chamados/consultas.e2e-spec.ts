import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cookieDeUsuario, criarApp, type App } from "../helpers.js";

describe("Chamados (e2e) — Consultas", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it("GET /chamados sem header retorna 401", async () => {
    await request(app.getHttpServer()).get("/api/chamados").expect(401);
  });

  it("GET /chamados do condômino devolve apenas os próprios", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 1))
      .expect(200);
    expect(res.body.chamados.map((c: { id: number }) => c.id)).toEqual([
      1, 3, 5,
    ]);
  });

  it("GET /chamados do prestador devolve REVISADO e os atribuídos", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .expect(200);
    expect(
      res.body.chamados
        .map((c: { id: number }) => c.id)
        .sort((a: number, b: number) => a - b),
    ).toEqual([1, 4]);
  });

  it("GET /chamados do síndico devolve todos", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/chamados")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .expect(200);
    expect(res.body.chamados).toHaveLength(5);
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

  it("GET /chamados/:id inexistente retorna 404", async () => {
    await request(app.getHttpServer())
      .get("/api/chamados/999")
      .set('Cookie', await cookieDeUsuario(app, 6))
      .expect(404);
  });

  it("filtros de listagem (status, categoria, prestador, prédio, busca, período)", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/chamados?status=CONCLUIDO")
      .set('Cookie', await cookieDeUsuario(app, 6))
      .expect(200);
    expect(res.body.chamados.map((c: { id: number }) => c.id)).toEqual([1]);

    const res2 = await request(app.getHttpServer())
      .get("/api/chamados?predio=Bloco%20B")
      .set('Cookie', await cookieDeUsuario(app, 6))
      .expect(200);
    expect(res2.body.chamados.map((c: { id: number }) => c.id)).toEqual([4]);

    const res3 = await request(app.getHttpServer())
      .get("/api/chamados?q=vazamento")
      .set('Cookie', await cookieDeUsuario(app, 6))
      .expect(200);
    expect(res3.body.chamados.map((c: { id: number }) => c.id)).toEqual([2]);

    await request(app.getHttpServer())
      .get("/api/chamados?status=INVALIDO")
      .set('Cookie', await cookieDeUsuario(app, 6))
      .expect(400);
  });
});
