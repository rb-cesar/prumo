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
  private meter: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  /** Sobe a cada descarte, para um microfone liberado tarde não ficar ligado. */
  private discards = 0;

  /** Pede o microfone e começa. Falha se a pessoa negar ou o aparelho não gravar. */
  async start(): Promise<void> {
    const { discards } = this;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.release();
    if (discards !== this.discards) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    this.chunks = [];
    this.recorder = new MediaRecorder(stream, { audioBitsPerSecond: BITS_PER_SECOND });
    this.recorder.ondataavailable = (event) => this.chunks.push(event.data);
    this.recorder.start();
    this.listen(stream);
  }

  /** O volume agora, de 0 (silêncio) a 1. */
  level(): number {
    if (this.analyser === null) return 0;
    const samples = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(samples);
    const power = samples.reduce((sum, sample) => sum + ((sample - 128) / 128) ** 2, 0);
    // A fala comum ocupa pouco da escala: amplia para as barras se mexerem.
    return Math.min(1, Math.sqrt(power / samples.length) * 6);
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
    this.discards += 1;
    this.release();
    this.chunks = [];
  }

  /** Mede o volume, só para a animação: sem isso a gravação continua valendo. */
  private listen(stream: MediaStream): void {
    if (typeof AudioContext === "undefined") return;
    this.meter = new AudioContext();
    this.analyser = this.meter.createAnalyser();
    this.analyser.fftSize = 512;
    this.meter.createMediaStreamSource(stream).connect(this.analyser);
    void this.meter.resume();
  }

  /** Para a gravação e desliga o microfone. */
  private release(): void {
    const { recorder } = this;
    if (recorder === null) return;
    this.recorder = null;
    void this.meter?.close();
    this.meter = null;
    this.analyser = null;
    if (recorder.state !== "inactive") recorder.stop();
    for (const track of recorder.stream.getTracks()) track.stop();
  }
}
