import type { FormEvent, KeyboardEvent } from "react";
import { Icon } from "@/app/components/atoms/icon";
import { useCloseOnBack } from "@/app/components/molecules/close-on-back";
import { useVoiceInput } from "./use-voice-input";
import { VoiceWave } from "./voice-wave";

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

/** Box flutuante: o texto em cima (BR-C10) e as ações embaixo; nada é enviado sozinho. */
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
    send();
  }

  /** Gravando, enviar encerra o áudio antes. */
  function send() {
    if (voice.status === "recording") void voice.finishAndSend(onSend);
    else if (voice.status === "idle") onSend();
  }

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  }

  const isRecording = voice.status === "recording";
  useCloseOnBack(voice.discard, isRecording);

  return (
    <div className="chat-float">
      {voice.errorText === null ? null : (
        <p className="chat-alert" data-tone="neg" role="alert">
          {voice.errorText}
        </p>
      )}
      <form className="chat-composer" onSubmit={submit}>
        <textarea
          className="chat-input"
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
        <div className="chat-actions">
          {isRecording ? (
            <>
              <button
                className="chat-action"
                type="button"
                aria-label="Descartar áudio"
                onClick={voice.discard}
              >
                <Icon name="trash" size={22} />
              </button>
              <VoiceWave level={voice.level} />
              <button
                key="finish"
                className="chat-action"
                type="button"
                aria-label="Concluir áudio"
                onClick={voice.finish}
              >
                <Icon name="stop" size={24} />
              </button>
            </>
          ) : (
            <button
              key="record"
              className="chat-action chat-record"
              type="button"
              aria-label="Gravar áudio"
              disabled={voice.status !== "idle"}
              onClick={voice.start}
            >
              <Icon name="mic" size={24} />
            </button>
          )}
          {isSending ? (
            <button
              key="stop"
              className="chat-send"
              type="button"
              aria-label="Parar"
              onClick={onStop}
            >
              <Icon name="stop" size={24} />
            </button>
          ) : (
            <button
              key="send"
              className="chat-send"
              type="submit"
              aria-label="Enviar"
              disabled={voice.status === "transcribing" || (!isRecording && text.trim() === "")}
            >
              <Icon name="arrowUp" size={24} />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
