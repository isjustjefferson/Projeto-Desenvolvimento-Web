import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator.js';
import { UsuarioAtual } from '../common/decorators/usuario-atual.decorator.js';
import { AuthGuard } from '../common/guards/auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import type { UsuarioInterno } from '../dados/seed.js';
import { ChamadosService } from './chamados.service.js';
import {
  AprovarChamadoDto,
  AtribuirChamadoDto,
  ConcluirChamadoDto,
  CriarChamadoDto,
  FiltrosChamadosDto,
  RecusarChamadoDto,
  ResponderAtribuicaoDto,
} from './dto/chamados.dto.js';

@Controller('chamados')
@UseGuards(AuthGuard, RolesGuard)
export class ChamadosController {
  constructor(private readonly chamados: ChamadosService) {}

  @Get()
  listar(
    @Query() filtros: FiltrosChamadosDto,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.listar(usuario, filtros);
  }

  @Get('resumo')
  resumo(@UsuarioAtual() usuario: UsuarioInterno) {
    return this.chamados.resumo(usuario);
  }

  @Get(':id')
  obter(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.obterPorId(id, usuario);
  }

  @Post()
  @Roles('CONDOMINO', 'SINDICO', 'ADMINISTRADOR')
  criar(
    @Body() dto: CriarChamadoDto,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.criar(usuario, dto);
  }

  @Post(':id/aprovar')
  @Roles('SINDICO', 'ADMINISTRADOR')
  aprovar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AprovarChamadoDto,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.aprovar(id, usuario, dto);
  }

  @Post(':id/recusar')
  @Roles('SINDICO', 'ADMINISTRADOR')
  recusar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RecusarChamadoDto,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.recusar(id, usuario, dto);
  }

  @Post(':id/iniciar')
  @Roles('SINDICO', 'PRESTADOR', 'ADMINISTRADOR')
  iniciar(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.iniciar(id, usuario);
  }

  @Post(':id/concluir')
  @Roles('PRESTADOR', 'ADMINISTRADOR')
  concluir(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ConcluirChamadoDto,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.concluir(id, usuario, dto);
  }

  @Get(':id/candidaturas')
  @Roles('PRESTADOR', 'SINDICO', 'ADMINISTRADOR')
  listarCandidaturas(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.listarCandidaturas(id, usuario);
  }

  @Post(':id/candidaturas')
  @Roles('PRESTADOR')
  criarCandidatura(
    @Param('id', ParseIntPipe) id: number,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.criarCandidatura(id, usuario);
  }

  @Post(':id/candidaturas/:prestadorId/aprovar')
  @Roles('SINDICO', 'ADMINISTRADOR')
  aprovarCandidatura(
    @Param('id', ParseIntPipe) id: number,
    @Param('prestadorId', ParseIntPipe) prestadorId: number,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.aprovarCandidatura(id, prestadorId, usuario);
  }

  @Post(':id/atribuir')
  @Roles('SINDICO', 'ADMINISTRADOR')
  atribuir(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtribuirChamadoDto,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.atribuir(id, usuario, dto);
  }

  @Post(':id/resposta-atribuicao')
  @Roles('PRESTADOR')
  responderAtribuicao(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResponderAtribuicaoDto,
    @UsuarioAtual() usuario: UsuarioInterno,
  ) {
    return this.chamados.responderAtribuicao(id, usuario, dto);
  }
}
