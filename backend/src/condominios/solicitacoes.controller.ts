import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator.js';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import type { UsuarioInterno } from '../dados/seed.js';
import {
  AprovarSolicitacaoDto,
  EntrarCondominioDto,
  RecusarSolicitacaoDto,
} from './dto/condominios.dto.js';
import { SolicitacoesService } from './solicitacoes.service.js';

@Controller('solicitacoes')
@UseGuards(AuthGuard, RolesGuard)
export class SolicitacoesController {
  constructor(private readonly solicitacoes: SolicitacoesService) {}

  @Get('minha')
  @Roles('CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR')
  minha(@UsuarioAtual() usuario: UsuarioInterno) {
    return this.solicitacoes.minha(usuario);
  }

  @Post('entrar')
  @Roles('CONDOMINO', 'PRESTADOR', 'SINDICO', 'ADMINISTRADOR')
  entrar(
    @UsuarioAtual() usuario: UsuarioInterno,
    @Body() dto: EntrarCondominioDto,
  ) {
    return this.solicitacoes.entrar(usuario, dto);
  }

  @Get('pendentes')
  @Roles('SINDICO')
  pendentes(@UsuarioAtual() gestor: UsuarioInterno) {
    return this.solicitacoes.pendentes(gestor);
  }

  @Post(':id/aprovar')
  @Roles('SINDICO')
  aprovar(
    @UsuarioAtual() gestor: UsuarioInterno,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AprovarSolicitacaoDto,
  ) {
    return this.solicitacoes.aprovar(gestor, id, dto);
  }

  @Post(':id/recusar')
  @Roles('SINDICO')
  recusar(
    @UsuarioAtual() gestor: UsuarioInterno,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RecusarSolicitacaoDto,
  ) {
    return this.solicitacoes.recusar(gestor, id, dto);
  }
}
