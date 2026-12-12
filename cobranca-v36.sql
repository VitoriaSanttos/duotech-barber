-- v36 · Cobrança dos planos (já rodado no banco do Thiago; guardado aqui para registro)
alter table planos_cliente_usos add column if not exists cobranca_aviso_em timestamptz;
-- funções: cobranca_lista(), cobranca_baixa(uuid, text), cobranca_aviso(uuid)  (só administrador; usa _clube_renovar para a baixa)
