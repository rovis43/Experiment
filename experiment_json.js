let trials = [];
let games = [];
let gameIndex = 0;
let totalTrials = 0;
let trial = 0;
const initialBalance = 2000;
let balance = initialBalance;
let scaleFactor = 1;
let deckMap = [0, 1, 2, 3];
let shuffledScaledFactors = [];
const SCALED_FACTORS = [0.4, 0.6, 0.8, 1.2, 1.4, 1.6, 1.8, 2.0];
let participantName = "";
let participantId = "";
let startTime = 0;
let waitingForResponse = false;
let deckDrawCounts = [];
let sessionTrials = [];
let backendSaveFailed = false;

const sounds = {
    "silent.mp3": new Audio("silent.mp3"),
    "noisy.mp3": new Audio("noisy.mp3")
};

const screens = {
    welcome: document.getElementById("welcome-screen"),
    instructions: document.getElementById("instructions-screen"),
    experiment: document.getElementById("experiment-screen"),
    transition: document.getElementById("game-transition-screen"),
    final: document.getElementById("final-screen")
};

const ui = {
    nameInput: document.getElementById("participant-name"),
    startBtn: document.getElementById("start-btn"),
    instructionsStartBtn: document.getElementById("instructions-start-btn"),
    gameLabel: document.getElementById("game-label"),
    transitionTitle: document.getElementById("transition-title"),
    transitionMessage: document.getElementById("transition-message"),
    continueBtn: document.getElementById("continue-btn"),
    lastReward: document.getElementById("last-reward"),
    balanceText: document.getElementById("balance"),
    dataStatus: document.getElementById("data-status"),
    buttons: document.querySelectorAll(".choice-btn")
};

const initialLabels = Array.from(ui.buttons, button => button.textContent);

function validateTrials(loadedTrials, gameId) {
    if (!Array.isArray(loadedTrials) || loadedTrials.length === 0) {
        throw new Error(`Game ${gameId} must contain at least one trial.`);
    }

    loadedTrials.forEach((loadedTrial, index) => {
        if (!Array.isArray(loadedTrial.values) || loadedTrial.values.length !== ui.buttons.length) {
            throw new Error(`Game ${gameId}, trial ${index + 1} must contain ${ui.buttons.length} values.`);
        }
        if (!loadedTrial.values.every(Number.isFinite)) {
            throw new Error(`Game ${gameId}, trial ${index + 1} contains an invalid value.`);
        }
        if (!Array.isArray(loadedTrial.cues) || loadedTrial.cues.length !== ui.buttons.length) {
            throw new Error(`Game ${gameId}, trial ${index + 1} must contain ${ui.buttons.length} cues.`);
        }
        if (!loadedTrial.cues.every(cue => typeof cue === "string" && cue.length > 0)) {
            throw new Error(`Game ${gameId}, trial ${index + 1} contains an invalid cue.`);
        }
    });

    return loadedTrials;
}

async function loadGames() {
    try {
        const manifestResponse = await fetch("games.json", { cache: "no-store" });
        if (!manifestResponse.ok) throw new Error(`games.json: HTTP ${manifestResponse.status}`);

        const manifest = await manifestResponse.json();
        if (!Array.isArray(manifest) || manifest.length === 0) {
            throw new Error("games.json must contain at least one game.");
        }

        const gameIds = new Set();
        manifest.forEach((game, index) => {
            if (
                !game ||
                typeof game.id !== "string" ||
                !/^[A-Za-z0-9_-]+$/.test(game.id) ||
                typeof game.label !== "string" ||
                game.label.trim() === "" ||
                typeof game.file !== "string" ||
                game.file.trim() === ""
            ) {
                throw new Error(`Game ${index + 1} in games.json has an invalid id, label, or file.`);
            }
            if (gameIds.has(game.id)) {
                throw new Error(`games.json contains duplicate game id '${game.id}'.`);
            }
            gameIds.add(game.id);
        });

        games = await Promise.all(manifest.map(async game => {
            const response = await fetch(game.file, { cache: "no-store" });
            if (!response.ok) throw new Error(`${game.file}: HTTP ${response.status}`);
            return {
                ...game,
                trials: validateTrials(await response.json(), game.id)
            };
        }));
        shuffleInPlace(games);
        games.forEach((game, index) => {
            game.label = `Jogo ${index + 1}`;
        });
        shuffledScaledFactors = shuffleInPlace([...SCALED_FACTORS]);

        await document.fonts.ready;

        ui.nameInput.disabled = false;
        ui.dataStatus.textContent = "";
    } catch (error) {
        console.error("Failed to load experiment games:", error);
        ui.dataStatus.textContent = "Unable to load the experiment data. Please contact the researcher.";
    }
}

ui.nameInput.disabled = true;
loadGames();

ui.nameInput.addEventListener("input", event => {
    ui.startBtn.disabled = event.target.value.trim() === "" || games.length === 0;
});

ui.startBtn.addEventListener("click", () => {
    participantName = ui.nameInput.value.trim();
    screens.welcome.style.display = "none";
    screens.instructions.style.display = "flex";
});

ui.instructionsStartBtn.addEventListener("click", () => {
    ui.instructionsStartBtn.disabled = true;
    ui.startBtn.disabled = true;
    try {
        participantId = createParticipantId();
        gameIndex = 0;
        screens.instructions.style.display = "none";
        startGame();
    } catch (error) {
        console.error("Failed to create participant ID:", error);
        ui.dataStatus.textContent = "Unable to create a participant ID. Please use a secure browser connection.";
        ui.instructionsStartBtn.disabled = false;
    }
});

ui.buttons.forEach(button => {
    button.addEventListener("click", event => {
        handleChoice(Number(event.currentTarget.dataset.choice));
    });
});

ui.continueBtn.addEventListener("click", () => {
    gameIndex++;
    startGame();
});

function createParticipantId() {
    if (!globalThis.crypto?.randomUUID) {
        throw new Error("Secure random UUID generation is unavailable in this browser context.");
    }

    return globalThis.crypto.randomUUID();
}

function formatCurrency(amount, showPlus = false) {
    const absValue = Math.abs(amount);
    if (amount < 0) return `-R$ ${absValue}`;
    if (amount > 0 && showPlus) return `+R$ ${absValue}`;
    return `R$ ${absValue}`;
}

function shuffleInPlace(items) {
    for (let index = items.length - 1; index > 0; index--) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    }
    return items;
}

function nextScaledFactor() {
    if (shuffledScaledFactors.length === 0) {
        shuffledScaledFactors = shuffleInPlace([...SCALED_FACTORS]);
    }
    return shuffledScaledFactors.pop();
}

function startGame() {
    const game = games[gameIndex];
    initGameTransformations(game);
    totalTrials = trials.length;
    trial = 0;
    deckDrawCounts = new Array(ui.buttons.length).fill(0);
    ui.gameLabel.textContent = game.label;
    ui.lastReward.textContent = formatCurrency(0);
    screens.transition.style.display = "none";
    screens.experiment.style.display = "flex";
    nextTrial();
}

function initGameTransformations(game) {
    const hasSound = typeof game.sound === "boolean"
        ? game.sound
        : game.trials.some(gameTrial => gameTrial.cues.some(cue => cue !== "silent.mp3"));
    scaleFactor = hasSound ? 1 : nextScaledFactor();
    deckMap = shuffleInPlace([0, 1, 2, 3]);

    trials = game.trials.map(gameTrial => {
        const values = deckMap.map(originalIndex => {
            const originalValue = gameTrial.values[originalIndex];
            const scaledValue = Math.round(originalValue * scaleFactor);
            return originalValue !== 0 && scaledValue === 0
                ? Math.sign(originalValue) * 5
                : scaledValue;
        });

        return {
            ...gameTrial,
            values,
            cues: deckMap.map(originalIndex => gameTrial.cues[originalIndex])
        };
    });

    balance = Math.round(initialBalance * scaleFactor);
    ui.balanceText.textContent = formatCurrency(balance, false);
}

function nextTrial() {
    ui.buttons.forEach((button, index) => {
        button.textContent = initialLabels[index];
        button.classList.remove("showing-outcome");
    });

    if (trial >= totalTrials) {
        finishGame();
        return;
    }

    ui.buttons.forEach((button, index) => {
        button.disabled = deckDrawCounts[index] >= trials.length;
    });
    waitingForResponse = true;
    startTime = performance.now();
}

async function handleChoice(choiceIndex) {
    if (!waitingForResponse) return;
    if (deckDrawCounts[choiceIndex] >= trials.length) {
        ui.buttons[choiceIndex].disabled = true;
        return;
    }

    waitingForResponse = false;
    ui.buttons.forEach(button => {
        button.disabled = true;
    });
    const cooldown = new Promise(resolve => setTimeout(resolve, 1000));

    const rt = Math.round(performance.now() - startTime);
    const cardIndex = deckDrawCounts[choiceIndex];
    const value = trials[cardIndex].values[choiceIndex];
    const cueFile = trials[cardIndex].cues[choiceIndex];
    const deckLabels = ["A", "B", "C", "D"];
    const originalDeck = deckLabels[deckMap[choiceIndex]];
    const formattedReward = value > 0 ? `+${value}` : `${value}`;
    ui.buttons[choiceIndex].textContent = formattedReward;
    ui.buttons[choiceIndex].classList.add("showing-outcome");
    deckDrawCounts[choiceIndex]++;

    balance += value;
    ui.lastReward.textContent = formatCurrency(value, true);
    ui.balanceText.textContent = formatCurrency(balance, false);

    saveTrialData(choiceIndex + 1, value, cueFile, rt, originalDeck);
    await Promise.all([playCue(cueFile), cooldown]);

    trial++;
    nextTrial();
}

function finishGame() {
    waitingForResponse = false;
    ui.buttons.forEach(button => {
        button.disabled = true;
    });

    if (gameIndex < games.length - 1) {
        const currentGame = games[gameIndex];
        const nextGame = games[gameIndex + 1];
        const remainingGames = games.length - gameIndex - 1;
        ui.transitionTitle.textContent = `${currentGame.label} completo`;
        ui.transitionMessage.textContent = remainingGames === 1
            ? "Falta 1 jogo"
            : `Faltam ${remainingGames} jogos`;
        ui.continueBtn.textContent = `Iniciar ${nextGame.label}`;
        screens.experiment.style.display = "none";
        screens.transition.style.display = "flex";
        return;
    }

    endExperiment();
}

function playCue(filename) {
    return new Promise(resolve => {
        const audio = sounds[filename];
        if (!audio) {
            console.error(`Unknown cue: ${filename}`);
            resolve();
            return;
        }

        audio.currentTime = 0;
        audio.onended = resolve;
        audio.play().catch(error => {
            console.error("Audio playback error:", error);
            resolve();
        });
    });
}

function downloadSessionCSV() {
    const header = [
        "Date", "Game_ID", "Participant", "Trial", "Choice",
        "Deck_ID", "Scale_Factor", "Cue", "ReactionTime_ms", "Value", "Balance"
    ];
    const escapeCsv = value => `"${String(value).replace(/"/g, '""')}"`;
    const rows = sessionTrials.map(row => [
        row.date, row.game_id, row.participant, row.trial, row.choice,
        row.deck_id, row.scale_factor, row.cue, row.rt, row.value, row.balance
    ].map(escapeCsv).join(","));

    const csvContent = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${participantId || "experiment"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}

async function saveTrialData(choice, value, cue, rt, deckId) {
    const result = {
        participant: participantName,
        participant_id: participantId,
        game_id: games[gameIndex].id,
        trial: trial + 1,
        choice,
        value,
        cue,
        rt,
        balance,
        deck_id: deckId,
        scale_factor: scaleFactor
    };

    sessionTrials.push({
        date: new Date().toISOString().replace("T", " ").slice(0, 19),
        ...result
    });

    try {
        const response = await fetch("save_trial.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(result),
            keepalive: true
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
    } catch (error) {
        backendSaveFailed = true;
        console.error("Save failed:", error);
    }

}

function endExperiment() {
    screens.experiment.style.display = "none";
    screens.final.style.display = "flex";

    const downloadBtn = document.getElementById("download-csv-btn");
    const saveSummary = document.getElementById("save-summary");
    if (downloadBtn) {
        downloadBtn.style.display = "inline-block";
        downloadBtn.onclick = downloadSessionCSV;
    }
    if (backendSaveFailed) {
        if (saveSummary) {
            saveSummary.textContent = "Não foi possível enviar os dados automaticamente. Clique abaixo para baixar o arquivo CSV e envie ao pesquisador.";
        }
        downloadSessionCSV();
    } else if (saveSummary) {
        saveSummary.textContent = "Dados registrados com sucesso.";
    }
}
