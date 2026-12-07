import { Module } from '@nestjs/common';
import { AuthGuardsModule } from '../auth/auth.module.js';
import { DadosModule } from '../dados/dados.module.js';
import { DatabaseRepositoriesModule } from '../database/database-repositories.module.js';
import { CondominiosController } from './condominios.controller.js';
import { CondominiosService } from './condominios.service.js';
import { SolicitacoesController } from './solicitacoes.controller.js';
import { SolicitacoesService } from './solicitacoes.service.js';

@Module({
  imports: [DadosModule, DatabaseRepositoriesModule, AuthGuardsModule],
  controllers: [CondominiosController, SolicitacoesController],
  providers: [CondominiosService, SolicitacoesService],
  exports: [CondominiosService, SolicitacoesService],
})
export class CondominiosModule {}
