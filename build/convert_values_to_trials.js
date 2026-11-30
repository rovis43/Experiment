const fs = require("node:fs");
const path = require("node:path");

const choiceCount = 4;
const naturalOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const experimentDirectory = path.resolve(__dirname, "..");

function outputPathFor(inputPath) {
    const inputName = path.basename(inputPath, path.extname(inputPath));
    const suffix = inputName.startsWith("values")
        ? inputName.slice("values".length)
        : inputName;
    const outputName = suffix ? `trials_${suffix}.json` : "trials.json";

    return path.join(experimentDirectory, outputName);
}

function discoverCSVFiles(directory) {
    const inputPaths = [];

    function visit(currentDirectory) {
        fs.readdirSync(currentDirectory, { withFileTypes: true })
            .sort((left, right) => naturalOrder.compare(left.name, right.name))
            .forEach(entry => {
                const entryPath = path.join(currentDirectory, entry.name);
                if (entry.isDirectory()) {
                    if (!entry.name.startsWith(".") && entry.name !== "results") {
                        visit(entryPath);
                    }
                } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".csv") {
                    inputPaths.push(entryPath);
                }
            });
    }

    visit(directory);
    return inputPaths.sort((left, right) => naturalOrder.compare(
        path.relative(directory, left),
        path.relative(directory, right)
    ));
}

function conversionJobsFor(inputPaths) {
    return inputPaths.map(inputPath => ({
        inputPath,
        outputPath: outputPathFor(inputPath)
    }));
}

function conversionPlanFromArguments(args) {
    if (args.length === 0) {
        const directory = process.cwd();
        return {
            jobs: conversionJobsFor(discoverCSVFiles(directory)),
            manifestDirectory: experimentDirectory
        };
    }

    if (args[0] === "--dir") {
        if (args.length !== 2) {
            throw new Error("Usage: node convert_values_to_trials.js --dir <directory>");
        }

        const directory = path.resolve(args[1]);
        return {
            jobs: conversionJobsFor(discoverCSVFiles(directory)),
            manifestDirectory: experimentDirectory
        };
    }

    if (args.length === 2 && path.extname(args[1]).toLowerCase() === ".json") {
        return {
            jobs: [{
                inputPath: path.resolve(args[0]),
                outputPath: path.resolve(args[1])
            }]
        };
    }

    return {
        jobs: conversionJobsFor(args.map(inputPath => path.resolve(inputPath)))
    };
}

function parseValuesCSV(text) {
    const rows = [];
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);

    lines.forEach((rawLine, index) => {
        const lineNumber = index + 1;
        const line = rawLine.trim();

        if (line === "") return;
        if (line.includes('"')) {
            throw new Error(`Line ${lineNumber}: quoted CSV values are not supported.`);
        }

        const cells = line.split(",");
        if (cells.length !== choiceCount) {
            throw new Error(
                `Line ${lineNumber}: expected ${choiceCount} values, found ${cells.length}.`
            );
        }

        const values = cells.map((cell, cellIndex) => {
            const valueText = cell.trim();
            if (valueText === "") {
                throw new Error(`Line ${lineNumber}, column ${cellIndex + 1}: value is empty.`);
            }

            const value = Number(valueText);
            if (!Number.isFinite(value)) {
                throw new Error(
                    `Line ${lineNumber}, column ${cellIndex + 1}: '${valueText}' is not a finite number.`
                );
            }

            return value;
        });

        rows.push(values);
    });

    if (rows.length === 0) {
        throw new Error("The CSV does not contain any usable trial.");
    }

    return rows;
}

function hasSoundForCSV(inputPath) {
    const fileName = path.basename(inputPath).toLowerCase();
    const hasNoSound = fileName.includes("nosound");
    const hasWithSound = fileName.includes("withsound");

    if (hasNoSound === hasWithSound) {
        throw new Error(
            `CSV filename must include withsound or nosound, but not both: ${path.basename(inputPath)}`
        );
    }

    return hasWithSound;
}

function buildTrials(values, hasSound) {
    return values.map((row, index) => ({
        trial: index + 1,
        values: row,
        cues: hasSound
            ? row.map(value => value > 0 ? "noisy.mp3" : "silent.mp3")
            : row.map(() => "silent.mp3")
    }));
}

function convertCSV(inputPath, outputPath) {
    if (path.extname(inputPath).toLowerCase() !== ".csv") {
        throw new Error(`Input must be a CSV file: ${inputPath}`);
    }

    const hasSound = hasSoundForCSV(inputPath);
    const csv = fs.readFileSync(inputPath, "utf8");
    const trials = buildTrials(parseValuesCSV(csv), hasSound);
    const temporaryPath = `${outputPath}.tmp`;

    fs.writeFileSync(temporaryPath, `${JSON.stringify(trials, null, 2)}\n`, "utf8");
    fs.renameSync(temporaryPath, outputPath);

    console.log(`Created ${outputPath} with ${trials.length} trials.`);
}

function manifestPathFor(file) {
    return path.posix.normalize(file.split(path.sep).join("/"));
}

function gameIdFor(inputPath, directory) {
    const relativePath = path.relative(directory, inputPath);
    const relativeStem = relativePath.slice(0, -path.extname(relativePath).length);
    const pathParts = relativeStem.split(path.sep);
    const fileName = pathParts.pop().replace(/^values/i, "");
    if (fileName) pathParts.push(fileName);

    return pathParts.join("-").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "game";
}

function syncGamesManifest(jobs, directory) {
    const manifestPath = path.join(directory, "games.json");
    const previousManifest = fs.existsSync(manifestPath)
        ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
        : [];
    if (!Array.isArray(previousManifest)) {
        throw new Error("games.json must contain an array.");
    }

    const jobsByFile = new Map(jobs.map(job => [
        manifestPathFor(path.relative(directory, job.outputPath)),
        job
    ]));
    const games = [];
    const usedIds = new Set();
    const usedFiles = new Set();

    function addGame(job, id, label, file) {
        let uniqueId = id;
        let suffix = 2;
        while (usedIds.has(uniqueId)) {
            uniqueId = `${id}_${suffix++}`;
        }
        usedIds.add(uniqueId);
        usedFiles.add(file);
        games.push({ id: uniqueId, label, file, sound: hasSoundForCSV(job.inputPath) });
    }

    previousManifest.forEach((game, index) => {
        if (
            !game ||
            typeof game.id !== "string" ||
            typeof game.label !== "string" ||
            typeof game.file !== "string"
        ) {
            throw new Error(`Game ${index + 1} in games.json has an invalid id, label, or file.`);
        }

        const file = manifestPathFor(game.file);
        const job = jobsByFile.get(file);
        if (job && !usedFiles.has(file)) {
            addGame(job, game.id, game.label, file);
        }
    });

    jobs.forEach(job => {
        const file = manifestPathFor(path.relative(directory, job.outputPath));
        if (usedFiles.has(file)) return;

        addGame(job, gameIdFor(job.inputPath, directory), `Jogo ${games.length + 1}`, file);
    });

    const temporaryPath = `${manifestPath}.tmp`;
    fs.writeFileSync(temporaryPath, `${JSON.stringify(games, null, 2)}\n`, "utf8");
    fs.renameSync(temporaryPath, manifestPath);
    console.log(`Updated ${manifestPath} with ${games.length} games.`);
}

try {
    const plan = conversionPlanFromArguments(process.argv.slice(2));
    if (plan.jobs.length === 0) {
        if (!plan.manifestDirectory) {
            throw new Error("No CSV files found to convert.");
        }
        syncGamesManifest([], plan.manifestDirectory);
        console.log("No CSV files found; the game manifest is empty.");
    } else {
        const outputPaths = plan.jobs.map(job => job.outputPath);
        if (new Set(outputPaths).size !== outputPaths.length) {
            throw new Error("Multiple input files resolve to the same output path.");
        }

        for (const job of plan.jobs) {
            convertCSV(job.inputPath, job.outputPath);
        }

        if (plan.manifestDirectory) {
            syncGamesManifest(plan.jobs, plan.manifestDirectory);
        }
    }
} catch (error) {
    console.error(`Conversion failed: ${error.message}`);
    process.exitCode = 1;
}