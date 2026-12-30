// A prova das operações novas: pesquisar, mudar, apagar e criar milestone. Casos escritos à mão, à parte do
// gerador, com jeitos de falar que ele não usa. Os dias são DATAS, como em prova-chat.mjs.
//
//   P(alvo)             pesquisar          A(alvo)   apagar
//   M(alvo, mudanças)   mudar              K(nome, dia)   criar milestone
//
// `alvo`: { nome, dia, situacao, valor, tipo }; o que não se diz fica de fora. `mudanças` usa os campos da
// resposta, com `days` escrito como data.
import { cases as creationCases } from "./prova-chat.mjs";

const P = (alvo = {}) => ({ acao: "pesquisa", alvo });
const A = (alvo) => ({ acao: "apaga", alvo });
const M = (alvo, mudancas) => ({ acao: "muda", alvo, mudancas });
const K = (nome, dia = null) => ({ acao: "milestone", nome, dia });
const caso = (grupo, hoje, frase, ...itens) => ({ grupo, hoje, frase, itens });
const nome = (dito, extra = {}) => ({ nome: dito, ...extra });

const QUA = "2026-12-02"; // quarta
const QUI_VIRADA = "2026-12-31"; // quinta, amanhã é 2027
const TER_JUNHO = "2027-06-15"; // terça
const SEX_OUTUBRO = "2027-10-08"; // sexta

export const crudCases = [
  // ---- Pesquisar
  caso("pesquisar", QUA, "o que tenho pra fazer amanhã?", P({ dia: "2026-12-03" })),
  caso("pesquisar", QUA, "me diz o que tem pra hoje", P({ dia: "2026-12-02" })),
  caso("pesquisar", QUA, "quais tarefas estão atrasadas?", P({ tipo: "task", situacao: "late" })),
  caso("pesquisar", QUA, "tem coisa vencida?", P({ situacao: "late" })),
  caso("pesquisar", QUA, "quero ver o que já fiz", P({ situacao: "done" })),
  caso("pesquisar", QUA, "onde está o boleto da escola?", P(nome("boleto da escola"))),
  caso("pesquisar", QUA, "que dia é a vacina do cachorro?", P(nome("vacina do cachorro"))),
  caso("pesquisar", QUA, "abre aí meus marcos", P({ tipo: "milestone" })),
  caso("pesquisar", TER_JUNHO, "o que sobrou pra sexta?", P({ dia: "2027-06-18" })),
  caso("pesquisar", TER_JUNHO, "procurar consulta do oftalmo", P(nome("consulta do oftalmo"))),
  caso("pesquisar", SEX_OUTUBRO, "o que rola domingo?", P({ dia: "2027-10-10" })),
  caso(
    "pesquisar",
    QUI_VIRADA,
    "lista as tarefas de amanhã",
    P({ tipo: "task", dia: "2027-01-01" }),
  ),

  // ---- Apagar
  caso("apagar", QUA, "exclui a tarefa do dentista", A(nome("dentista", { tipo: "task" }))),
  caso("apagar", QUA, "some com a academia", A(nome("academia"))),
  caso("apagar", QUA, "joga fora o lembrete do seguro", A(nome("seguro"))),
  caso("apagar", QUA, "apaga a reunião de quinta", A(nome("reunião", { dia: "2026-12-03" }))),
  caso("apagar", QUA, "cancelei o churrasco, pode apagar", A(nome("churrasco"))),
  caso("apagar", QUA, "tira o uber de 23 reais", A(nome("uber", { valor: 23 }))),
  caso(
    "apagar",
    QUA,
    "remove o milestone obra do quintal",
    A(nome("obra do quintal", { tipo: "milestone" })),
  ),
  caso("apagar", TER_JUNHO, "deleta a festa de sábado", A(nome("festa", { dia: "2027-06-19" }))),
  caso("apagar", TER_JUNHO, "não vou mais no show, exclui", A(nome("show"))),
  caso("apagar", SEX_OUTUBRO, "apagar mensalidade do clube", A(nome("mensalidade do clube"))),

  // ---- Mudar o dia e a hora
  caso("mudar dia", QUA, "muda o dentista pra sexta", M(nome("dentista"), { days: "2026-12-04" })),
  caso("mudar dia", QUA, "bota a faxina no sábado", M(nome("faxina"), { days: "2026-12-05" })),
  caso(
    "mudar dia",
    QUA,
    "a reunião de quinta ficou pra segunda",
    M(nome("reunião", { dia: "2026-12-03" }), { days: "2026-12-07" }),
  ),
  caso(
    "mudar dia",
    QUA,
    "empurra o relatório pra depois de amanhã",
    M(nome("relatório"), { days: "2026-12-04" }),
  ),
  caso(
    "mudar dia",
    QUI_VIRADA,
    "adia a revisão do carro pra amanhã",
    M(nome("revisão do carro"), { days: "2027-01-01" }),
  ),
  caso(
    "mudar dia",
    TER_JUNHO,
    "o médico agora é dia 22",
    M(nome("médico"), { days: "2027-06-22" }),
  ),
  caso(
    "mudar dia",
    SEX_OUTUBRO,
    "passa o aluguel pro dia 15",
    M(nome("aluguel"), { days: "2027-10-15" }),
  ),
  caso(
    "mudar dia",
    QUA,
    "muda a aula de francês pras 19h",
    M(nome("aula de francês"), { time: "19:00" }),
  ),
  caso(
    "mudar dia",
    QUA,
    "remarca a entrevista pra quinta às 10",
    M(nome("entrevista"), { days: "2026-12-03", time: "10:00" }),
  ),
  caso("mudar dia", QUA, "adia o dentista", M(nome("dentista"), {})),
  caso(
    "mudar dia",
    QUA,
    "tira a data da pintura do portão",
    M(nome("pintura do portão"), { days: null, time: null }),
  ),

  // ---- Concluir e reabrir
  caso(
    "concluir",
    QUA,
    "marca como feita a tarefa de lavar o carro",
    M(nome("lavar o carro", { tipo: "task" }), { done: true }),
  ),
  caso("concluir", QUA, "dá baixa no boleto do carro", M(nome("boleto do carro"), { done: true })),
  caso("concluir", QUA, "marca a conta de gás como paga", M(nome("conta de gás"), { done: true })),
  caso("concluir", QUA, "pode concluir a matrícula", M(nome("matrícula"), { done: true })),
  caso("concluir", QUA, "risca a feira da lista, já fui", M(nome("feira"), { done: true })),
  caso(
    "concluir",
    QUA,
    "desmarca o relatório, não terminei",
    M(nome("relatório"), { done: false }),
  ),
  caso("concluir", TER_JUNHO, "reabre a declaração", M(nome("declaração"), { done: false })),

  // ---- Valor, nome, prioridade e milestone
  caso(
    "mudar campo",
    QUA,
    "a conta de luz veio 187,40, atualiza",
    M(nome("conta de luz"), { amount: 187.4 }),
  ),
  caso(
    "mudar campo",
    QUA,
    "muda o valor do aluguel pra mil e quinhentos",
    M(nome("aluguel"), { amount: 1500 }),
  ),
  caso("mudar campo", QUA, "tira o valor da viagem", M(nome("viagem"), { amount: null })),
  caso(
    "mudar campo",
    QUA,
    "troca o nome da reunião para alinhamento semanal",
    M(nome("reunião"), { title: "Alinhamento semanal" }),
  ),
  caso("mudar campo", QUA, "o relatório é urgente", M(nome("relatório"), { priority: "high" })),
  caso("mudar campo", QUA, "baixa a prioridade da faxina", M(nome("faxina"), { priority: "low" })),
  caso(
    "mudar campo",
    QUA,
    "coloca a pintura dentro do marco reforma da casa",
    M(nome("pintura"), { milestone: "Reforma da casa" }),
  ),

  // ---- Milestone
  caso("milestone", QUA, "cria um marco chamado obra do quintal", K("Obra do quintal")),
  caso("milestone", QUA, "novo milestone: formatura, até dia 18", K("Formatura", "2026-12-18")),
  caso(
    "milestone",
    TER_JUNHO,
    "quero um milestone para a mudança até sexta",
    K("Mudança", "2027-06-18"),
  ),

  // ---- Mais de um pedido
  caso("vários", QUA, "apaga a academia e marca o dentista amanhã", A(nome("academia")), {
    acao: "tarefa",
    dia: "2026-12-03",
    hora: null,
    valor: null,
    sentido: null,
    feito: false,
  }),
  caso(
    "vários",
    QUA,
    "dá baixa na internet e passa a faxina pra sábado",
    M(nome("internet"), { done: true }),
    M(nome("faxina"), { days: "2026-12-05" }),
  ),
];

/** Nas frases antigas de "não cria", estas quatro agora têm ação própria. */
const NOW_HAS_ACTION = new Set([
  "o que tenho pra fazer amanhã?",
  "exclui a tarefa do dentista",
  "marca como feita a tarefa de lavar o carro",
  "quais tarefas estão atrasadas?",
]);

/** A prova de criar sem essas quatro: mede se o modelo novo não desaprendeu. */
export const creationCasesForCrud = creationCases.filter(({ frase }) => !NOW_HAS_ACTION.has(frase));
