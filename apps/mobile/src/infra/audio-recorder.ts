/* O microfone do aparelho, pela gravação do próprio navegador (no Android, a WebView). */

/** Fala é entendida bem com pouco, e o envio pelo celular fica leve. */
const BITS_PER_SECOND = 32_000;

function toBase64(audio: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.readAsDataURL(audio);
  });
}

export class AudioRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  /** Pede o microfone e começa. Falha se a pessoa negar ou o aparelho não gravar. */
  async start(): Promise<void> {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.chunks = [];
    this.recorder = new MediaRecorder(stream, { audioBitsPerSecond: BITS_PER_SECOND });
    this.recorder.ondataavailable = (event) => this.chunks.push(event.data);
    this.recorder.start();
  }

  /** Para e devolve o que foi gravado, em base64. */
  async finish(): Promise<string> {
    const { recorder } = this;
    if (recorder === null) return "";
    await new Promise((resolve) => {
      recorder.onstop = resolve;
      this.release();
    });
    return toBase64(new Blob(this.chunks, { type: recorder.mimeType }));
  }

  /** Para sem usar o que foi gravado. */
  discard(): void {
    this.release();
    this.chunks = [];
  }

  /** Para a gravação e desliga o microfone. */
  private release(): void {
    const { recorder } = this;
    if (recorder === null) return;
    this.recorder = null;
    if (recorder.state !== "inactive") recorder.stop();
    for (const track of recorder.stream.getTracks()) track.stop();
  }
}
