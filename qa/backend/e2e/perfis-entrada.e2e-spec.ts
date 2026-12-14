import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cookieDeUsuario, criarApp, type App } from './helpers.js';

const SINDICO = 5;
const ADMIN = 6;
const SENHA = 'senha-fixture-123';

describe('Perfil de entrada, código do condomínio e detalhe (API)', () => {
  let app: INestApplication<App>;
  let admin: string;
  let sindico: string;

  beforeEach(async () => {
    app = await criarApp();
    admin = await cookieDeUsuario(app, ADMIN);
    sindico = await cookieDeUsuario(app, SINDICO);
  });

  afterEach(async () => app.close());

  async function criarPeloAdmin(role: string, email: string) {
    const res = await request(app.getHttpServer())
      .post('/api/usuarios')
      .set('Cookie', admin)
      .send({ nome: 'Pessoa fictícia', email, senha: SENHA, role })
      .expect(201);
    const agente = request.agent(app.getHttpServer());
    await agente
      .post('/api/auth/login')
      .send({ email, senha: SENHA })
      .expect(200);
    return {
      id: res.body.usuario.id as number,
      usuario: res.body.usuario,
      agente,
    };
  }

  async function condominioDoSindico() {
    const res = await request(app.getHttpServer())
      .get('/api/condominios/meu')
      .set('Cookie', sindico)
      .expect(200);
    return res.body.condominio as { id: number; codigoConvite: string };
  }

  describe('código do condomínio', () => {
    it('o síndico consulta o código do próprio condomínio', async () => {
      const perfil = await request(app.getHttpServer())
        .get('/api/me')
        .set('Cookie', sindico)
        .expect(200);
      const condominio = await condominioDoSindico();
      expect(condominio.id).toBe(perfil.body.usuario.condominioId);
      expect(condominio.codigoConvite).toBe('JARDIM2026');
    });

    it('outros perfis não consultam o código', async () => {
      await request(app.getHttpServer())
        .get('/api/condominios/meu')
        .set('Cookie', await cookieDeUsuario(app, 1))
        .expect(403);
      await request(app.getHttpServer())
        .get('/api/condominios/meu')
        .expect(401);
    });
  });

  describe('entrada somente com o cargo atribuído', () => {
    it('prestador não pede entrada como condômino', async () => {
      const condominio = await condominioDoSindico();
      const { agente } = await criarPeloAdmin(
        'PRESTADOR',
        'prest.a@example.test',
      );
      await agente
        .post('/api/solicitacoes/entrar')
        .send({ tipo: 'CONDOMINO', codigoConvite: condominio.codigoConvite })
        .expect(403);
      await agente
        .post('/api/solicitacoes/entrar')
        .send({ tipo: 'PRESTADOR', condominioId: condominio.id })
        .expect(201);
    });

    it('condômino não pede entrada como prestador', async () => {
      const condominio = await condominioDoSindico();
      const { agente } = await criarPeloAdmin(
        'CONDOMINO',
        'cond.a@example.test',
      );
      await agente
        .post('/api/solicitacoes/entrar')
        .send({ tipo: 'PRESTADOR', condominioId: condominio.id })
        .expect(403);
    });

    it('o síndico não aprova com um cargo diferente do que a pessoa tem', async () => {
      const condominio = await condominioDoSindico();
      const { agente } = await criarPeloAdmin(
        'PRESTADOR',
        'prest.b@example.test',
      );
      const pedido = await agente
        .post('/api/solicitacoes/entrar')
        .send({ tipo: 'PRESTADOR', condominioId: condominio.id })
        .expect(201);
      const rota = `/api/solicitacoes/${pedido.body.solicitacao.id}/aprovar`;
      await request(app.getHttpServer())
        .post(rota)
        .set('Cookie', sindico)
        .send({ papel: 'CONDOMINO' })
        .expect(409);
      const ok = await request(app.getHttpServer())
        .post(rota)
        .set('Cookie', sindico)
        .send({ papel: 'PRESTADOR' })
        .expect(201);
      expect(ok.body.usuario).toMatchObject({
        role: 'PRESTADOR',
        setor: 'Manutenção',
      });
    });
  });

  it('aprovar sem informar especialidade mantém a cadastrada pelo admin', async () => {
    const condominio = await condominioDoSindico();
    const criado = await request(app.getHttpServer())
      .post('/api/usuarios')
      .set('Cookie', admin)
      .send({
        nome: 'Eletricista',
        email: 'esp@example.test',
        senha: SENHA,
        role: 'PRESTADOR',
        especialidade: 'Elétrica',
      })
      .expect(201);
    expect(criado.body.usuario.especialidade).toBe('Elétrica');
    const agente = request.agent(app.getHttpServer());
    await agente
      .post('/api/auth/login')
      .send({ email: 'esp@example.test', senha: SENHA })
      .expect(200);
    const pedido = await agente
      .post('/api/solicitacoes/entrar')
      .send({ tipo: 'PRESTADOR', condominioId: condominio.id })
      .expect(201);
    const aprovado = await request(app.getHttpServer())
      .post(`/api/solicitacoes/${pedido.body.solicitacao.id}/aprovar`)
      .set('Cookie', sindico)
      .send({ papel: 'PRESTADOR', especialidade: '' })
      .expect(201);
    expect(aprovado.body.usuario.especialidade).toBe('Elétrica');
  });

  describe('detalhe', () => {
    it('prestador criado pelo admin começa com "Manutenção"', async () => {
      const { usuario } = await criarPeloAdmin(
        'PRESTADOR',
        'prest.c@example.test',
      );
      expect(usuario).toMatchObject({
        setor: 'Manutenção',
        unidade: 'Manutenção',
      });
    });

    it('a troca de cargo aplica "Manutenção" e a volta a condômino a retira', async () => {
      const servidor = app.getHttpServer();
      const registro = await request(servidor)
        .post('/api/auth/register')
        .send({
          nome: 'Morador fictício',
          email: 'troca@example.test',
          senha: SENHA,
          unidade: 'Bloco A',
        })
        .expect(201);
      const id = registro.body.usuario.id;
      const promovido = await request(servidor)
        .patch(`/api/usuarios/${id}/role`)
        .set('Cookie', admin)
        .send({ role: 'PRESTADOR' })
        .expect(200);
      expect(promovido.body.usuario).toMatchObject({
        setor: 'Manutenção',
        unidade: 'Manutenção',
      });
      const rebaixado = await request(servidor)
        .patch(`/api/usuarios/${id}/role`)
        .set('Cookie', admin)
        .send({ role: 'CONDOMINO' })
        .expect(200);
      expect(rebaixado.body.usuario.setor).toBeUndefined();
      expect(rebaixado.body.usuario.unidade).toBeUndefined();
    });

    it('o admin edita o detalhe de condômino e de prestador', async () => {
      const condomino = await criarPeloAdmin(
        'CONDOMINO',
        'cond.b@example.test',
      );
      const prestador = await criarPeloAdmin(
        'PRESTADOR',
        'prest.d@example.test',
      );
      for (const [id, detalhe] of [
        [condomino.id, 'Bloco B, Ap 12'],
        [prestador.id, 'Pintura'],
      ] as const) {
        const res = await request(app.getHttpServer())
          .patch(`/api/usuarios/${id}/detalhe`)
          .set('Cookie', admin)
          .send({ detalhe: `  ${detalhe}  ` })
          .expect(200);
        expect(res.body.usuario).toMatchObject({
          setor: detalhe,
          unidade: detalhe,
        });
      }
    });

    it('apagar o detalhe de um prestador volta para "Manutenção"', async () => {
      const { id } = await criarPeloAdmin('PRESTADOR', 'prest.e@example.test');
      const res = await request(app.getHttpServer())
        .patch(`/api/usuarios/${id}/detalhe`)
        .set('Cookie', admin)
        .send({ detalhe: '' })
        .expect(200);
      expect(res.body.usuario.setor).toBe('Manutenção');
    });

    it('só o admin edita, e só condômino ou prestador', async () => {
      const servidor = app.getHttpServer();
      await request(servidor)
        .patch('/api/usuarios/1/detalhe')
        .set('Cookie', sindico)
        .send({ detalhe: 'x' })
        .expect(403);
      await request(servidor)
        .patch(`/api/usuarios/${SINDICO}/detalhe`)
        .set('Cookie', admin)
        .send({ detalhe: 'x' })
        .expect(400);
      await request(servidor)
        .patch('/api/usuarios/1/detalhe')
        .set('Cookie', admin)
        .send({ detalhe: 'a'.repeat(121) })
        .expect(400);
    });
  });

  describe('cadastro de usuários pelo síndico', () => {
    const cadastrar = (role: string, email: string) =>
      request(app.getHttpServer())
        .post('/api/usuarios')
        .set('Cookie', sindico)
        .send({ nome: 'Pessoa fictícia', email, senha: SENHA, role });

    it('cria condômino e prestador já no próprio condomínio', async () => {
      const condominio = await condominioDoSindico();
      for (const role of ['CONDOMINO', 'PRESTADOR']) {
        const res = await cadastrar(role, `${role}.s@example.test`).expect(201);
        expect(res.body.usuario).toMatchObject({
          role,
          condominioId: condominio.id,
        });
      }
    });

    it('não cria síndico nem administrador', async () => {
      await cadastrar('SINDICO', 'novo.sindico@example.test').expect(403);
      await cadastrar('ADMINISTRADOR', 'novo.admin@example.test').expect(403);
    });

    it('condômino não cria usuários', async () => {
      await request(app.getHttpServer())
        .post('/api/usuarios')
        .set('Cookie', await cookieDeUsuario(app, 1))
        .send({ nome: 'X', email: 'x@example.test', senha: SENHA })
        .expect(403);
    });
  });
});
