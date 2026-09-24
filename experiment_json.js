let trials = [];
let totalTrials = 0;
let trial = 0;
let balance = 0;
let participantName = "";
let startTime = 0;
let waitingForResponse = false;

const sounds = {
    "silent.mp3": new Audio("silent.mp3"),
    "noisy.mp3": new Audio("noisy.mp3")
};

const screens = {
    welcome: document.getElementById("welcome-screen"),
    experiment: document.getElementById("experiment-screen"),
    final: document.getElementById("final-screen")
};

const ui = {
    nameInput: document.getElementById("participant-name"),
    startBtn: document.getElementById("start-btn"),
    trialCounter: document.getElementById("trial-counter"),
    lastReward: document.getElementById("last-reward"),
    balanceText: document.getElementById("balance"),
    dataStatus: document.getElementById("data-status"),
    buttons: document.querySelectorAll(".choice-btn")
};

async function loadTrials() {
    try {
        const response = await fetch("trials.json", { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const loadedTrials = await response.json();
        if (!Array.isArray(loadedTrials) || loadedTrials.length === 0) {
            throw new Error("trials.json must contain at least one trial.");
        }

        loadedTrials.forEach((loadedTrial, index) => {
            if (!Array.isArray(loadedTrial.values) || loadedTrial.values.length !== ui.buttons.length) {
                throw new Error(`Trial ${index + 1} must contain ${ui.buttons.length} values.`);
            }
            if (!loadedTrial.values.every(Number.isFinite)) {
                throw new Error(`Trial ${index + 1} contains an invalid value.`);
            }
            if (!Array.isArray(loadedTrial.cues) || loadedTrial.cues.length !== ui.buttons.length) {
                throw new Error(`Trial ${index + 1} must contain ${ui.buttons.length} cues.`);
            }
            if (!loadedTrial.cues.every(cue => typeof cue === "string" && cue.length > 0)) {
                throw new Error(`Trial ${index + 1} contains an invalid cue.`);
            }
        });

        trials = loadedTrials;
        totalTrials = trials.length;
        ui.nameInput.disabled = false;
        ui.dataStatus.textContent = `${totalTrials} trials loaded.`;
    } catch (error) {
        console.error("Failed to load trials.json:", error);
        ui.dataStatus.textContent = "Unable to load the experiment data. Please contact the researcher.";
    }
}

ui.nameInput.disabled = true;
loadTrials();

ui.nameInput.addEventListener("input", event => {
    ui.startBtn.disabled = event.target.value.trim() === "" || trials.length === 0;
});

ui.startBtn.addEventListener("click", () => {
    participantName = ui.nameInput.value.trim();
    screens.welcome.style.display = "none";
    screens.experiment.style.display = "flex";
    nextTrial();
});

ui.buttons.forEach(button => {
    button.addEventListener("click", event => {
        handleChoice(Number(event.currentTarget.dataset.choice));
    });
});

function nextTrial() {
    if (trial >= totalTrials) {
        endExperiment();
        return;
    }

    ui.trialCounter.textContent = `${trial + 1}/${totalTrials}`;
    waitingForResponse = true;
    startTime = performance.now();
}

async function handleChoice(choiceIndex) {
    if (!waitingForResponse) return;
    waitingForResponse = false;

    const rt = Math.round(performance.now() - startTime);
    const currentTrial = trials[trial];
    const value = currentTrial.values[choiceIndex];
    const cueFile = currentTrial.cues[choiceIndex];

    balance += value;
    ui.lastReward.textContent = value;
    ui.balanceText.textContent = balance;

    saveTrialData(choiceIndex + 1, value, cueFile, rt);
    await playCue(cueFile);

    trial++;
    nextTrial();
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

async function saveTrialData(choice, value, cue, rt) {
    const result = {
        participant: participantName,
        trial: trial + 1,
        choice,
        value,
        cue,
        rt,
        balance
    };

    try {
        await fetch("save_trial.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(result)
        });
    } catch (error) {
        console.error("Save failed:", error);
    }
}

function endExperiment() {
    screens.experiment.style.display = "none";
    screens.final.style.display = "flex";
}
