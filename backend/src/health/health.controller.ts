import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Optional,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';

@Controller('health')
export class HealthController {
  constructor(
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
  ) {}

  @Get()
  async check() {
    const base = {
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };

    if (!this.dataSource) {
      return {
        status: 'ok' as const,
        database: 'disabled' as const,
        ...base,
      };
    }

    let schemaPronto: boolean;
    try {
      if (!this.dataSource.isInitialized) {
        throw new Error('DataSource not initialized');
      }
      const [schema] = await this.dataSource.query<{
        sessoes: boolean;
        ocr: boolean;
        aceite: boolean;
        condominios: boolean;
      }[]>(
        `SELECT to_regclass('public.sessoes_autenticacao') IS NOT NULL AS sessoes,
                EXISTS (
                  SELECT 1 FROM pg_attribute
                  WHERE attrelid = to_regclass('public.trabalhos_ocr')
                    AND attname = 'rascunho_expira_em' AND NOT attisdropped
                ) AS ocr,
                to_regclass('public.chamado_candidaturas') IS NOT NULL AND (
                  SELECT count(*) = 2 FROM pg_enum
                  WHERE enumtypid = to_regtype('public.status')
                    AND enumlabel IN ('AGUARDANDO_ACEITE', 'RECUSADO_PELO_PRESTADOR')
                ) AS aceite,
                to_regclass('public.condominios') IS NOT NULL
                  AND to_regclass('public.solicitacoes_entrada') IS NOT NULL
                  AND (
                    SELECT count(*) = 3 FROM pg_attribute
                    WHERE attrelid IN (to_regclass('public.usuarios'),
                                       to_regclass('public.chamados'),
                                       to_regclass('public.locais'))
                      AND attname = 'condominio_id' AND NOT attisdropped
                  ) AS condominios`,
      );
      schemaPronto = !!schema && schema.sessoes && schema.ocr && schema.aceite && schema.condominios;
    } catch {
      throw new HttpException(
        {
          status: 'error' as const,
          database: 'down' as const,
          ...base,
        },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    if (!schemaPronto) {
      throw new HttpException(
        { status: 'error', database: 'up', schema: 'incomplete', ...base },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    return { status: 'ok' as const, database: 'up' as const, ...base };
  }
}
