/* ============================================================================
   GET   /api/admin-users  -  Lista usuarios do sistema + papel administrativo
   POST  /api/admin-users  -  Cria um usuario administrador
   PATCH /api/admin-users  -  Promove/rebaixa ou desativa um usuario
   ----------------------------------------------------------------------------
   A gestao de autenticacao usa a API Admin do Supabase com service_role.
   O papel (admin/usuario) fica em usuarios_perfis.
   ========================================================================== */

import { adminClient, json, lerCorpo, exigirMetodo, exigirAdmin, tratarErro } from './_lib.js';

export default async function handler(req, res) {
  try {
    if (exigirMetodo(req, res, 'GET')) {
      const sessao = await exigirAdmin(req, res);
      if (!sessao) return;

      const { data, error } = await sessao.cliente.auth.admin.listUsers({
        page: 1,
        perPage: 100
      });
      if (error) throw error;

      const { data: perfis } = await sessao.cliente
        .from('usuarios_perfis')
        .select('id, role, nome, ativo, funcionario_id');

      const mapa = {};
      (perfis || []).forEach(p => { mapa[p.id] = p; });

      const usuarios = (data.users || []).map(u => ({
        id: u.id,
        email: u.email,
        nome: (mapa[u.id] && mapa[u.id].nome) || u.user_metadata?.nome || '',
        papel: (mapa[u.id] && mapa[u.id].role) || 'profissional',
        ativo: mapa[u.id] ? mapa[u.id].ativo !== false : true,
        funcionario_id: (mapa[u.id] && mapa[u.id].funcionario_id) || null,
        criado_em: u.created_at,
        ultimo_acesso: u.last_sign_in_at,
        confirmado: !!u.email_confirmed_at
      }));

      return json(res, 200, { ok: true, usuarios });
    }

    if (exigirMetodo(req, res, 'POST')) {
      const sessao = await exigirAdmin(req, res);
      if (!sessao) return;

      const corpo = await lerCorpo(req, 1);
      const email = String(corpo.email || '').trim().toLowerCase();
      const senha = String(corpo.senha || '');
      const nome = String(corpo.nome || '').trim();
      const papel = corpo.papel === 'admin' ? 'admin' : 'profissional';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json(res, 400, { erro: 'E-mail invalido.' });
      }
      if (senha.length < 8) {
        return json(res, 400, { erro: 'A senha deve ter pelo menos 8 caracteres.' });
      }

      const { data, error } = await sessao.cliente.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: { nome, role: papel }
      });
      if (error) {
        return json(res, 400, { erro: traduzirErroAuth(error.message) });
      }

      // O trigger handle_novo_usuario ja cria o perfil; garante papel e nome
      await sessao.cliente.from('usuarios_perfis').upsert({
        id: data.user.id,
        nome,
        email,
        role: papel,
        ativo: true
      });

      return json(res, 201, { ok: true, id: data.user.id });
    }

    if (exigirMetodo(req, res, 'PATCH')) {
      const sessao = await exigirAdmin(req, res);
      if (!sessao) return;

      const corpo = await lerCorpo(req, 1);
      const id = String(corpo.id || '');
      if (!id) return json(res, 400, { erro: 'Usuario nao identificado.' });

      if (id === sessao.usuario.id && corpo.papel === 'profissional') {
        return json(res, 400, { erro: 'Voce nao pode remover o proprio acesso administrativo.' });
      }

      if (corpo.papel === 'admin' || corpo.papel === 'profissional') {
        const { error } = await sessao.cliente
          .from('usuarios_perfis')
          .update({ role: corpo.papel, ativo: corpo.ativo !== false })
          .eq('id', id);
        if (error) throw error;
      }

      if (corpo.desativado === true) {
        const { error } = await sessao.cliente.auth.admin.updateUserById(id, {
          ban_duration: '87600h' // ~10 anos: desativacao efetiva
        });
        if (error) throw error;
      } else if (corpo.desativado === false) {
        const { error } = await sessao.cliente.auth.admin.updateUserById(id, {
          ban_duration: 'none'
        });
        if (error) throw error;
      }

      return json(res, 200, { ok: true });
    }

    return json(res, 405, { erro: 'Metodo nao permitido.' });
  } catch (erro) {
    return tratarErro(res, erro, 'admin-users');
  }
}

function traduzirErroAuth(msg) {
  const m = String(msg || '').toLowerCase();
  if (m.includes('already registered') || m.includes('already been registered')) {
    return 'Ja existe um usuario com este e-mail.';
  }
  if (m.includes('password')) return 'Senha nao atende aos requisitos de seguranca.';
  return msg || 'Nao foi possivel criar o usuario.';
}
