# Gestão de Ponto (GP)

Sistema do rail (sigla **GP**, ícone impressão digital) que acompanha a jornada. Ele **lê** o cadastro que já
existe e **não edita**:

| Dado | Dono | Como o GP usa |
|---|---|---|
| Colaboradores, cargo, departamento, filial | DP / RH | Quadro apurado: admissão concluída, ativo, não desligado |
| Escala (`work_schedule`) | CFG › Escalas | Jornada prevista do dia, horário de entrada e saída |
| Férias e afastamentos (`leave_request` aprovados) | RH / DP | Dia abonado (férias, atestado, licença) ou falta injustificada |
| Feriados nacionais | `BrazilianBusinessCalendar` | Dia sem jornada; horas trabalhadas viram crédito |

Código: frontend `gesint-frontend/src/modules/gp/`, backend `br.com.gesint.modules.gp`.

## Menu

| Seção | Tela | Rota | Permissão |
|---|---|---|---|
| — | Painel (aba fixa) | `/dashboard` com o GP ativo | `attendance:read` |
| Gestão de ponto | Controle de ponto | `/attendance` | `attendance:read` |
| | Solicitações de ajuste | `/attendance/requests` | `attendance:read` (decidir: `attendance:write`) |
| | Banco de horas | `/attendance/hour-bank` | `hourbank:read` |
| | Espelho de ponto | `/attendance/timesheets` | `timesheet:read` (fechar/reabrir: `timesheet:write`, PDF: `timesheet:export`) |
| | Agenda de ausências | `/attendance/calendar` | `attendance:read` |
| Relatórios | Status dos colaboradores | `/attendance/status` | `attendance:read` |
| Configurações | Preferências de ponto | `/attendance/settings` | `attendance:read` (salvar: `attendance:write`) |

Perfil de sistema: **Administrador Gestão de Ponto** (`role_type = ADMIN`, `system = PONTO`, authority `ADM:PONTO`)
cobre `attendance`, `hourbank`, `timesheet`, `notification`, `agenda` e `storage`. Produto comercial: chave `GP` em
`admin.product_system`.

O registro do próprio ponto (relógio do cabeçalho, Gesint Tick, página pública) exige só autenticação; `attendance:write`
é do gestor e não é mais concedido automaticamente a todo usuário.

## Apuração do dia

Fonte única: `AttendanceDayEvaluator` (lógica pura, testada em `AttendanceDayEvaluatorTest`), alimentado por
`AttendanceEvaluationService`. Painel, grid, banco de horas, espelho, relatórios e avisos usam o mesmo resultado.

1. **Prevista** = períodos da escala no dia da semana (0 em folga). Sem escala vinculada na admissão, usa a carga
   textual da admissão nos dias úteis (40h = 8h; 44h = 8h48; 12x36 = 12h).
2. **Trabalhada** = (saída − entrada) − intervalo. Jornada que passa da meia-noite soma 24h.
3. **Situação** do dia:

| Situação | Regra |
|---|---|
| Completo | entrada e saída registradas (e intervalo fechado, se houver) |
| Incompleto | dia passado com marcação faltando; não inventa horas |
| Sem registro | dia de trabalho passado sem marcação e sem justificativa |
| Em andamento | hoje, jornada aberta (não mexe no saldo até fechar) |
| Folga / Feriado | sem jornada prevista; trabalho nesses dias é crédito integral |
| Férias / Afastamento | abonado: nem crédito nem débito |
| Falta | afastamento do tipo falta injustificada: débito da jornada |

4. **Tolerância** (Preferências, padrão 10 min, máximo 60): variação diária até a tolerância não gera saldo
   (CLT, art. 58, § 1º). Atraso e saída antecipada só viram alerta acima dela.
5. **Destino do saldo** (Preferências):
   - Banco de horas ligado: diferença positiva é crédito e negativa é débito no banco. Só vira hora extra paga o que o
     RH aprovar como "Hora extra" na solicitação de ponto fora da escala.
   - Banco desligado e horas extras ligadas: diferença positiva é hora extra; negativa é falta de horas.
6. **Alertas** do dia: acima de 10h trabalhadas; mais de 2h além da jornada (art. 59); jornada acima de 6h sem
   intervalo ou com intervalo menor que 1h (art. 71); bloco contínuo acima de 6h; descanso menor que 11h desde a
   jornada anterior (art. 66); atraso; saída antecipada; ajuste aguardando decisão.
7. **Pendência** = incompleto, sem registro ou ajuste aguardando decisão. É o número da coluna Pendências.

No **Histórico de ponto** (Controle de ponto › colaborador) as linhas ficam agrupadas por semana do
período selecionado: blocos de 7 dias a partir da data inicial, e a última semana fica com os dias que sobram (novembro:
1–7, 8–14, 15–21, 22–28 e 29–30). Um dia sem marcação que tem solicitação de ajuste (ex.: sábado fora da escala)
aparece como linha própria, com o ajuste no accordion; é o que explica a tag "Ajuste pendente" da listagem. Espelho de
ponto e Banco de horas levam ao Histórico pelo botão "Ir para o Histórico de ponto" da linha, que é onde a marcação se corrige.

## Banco de horas

Saldo derivado, sem lançamento editável: soma dos saldos diários desde o **início da apuração** (Preferências; padrão
1º de janeiro do ano corrente). Corrige-se o saldo corrigindo o ponto. A grid do Controle de ponto mostra o saldo
acumulado até o fim do período: `+08h23` em verde, `-08h23` em vermelho.

O livro-razão com vigência, compensação e fechamento descrito em `docs/analise/plano-banco-de-horas-2026-08-26.md`
continua como evolução; o saldo derivado é compatível com ele (a apuração diária é a fonte dos lançamentos).

## Espelho de ponto

Documento por colaborador e período (`attendance_timesheet`) com ciclo:

- **Aberto**: marcações podem ser ajustadas.
- **Fechado**: guarda os totais do momento e trava criar, editar, excluir e aprovar ajuste de ponto em qualquer dia do
  período (`ATTENDANCE_PERIOD_CLOSED`). Só fecha sem pendência (`TIMESHEET_HAS_PENDING`); o fechamento em lote fecha
  quem está em dia e informa quem ficou aberto.
- **Reabrir** exige motivo, registrado na trilha de auditoria (`REOPEN`). Fechar grava `CLOSE`; gerar o PDF grava
  `EXPORT`.

PDF (OpenPDF, `TimesheetPdfRenderer`): empregador e CNPJ, situação (prévia aberta ou fechado em), identificação, faixa de
totais, tabela diária com situação e alertas, banco de horas (saldo anterior, gerado, final), limites da CLT no
período, nota da regra de tolerância e campos de assinatura.

## Avisos

| Aviso | Quando | Para quem | Canal |
|---|---|---|---|
| Ponto de ontem precisa de atenção | diário 07:30 (`gesint.attendance.health.cron`) | colaborador com usuário vinculado | sino; e-mail se ligado |
| Saúde do ponto em dd/mm | diário 07:30 | caixa do RH, por filial | sino; e-mail para os destinatários do resumo |
| Perto de 10 horas / hora de fazer o intervalo | a cada 15 min, 05h–23h (`gesint.attendance.near-limits.cron`) | colaborador | sino |
| Ajuste de ponto pendente (ou ponto fora da escala) | no envio do pedido (ERP, Tick ou Portal do Colaborador); de hora em hora (`gesint.notifications.refresh.cron`) e ao abrir o sino recriam o que faltar | caixa do RH, só `attendancerequest:read` | sino |
| Ajuste aprovado / recusado | na decisão | colaborador | sino |
| Férias a vencer | de hora em hora | caixa do RH | sino |

Cada aviso tem chave única (tipo, referência, dia): o job reenvia atualizando a mesma notificação, sem duplicar. O RH
pode disparar o resumo de ontem em Preferências de ponto › "Enviar avisos de ontem agora".

E-mail usa o SMTP da plataforma (Admin › E-mail). Sem SMTP configurado, os avisos ficam só no sino.

## Assistente de I.A.

O assistente conhece o GP por três fontes, todas em `gesint-backend/src/main/resources/assistant/`:

- `time-management.md`: telas, permissões, cálculo do dia, banco, espelho, avisos, exemplos e dúvidas comuns. Entra no
  prompt só quando a conversa é sobre ponto (`TimeManagementQuestion`: menu do GP aberto ou uma das 4 últimas falas
  sobre ponto), junto com a data de hoje.
- `knowledge-catalog.json`: um item por tela do GP (`gp-*`) e itens de regra (cálculo do dia, alertas da CLT, registro
  do próprio ponto). Abertura pelo menu e pergunta "onde fica" usam esse texto. Outras perguntas de ponto vão para o
  modelo.
- `route-guide.md`: seção GP do rail. Pedido de link para registrar o ponto responde com o Portal do Colaborador
  (`https://www.{domínio}/colaborador`), não com o Controle de ponto. A antiga página pública `/ponto` da empresa
  foi desligada e só redireciona para o portal.
- Cliente sem o produto no contrato: o catálogo diz de qual sistema é a pergunta e o contrato filtra.
  Se o produto não está contratado, o assistente não explica o módulo: diz que o recurso está naquele
  sistema, sugere contratar com a Gesint e encerra com o site (`https://www.gesint.com.br`). Vale para
  qualquer sistema do catálogo que seja um produto comercial, sem lista própria na barragem.
- Registrar o próprio ponto não entra nessa barragem. O item `gp-clock-in` vale sem o produto
  (`availableWithoutContract`): relógio do cabeçalho, Gesint Tick ou página da empresa. Se essa fala
  casa pelo menos tanto quanto as telas de gerenciamento, a resposta explica o registro e manda o link.
  Controle, banco, espelho, ajustes, painel e preferências continuam no Gestão de Ponto.

Consultas (só leitura, mesma apuração das telas):

| Skill | O que responde | Permissão |
|---|---|---|
| `consult_collaborator_attendance` | Dias, marcações, saldo, alertas, pendências, banco acumulado e espelho de uma pessoa no período (até 93 dias) | `attendance:read` para outra pessoa; o próprio ponto só exige usuário vinculado que entra no quadro. O vínculo do administrador do sistema fica de fora. Espelho só com `timesheet:read` |
| `consult_attendance_status` | Panorama do Painel ou a lista de um status do relatório Status dos colaboradores | `attendance:read` |
| `diagnose_attendance_listing` | Por que alguém não aparece para lançar ponto | `attendance:read`, `collaborator:read` ou `collaborator:picker` |

Quando uma regra do GP mudar, atualize `time-management.md` e o item `gp-*` da tela junto com este documento.

## Notificações: regras de acesso

- Na caixa do RH (`recipient_user_id` nulo) cada aviso só aparece para quem tem a permissão da tela para onde ele
  leva (`NotificationInboxAccess`), no sino, na contagem e ao marcar como lida:

  | Aviso | Permissão |
  |---|---|
  | Ajuste de ponto pendente / ponto fora da escala | `attendancerequest:read` (Solicitações de ajuste) |
  | Saúde do ponto | `attendance:read` |
  | Férias a vencer | `leave:read` |
  | Prazo do kanban de candidaturas | `jobvacancyapplication:read` |
  | Outros (sem dono definido) | qualquer acesso de gestão: `attendance:read`, `attendancerequest:read`, `leave:read`, `collaborator:read`, `admission:read` ou `jobvacancyapplication:read` |

  Admin global vê todos. `notification:read`, que todo usuário vinculado a colaborador recebe para a caixa pessoal, não
  basta.
- Quem tem acesso de gestão recebe `notification:read` e `notification:write` mesmo sem "Notificações" no perfil
  (`BranchAccessResolver` e filtro do JWT): sem o sino, o aviso de pedido pendente nunca chegaria a quem decide.
- Pedido de ajuste feito sem filial ativa (Portal do Colaborador) fica na filial do registro corrigido ou, sem ele, na
  do colaborador. Sem isso ele sumia da fila "Solicitações de ajuste" e do sino.
- Alterar o prazo de "férias a vencer" exige `notification:write` e acesso à caixa do RH.
- Notificação criada por job recebe a filial do colaborador (ou da candidatura); sem filial ela ficava invisível no sino.

## Registro pelo colaborador

O colaborador registra e acompanha o próprio ponto no **Portal do Colaborador** (`www.gesint.com.br/colaborador`).
Acesso, login e organização das APIs do portal: `docs/modulos/portal-do-colaborador.md`.
