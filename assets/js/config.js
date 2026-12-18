// ============================================================================
// BELLA'S CABELEIREIROS - CONFIGURACAO DO SUPABASE (FRONTEND)
// ----------------------------------------------------------------------------
// Este arquivo e o UNICO ponto do site que contem as credenciais PUBLICAS.
// A chave publicavel (publishable) e segura para uso no navegador: ela so
// permite leitura de conteudo publico, porque todas as tabelas possuem RLS.
// A chave SECRETA (secret/service_role) NUNCA pode vir para este arquivo.
// ============================================================================

window.BELLA_CONFIG = {
  // URL do projeto Supabase (Settings > Geral > Project URL)
  SUPABASE_URL: 'https://ailenrlvviodcrixmsfu.supabase.co',

  // Chave publicavel (Settings > Chaves de API > chave publicavel)
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_Dhf2V-lCk--z8dMAucKgHQ_ukUTZwAz',

  // Numero do WhatsApp do salao no formato internacional (apenas digitos)
  // Usado apenas como ultimo recurso quando o banco esta indisponivel.
  // O numero oficial e o cadastrado no painel (secao WhatsApp).
  WHATSAPP_NUMERO: '5514996712093',

  // Identificacao do estabelecimento (usada em comprovantes e mensagens)
  EMPRESA_NOME: "Bella's Cabeleireiros",
  EMPRESA_CIDADE: 'Botucatu/SP',
  EMPRESA_ENDERECO: 'Rua Dr. Júlio Prestes, 251 - Alto, Botucatu/SP - CEP 18600-220'
};
