// --- Configuration & Preloading ---
// Derive total trials directly from your configuration matrix
const totalTrials = VALUES.length;

let trial = 0;
let balance = 0;
let participantName = "";
let startTime = 0;
let waitingForResponse = false;

const sounds = {
    "silent.mp3": new Audio("silent.mp3"),
    "noisy.mp3": new Audio("noisy.mp3")
};

// --- DOM Elements ---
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
    buttons: document.querySelectorAll(".choice-btn")
};

// --- Event Listeners ---
ui.nameInput.addEventListener("input", (e) => {
    ui.startBtn.disabled = e.target.value.trim() === "";
});

ui.startBtn.addEventListener("click", () => {
    participantName = ui.nameInput.value.trim();
    screens.welcome.style.display = "none";
    screens.experiment.style.display = "flex";
    nextTrial();
});

ui.buttons.forEach(btn => {
    btn.addEventListener("click", (e) => handleChoice(parseInt(e.target.dataset.choice)));
});

// --- Core Logic ---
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
    const value = VALUES[trial][choiceIndex];
    const cueFile = CUES[trial][choiceIndex];
    
    balance += value;
    ui.lastReward.textContent = value;
    ui.balanceText.textContent = balance;

    // Save trial data asynchronously
    saveTrialData(choiceIndex + 1, value, cueFile, rt);

    // Play audio and wait for completion
    await playCue(cueFile);
    
    trial++;
    nextTrial();
}

function playCue(filename) {
    return new Promise(resolve => {
        const audio = sounds[filename];
        audio.currentTime = 0;
        audio.onended = resolve;
        audio.play().catch(e => {
            console.error("Audio play failed:", e);
            resolve(); // Advance even if audio fails
        });
    });
}

async function saveTrialData(choice, value, cue, rt) {
    const result = {
        participant: participantName,
        trial: trial + 1,
        choice: choice,
        value: value,
        cue: cue,
        rt: rt,
        balance: balance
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