import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DadosModule } from '../dados/dados.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { DatabaseRepositoriesModule } from '../database/database-repositories.module.js';
import { ChamadosController } from './chamados.controller.js';
import { ChamadosService } from './chamados.service.js';
import { CriticidadeService } from './criticidade-ia.service.js';
import {
  OllamaCriticidadeProvider,
  PROVEDOR_CRITICIDADE_IA,
} from './ollama-criticidade.provider.js';

@Module({
  imports: [DadosModule, DatabaseModule, DatabaseRepositoriesModule],
  providers: [
    ChamadosService,
    CriticidadeService,
    { provide: PROVEDOR_CRITICIDADE_IA, useClass: OllamaCriticidadeProvider },
  ],
  exports: [ChamadosService],
})
export class ChamadosOperacoesModule {}

@Module({
  imports: [
    AuthModule,
    ChamadosOperacoesModule,
    DadosModule,
    DatabaseRepositoriesModule,
  ],
  controllers: [ChamadosController],
})
export class ChamadosModule {}
