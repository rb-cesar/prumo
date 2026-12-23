/** Por que o formulário não foi aceito; sem texto, não aparece. */
export function FormError({ text }: { text: string | null }) {
  if (text === null) return null;
  return (
    <p className="form-error" role="alert">
      {text}
    </p>
  );
}
