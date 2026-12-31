/*
 * A ponte, dentro da página da personagem: recebe os comandos do app e os passa para ela. Entra na
 * página pelo `scripts/build-character.mjs`, antes do código dela.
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

  /** Os controles que passam a ser do app; o que sair daqui volta a ser da página. */
  function aim(values) {
    for (const id in target) delete target[id];
    Object.assign(target, values);
    for (const id in target) current[id] ??= 0;
  }

  const clamp = (value) => Math.max(-0.7, Math.min(0.7, value));

  function animate(now) {
    for (const id in current) {
      const goal = target[id] ?? 0;
      current[id] += (goal - current[id]) * EASING;
      yuna.manual[id] = current[id];
      if (id in target || Math.abs(current[id] - goal) >= 0.01) continue;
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
    react({ emotion = ["Calma", "Neutra"], gesture, gaze, params }) {
      yuna.expressar(...emotion);
      if (gesture) yuna.motion.playMotion(gesture, 0);
      aim({ ...params, ...(gaze && { ParamEyeBallX: gaze[0], ParamEyeBallY: gaze[1] }) });
    },
    /** Os olhos acompanham o que se escreve, da esquerda para a direita. */
    follow(length) {
      aim({ ParamEyeBallX: clamp(length / 30 - 0.5), ParamEyeBallY: -0.7 });
    },
    talk(on) {
      isTalking = on;
      if (!on) delete yuna.manual.ParamMouthOpenY;
    },
    view([x, y, width, height]) {
      yuna.player.setView({ x, y, width, height });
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
    window.ReactNativeWebView?.postMessage("ready");
  }, 100);
})();
