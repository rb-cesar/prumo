import type { FormEvent, KeyboardEvent } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { useVoiceInput } from "./use-voice-input";

type ComposerProps = {
  text: string;
  placeholder: string;
  isSending: boolean;
  onChange: (text: string) => void;
  onSend: () => void;
  onStop: () => void;
};

const VOICE_PLACEHOLDERS = {
  recording: "Ouvindo…",
  transcribing: "Transcrevendo…",
};

/** Box flutuante: a caixa de texto comum (BR-C10) e o microfone; nada é enviado sozinho. */
export function Composer({
  text,
  placeholder,
  isSending,
  onChange,
  onSend,
  onStop,
}: ComposerProps) {
  const voice = useVoiceInput();

  function submit(event: FormEvent) {
    event.preventDefault();
    onSend();
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onSend();
  }

  function mainButton() {
    if (voice.status === "recording")
      return (
        <button
          className="chat-send"
          type="button"
          aria-label="Concluir áudio"
          onClick={voice.finish}
        >
          <Icon name="check" size={26} />
        </button>
      );
    if (isSending)
      return (
        <button className="chat-send" type="button" aria-label="Parar" onClick={onStop}>
          <Icon name="stop" size={26} />
        </button>
      );
    if (text.trim() === "")
      return (
        <button
          className="chat-send"
          type="button"
          aria-label="Gravar áudio"
          disabled={voice.status !== "idle"}
          onClick={voice.start}
        >
          <Icon name="mic" size={26} />
        </button>
      );
    // A chave impede o navegador de reaproveitar o botão do microfone como o de enviar.
    return (
      <button key="send" className="chat-send" type="submit" aria-label="Enviar">
        <Icon name="arrowUp" size={26} />
      </button>
    );
  }

  return (
    <div className="chat-float">
      {voice.errorText === null ? null : (
        <p className="chat-alert" data-tone="neg" role="alert">
          {voice.errorText}
        </p>
      )}
      <form className="chat-composer" onSubmit={submit}>
        {voice.status === "recording" ? (
          <button
            className="chat-discard"
            type="button"
            aria-label="Descartar áudio"
            onClick={voice.discard}
          >
            <Icon name="trash" size={22} />
          </button>
        ) : null}
        <textarea
          className="input chat-input grow"
          rows={1}
          aria-label="Mensagem"
          autoComplete="off"
          enterKeyHint="send"
          placeholder={voice.status === "idle" ? placeholder : VOICE_PLACEHOLDERS[voice.status]}
          readOnly={voice.status !== "idle"}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={sendOnEnter}
        />
        {mainButton()}
      </form>
    </div>
  );
}
