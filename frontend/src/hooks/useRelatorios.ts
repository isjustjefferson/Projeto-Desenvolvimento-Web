import { useQuery } from '@tanstack/react-query';
import { relatorioDespesas, type FiltrosRelatorioDespesas } from '../api/relatorios';
import { chaves } from '../query/keys';
import { useAuth } from '../context/AuthContext';
import { pode } from '../rbac';

export function useRelatorioDespesas(filtros: FiltrosRelatorioDespesas) {
  const { usuario } = useAuth();
  const chave = JSON.stringify(filtros);
  return useQuery({
    queryKey: chaves.relatorioDespesas(chave),
    queryFn: () => relatorioDespesas(filtros),
    enabled: usuario ? pode(usuario.role, 'relatorios') : false,
  });
}
