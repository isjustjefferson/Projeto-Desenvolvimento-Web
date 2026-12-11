import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cookieDeUsuario, type App } from "../helpers.js";
import { criarAppComRespostaDaIndicacao, responderIndicacao } from "./helpers.js";

describe("Chamados (e2e) — Orçamentos e despesas", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarAppComRespostaDaIndicacao();
  });

  afterEach(async () => {
    await app.close();
  });

  it("orçamentos exigem aceite e bloqueiam o início até o síndico decidir todos (RN05)", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/3/aprovar")
      .set('Cookie', await cookieDeUsuario(app, 5))
      .send({ prioridade: "ALTA", prestadorId: 3 })
      .expect(201);

    const proposta = { descricao: "Troca de peça", valorCentavos: 25000 };
    const antesDoAceite = await request(app.getHttpServer())
      .post("/api/chamados/3/orcamentos")
      .set("Cookie", await cookieDeUsuario(app, 3))
      .send(proposta)
      .expect(400);
    expect(antesDoAceite.body.message).toBe("Orçamentos só podem ser enviados em chamados revisados.");
    await responderIndicacao(app, 3, 3, 201);

    const orc = await request(app.getHttpServer())
      .post("/api/chamados/3/orcamentos")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .send(proposta)
      .expect(201);
    expect(orc.body.orcamento.status).toBe("PENDENTE");

    const alternativa = await request(app.getHttpServer())
      .post("/api/chamados/3/orcamentos")
      .set("Cookie", await cookieDeUsuario(app, 3))
      .send({ descricao: "Substituição completa", valorCentavos: 60000 })
      .expect(201);
    expect(alternativa.body.orcamento.status).toBe("PENDENTE");

    const bloqueado = await request(app.getHttpServer())
      .post("/api/chamados/3/iniciar")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .expect(400);
    expect(bloqueado.body.message).toBe(
      "Aprove ou rejeite os orçamentos pendentes antes de iniciar o chamado.",
    );

    const urlAprovar = `/api/chamados/3/orcamentos/${orc.body.orcamento.id}/aprovar`;
    const urlRejeitar = `/api/chamados/3/orcamentos/${alternativa.body.orcamento.id}/rejeitar`;
    await request(app.getHttpServer())
      .post(urlAprovar)
      .set("Cookie", await cookieDeUsuario(app, 3))
      .expect(403);
    await request(app.getHttpServer())
      .post(urlRejeitar)
      .set("Cookie", await cookieDeUsuario(app, 1))
      .send({ motivo: "Custo elevado" })
      .expect(403);

    const aprovado = await request(app.getHttpServer())
      .post(urlAprovar)
      .set('Cookie', await cookieDeUsuario(app, 5))
      .expect(201);
    expect(aprovado.body.orcamento).toMatchObject({ status: "APROVADO", aprovadoPorId: 5 });

    await request(app.getHttpServer())
      .post("/api/chamados/3/iniciar")
      .set("Cookie", await cookieDeUsuario(app, 3))
      .expect(400);

    const rejeitado = await request(app.getHttpServer())
      .post(urlRejeitar)
      .set("Cookie", await cookieDeUsuario(app, 5))
      .send({ motivo: "Custo elevado" })
      .expect(201);
    expect(rejeitado.body.orcamento).toMatchObject({
      status: "REJEITADO",
      motivoRejeicao: "Custo elevado",
      aprovadoPorId: 5,
    });

    const iniciado = await request(app.getHttpServer())
      .post("/api/chamados/3/iniciar")
      .set('Cookie', await cookieDeUsuario(app, 3))
      .expect(201);
    expect(iniciado.body.chamado.status).toBe("EM_ANDAMENTO");
    expect(iniciado.body.chamado.historico.slice(1, 3)).toMatchObject([
      { usuarioId: 5, de: "REVISADO", para: "REVISADO", observacao: "Orçamento rejeitado: Custo elevado." },
      { usuarioId: 5, de: "REVISADO", para: "REVISADO", observacao: "Orçamento aprovado: Troca de peça." },
    ]);
  });

  it("despesas: rejeita CPF/CNPJ com dígito verificador inválido ou repetido com 400", async () => {
    for (const cnpj of [
      "529.982.247-26",
      "111.111.111-11",
      "11.111.111/1111-11",
    ]) {
      const resCriar = await request(app.getHttpServer())
        .post("/api/chamados/2/despesas")
        .set('Cookie', await cookieDeUsuario(app, 4))
        .send({
          categoria: "MATERIAL",
          descricao: "Tubo PVC",
          valorCentavos: 3500,
          cnpj,
        })
        .expect(400);
      expect(resCriar.body.message).toContain("CPF/CNPJ inválido.");

      const resEditar = await request(app.getHttpServer())
        .patch("/api/chamados/2/despesas/1")
        .set('Cookie', await cookieDeUsuario(app, 4))
        .send({ cnpj })
        .expect(400);
      expect(resEditar.body.message).toContain("CPF/CNPJ inválido.");
    }
  });
});
