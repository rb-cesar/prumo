/* Porta: buscar e ler e-mails da pessoa. Só lê: nada é enviado nem mudado. */

export type EmailFailure = "email-not-found" | "not-allowed" | "not-connected";

/** Um e-mail como linha de uma lista. `email` é o que "ler" usa para achá-lo. */
export type ListedEmail = {
  email: string;
  /** Nome e endereço de quem mandou. */
  de: string;
  assunto: string;
  /** O começo do texto. */
  trecho: string;
  /** `AAAA-MM-DD`, no fuso da pessoa. */
  dia: string;
  hora: string;
  link: string;
};

export type EmailSearch = {
  from: string | null;
  subject: string | null;
  words: string | null;
  /** Quantos dias para trás. */
  days: number;
};

export type EmailActions = {
  /** Os da caixa de entrada, do mais novo para o mais antigo. */
  search(search: EmailSearch): Promise<ListedEmail[] | EmailFailure>;
  read(email: string): Promise<(ListedEmail & { texto: string }) | EmailFailure>;
};
