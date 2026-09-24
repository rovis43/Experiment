let VALUES = [];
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
    buttons: document.querySelectorAll(".choice-btn")
};

// --- Load CSV Data at Startup ---
async function loadValuesCSV() {
    try {
        const response = await fetch("values.csv");
        const text = await response.text();
        
        VALUES = text
            .trim()
            .split("\n")
            .map(row => row.split(",").map(val => parseFloat(val.trim())));
            
        totalTrials = VALUES.length;
        
        // Enable input once data is ready
        ui.nameInput.disabled = false;
    } catch (error) {
        console.error("Failed to load values.csv:", error);
    }
}

// Initial setup
ui.nameInput.disabled = true;
loadValuesCSV();

// --- Event Listeners ---
ui.nameInput.addEventListener("input", (e) => {
    ui.startBtn.disabled = e.target.value.trim() === "" || VALUES.length === 0;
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

// --- State Machine ---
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
    
    // Dynamic cue assignment: noisy for positive, silent for negative or standoff (<= 0)
    const cueFile = value > 0 ? "noisy.mp3" : "silent.mp3";

    balance += value;
    ui.lastReward.textContent = value;
    ui.balanceText.textContent = balance;

    // Send trial data to server
    saveTrialData(choiceIndex + 1, value, cueFile, rt);

    // Play feedback sound and advance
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
            console.error("Audio playback error:", e);
            resolve();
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