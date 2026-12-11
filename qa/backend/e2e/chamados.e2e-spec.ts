import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { INestApplication } from "@nestjs/common";
import { StoreService } from "../../../backend/src/dados/store.service.js";
import {
  repositoriosParaRespostaDaIndicacao,
  responderComRepositorios,
} from "../fixtures/resposta-atribuicao.js";
import { cookieDeUsuario, criarApp, type App } from "./helpers.js";

describe("Chamados (e2e)", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarApp();
    const { chamados, historicos } = repositoriosParaRespostaDaIndicacao(app.get(StoreService));
    Object.assign(app.get<object>("CHAMADO_REPO"), chamados);
    Object.assign(app.get<object>("HISTORICO_REPO"), historicos);
  });

  afterEach(async () => {
    await app.close();
  });

  async function responderIndicacao(
    chamadoId: number, usuarioId: number, statusEsperado: number, aceitar = true,
  ) {
    const cookie = await cookieDeUsuario(app, usuarioId);
    return responderComRepositorios(() =>
      request(app.getHttpServer())
        .post(`/api/chamados/${chamadoId}/resposta-atribuicao`)
        .set("Cookie", cookie)
        .send({ aceitar })
        .expect(statusEsperado),
    );
  }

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
      await responderIndicacao(3, usuarioId, 403);
    }

    const aceito = await responderIndicacao(3, 3, 201);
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
    const repetido = await responderIndicacao(3, 3, 400);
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

  it("recusa da indicação pelo prestador remove a atribuição e registra histórico", async () => {
    await request(app.getHttpServer())
      .post("/api/chamados/3/aprovar")
      .set("Cookie", await cookieDeUsuario(app, 5))
      .send({ prioridade: "MEDIA", prestadorId: 3 })
      .expect(201);

    const recusado = await responderIndicacao(3, 3, 201, false);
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
    await responderIndicacao(3, 3, 201);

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
