import { describe, expect, it } from 'vitest';
import { base64ToBuffer } from '../../../../backend/src/database/mappers/bytes.mapper.js';
import { mapUsuarioToContrato } from '../../../../backend/src/database/mappers/usuario.mapper.js';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

describe('foto do usuário', () => {
  it('base64ToBuffer remove o prefixo de data URL antes de decodificar', () => {
    const dataUrl = `data:image/jpeg;base64,${JPEG.toString('base64')}`;
    expect(base64ToBuffer(dataUrl)?.equals(JPEG)).toBe(true);
  });

  it('base64ToBuffer aceita base64 puro e vazio', () => {
    expect(base64ToBuffer(JPEG.toString('base64'))?.equals(JPEG)).toBe(true);
    expect(base64ToBuffer('')).toBeNull();
  });

  it('mapUsuarioToContrato devolve a foto como data URL', () => {
    const usuario = { id: 1, nome: 'A', email: 'a@a.com', papel: 'CONDOMINO', foto: JPEG, criadoEm: new Date() };
    const contrato = mapUsuarioToContrato(usuario as never);
    expect(contrato.foto).toBe(`data:image/jpeg;base64,${JPEG.toString('base64')}`);
  });

  it('mapUsuarioToContrato mantém foto indefinida quando não há foto', () => {
    const usuario = { id: 1, nome: 'A', email: 'a@a.com', papel: 'CONDOMINO', foto: null, criadoEm: new Date() };
    expect(mapUsuarioToContrato(usuario as never).foto).toBeUndefined();
  });
});
