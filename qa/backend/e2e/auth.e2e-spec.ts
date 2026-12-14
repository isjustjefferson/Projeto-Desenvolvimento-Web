import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { cookieDeUsuario, criarApp, type App } from './helpers.js';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    app = await criarApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it('login da Ana retorna usuário sem senha', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'ana@predial.com', senha: '123456' })
      .expect(200);

    expect(res.body.ok).toBe(true);
    expect(res.headers['set-cookie'][0]).toMatch(/predial_sessao=.*Path=\/api.*HttpOnly.*SameSite=Strict/);
    expect(res.body.usuario).toMatchObject({
      id: 1,
      email: 'ana@predial.com',
      role: 'CONDOMINO',
    });
    expect(res.body.usuario.senha).toBeUndefined();
    expect(res.body.usuario.senhaHash).toBeUndefined();
  });

  it('register cria conta CONDOMINO e permite login', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        nome: 'Maria Teste',
        email: 'maria@teste.com',
        unidade: 'Bloco C, Ap 10',
        senha: 'abcdef',
      })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'maria@teste.com', senha: 'abcdef' })
      .expect(200);
    expect(login.body.usuario.role).toBe('CONDOMINO');
    expect(login.body.usuario.unidade).toBe('Bloco C, Ap 10');
  });

  it('recuperação pública não entrega nem aceita tokens', async () => {
    for (const email of ['carlos@predial.com', 'nao@existe.com']) {
      const res = await request(app.getHttpServer())
        .post('/api/auth/forgot-password')
        .send({ email })
        .expect(503);
      expect(res.body.token).toBeUndefined();
    }
    await request(app.getHttpServer())
      .post('/api/auth/reset-password')
      .send({ token: 'token-antigo', novaSenha: 'nova123' })
      .expect(503);
  });

  it('logout rejeita origem externa e revoga a sessão após a saída legítima', async () => {
    const cookie = await cookieDeUsuario(app, 1);
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Cookie', cookie)
      .set('Origin', 'https://outra.example')
      .set('Sec-Fetch-Site', 'cross-site')
      .expect(403);
    await request(app.getHttpServer()).get('/api/me').set('Cookie', cookie).expect(200);

    const res = await request(app.getHttpServer()).post('/api/auth/logout').set('Cookie', cookie).expect(204);
    expect(res.headers['set-cookie'][0]).toContain('predial_sessao=;');
    await request(app.getHttpServer()).get('/api/me').set('Cookie', cookie).expect(401);
  });
});
