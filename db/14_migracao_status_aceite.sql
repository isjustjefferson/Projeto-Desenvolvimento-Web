-- Adiciona os status do fluxo de aceite do prestador em bancos existentes.
-- O arquivo e reexecutavel: ADD VALUE IF NOT EXISTS nao falha se o valor ja existir.
ALTER TYPE status ADD VALUE IF NOT EXISTS 'AGUARDANDO_ACEITE' BEFORE 'EM_ANDAMENTO';
ALTER TYPE status ADD VALUE IF NOT EXISTS 'RECUSADO_PELO_PRESTADOR' BEFORE 'EM_ANDAMENTO';
