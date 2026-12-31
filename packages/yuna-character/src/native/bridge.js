/*
 * A ponte, dentro da página da personagem: recebe os comandos do app, passa para ela e avisa o app
 * quando tocam nela. Entra na página pelo `scripts/build-character.mjs`, antes do código dela.
 */

(() => {
  /* Pausar: a página desenha quadro a quadro, então basta segurar o próximo quadro. */
  const nextFrame = window.requestAnimationFrame.bind(window);
  let held = null;
  window.requestAnimationFrame = (draw) => (held ? held.push(draw) : nextFrame(draw));

  /** Quanto do caminho até o alvo se anda a cada quadro: o olhar não pula. */
  const EASING = 0.14;
  const target = {};
  const current = {};
  let yuna;
  let isTalking = false;
  /** Para onde o dedo aponta: enquanto há um, os olhos são dele. */
  let finger = {};
  let shown;

  /** Sai de onde o controle está agora: partir do zero daria um tranco no cabelo. */
  function take(values) {
    for (const id in values) current[id] ??= yuna.player.getParameter(id) ?? 0;
  }

  /** Os controles que passam a ser do app; o que sair daqui volta a ser da página. */
  function aim(values) {
    for (const id in target) delete target[id];
    Object.assign(target, values);
    take(target);
  }

  const clamp = (value) => Math.max(-0.7, Math.min(0.7, value));

  const gaze = ([x, y]) => ({ ParamEyeBallX: x, ParamEyeBallY: y });

  /**
   * Mostra o pedaço do modelo, com o topo dele no topo da tela: o que sobrar de altura fica embaixo.
   */
  function frame() {
    if (!shown) return;
    const [x, top, width, height] = shown;
    const tall = Math.max(height, (width * window.innerHeight) / window.innerWidth);
    yuna.player.setView({ x, y: top - tall / 2, width, height: tall });
  }

  function animate(now) {
    for (const id in current) {
      const goal = finger[id] ?? target[id] ?? 0;
      current[id] += (goal - current[id]) * EASING;
      yuna.manual[id] = current[id];
      if (id in finger || id in target || Math.abs(current[id] - goal) >= 0.01) continue;
      delete yuna.manual[id];
      delete current[id];
    }
    if (isTalking) {
      const wide = 0.35 + 0.4 * Math.abs(Math.sin(now / 290));
      yuna.manual.ParamMouthOpenY = Math.abs(Math.sin(now / 75)) * wide;
    }
    window.requestAnimationFrame(animate);
  }

  window.yunaBridge = {
    react({ emotion = ["Calma", "Neutra"], gesture, gaze: eyes, params }) {
      yuna.expressar(...emotion);
      if (gesture) yuna.motion.playMotion(gesture, 0);
      aim({ ...params, ...(eyes && gaze(eyes)) });
    },
    /** Os olhos acompanham o que se escreve, da esquerda para a direita. */
    follow(length) {
      aim({ ParamEyeBallX: clamp(length / 30 - 0.5), ParamEyeBallY: -0.7 });
    },
    talk(on) {
      isTalking = on;
      if (!on) delete yuna.manual.ParamMouthOpenY;
    },
    /** Os olhos vão atrás do dedo; `null` quando ele sai da tela. */
    look(point) {
      finger = point ? gaze(point) : {};
      take(finger);
    },
    view(crop) {
      shown = crop;
      frame();
    },
    pause(isPaused) {
      if (isPaused) {
        held ??= [];
        return;
      }
      const waiting = held ?? [];
      held = null;
      for (const draw of waiting) nextFrame(draw);
    },
  };

  const wait = setInterval(() => {
    if (!window.yuna) return;
    clearInterval(wait);
    yuna = window.yuna;
    // O "segue o mouse" da página faria o olhar parar onde foi o último toque.
    for (const button of document.querySelectorAll("#modo button")) {
      if (button.textContent === "Segue o mouse") button.click();
    }
    window.requestAnimationFrame(animate);
    window.addEventListener("resize", frame);
    // Só vale o toque nela: fora do desenho, o teste não acha peça nenhuma.
    document.querySelector("canvas").addEventListener("click", ({ offsetX, offsetY }) => {
      if (yuna.player.hitTest(offsetX, offsetY)) window.ReactNativeWebView?.postMessage("touch");
    });
    window.ReactNativeWebView?.postMessage("ready");
  }, 100);
})();
