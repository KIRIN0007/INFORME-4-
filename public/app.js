"use strict";

const get = (id) => document.getElementById(id);

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Sigue siendo posible jugar si el navegador bloquea el almacenamiento.
  }
}

const motionButton = get("motion-button");
const motionLabel = get("motion-label");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let motionChoice = readStorage("arcade.motion");

function updateMotion() {
  const paused = motionChoice === "paused" || (!motionChoice && reduceMotion.matches);
  document.body.classList.toggle("motion-paused", paused);
  document.body.classList.toggle("motion-explicit", motionChoice === "playing");
  motionButton.setAttribute("aria-pressed", String(paused));
  motionButton.firstElementChild.textContent = paused ? "▶" : "Ⅱ";
  motionLabel.textContent = paused ? "Animar fondo" : "Pausar fondo";
}
motionButton.addEventListener("click", () => {
  motionChoice = motionButton.getAttribute("aria-pressed") === "true" ? "playing" : "paused";
  writeStorage("arcade.motion", motionChoice);
  updateMotion();
});
reduceMotion.addEventListener("change", updateMotion);
updateMotion();

const games = { oracle: "Oráculo Sí/No", memory: "Memoria estelar", pulse: "Pulso neón" };
const gameDialog = get("game-drawer");
const gameRoot = get("game-root");
const records = {};
let closeGame;
let activeTrigger;

function showRecord(game) {
  get("record-" + game).textContent = records[game] === undefined ? "Sin marca" : "Récord " + records[game] + " pt";
}

for (const game of Object.keys(games)) {
  const saved = readStorage("arcade.record." + game);
  if (saved !== null && Number.isSafeInteger(Number(saved)) && Number(saved) >= 0) {
    records[game] = Number(saved);
  }
  showRecord(game);
}

for (const trigger of document.querySelectorAll("[data-game]")) {
  trigger.addEventListener("click", () => {
    const game = trigger.dataset.game;
    activeTrigger = trigger;
    get("game-title").textContent = games[game];
    gameRoot.replaceChildren();
    gameDialog.showModal();
    if (!window.ArcadeJuegos) {
      gameRoot.textContent = "El minijuego no pudo cargar. Vuelve a abrir la página.";
      return;
    }
    closeGame = window.ArcadeJuegos.mount(gameRoot, game, (score) => {
      if (!Number.isSafeInteger(score) || score < 0 || (records[game] !== undefined && score <= records[game])) return;
      records[game] = score;
      writeStorage("arcade.record." + game, String(score));
      showRecord(game);
    });
  });
}
gameDialog.addEventListener("close", () => {
  closeGame?.();
  closeGame = undefined;
  gameRoot.replaceChildren();
  activeTrigger?.focus();
});

const references = {
  Estrategia: { name: "Dota 2", blurb: "Coordina roles y planifica jugadas en equipo.", url: "https://store.steampowered.com/app/570/Dota_2/" },
  Creatividad: { name: "Minecraft", blurb: "Explora mundos y construye con libertad.", url: "https://www.minecraft.net/es-es/about-minecraft" },
  Cooperación: { name: "Overcooked! 2", blurb: "Reparte tareas para servir pedidos a tiempo.", url: "https://www.team17.com/games/overcooked-2" },
  Reflejos: { name: "Rocket League", blurb: "Combina conducción rápida y fútbol arcade.", url: "https://www.rocketleague.com/" }
};

const recommendation = get("recommendation");
const answerOptions = get("answer-options");
const decisionPath = get("decision-path");
const reset = get("reset-model");
const formatGain = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 4, minimumFractionDigits: 4 });

function plainFeatureName(id) {
  return { presion: "Ritmo", equipo: "Compañía", meta: "Objetivo" }[id] || id;
}

function showLab(model) {
  const features = new Map(model.features.map((feature) => [feature.id, feature]));
  let current = model.tree;
  const path = [];

  function optionLabel(featureId, value) {
    return features.get(featureId).options.find((option) => option.value === value)?.label ?? value;
  }

  function renderQuestion(moveFocus = false) {
    answerOptions.replaceChildren();
    decisionPath.replaceChildren(...path.map(({ feature, answer }) => element("li", "", plainFeatureName(feature) + " · " + answer)));
    decisionPath.hidden = path.length === 0;
    reset.hidden = path.length === 0;

    if (current.label) {
      const reference = references[current.label];
      const heading = element("h3", "", "Perfil " + current.label);
      heading.tabIndex = -1;
      recommendation.replaceChildren(heading);
      if (reference) {
        const link = element("a", "", reference.name + " ↗");
        link.href = reference.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        recommendation.append(element("p", "", reference.blurb), link);
      }
      if (moveFocus) heading.focus();
      return;
    }

    const feature = features.get(current.feature);
    const heading = element("h3", "", feature.label);
    heading.tabIndex = -1;
    recommendation.replaceChildren(heading, element("p", "", "Ganancia en este nodo: " + formatGain.format(current.gain) + " bits."));
    for (const option of feature.options) {
      const button = element("button", "button " + (answerOptions.children.length ? "outline" : "primary"), option.label);
      button.type = "button";
      button.addEventListener("click", () => {
        path.push({ feature: feature.id, answer: option.label });
        current = current.children[option.value] ?? { label: current.fallback };
        renderQuestion(true);
      });
      answerOptions.append(button);
    }
    if (moveFocus) heading.focus();
  }

  function drawTree(node, incoming) {
    const li = element("li");
    if (incoming) li.append(element("span", "tree-edge", incoming + " → "));
    if (node.label) {
      li.append(element("span", "tree-leaf", node.label));
    } else {
      const branch = element("span", "tree-branch", plainFeatureName(node.feature) + " · " + formatGain.format(node.gain));
      const ul = element("ul");
      for (const [value, child] of Object.entries(node.children)) {
        ul.append(drawTree(child, optionLabel(node.feature, value)));
      }
      li.append(branch, ul);
    }
    return li;
  }

  function traverse(node, order, output = []) {
    const name = node.label || plainFeatureName(node.feature);
    if (order === "preorder") output.push(name);
    for (const child of Object.values(node.children || {})) traverse(child, order, output);
    if (order === "postorder") output.push(name);
    return output;
  }

  reset.addEventListener("click", () => {
    current = model.tree;
    path.length = 0;
    renderQuestion(true);
  });
  get("tree-meta").textContent = model.samples + " perfiles sintéticos · Selección por ganancia de información";
  const topLevel = element("ul");
  topLevel.append(drawTree(model.tree));
  get("tree-view").replaceChildren(topLevel);
  const traversalOutput = get("traversal-result");
  for (const order of ["preorder", "postorder"]) {
    const button = get(order);
    button.disabled = false;
    button.addEventListener("click", () => {
      traversalOutput.textContent = button.textContent + " · " + traverse(model.tree, order).join(" → ");
    });
  }
  renderQuestion();
}

fetch("data/modelo.json")
  .then((response) => {
    if (!response.ok) throw new Error("Error HTTP " + response.status);
    return response.json();
  })
  .then(showLab)
  .catch(() => {
    recommendation.replaceChildren(element("p", "", "No se pudo cargar el modelo. Abre el sitio desde Render o mediante el servidor local del proyecto."));
    get("tree-meta").textContent = "Modelo no disponible.";
  });
