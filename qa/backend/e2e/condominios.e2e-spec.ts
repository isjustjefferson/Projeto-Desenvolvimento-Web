import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cookieDeUsuario, criarApp, type App } from './helpers.js';

describe('Condomínios e solicitações (API)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarApp();
  });

  afterEach(async () => app.close());

  it('o diretório público exibe o condomínio criado sem divulgar seu código de convite', async () => {
    const nome = 'Condomínio fictício de integração';
    const criado = await request(app.getHttpServer())
      .post('/api/condominios')
      .set('Cookie', await cookieDeUsuario(app, 6))
      .send({ nome })
      .expect(201);
    expect(criado.body.condominio.codigoConvite).toEqual(expect.any(String));

    const publico = await request(app.getHttpServer()).get('/api/condominios/publicos').expect(200);
    const condominio = publico.body.condominios.find(
      (item: { id: number }) => item.id === criado.body.condominio.id,
    );
    expect(condominio).toMatchObject({ nome });
    expect(condominio).not.toHaveProperty('codigoConvite');
  });

  it('recusar uma solicitação mantém o morador sem vínculo e retira o pedido dos pendentes', async () => {
    const servidor = app.getHttpServer();
    const sindico = await cookieDeUsuario(app, 5);
    const admin = await cookieDeUsuario(app, 6);
    const perfilGestor = await request(servidor).get('/api/me').set('Cookie', sindico).expect(200);
    const lista = await request(servidor).get('/api/condominios').set('Cookie', admin).expect(200);
    const condominio = lista.body.condominios.find(
      (item: { id: number }) => item.id === perfilGestor.body.usuario.condominioId,
    );

    const morador = request.agent(servidor);
    await morador.post('/api/auth/register')
      .send({ nome: 'Morador fictício', email: 'recusa@example.test', senha: 'senha-fixture' })
      .expect(201);

    const pedido = await morador.post('/api/solicitacoes/entrar')
      .send({ tipo: 'CONDOMINO', codigoConvite: condominio.codigoConvite })
      .expect(201);
    expect(pedido.body.solicitacao.status).toBe('PENDENTE');
    const id = pedido.body.solicitacao.id;
    const pendentes = await request(servidor).get('/api/solicitacoes/pendentes').set('Cookie', sindico).expect(200);
    expect(pendentes.body.solicitacoes).toContainEqual(expect.objectContaining({ id }));

    await request(servidor).post(`/api/solicitacoes/${id}/recusar`)
      .set('Cookie', sindico)
      .send({ motivo: 'Cadastro da unidade precisa ser atualizado' })
      .expect(201);
    const minha = await morador.get('/api/solicitacoes/minha').expect(200);
    expect(minha.body.solicitacao).toMatchObject({ id, status: 'RECUSADA' });
    const perfil = await morador.get('/api/me').expect(200);
    expect(perfil.body.usuario.condominioId).toBeNull();
    const restante = await request(servidor).get('/api/solicitacoes/pendentes').set('Cookie', sindico).expect(200);
    expect(restante.body.solicitacoes).not.toContainEqual(expect.objectContaining({ id }));
  });
});
