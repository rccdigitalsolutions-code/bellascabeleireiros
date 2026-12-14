/* ============================================================================
   GET  /api/backup        -  Exporta backup completo (JSON) de todas as tabelas
   POST /api/backup        -  Restaura um backup (transacional, com validacao)
   ----------------------------------------------------------------------------
   Ambos exigem sessao de administrador. A funcao restaurar_backup faz a
   validacao de todas as tabelas ANTES de apagar qualquer coisa.
   ========================================================================== */

import {
  adminClient, json, lerCorpo, exigirMetodo, exigirAdmin, tratarErro
} from './_lib.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const sessao = await exigirAdmin(req, res);
      if (!sessao) return;

      const { data, error } = await sessao.cliente.rpc('exportar_backup');
      if (error) throw error;

      const nomeArquivo = `backup-bellas-${new Date().toISOString().slice(0, 10)}.json`;

      res.setHeader('Content-Disposition', `attachment; filename="${nomeArquivo}"`);
      return json(res, 200, {
        ok: true,
        arquivo: nomeArquivo,
        gerado_em: new Date().toISOString(),
        dados: data
      });
    }

    if (req.method === 'POST') {
      if (!exigirMetodo(req, res, 'POST')) return;
      const sessao = await exigirAdmin(req, res);
      if (!sessao) return;

      const corpo = await lerCorpo(req, 60);
      const dados = corpo.dados;

      if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
        return json(res, 400, { erro: 'Arquivo de backup invalido.' });
      }

      const { data, error } = await sessao.cliente.rpc('restaurar_backup', {
        p_dados: dados
      });
      if (error) throw error;

      if (!data || data.ok !== true) {
        return json(res, 400, { erro: (data && data.erro) || 'Nao foi possivel restaurar.' });
      }

      return json(res, 200, { ok: true, restaurado: data });
    }

    return exigirMetodo(req, res, 'GET'); // responde 405
  } catch (erro) {
    return tratarErro(res, erro, 'backup');
  }
}
