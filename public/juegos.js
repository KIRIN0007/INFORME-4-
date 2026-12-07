(() => {
    "use strict";

    const legends = {
        phoenix: { icon: "✹", name: "Fénix solar", clue: "Ave de fuego que vuela con alas." },
        comet: { icon: "☄", name: "Cometa rojo", clue: "Cruza el cielo como una bola de fuego." },
        drone: { icon: "⌘", name: "Dron lunar", clue: "Máquina voladora con luces LED." },
        cloud: { icon: "☁", name: "Nube errante", clue: "Flota e ilumina el cielo con rayos." },
        rover: { icon: "◎", name: "Rover mineral", clue: "Máquina que explora el suelo sobre ruedas." },
        sentinel: { icon: "⛨", name: "Centinela bípedo", clue: "Máquina terrestre que camina sobre dos patas." },
        fox: { icon: "❄", name: "Zorro ártico", clue: "Animal que corre por la nieve." },
        crystal: { icon: "◇", name: "Cristal de eco", clue: "Mineral inmóvil que resuena al tocarlo." }
    };

    const oracleTree = {
        question: "¿Se mueve por el aire?",
        yes: {
            question: "¿Su luz viene del fuego?",
            yes: { question: "¿Tiene alas?", yes: "phoenix", no: "comet" },
            no: { question: "¿Es una máquina?", yes: "drone", no: "cloud" }
        },
        no: {
            question: "¿Es una máquina?",
            yes: { question: "¿Avanza sobre ruedas?", yes: "rover", no: "sentinel" },
            no: { question: "¿Es un ser vivo?", yes: "fox", no: "crystal" }
        }
    };

    const memorySymbols = [
        { icon: "✷", name: "Estrella" },
        { icon: "☾", name: "Luna" },
        { icon: "☄", name: "Cometa" },
        { icon: "◇", name: "Cristal" },
        { icon: "✺", name: "Sol" },
        { icon: "◉", name: "Planeta" }
    ];

    const pulseDelays = [1050, 1680, 1230, 1840, 1440];
    const pulseLimit = 2000;

    function mountOracle(view) {
        const { root, listen, onRecord } = view;
        const picks = Object.values(legends).map(({ icon, name, clue }) => `
            <li><span class="game-icon" aria-hidden="true">${icon}</span>
                <strong>${name}</strong><small>${clue}</small></li>
        `).join("");

        root.innerHTML = `
            <p class="game-instructions">Piensa en una de las ocho leyendas de la lista. Contesta tres
                preguntas con sus pistas y confirma si el oráculo adivinó tu elección.</p>
            <div class="game-stats">
                <div class="game-stat"><span>Preguntas</span><strong data-game-count>0 de 3</strong></div>
                <div class="game-stat"><span>Racha de aciertos</span><strong data-game-streak>0</strong></div>
            </div>
            <ul class="game-oracle-picks" aria-label="Leyendas y pistas">${picks}</ul>
            <div class="game-stage">
                <p class="game-kicker" data-game-kicker>Pregunta 1</p>
                <p class="game-question" data-game-question aria-live="polite" aria-atomic="true"></p>
                <div class="game-actions">
                    <button class="game-button game-button--primary" type="button" data-game-yes>Sí</button>
                    <button class="game-button game-button--secondary" type="button" data-game-no>No</button>
                    <button class="game-button game-button--secondary" type="button" data-game-reset>Nueva partida</button>
                </div>
                <p class="game-status" role="status"></p>
            </div>
        `;

        const count = root.querySelector("[data-game-count]");
        const streakLabel = root.querySelector("[data-game-streak]");
        const kicker = root.querySelector("[data-game-kicker]");
        const question = root.querySelector("[data-game-question]");
        const yes = root.querySelector("[data-game-yes]");
        const no = root.querySelector("[data-game-no]");
        const reset = root.querySelector("[data-game-reset]");
        const status = root.querySelector(".game-status");
        let step = oracleTree;
        let answers = 0;
        let streak = 0;

        function start() {
            step = oracleTree;
            answers = 0;
            count.textContent = "0 de 3";
            kicker.textContent = "Pregunta 1";
            question.textContent = step.question;
            status.textContent = "";
            yes.textContent = "Sí";
            no.textContent = "No";
            yes.hidden = false;
            no.hidden = false;
        }

        function respond(answer) {
            if (typeof step === "string") {
                streak = answer ? streak + 1 : 0;
                streakLabel.textContent = String(streak);
                status.textContent = answer
                    ? `¡Acierto! La partida suma ${300 + 100 * streak} puntos.`
                    : "Esta vez falló. Elige otra leyenda y revisa las pistas.";
                yes.hidden = true;
                no.hidden = true;
                reset.focus();
                if (answer) {
                    onRecord(300 + 100 * streak);
                }
                return;
            }

            step = answer ? step.yes : step.no;
            answers += 1;
            count.textContent = `${answers} de 3`;

            if (typeof step === "string") {
                kicker.textContent = "Predicción del oráculo";
                question.textContent = `¿Elegiste a ${legends[step].name}?`;
                yes.textContent = "Sí, acertaste";
                no.textContent = "No era esa";
            } else {
                kicker.textContent = `Pregunta ${answers + 1}`;
                question.textContent = step.question;
            }
        }

        listen(yes, "click", () => respond(true));
        listen(no, "click", () => respond(false));
        listen(reset, "click", () => {
            start();
            yes.focus();
        });
        start();
    }

    function shuffledMemoryDeck() {
        const deck = memorySymbols.flatMap((symbol) => [symbol, symbol]);
        for (let index = deck.length - 1; index > 0; index -= 1) {
            const other = Math.floor(Math.random() * (index + 1));
            [deck[index], deck[other]] = [deck[other], deck[index]];
        }
        return deck;
    }

    function mountMemory(view) {
        const { root, listen, schedule, cancel, onRecord } = view;
        root.innerHTML = `
            <p class="game-instructions">Destapa dos cartas por turno y encuentra los seis pares.
                Cuantos menos intentos uses, más puntos obtienes. Puedes usar Tab o las flechas
                para moverte y Enter o Espacio para destapar.</p>
            <div class="game-stats">
                <div class="game-stat"><span>Pares</span><strong data-game-pairs></strong></div>
                <div class="game-stat"><span>Intentos</span><strong data-game-attempts></strong></div>
            </div>
            <div class="game-memory-grid" role="group" aria-label="Cartas de Memoria estelar">
                ${Array.from({ length: memorySymbols.length * 2 }, (_, index) => `
                    <button class="game-memory-card" type="button" data-game-index="${index}">
                        <span class="game-memory-symbol" aria-hidden="true"></span>
                        <span class="game-memory-label" aria-hidden="true"></span>
                    </button>
                `).join("")}
            </div>
            <div class="game-actions">
                <button class="game-button game-button--secondary" type="button" data-game-reset>Barajar de nuevo</button>
            </div>
            <p class="game-status" role="status"></p>
        `;

        const grid = root.querySelector(".game-memory-grid");
        const cards = [...grid.querySelectorAll(".game-memory-card")];
        const pairsLabel = root.querySelector("[data-game-pairs]");
        const attemptsLabel = root.querySelector("[data-game-attempts]");
        const status = root.querySelector(".game-status");
        let deck;
        let openCard;
        let attempts;
        let pairs;
        let locked;

        function updateCard(index, state) {
            const card = cards[index];
            const hidden = state === "hidden";
            const matched = state === "matched";
            const { icon, name } = deck[index];
            card.classList.toggle("is-revealed", !hidden);
            card.classList.toggle("is-matched", matched);
            card.querySelector(".game-memory-symbol").textContent = hidden ? "·" : icon;
            card.querySelector(".game-memory-label").textContent = hidden ? "" : name;
            card.setAttribute("aria-label", hidden
                ? `Carta ${index + 1}, oculta`
                : `Carta ${index + 1}, ${name}${matched ? ", par encontrado" : ""}`);
            card.setAttribute("aria-pressed", String(!hidden));
            card.setAttribute("aria-disabled", String(matched));
        }

        function start() {
            cancel();
            deck = shuffledMemoryDeck();
            openCard = null;
            attempts = 0;
            pairs = 0;
            locked = false;
            cards.forEach((_, index) => updateCard(index, "hidden"));
            pairsLabel.textContent = `0 de ${memorySymbols.length}`;
            attemptsLabel.textContent = "0";
            status.textContent = "Elige una carta para empezar.";
        }

        function reveal(index) {
            if (locked || cards[index].classList.contains("is-revealed")) {
                return;
            }

            updateCard(index, "revealed");
            if (openCard === null) {
                openCard = index;
                status.textContent = `Destapaste ${deck[index].name}. Elige otra carta.`;
                return;
            }

            const first = openCard;
            openCard = null;
            attempts += 1;
            attemptsLabel.textContent = String(attempts);

            if (deck[first] === deck[index]) {
                updateCard(first, "matched");
                updateCard(index, "matched");
                pairs += 1;
                pairsLabel.textContent = `${pairs} de ${memorySymbols.length}`;

                if (pairs === memorySymbols.length) {
                    const score = Math.round(1200 * pairs / attempts);
                    status.textContent = `¡Tablero completo! ${attempts} intentos y ${score} puntos.`;
                    onRecord(score);
                } else {
                    status.textContent = `Encontraste el par de ${deck[index].name}.`;
                }
            } else {
                locked = true;
                status.textContent = `${deck[first].name} y ${deck[index].name} van en pares distintos.`;
                schedule(() => {
                    updateCard(first, "hidden");
                    updateCard(index, "hidden");
                    locked = false;
                }, 950);
            }
        }

        listen(grid, "click", (event) => {
            const card = event.target.closest("[data-game-index]");
            if (card) {
                reveal(Number(card.dataset.gameIndex));
            }
        });
        const arrowOffsets = { ArrowLeft: -1, ArrowUp: -4, ArrowRight: 1, ArrowDown: 4 };
        listen(grid, "keydown", (event) => {
            const offset = arrowOffsets[event.key];
            const index = Number(event.target.dataset.gameIndex);
            if (offset && Number.isInteger(index)) {
                event.preventDefault();
                const destination = Math.max(0, Math.min(cards.length - 1, index + offset));
                cards[destination].focus();
            }
        });
        listen(root.querySelector("[data-game-reset]"), "click", () => {
            start();
            cards[0].focus();
        });
        start();
    }

    function mountPulse(view) {
        const { root, listen, schedule, cancel, onRecord } = view;
        root.innerHTML = `
            <p class="game-instructions">Inicia cada ronda y espera la señal «¡Ahora!».
                Pulsa el botón o presiona Enter o Espacio cuando tenga el foco. Tienes dos
                segundos para reaccionar. Un toque anticipado deja la ronda en cero.</p>
            <div class="game-stats">
                <div class="game-stat"><span>Ronda</span><strong data-game-round></strong></div>
                <div class="game-stat"><span>Puntos</span><strong data-game-score></strong></div>
            </div>
            <div class="game-stage game-pulse-signal">
                <span class="game-pulse-light" aria-hidden="true"></span>
                <p class="game-status" role="status" aria-atomic="true"></p>
            </div>
            <div class="game-actions">
                <button class="game-button game-button--primary" type="button" data-game-pulse></button>
                <button class="game-button game-button--secondary game-pulse-audio" type="button"
                    aria-pressed="false" hidden>Señal sonora</button>
            </div>
            <ol class="game-pulse-rounds" aria-label="Resultado por ronda">
                ${pulseDelays.map((_, index) => `<li data-result="pending">R${index + 1} · —</li>`).join("")}
            </ol>
        `;

        const round = root.querySelector("[data-game-round]");
        const scoreLabel = root.querySelector("[data-game-score]");
        const signal = root.querySelector(".game-pulse-signal");
        const status = signal.querySelector(".game-status");
        const action = root.querySelector("[data-game-pulse]");
        const results = [...root.querySelectorAll(".game-pulse-rounds li")];
        const sound = root.querySelector(".game-pulse-audio");
        const Audio = window.AudioContext || window.webkitAudioContext;
        let audio;
        let soundOn = false;
        let phase;
        let currentRound;
        let score;
        let startedAt;

        function show(state, message, buttonText) {
            phase = state;
            signal.dataset.state = state;
            status.textContent = message;
            action.textContent = buttonText;
        }

        function start() {
            cancel();
            currentRound = 0;
            score = 0;
            round.textContent = `1 de ${pulseDelays.length}`;
            scoreLabel.textContent = "0";
            results.forEach((result, index) => {
                result.dataset.result = "pending";
                result.textContent = `R${index + 1} · —`;
            });
            show("idle", "Inicia la primera ronda cuando estés lista.", "Iniciar ronda");
        }

        function tone() {
            if (!soundOn || audio?.state !== "running") {
                return;
            }
            const oscillator = audio.createOscillator();
            const volume = audio.createGain();
            const now = audio.currentTime;
            oscillator.frequency.setValueAtTime(820, now);
            oscillator.frequency.setValueAtTime(1040, now + 0.05);
            volume.gain.setValueAtTime(0.12, now);
            volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
            oscillator.connect(volume);
            volume.connect(audio.destination);
            oscillator.start(now);
            oscillator.stop(now + 0.15);
        }

        function finishRound(elapsed, missLabel) {
            cancel();
            const hit = elapsed !== null;
            const points = hit ? Math.max(0, Math.round(1000 * (1 - elapsed / pulseLimit))) : 0;
            const result = results[currentRound];
            result.dataset.result = hit ? "hit" : "miss";
            result.textContent = `R${currentRound + 1} · ${hit ? `${elapsed} ms` : missLabel}`;
            score += points;
            scoreLabel.textContent = String(score);
            currentRound += 1;
            const message = hit ? `Reaccionaste en ${elapsed} ms. +${points} puntos.` : `${missLabel}. +0 puntos.`;

            if (currentRound === pulseDelays.length) {
                show("complete", `${message} Total de la partida: ${score} puntos.`, "Jugar otra vez");
                onRecord(score);
            } else {
                show(hit ? "hit" : "miss", message, "Iniciar siguiente ronda");
            }
        }

        function beginRound() {
            round.textContent = `${currentRound + 1} de ${pulseDelays.length}`;
            show("waiting", "Espera la señal…", "En espera");
            schedule(() => {
                show("ready", "¡Ahora!", "¡Ahora! Pulsa");
                startedAt = performance.now();
                tone();
                schedule(() => finishRound(null, "Tiempo agotado"), pulseLimit);
            }, pulseDelays[currentRound]);
        }

        listen(action, "click", () => {
            if (phase === "waiting") {
                finishRound(null, "Salida anticipada");
            } else if (phase === "ready") {
                const elapsed = Math.max(0, Math.round(performance.now() - startedAt));
                if (elapsed >= pulseLimit) {
                    finishRound(null, "Tiempo agotado");
                } else {
                    finishRound(elapsed);
                }
            } else if (phase === "complete") {
                start();
            } else {
                beginRound();
            }
        });

        listen(action, "keydown", (event) => {
            if (event.repeat && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
            }
        });

        if (Audio) {
            sound.hidden = false;
            listen(sound, "click", () => {
                try {
                    audio ??= new Audio();
                    soundOn = !soundOn;
                    sound.setAttribute("aria-pressed", String(soundOn));
                    if (soundOn) {
                        audio.resume().catch(() => {
                            soundOn = false;
                            sound.setAttribute("aria-pressed", "false");
                        });
                    }
                } catch {
                    sound.hidden = true;
                }
            });
        }

        start();
        return () => {
            if (audio && audio.state !== "closed") {
                audio.close().catch(() => {});
            }
        };
    }

    const games = { oracle: mountOracle, memory: mountMemory, pulse: mountPulse };

    function mount(root, gameId, onRecord = () => {}) {
        if (!Object.hasOwn(games, gameId)) {
            root.textContent = "El juego no está disponible.";
            return () => {};
        }

        const controller = new AbortController();
        let timeout = null;

        function cancel() {
            if (timeout !== null) {
                window.clearTimeout(timeout);
                timeout = null;
            }
        }

        const dispose = games[gameId]({
            root,
            onRecord,
            cancel,
            listen(target, type, callback) {
                target.addEventListener(type, callback, { signal: controller.signal });
            },
            schedule(callback, delay) {
                cancel();
                timeout = window.setTimeout(() => {
                    timeout = null;
                    callback();
                }, delay);
            }
        });

        return () => {
            controller.abort();
            cancel();
            dispose?.();
        };
    }

    window.ArcadeJuegos = { mount };
})();
