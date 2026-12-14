# Agendamento Online — 10 etapas

Fluxo completo em `agendar.html` + `assets/js/booking.js`, com validação feita
**no servidor** pelas funções SQL de `supabase/migrations/003_funcoes_agendamento.sql`.

---

## As 10 etapas

| # | Etapa | O que acontece |
|---|---|---|
| 1 | **Categoria** | Lista as categorias ativas de `categorias_servicos` (as 10 do salão). |
| 2 | **Serviço** | Mostra os serviços ativos da categoria, com preço, duração e descrição. Serviços `sob_consulta` não exibem valor. |
| 3 | **Profissional** | Lista os profissionais disponíveis que executam o serviço escolhido (tabela `funcionarios_servicos`), com foto, cargo e bio. |
| 4 | **Data** | Calendário mensal chamando `obter_dias_disponiveis(mes, ano, ...)`; só aparecem dias com pelo menos 1 horário livre. |
| 5 | **Horário** | Chama `obter_horarios_disponiveis(...)` e lista os horários livres daquele dia/profissional/serviço. |
| 6 | **Dados** | Nome, telefone (máscara com DDD) e e-mail opcional. Validação no cliente antes de avançar. |
| 7 | **Observações** | Campo livre + **checkbox de consentimento LGPD** (obrigatório) com link para a Política de Privacidade. |
| 8 | **Revisão** | Resumo de tudo escolhido + botão "Confirmar agendamento". |
| 9 | **Confirmação** | Chama `criar_agendamento(...)`; mostra erro claro se o horário tiver sido ocupado nesse meio-tempo. |
| 10 | **Concluído** | Comprovante na tela com protocolo, serviço, profissional, data, horário, duração e valor + botão **WhatsApp** com a mensagem pronta. |

A barra de progresso (`ol.etapas`) marca o passo ativo; voltar e avançar preservam
todas as escolhas.

---

## Regras de disponibilidade (tudo no banco)

A função `obter_horarios_disponiveis` só devolve um horário se **todas** as regras
abaixo forem satisfeitas:

1. **Data válida** — não é no passado e não ultrapassa `antecedencia_max_dias` (padrão 60).
2. **Horário de funcionamento da empresa** — o dia da semana tem que estar `abre: true`
   em `configuracoes_empresa.horarios` (terça–sábado 08h–18h por padrão).
3. **Janela do profissional** — existe linha ativa em `horarios_funcionarios` para
   aquele dia da semana. A janela efetiva é a **interseção** entre a janela do
   profissional e o horário da empresa.
4. **Pausa/intervalo** — slots que tocam `intervalo_inicio`–`intervalo_fim` são descartados.
5. **Folgas e bloqueios** — `bloqueios_agenda` sem hora cobre o dia inteiro;
   com hora, bloqueia só o intervalo informado.
6. **Duração + intervalo** — o serviço tem que terminar dentro da janela, e o
   espaço antes/depois respeita `tempo_entre_atendimentos_min`
   (ou `funcionarios.intervalo_atendimento_min`, se preenchido).
7. **Agendamentos existentes** — `pendente`, `confirmado` e `concluido` ocupam vaga
   (`cancelado` libera).
8. **Antecedência mínima** — para hoje, o horário precisa ser ≥
   `antecedencia_min_horas` (padrão 2h) a partir de agora (fuso `America/Sao_Paulo`).
9. **Profissional ativo** — `funcionarios.disponivel = true`.
10. **Passo dos slots** — a lista avança de `intervalo_slots_min` em
    `intervalo_slots_min` (padrão 30 min).

### Confirmação do agendamento

`criar_agendamento` roda em **uma única transação**:

- valida nome (≥ 2 caracteres) e telefone (≥ 10 dígitos com DDD);
- valida que o serviço está ativo, o profissional está disponível e
  **executa aquele serviço**;
- **revalida o horário dentro da transação** — se outra pessoa pegou o mesmo
  horário, o sistema responde *"Este horário não está mais disponível"*;
- usa `pg_advisory_xact_lock` por profissional+dia para serializar reservas
  simultâneas (dois cliques no mesmo horário nunca duplicam);
- reutiliza o cliente pelo telefone ou cria um novo registro em `clientes`;
- grava o agendamento com **status `pendente`** e origem `site`.

### Status

```
pendente → confirmado → concluido
    └──────→ cancelado (com motivo)
```

Gerenciados na seção **Agenda** do painel
([ADMIN.md](ADMIN.md#agenda-e-clientes)).

### Reagendar

O painel usa `reagendar_agendamento(id, data, horario)`, que aplica exatamente as
mesmas regras de disponibilidade, **excluindo o próprio agendamento** da contagem
(p_excluir_agendamento_id), para que o horário atual dele apareça como opção.

---

## Pré-requisitos (se a agenda estiver vazia)

Se a etapa 5 não mostrar **nenhum horário**, confira nesta ordem:

1. Existe pelo menos um **serviço ativo** com `duracao_min` preenchido?
2. Existe um **profissional disponível** vinculado àquele serviço?
3. Existem **horários de trabalho** (`Horários dos Profissionais`)?
   Use o botão **"Gerar horário padrão"** no painel.
4. O dia está `abre: true` nas **Configurações da Empresa**?
5. O profissional tem **bloqueio/folga** na data?

O **Dashboard** mostra um bloco "Próximos passos" com essas pendências.

---

## Teste rápido

```sql
-- rode no SQL Editor do Supabase para simular uma consulta
select * from public.obter_dias_disponiveis(
  'ID_DO_FUNCIONARIO', 'ID_DO_SERVICO', 2026, 1, null);

select * from public.obter_horarios_disponiveis(
  'ID_DO_FUNCIONARIO', 'ID_DO_SERVICO', current_date + 3, null, null);
```
