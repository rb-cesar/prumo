/** Lê as opções `--nome=valor` e as chaves `--nome` da linha de comando. */
export const readOptions = (flags) => ({
  option: (name, fallback) =>
    flags.find((flag) => flag.startsWith(`--${name}=`))?.split("=")[1] ?? fallback,
  has: (name) => flags.includes(`--${name}`),
});
