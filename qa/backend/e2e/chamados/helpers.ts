import type { INestApplication } from "@nestjs/common";
import request, { type Response } from "supertest";
import { StoreService } from "../../../../backend/src/dados/store.service.js";
import {
  repositoriosParaRespostaDaIndicacao,
  responderComRepositorios,
} from "../../fixtures/resposta-atribuicao.js";
import { cookieDeUsuario, criarApp, type App } from "../helpers.js";

export async function criarAppComRespostaDaIndicacao(): Promise<INestApplication<App>> {
  const app = await criarApp();
  const { chamados, historicos } = repositoriosParaRespostaDaIndicacao(app.get(StoreService));
  Object.assign(app.get<object>("CHAMADO_REPO"), chamados);
  Object.assign(app.get<object>("HISTORICO_REPO"), historicos);
  return app;
}

export async function responderIndicacao(
  app: INestApplication<App>,
  chamadoId: number,
  usuarioId: number,
  statusEsperado: number,
  aceitar = true,
): Promise<Response> {
  const cookie = await cookieDeUsuario(app, usuarioId);
  return responderComRepositorios(() =>
    request(app.getHttpServer())
      .post(`/api/chamados/${chamadoId}/resposta-atribuicao`)
      .set("Cookie", cookie)
      .send({ aceitar })
      .expect(statusEsperado),
  );
}
