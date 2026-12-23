// A prova do chat que cria gastos e tarefas: casos escritos à mão, à parte do gerador de treino.
// Cada caso diz em que dia a frase foi escrita (`hoje`) e o que deveria sair. O prazo esperado é escrito como
// a DATA que a pessoa quis dizer; quem converte em "dias a partir de hoje" é o avaliador (`diasAte`).
// Um teste (prova-chat.test.mjs) confere se o dia da semana e o dia do mês citados na frase batem com a data.
//
// Itens:
//   G(valor, ...envelopes)  gasto já feito; `envelopes` lista os aceitos (null = sem envelope)
//   T(dia, hora, extras)    tarefa; `extras`: { valor, sentido, feito }
//   N()                     não cria nada

const G = (valor, ...envelopes) => ({ acao: "gasto", valor, envelope: envelopes });
const T = (dia, hora = null, extras = {}) => ({
  acao: "tarefa",
  dia,
  hora,
  valor: null,
  sentido: null,
  feito: false,
  ...extras,
});
const FEITA = { feito: true };
const PAGAR = (valor) => ({ valor, sentido: "expense" });
const RECEBER = (valor) => ({ valor, sentido: "income" });
const N = () => ({ acao: "fora" });
const caso = (grupo, hoje, frase, ...itens) => ({ grupo, hoje, frase, itens });

// Dias de partida, com o dia da semana (conferido no teste).
const QUA = "2026-12-02"; // quarta
const QUI_VIRADA = "2026-12-31"; // quinta, amanhã é 2027
const SAB_FIM_DE_FEV = "2027-02-27"; // sábado, amanhã é 28/02 de um ano comum
const SEG_BISSEXTO = "2028-02-28"; // segunda, amanhã é 29/02
const TER_JUNHO = "2027-06-15"; // terça
const SEX_OUTUBRO = "2027-10-08"; // sexta
const SEX_FIM_DE_ANO = "2028-12-29"; // sexta, a segunda seguinte é 2029
const DOM_NATAL = "2026-12-20"; // domingo

export const cases = [
  // ---- Gasto que já aconteceu (o app já sabia fazer; agora com a data na mensagem)
  caso("gasto", QUA, "gastei 43 no mercado hoje", G(43, "Mercado")),
  caso("gasto", QUA, "paguei 120 na consulta", G(120, "Saúde")),
  caso("gasto", QUA, "uber de 18,50 pra ir ao trabalho", G(18.5, "Transporte")),
  caso("gasto", QUA, "almocei e deu 32 reais", G(32, "Restaurantes")),
  caso("gasto", QUA, "comprei remédio por 27,90 na farmácia", G(27.9, "Saúde")),
  caso("gasto", QUA, "o netflix veio 55,90", G(55.9, "Assinaturas")),
  caso("gasto", QUA, "troquei o pneu da moto, 350", G(350, "Transporte", null)),
  caso("gasto", QUA, "dei 15 de gorjeta", G(15, null, "Restaurantes")),
  caso("gasto", QUA, "ração do gato 64 reais", G(64, null)),
  caso("gasto", QUA, "fui ao cinema, 38 o ingresso", G(38, "Lazer")),
  caso("gasto", QUA, "paguei o aluguel", G(null, "Moradia")),

  // ---- Tarefa com dia
  caso("tarefa com dia", QUA, "reunião sexta", T("2026-12-04")),
  caso("tarefa com dia", QUA, "dentista dia 20", T("2026-12-20")),
  caso("tarefa com dia", QUA, "ligar pro João amanhã", T("2026-12-03")),
  caso("tarefa com dia", QUA, "entregar o relatório depois de amanhã", T("2026-12-04")),
  caso("tarefa com dia", QUA, "buscar a encomenda daqui a 10 dias", T("2026-12-12")),
  caso("tarefa com dia", QUA, "consulta com a Ana segunda", T("2026-12-07")),
  caso("tarefa com dia", QUA, "renovar a carteira de motorista dia 5", T("2026-12-05")),
  caso("tarefa com dia", QUA, "comprar o presente de natal até dia 24", T("2026-12-24")),
  caso("tarefa com dia", QUA, "faxina no sábado", T("2026-12-05")),
  caso("tarefa com dia", QUI_VIRADA, "arrumar a mala amanhã", T("2027-01-01")),
  caso("tarefa com dia", QUI_VIRADA, "pagar o IPTU dia 10", T("2027-01-10")),
  caso("tarefa com dia", QUI_VIRADA, "médico segunda", T("2027-01-04")),
  caso("tarefa com dia", QUI_VIRADA, "ligar pro banco depois de amanhã", T("2027-01-02")),
  caso("tarefa com dia", SAB_FIM_DE_FEV, "devolver o livro amanhã", T("2027-02-28")),
  caso("tarefa com dia", SAB_FIM_DE_FEV, "dentista depois de amanhã", T("2027-03-01")),
  caso("tarefa com dia", SAB_FIM_DE_FEV, "reunião dia 10", T("2027-03-10")),
  caso("tarefa com dia", SAB_FIM_DE_FEV, "viagem sexta", T("2027-03-05")),
  caso("tarefa com dia", SEG_BISSEXTO, "entregar o trabalho amanhã", T("2028-02-29")),
  caso("tarefa com dia", SEG_BISSEXTO, "marcar a vacina depois de amanhã", T("2028-03-01")),
  caso("tarefa com dia", SEG_BISSEXTO, "aniversário da Bia dia 29", T("2028-02-29")),
  caso("tarefa com dia", SEG_BISSEXTO, "treino sexta", T("2028-03-03")),
  caso("tarefa com dia", TER_JUNHO, "festa junina sábado", T("2027-06-19")),
  caso("tarefa com dia", TER_JUNHO, "pagar a escola dia 20", T("2027-06-20")),
  caso("tarefa com dia", TER_JUNHO, "reunião quinta", T("2027-06-17")),
  caso("tarefa com dia", TER_JUNHO, "voltar ao médico daqui a duas semanas", T("2027-06-29")),
  caso("tarefa com dia", TER_JUNHO, "dia 30 fechar o mês", T("2027-06-30")),
  caso("tarefa com dia", SEX_OUTUBRO, "churrasco domingo", T("2027-10-10")),
  caso("tarefa com dia", SEX_OUTUBRO, "dia 12 ir ao parque", T("2027-10-12")),
  caso("tarefa com dia", SEX_OUTUBRO, "prova segunda", T("2027-10-11")),
  caso("tarefa com dia", SEX_FIM_DE_ANO, "preparar a ceia amanhã", T("2028-12-30")),
  caso("tarefa com dia", SEX_FIM_DE_ANO, "fogos dia 31", T("2028-12-31")),
  caso("tarefa com dia", SEX_FIM_DE_ANO, "primeira reunião do ano segunda", T("2029-01-01")),
  caso("tarefa com dia", SEX_FIM_DE_ANO, "renovar o seguro dia 10", T("2029-01-10")),
  caso("tarefa com dia", DOM_NATAL, "comprar o peru quarta", T("2026-12-23")),
  caso("tarefa com dia", DOM_NATAL, "dia 25 almoço na casa da vovó", T("2026-12-25")),
  caso("tarefa com dia", DOM_NATAL, "amanhã médico", T("2026-12-21")),

  // ---- Tarefa com hora
  caso("tarefa com hora", QUA, "reunião às 18 horas", T("2026-12-02", "18:00")),
  caso("tarefa com hora", QUA, "amanhã às 9h dentista", T("2026-12-03", "09:00")),
  caso("tarefa com hora", QUA, "sexta 14:30 consulta", T("2026-12-04", "14:30")),
  caso("tarefa com hora", QUA, "ligar pro contador às 3 da tarde", T("2026-12-02", "15:00")),
  caso("tarefa com hora", QUA, "jantar com a Marina sábado 8 da noite", T("2026-12-05", "20:00")),
  caso("tarefa com hora", QUA, "academia às 6 da manhã amanhã", T("2026-12-03", "06:00")),
  caso("tarefa com hora", QUA, "buscar o filho na escola às 11h45", T("2026-12-02", "11:45")),
  caso("tarefa com hora", QUA, "reunião com cliente dia 9 às 10h", T("2026-12-09", "10:00")),
  caso("tarefa com hora", QUA, "às 21h terminar o relatório", T("2026-12-02", "21:00")),
  caso("tarefa com hora", QUI_VIRADA, "amanhã às 7h corrida", T("2027-01-01", "07:00")),
  caso(
    "tarefa com hora",
    SAB_FIM_DE_FEV,
    "segunda às 8h30 reunião de equipe",
    T("2027-03-01", "08:30"),
  ),
  caso(
    "tarefa com hora",
    SEG_BISSEXTO,
    "amanhã meio-dia almoço com o chefe",
    T("2028-02-29", "12:00"),
  ),
  caso("tarefa com hora", TER_JUNHO, "hoje às 20h30 jogo do Brasil", T("2027-06-15", "20:30")),
  caso(
    "tarefa com hora",
    SEX_OUTUBRO,
    "daqui a 3 dias às 16h entrevista",
    T("2027-10-11", "16:00"),
  ),
  caso(
    "tarefa com hora",
    SEX_FIM_DE_ANO,
    "amanhã 5 e meia da tarde barbeiro",
    T("2028-12-30", "17:30"),
  ),
  caso("tarefa com hora", DOM_NATAL, "hoje às 19h culto", T("2026-12-20", "19:00")),

  // ---- Tarefa sem prazo, ou só uma anotação
  caso("tarefa sem prazo", QUA, "tenho reunião", T(null)),
  caso("tarefa sem prazo", QUA, "consulta da Ana", T(null)),
  caso("tarefa sem prazo", QUA, "montar um relatório", T(null)),
  caso("tarefa sem prazo", QUA, "dentista", T(null)),
  caso("tarefa sem prazo", QUA, "lavar o carro", T(null)),
  caso("tarefa sem prazo", QUA, "preciso comprar leite", T(null)),
  caso("tarefa sem prazo", QUA, "lembrar de ligar pro síndico", T(null)),
  caso("tarefa sem prazo", QUA, "revisar o contrato", T(null)),
  caso("tarefa sem prazo", QUA, "estudar para a prova", T(null)),
  caso("tarefa sem prazo", QUA, "pagar o condomínio", T(null)),
  caso("tarefa sem prazo", QUA, "trocar a lâmpada da sala", T(null)),
  caso("tarefa sem prazo", QUA, "ver aquele filme que a Ana indicou", T(null)),
  caso("tarefa sem prazo", QUA, "marcar o oftalmologista", T(null)),
  caso("tarefa sem prazo", QUA, "tenho que renovar o passaporte", T(null)),
  caso("tarefa sem prazo", QUA, "regar as plantas", T(null)),

  // ---- Pagar e receber, com valor
  caso("pagar e receber", QUA, "pagar 450 de aluguel dia 5", T("2026-12-05", null, PAGAR(450))),
  caso(
    "pagar e receber",
    QUA,
    "receber 1200 do cliente sexta",
    T("2026-12-04", null, RECEBER(1200)),
  ),
  caso(
    "pagar e receber",
    QUA,
    "o boleto de 89,90 vence amanhã",
    T("2026-12-03", null, PAGAR(89.9)),
  ),
  caso("pagar e receber", QUA, "cobrar 300 do Pedro", T(null, null, RECEBER(300))),
  caso(
    "pagar e receber",
    QUA,
    "pagar a fatura do cartão, 2.150 reais, dia 10",
    T("2026-12-10", null, PAGAR(2150)),
  ),
  caso("pagar e receber", QUA, "devo 80 pro Lucas, pagar sábado", T("2026-12-05", null, PAGAR(80))),
  caso(
    "pagar e receber",
    QUI_VIRADA,
    "pagar 230 de condomínio dia 5",
    T("2027-01-05", null, PAGAR(230)),
  ),
  caso(
    "pagar e receber",
    SAB_FIM_DE_FEV,
    "receber o salário de 4500 dia 5",
    T("2027-03-05", null, RECEBER(4500)),
  ),
  caso(
    "pagar e receber",
    SEG_BISSEXTO,
    "transferir 600 pra mãe amanhã",
    T("2028-02-29", null, PAGAR(600)),
  ),
  caso(
    "pagar e receber",
    TER_JUNHO,
    "vence hoje o seguro de 310",
    T("2027-06-15", null, PAGAR(310)),
  ),
  caso(
    "pagar e receber",
    TER_JUNHO,
    "cliente vai me pagar 1.800 na quinta",
    T("2027-06-17", null, RECEBER(1800)),
  ),
  caso(
    "pagar e receber",
    SEX_OUTUBRO,
    "pagar IPVA 1.240 dia 15",
    T("2027-10-15", null, PAGAR(1240)),
  ),
  caso(
    "pagar e receber",
    SEX_FIM_DE_ANO,
    "receber a restituição de 950 dia 10",
    T("2029-01-10", null, RECEBER(950)),
  ),
  caso("pagar e receber", DOM_NATAL, "pagar o dj 700 amanhã", T("2026-12-21", null, PAGAR(700))),
  caso("pagar e receber", QUA, "tenho que pagar 35 reais da multa", T(null, null, PAGAR(35))),

  // ---- O que já foi feito ou já entrou
  caso("já feita", QUA, "joguei futebol ontem", T("2026-12-01", null, FEITA)),
  caso("já feita", QUA, "já liguei pro banco", T(null, null, FEITA)),
  caso("já feita", QUA, "fui à academia hoje às 7h", T("2026-12-02", "07:00", FEITA)),
  caso("já feita", QUA, "recebi 500 de salário", T(null, null, { ...FEITA, ...RECEBER(500) })),
  caso("já feita", QUA, "vendi a bicicleta por 200", T(null, null, { ...FEITA, ...RECEBER(200) })),
  caso(
    "já feita",
    QUA,
    "o cliente me pagou 1.500 ontem",
    T("2026-12-01", null, { ...FEITA, ...RECEBER(1500) }),
  ),
  caso("já feita", QUA, "assisti ao filme anteontem", T("2026-11-30", null, FEITA)),
  caso("já feita", QUA, "li 30 páginas hoje", T("2026-12-02", null, FEITA)),
  caso("já feita", SAB_FIM_DE_FEV, "limpei a casa ontem", T("2027-02-26", null, FEITA)),
  caso("já feita", SEG_BISSEXTO, "terminei o relatório hoje", T("2028-02-28", null, FEITA)),
  caso("já feita", TER_JUNHO, "corri 5 km ontem", T("2027-06-14", null, FEITA)),
  caso(
    "já feita",
    SEX_OUTUBRO,
    "vendi o notebook por 2.300",
    T(null, null, { ...FEITA, ...RECEBER(2300) }),
  ),
  caso(
    "já feita",
    SEX_FIM_DE_ANO,
    "recebi o pix de 150 ontem",
    T("2028-12-28", null, { ...FEITA, ...RECEBER(150) }),
  ),
  caso("já feita", DOM_NATAL, "fiz a prova hoje", T("2026-12-20", null, FEITA)),
  caso("já feita", QUA, "cozinhei o jantar hoje", T("2026-12-02", null, FEITA)),
  caso("já feita", QUA, "ontem ajudei a Rita na mudança", T("2026-12-01", null, FEITA)),
  caso("já feita", QUI_VIRADA, "ontem terminei o curso", T("2026-12-30", null, FEITA)),
  caso("já feita", QUA, "mandei o email pro chefe", T(null, null, FEITA)),

  // ---- Não cria nada: pergunta, cumprimento, mexer no que já existe, saldo, guardar, meta
  caso("não cria", QUA, "quanto eu gastei esse mês?", N()),
  caso("não cria", QUA, "oi, tudo bem?", N()),
  caso("não cria", QUA, "apaga o último gasto", N()),
  caso("não cria", QUA, "tenho 300 na conta", N()),
  caso("não cria", QUA, "quero juntar 5000 pra viagem", N()),
  caso("não cria", QUA, "o que tenho pra fazer amanhã?", N()),
  caso("não cria", QUA, "exclui a tarefa do dentista", N()),
  caso("não cria", QUA, "muda o valor do último lançamento pra 90", N()),
  caso("não cria", QUA, "bom dia", N()),
  caso("não cria", QUA, "quase comprei um tênis de 400", N()),
  caso("não cria", QUA, "marca como feita a tarefa de lavar o carro", N()),
  caso("não cria", QUA, "qual meu saldo?", N()),
  caso("não cria", QUA, "guardei 200 na poupança", N()),
  caso("não cria", QUA, "obrigado!", N()),
  caso("não cria", QUA, "quanto falta pagar esse mês?", N()),
  caso("não cria", QUA, "cria uma meta de 3000 para o notebook", N()),
  caso("não cria", QUA, "quais tarefas estão atrasadas?", N()),
  caso("não cria", QUA, "na verdade foi 70", N()),

  // ---- Vários itens na mesma frase
  caso(
    "vários",
    QUA,
    "gastei 25 no almoço e preciso ligar pro dentista amanhã",
    G(25, "Restaurantes"),
    T("2026-12-03"),
  ),
  caso(
    "vários",
    QUA,
    "paguei 90 de luz e amanhã tenho reunião às 10h",
    G(90, "Moradia"),
    T("2026-12-03", "10:00"),
  ),
  caso(
    "vários",
    QUA,
    "comprei pão por 12 reais, depois vou ao banco sexta",
    G(12, "Mercado"),
    T("2026-12-04"),
  ),
  caso(
    "vários",
    QUA,
    "ontem joguei bola, hoje gastei 40 na farmácia",
    T("2026-12-01", null, FEITA),
    G(40, "Saúde"),
  ),
  caso(
    "vários",
    QUA,
    "recebi 300 do Paulo e preciso pagar a internet dia 8",
    T(null, null, { ...FEITA, ...RECEBER(300) }),
    T("2026-12-08"),
  ),
  caso("vários", QUA, "uber 22 e almoço 35", G(22, "Transporte"), G(35, "Restaurantes")),
  caso(
    "vários",
    QUA,
    "amanhã dentista, sexta médico e sábado churrasco",
    T("2026-12-03"),
    T("2026-12-04"),
    T("2026-12-05"),
  ),
  caso(
    "vários",
    SAB_FIM_DE_FEV,
    "gastei 60 no posto e amanhã levo o carro na revisão",
    G(60, "Transporte"),
    T("2027-02-28"),
  ),
  caso(
    "vários",
    SEG_BISSEXTO,
    "amanhã aniversário da vó e depois de amanhã reunião",
    T("2028-02-29"),
    T("2028-03-01"),
  ),
  caso(
    "vários",
    TER_JUNHO,
    "pago 200 de internet dia 20 e 90 de luz dia 25",
    T("2027-06-20", null, PAGAR(200)),
    T("2027-06-25", null, PAGAR(90)),
  ),
  caso(
    "vários",
    SEX_OUTUBRO,
    "vendi o fogão por 400 e vou comprar um novo sábado",
    T(null, null, { ...FEITA, ...RECEBER(400) }),
    T("2027-10-09"),
  ),
  caso(
    "vários",
    SEX_FIM_DE_ANO,
    "fui ao mercado hoje, 150 reais, e amanhã levo o lixo",
    G(150, "Mercado"),
    T("2028-12-30"),
  ),
  caso(
    "vários",
    QUA,
    "desculpa, quanto eu tenho? e lembra de pagar o aluguel dia 5",
    N(),
    T("2026-12-05"),
  ),

  // ---- Fala solta: gíria, erro de digitação, ditado
  caso("fala solta", QUA, "amnh tenho dentista as 10", T("2026-12-03", "10:00")),
  caso("fala solta", QUA, "gastei cinquenta e cinco reais na padaria", G(55, "Mercado")),
  caso(
    "fala solta",
    QUA,
    "hj preciso ligar pra minha vó as sete da noite",
    T("2026-12-02", "19:00"),
  ),
  caso("fala solta", QUA, "paguei 20 pila no lanche", G(20, "Restaurantes")),
  caso("fala solta", QUA, "pagar a luz ate sexta", T("2026-12-04")),
  caso("fala solta", QUA, "reuniao seg 9h", T("2026-12-07", "09:00")),
  caso("fala solta", QUA, "comprei um tenis por duzentos e oitenta", G(280, null, "Lazer")),
  caso(
    "fala solta",
    QUA,
    "to devendo mil e duzentos pro cartão, pagar dia 10",
    T("2026-12-10", null, PAGAR(1200)),
  ),
  caso("fala solta", QUA, "dps de amanha fazer exame de sangue", T("2026-12-04")),
];
