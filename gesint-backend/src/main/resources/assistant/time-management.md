<!-- auth: * -->
# Gestão de Ponto (GP)

Registrar o próprio ponto é pelo relógio do cabeçalho, pelo aplicativo Gesint Tick ou pelo Portal do Colaborador.

<!-- auth: attendance:read -->
### Painel

- Cartões de agora: Trabalhando agora, Atrasados (já passou o horário da escala mais a tolerância e não há entrada),
  Em hora extra, Ausentes hoje (férias, afastamento ou falta). Cada cartão abre o Status dos colaboradores.
- Horas extras: horas além da jornada, dias acima de 10h e dias com mais de 2h extras (CLT art. 59).
- Intervalo: menos de 1h, sem intervalo e 6h seguidas (CLT art. 71).
- Escala: interjornada menor que 11h (art. 66), absenteísmo, dias sem registro e incompletos.
- Ajustes pendentes: solicitações dos últimos 90 dias aguardando decisão.
- Banco de horas: soma dos saldos positivos e negativos até o fim do período, com quantas pessoas em cada lado.
- Quem pede atenção: até 6 pessoas com mais pendências e alertas no período.

### Controle de ponto

- Listagem: Colaborador (com selos Em férias, Afastado e Ajuste pendente), Escala, Horas trabalhadas, Horas extras
  (só quando a empresa paga hora extra), Banco de horas (acumulado até o fim do período, verde positivo e vermelho
  negativo) e Pendências ("Em dia" ou a quantidade de dias a resolver).
- O botão de abrir da linha leva ao **Histórico de ponto** do colaborador. O botão "+ Histórico de ponto" abre o
  histórico sem colaborador escolhido.
- No Histórico, os dias ficam agrupados por semana: blocos de 7 dias a partir da data inicial do período, e a última
  semana fica com os dias que sobram (ex.: novembro fica 1–7, 8–14, 15–21, 22–28 e 29–30).
- Colunas do histórico: Data, Entrada, Saída (do intervalo), Retorno, Fim expediente. Quem pode editar ponto clica na
  célula e digita o horário. Lançar em dia fora da escala pede confirmação, porque vira banco de horas ou hora extra.
- Um dia sem marcação que tem solicitação de ajuste aparece como linha própria, com o pedido no accordion. Isso explica
  o selo "Ajuste pendente" na listagem.
- Espelho de ponto e Banco de horas levam ao Histórico pelo botão "Ir para o Histórico de ponto".

<!-- auth: attendancerequest:read -->
### Solicitações de ajuste

- Tipos: Ajuste de horário, Abono do dia, Atestado, Afastamento, Banco de horas, Ponto fora da escala, Outro.
- O detalhe mostra Original x Solicitado para Entrada, Saída almoço, Retorno almoço, Saída e a justificativa.
- Aprovar aplica o pedido ao ponto. Ponto fora da escala exige escolher **Banco de horas** ou **Hora extra** antes de
  aprovar. Abono, atestado e afastamento aprovados deixam o dia abonado (jornada cumprida, sem crédito nem débito).
- Recusar exige motivo, que fica na auditoria. O colaborador recebe aviso no sino nas duas decisões.
- Não dá para aprovar ajuste de dia que está em espelho fechado. Reabra o espelho antes.
- O colaborador pede ajuste pelo Gesint Tick ou pelo histórico: escolhe o dia, altera ao menos um horário e informa o
  motivo (Esquecimento de registro, Erro no horário registrado, Sem conexão no momento, Registro em equipamento
  incorreto, Orientação do gestor ou Outro).

<!-- auth: hourbank:read -->
### Banco de horas

- Colunas: Escala, Saldo anterior (acumulado antes do período), Créditos, Débitos, Saldo do período e Banco de horas
  (acumulado até o fim do período).
- "Ver extrato" abre dia a dia: Previsto, Trabalhado, Saldo do dia e Acumulado.
- Não existe lançamento manual no banco. Para mudar o saldo, corrige-se o ponto do dia.
- Se a empresa desligou o banco de horas em Preferências, a tela mostra que ela não usa banco.

<!-- auth: timesheet:read -->
### Espelho de ponto

- Colunas: Escala, Trabalhado, Horas extras (se paga), Banco no período, Pendências e Situação (Aberto ou Fechado).
- **Aberto**: marcações podem ser ajustadas.
- **Fechado**: guarda os totais e trava criar, editar, excluir e aprovar ajuste em qualquer dia do período.
- Só fecha depois do último dia do período e sem pendências. "Fechar espelhos" em lote fecha quem está em dia e informa
  quem ficou aberto.
- **Reabrir** exige motivo, registrado na auditoria. Fechar e gerar PDF também ficam registrados.
- O PDF traz empregador e CNPJ, situação, identificação, totais, tabela diária com situação e alertas, banco de horas
  (saldo anterior, gerado e final), limites da CLT, a regra de tolerância e campos de assinatura.

<!-- auth: absencecalendar:read -->
### Agenda de ausências

Calendário do mês com Férias, Afastamentos e Faltas (filtro por tipo) e os feriados. Clicar no evento leva à tela de
origem (Férias ou Afastamento). A agenda só mostra; o lançamento é feito no RH.

<!-- auth: attendancestatus:read -->
### Status dos colaboradores

- Visão **Hoje**: Trabalhando, Em intervalo, Atrasados, Em hora extra, Saída antecipada, Ausentes hoje.
- Visão **Período**: Absenteísmo, Horas além da jornada, Acima de 10 horas, Mais de 2h extras, 6 horas sem pausa, Sem
  intervalo, Intervalo menor que 1 hora, Interjornada menor que 11h, Atrasos, Saídas antecipadas, Dias sem registro,
  Marcações incompletas.
- Exportar a lista exige a permissão de exportar ponto.

<!-- auth: attendancesettings:read -->
### Preferências de ponto

- Registro de ponto: Exigir foto (selfie no Gesint Tick e no Portal do Colaborador) e Exigir localização (o Tick só registra
  com latitude e longitude).
- Jornada e saldo: Tolerância diária (0 a 60 min, padrão 10), Banco de horas com Início da apuração (padrão 1º de
  janeiro do ano corrente) e Horas extras pagas em folha.
- Avisos no sistema: Avisar o colaborador, Avisar perto do limite, Resumo diário para o RH.
- Avisos por e-mail: E-mail para o colaborador, Resumo diário por e-mail (com destinatários) e o botão "Enviar avisos
  de ontem agora". Sem servidor de e-mail configurado pela Gesint, os avisos ficam só no sino.
- As escalas não ficam aqui. Ficam em Configurações › Escalas.

<!-- auth: * -->
## Registro do próprio ponto

- **Relógio do cabeçalho** (Registro de ponto): abre a câmera e registra a próxima marcação do dia.
- **Gesint Tick** (aplicativo): registra com foto e localização, conforme as Preferências, e permite pedir ajuste.
- **Portal do Colaborador** (site da Gesint, `/colaborador`): o colaborador entra com o código da empresa, o CPF e o
  PIN e registra com a selfie, seguindo as Preferências de foto e localização. Quando pedirem o link, responda com o
  endereço do portal. Não existe mais página pública de ponto no endereço da empresa, e o portal não é o Controle de
  ponto.
- A ordem das marcações é sempre: entrada, saída para o intervalo, retorno do intervalo, fim do expediente. Depois da
  quarta marcação a jornada do dia está concluída e não aceita outra.
- Registrar em dia fora da escala (folga, por exemplo) grava o ponto e cria sozinho uma solicitação "Ponto fora da
  escala". O RH decide se vira banco de horas ou hora extra.
- Sem usuário vinculado a colaborador, o registro não é possível.

<!-- auth: attendance:read -->
## Como o dia é calculado

Todas as telas (Painel, Controle de ponto, Banco de horas, Espelho, Status e avisos) usam o mesmo cálculo.

1. **Jornada prevista**: soma dos períodos da escala naquele dia da semana (0 em folga). Sem escala na admissão, usa a
   carga horária da admissão nos dias úteis: 40h semanais = 8h por dia; 44h = 8h48; 12x36 = 12h; carga não informada =
   8h. Sábado e domingo ficam sem jornada nesse caso. Feriado nacional tem jornada 0.
2. **Horas trabalhadas** = (fim do expediente − entrada) − intervalo. Jornada que passa da meia-noite é contada
   corretamente (ex.: 22:00 às 06:00 = 8h, antes do intervalo).
3. **Diferença do dia** = trabalhadas − prevista.
4. **Tolerância**: se a diferença, para mais ou para menos, for de até a tolerância (padrão 10 min), o dia fica zerado.
   Acima dela, conta a diferença inteira, não só o excesso. Ex.: tolerância 10, trabalhou 8h08 de 8h → 00h00; trabalhou
   8h15 → +00h15. Atraso e saída antecipada só viram alerta acima da tolerância (CLT art. 58 §1º admite até 10 min).
5. **Destino do saldo**:
   - Banco de horas ligado: diferença positiva é crédito e negativa é débito no banco. Só vira hora extra paga o que o RH
     aprovar como "Hora extra" num ponto fora da escala.
   - Banco desligado e hora extra ligada: positiva é hora extra; negativa é falta de horas.
   - Os dois desligados: o saldo positivo fica registrado como banco e a falta como falta de horas.
6. **Folga e feriado trabalhados**: tudo o que foi trabalhado é crédito (ou hora extra), porque a prevista é 0.

### Situações do dia

| Situação | Quando | Efeito no saldo |
|---|---|---|
| Completo | entrada e fim do expediente registrados (e intervalo fechado, se começou) | diferença com tolerância |
| Incompleto | dia passado com marcação faltando (ex.: entrada sem saída, intervalo sem retorno) | não inventa horas; fica pendente até o ajuste |
| Sem registro | dia de trabalho passado sem marcação e sem justificativa | débito da jornada inteira |
| Em andamento | hoje, com a jornada aberta | não mexe no saldo até fechar |
| Aguardando entrada | hoje ou futuro, ainda sem marcação | nenhum |
| Folga / Feriado | sem jornada prevista | trabalho é crédito integral |
| Férias | férias aprovadas | nem crédito nem débito |
| Afastamento | afastamento, atestado ou licença aprovados, ou abono aprovado | jornada conta como cumprida |
| Falta | afastamento lançado como falta injustificada | débito da jornada |
| Antes da admissão | dia anterior à data de admissão | não conta |

**Pendência** = dia Incompleto, Sem registro ou com ajuste aguardando decisão. É o número da coluna Pendências e o que
impede fechar o espelho.

<!-- auth: attendancestatus:read -->
### Alertas do dia (limites da CLT)

| Alerta | Regra |
|---|---|
| Acima de 10h | mais de 10 horas trabalhadas no dia (art. 59) |
| Mais de 2h extras | mais de 2 horas além da jornada prevista (art. 59) |
| Sem intervalo | jornada acima de 6h sem nenhum intervalo (art. 71) |
| Intervalo curto | jornada acima de 6h com intervalo menor que 1h (art. 71) |
| 6h seguidas | um bloco contínuo de trabalho acima de 6h, antes ou depois do intervalo |
| Interjornada | menos de 11h de descanso desde o fim da jornada anterior (art. 66) |
| Atraso | entrada depois do horário da escala além da tolerância (entrada mais de 12h depois é tratada como outro turno) |
| Saída antecipada | fim do expediente antes do horário da escala além da tolerância |
| Ajuste pendente | há solicitação aguardando decisão para o dia |

Alerta não muda o saldo. Ele avisa que um limite foi passado.

<!-- auth: hourbank:read -->
### Banco de horas

Saldo acumulado = soma dos saldos de banco de cada dia desde o **início da apuração** até a data consultada. Antes do
início, nada entra. Formato: `+08h23` (crédito, verde) e `-08h23` (débito, vermelho). Saldo anterior é o acumulado
antes do período escolhido; saldo final = saldo anterior + créditos − débitos do período.

<!-- auth: attendancestatus:read -->
### Absenteísmo

Percentual = horas de falta ÷ horas previstas dos dias que contam × 100. Contam os dias com jornada prevista, exceto o
dia em andamento e o que ainda não começou. Faltas são os dias Sem registro e Falta. Férias e afastamentos aprovados
não são falta.

<!-- auth: attendance:read -->
## Exemplos de cálculo

- Escala 08:00–12:00 e 13:00–17:00 (prevista 8h), tolerância 10. Marcações 08:05, 12:00, 13:00, 17:20: trabalhadas 8h15,
  diferença +15 min (acima da tolerância) → +00h15 no banco. Atraso de 5 min não gera alerta.
- Mesma escala, marcações 08:25, 12:00, 13:00, 17:00: trabalhadas 7h35, diferença −25 → −00h25 no banco e alerta de
  atraso de 25 min.
- Marcações 08:00, 12:00, 12:30, 17:00: intervalo de 30 min numa jornada de 8h30 → alerta de intervalo curto; +00h30.
- Saída às 23:00 num dia e entrada às 08:00 no seguinte: 9h de descanso → alerta de interjornada.
- Domingo de folga trabalhado das 08:00 às 12:00 → +04h00 (fora da escala; o RH escolhe banco ou hora extra na
  aprovação).
- Entrada às 08:00 sem fim do expediente num dia passado → Incompleto, sem horas no saldo, até o ajuste.
- Dia útil sem nenhuma marcação nem afastamento → Sem registro, −08h00.
- Atestado aprovado no dia → Afastamento, jornada cumprida, 00h00.

<!-- auth: attendancesettings:read -->
## Avisos

| Aviso | Quando | Para quem |
|---|---|---|
| Ponto de ontem precisa de atenção | todo dia às 07:30 | colaborador com usuário vinculado (sino; e-mail se ligado) |
| Saúde do ponto | todo dia às 07:30 | RH, por filial (sino; e-mail para os destinatários do resumo) |
| Perto de 10 horas / hora de fazer o intervalo | a cada 15 min, das 05h às 23h | colaborador (sino) |
| Ajuste de ponto pendente | assim que o colaborador envia o pedido (ERP, Tick ou Portal do Colaborador) | só quem tem acesso a Solicitações de ajuste (sino) |
| Ajuste aprovado / recusado | na decisão | colaborador (sino) |

Cada aviso é atualizado em vez de duplicado. O RH pode enviar o resumo de ontem na hora em Preferências de ponto.

<!-- auth: attendance:read -->
## Dúvidas frequentes

- **Por que o banco está negativo?** Dias Sem registro, Falta, atrasos e saídas antecipadas acima da tolerância geram
  débito. Corrija o ponto ou lance o afastamento/abono do dia.
- **Por que o dia não gerou saldo?** A diferença ficou dentro da tolerância, o dia está Incompleto, Em andamento
  ou abonado (férias ou afastamento aprovados).
- **Por que não consigo alterar a marcação?** O período está fechado ou falta a permissão de editar o ponto.
- **Por que fulano não aparece no ponto?** Só entra quem tem admissão concluída, está ativo e não foi desligado. O
  usuário administrador do sistema também fica fora.
- **Por que a pessoa aparece como atrasada?** Passou o horário de entrada da escala mais a tolerância e ainda não há
  entrada hoje.
- **Por que o dia está como Sem registro se ela estava de férias?** As férias precisam estar aprovadas no RH para o dia
  ser abonado.
- **Onde está o horário previsto?** Na escala vinculada à admissão do colaborador. Sem escala, o ponto usa a carga
  horária da admissão nos dias úteis.
