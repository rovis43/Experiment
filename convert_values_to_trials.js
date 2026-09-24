const fs = require("node:fs");
const path = require("node:path");

const inputPath = path.resolve(process.argv[2] || "values.csv");
const outputPath = path.resolve(process.argv[3] || "trials.json");
const choiceCount = 4;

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

function buildTrials(values) {
    return values.map((row, index) => ({
        trial: index + 1,
        values: row,
        cues: row.map(value => value > 0 ? "noisy.mp3" : "silent.mp3")
    }));
}

try {
    const csv = fs.readFileSync(inputPath, "utf8");
    const trials = buildTrials(parseValuesCSV(csv));
    const temporaryPath = `${outputPath}.tmp`;

    fs.writeFileSync(temporaryPath, `${JSON.stringify(trials, null, 2)}\n`, "utf8");
    fs.renameSync(temporaryPath, outputPath);

    console.log(`Created ${outputPath} with ${trials.length} trials.`);
} catch (error) {
    console.error(`Conversion failed: ${error.message}`);
    process.exitCode = 1;
}