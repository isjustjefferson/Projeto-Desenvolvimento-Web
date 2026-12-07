-- Dados fictícios para demonstração. O Compose de desenvolvimento ativa a senha
-- pública da fixture na própria conexão. Nos demais bancos, as contas novas
-- começam inativas até serem provisionadas com credenciais individuais.
-- As datas são relativas a now() para aproximar o comportamento do seed em memória.

-- Condomínio de demonstração (id fixo para casar com os vínculos abaixo).
INSERT INTO condominios (id, nome, codigo_convite, ativo)
OVERRIDING SYSTEM VALUE
VALUES (1, 'Condomínio Jardim', 'JARDIM2026', true)
ON CONFLICT (id) DO NOTHING;

SELECT setval('condominios_id_seq', COALESCE((SELECT MAX(id) FROM condominios), 1));

WITH credencial AS (SELECT COALESCE(current_setting('predial.seed_local', true) = 'on', false) AS modo_local),
contas (id, nome, email, perfil, unidade, setor, especialidade, condominio_id) AS (
    VALUES
    (1, 'Ana Souza', 'ana@predial.com', 'CONDOMINO', 'Bloco A, Ap 204', 'Apartamento 204', NULL, 1),
    (2, 'Carlos Lima', 'carlos@predial.com', 'CONDOMINO', 'Bloco A, Ap 102', 'Apartamento 102', NULL, 1),
    (3, 'João Eletricista', 'joao@predial.com', 'PRESTADOR', NULL, 'Manutenção', 'Elétrica', 1),
    (4, 'Marta Encanadora', 'marta@predial.com', 'PRESTADOR', NULL, 'Manutenção', 'Hidráulica', 1),
    (5, 'Ricardo Síndico', 'ricardo@predial.com', 'SINDICO', NULL, 'Administração', NULL, 1),
    (6, 'Tiago TI', 'tiago@predial.com', 'ADMINISTRADOR', NULL, 'Tecnologia da Informação', NULL, NULL)
)
INSERT INTO usuarios (id, nome, email, papel, unidade, setor, especialidade, condominio_id, ativo, senha_hash)
OVERRIDING SYSTEM VALUE
SELECT id, nome, email, perfil::papel, unidade, setor, especialidade, condominio_id, modo_local,
       CASE WHEN modo_local THEN '$2b$10$DmCrxiTKQDGTfdr4kbLSBeftMtEX76cN..OA6qH6.5Vo7DA4gJdIy' ELSE '!demo-sem-credencial' END
FROM contas CROSS JOIN credencial
ON CONFLICT DO NOTHING;

SELECT setval('usuarios_id_seq', COALESCE((SELECT MAX(id) FROM usuarios), 1));

WITH credencial AS (SELECT COALESCE(current_setting('predial.seed_local', true) = 'on', false) AS modo_local),
contas (nome, email, perfil, setor, especialidade) AS (
    VALUES
    ('Paulo Climatização', 'paulo@predial.com', 'PRESTADOR', 'Manutenção', 'Climatização'),
    ('Carla Marceneira', 'carla@predial.com', 'PRESTADOR', 'Manutenção', 'Mobiliário'),
    ('Roberto Estrutural', 'roberto@predial.com', 'PRESTADOR', 'Manutenção', 'Estrutural'),
    ('Fernanda Manutenção Geral', 'fernanda@predial.com', 'PRESTADOR', 'Manutenção', 'Outros')
)
INSERT INTO usuarios (nome, email, papel, setor, especialidade, condominio_id, ativo, senha_hash)
SELECT nome, email, perfil::papel, setor, especialidade, 1, modo_local,
       CASE WHEN modo_local THEN '$2b$10$DmCrxiTKQDGTfdr4kbLSBeftMtEX76cN..OA6qH6.5Vo7DA4gJdIy' ELSE '!demo-sem-credencial' END
FROM contas CROSS JOIN credencial
ON CONFLICT (email) DO NOTHING;

INSERT INTO locais (id, predio, andar, sala, condominio_id)
OVERRIDING SYSTEM VALUE
VALUES
(1, 'Bloco A', '2º andar', '204', 1),
(2, 'Bloco A', '1º andar', '102', 1),
(3, 'Bloco A', '2º andar', 'Corredor', 1),
(4, 'Bloco B', 'Térreo', 'Recepção', 1),
(5, 'Bloco A', '1º andar', 'Corredor', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO chamados (id, titulo, descricao, categoria, status, prioridade,
    local_id, criado_por_id, tecnico_id, foto, classificacao,
    solucao_descricao, solucao_materiais, condominio_id, criado_em, atualizado_em)
OVERRIDING SYSTEM VALUE
VALUES
(1, 'Tomada sem energia',
    'A tomada da sala de estar do ap 204 não funciona. Já testei outros aparelhos e nenhum funciona.',
    'ELETRICA', 'CONCLUIDO', 'MEDIA', 1, 1, 3, NULL, NULL,
    'Tomada trocada por uma nova, fiação revisada.', '1 tomada 2P+T, fita isolante', 1,
    now() - interval '5 days', now() - interval '3 days'),
(2, 'Vazamento no banheiro',
    'Há um vazamento constante embaixo da pia do banheiro do ap 102.',
    'HIDRAULICA', 'EM_ANDAMENTO', 'ALTA', 2, 2, 4, NULL, NULL,
    NULL, NULL, 1,
    now() - interval '2 days', now() - interval '6 hours'),
(3, 'Ar-condicionado sem gelar',
    'O ar-condicionado do corredor do 2º andar liga mas não está gelando.',
    'CLIMATIZACAO', 'AGUARDANDO_APROVACAO', 'MEDIA', 3, 1, NULL, NULL, NULL,
    NULL, NULL, 1,
    now() - interval '8 hours', now() - interval '8 hours'),
(4, 'Cadeira quebrada',
    'Uma cadeira da recepção quebrou o encosto e precisa de conserto ou substituição.',
    'MOBILIARIO', 'REVISADO', 'BAIXA', 4, 2, NULL, NULL, NULL,
    NULL, NULL, 1,
    now() - interval '3 days', now() - interval '1 day'),
(5, 'Infiltração no teto',
    'Mancha de infiltração crescendo no teto do corredor do 1º andar.',
    'ESTRUTURAL', 'AGUARDANDO_APROVACAO', 'CRITICA', 5, 1, NULL, NULL, NULL,
    NULL, NULL, 1,
    now() - interval '5 hours', now() - interval '5 hours')
ON CONFLICT (id) DO NOTHING;

INSERT INTO historicos (id, chamado_id, usuario_id, de_status, para_status, data_hora, observacao)
OVERRIDING SYSTEM VALUE
VALUES
(1, 1, 1, NULL, 'CONCLUIDO', now() - interval '5 days', NULL),
(2, 1, 3, 'REVISADO', 'EM_ANDAMENTO', now() - interval '4 days', NULL),
(3, 1, 5, 'AGUARDANDO_APROVACAO', 'REVISADO', now() - interval '4 days', NULL),
(4, 1, 1, NULL, 'AGUARDANDO_APROVACAO', now() - interval '5 days', NULL),
(5, 2, 4, 'REVISADO', 'EM_ANDAMENTO', now() - interval '6 hours', NULL),
(6, 2, 5, 'AGUARDANDO_APROVACAO', 'REVISADO', now() - interval '2 days', NULL),
(7, 2, 2, NULL, 'AGUARDANDO_APROVACAO', now() - interval '2 days', NULL),
(8, 3, 1, NULL, 'AGUARDANDO_APROVACAO', now() - interval '8 hours', NULL),
(9, 4, 5, 'AGUARDANDO_APROVACAO', 'REVISADO', now() - interval '1 day', NULL),
(10, 4, 2, NULL, 'AGUARDANDO_APROVACAO', now() - interval '3 days', NULL),
(11, 5, 1, NULL, 'AGUARDANDO_APROVACAO', now() - interval '5 hours', NULL)
ON CONFLICT (id) DO NOTHING;

-- Ajusta as sequências para continuar após os ids semeados.
SELECT setval('condominios_id_seq', COALESCE((SELECT MAX(id) FROM condominios), 1));
SELECT setval('usuarios_id_seq', COALESCE((SELECT MAX(id) FROM usuarios), 1));
SELECT setval('locais_id_seq', COALESCE((SELECT MAX(id) FROM locais), 1));
SELECT setval('chamados_id_seq', COALESCE((SELECT MAX(id) FROM chamados), 1));
SELECT setval('historicos_id_seq', COALESCE((SELECT MAX(id) FROM historicos), 1));
