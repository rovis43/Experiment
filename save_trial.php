<?php
//
// save_trial.php
//
// Receives one trial as JSON and appends it to a CSV file.
//

header('Content-Type: application/json');

// Read JSON sent by JavaScript
$data = json_decode(file_get_contents("php://input"), true);

if ($data === null) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid JSON."
    ]);
    exit;
}

// Required fields
$required = [
    "participant",
    "participant_id",
    "game_id",
    "trial",
    "choice",
    "value",
    "cue",
    "rt",
    "balance",
    "deck_id",
    "scale_factor"
];

foreach ($required as $field) {
    if (!isset($data[$field])) {
        http_response_code(400);
        echo json_encode([
            "success" => false,
            "message" => "Missing field: $field"
        ]);
        exit;
    }
}

if (
    !is_string($data["participant_id"]) ||
    !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $data["participant_id"])
) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid participant ID."
    ]);
    exit;
}

if (!is_string($data["game_id"]) || !preg_match('/^[A-Za-z0-9_-]+$/', $data["game_id"])) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid game ID."
    ]);
    exit;
}

if (!is_string($data["deck_id"]) || !in_array($data["deck_id"], ["A", "B", "C", "D"], true)) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid deck ID."
    ]);
    exit;
}

if (
    (!is_int($data["scale_factor"]) && !is_float($data["scale_factor"])) ||
    !is_finite((float) $data["scale_factor"]) ||
    !in_array((float) $data["scale_factor"], [1.0, 0.4, 0.6, 0.8, 1.2, 1.4, 1.6, 1.8, 2.0], true)
) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid scale factor."
    ]);
    exit;
}

// Clean participant name
if (!is_string($data["participant"])) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "message" => "Invalid participant name."
    ]);
    exit;
}

$resultsDir = dirname(__DIR__) . "/results";
if (!is_dir($resultsDir)) {
    mkdir($resultsDir, 0775, true);
}

$filename = $resultsDir . "/" . $data["participant_id"] . ".csv";
$header = [
    "Date",
    "Game_ID",
    "Participant",
    "Trial",
    "Choice",
    "Deck_ID",
    "Scale_Factor",
    "Cue",
    "ReactionTime_ms",
    "Value",
    "Balance"
];

if (file_exists($filename)) {
    $existingFile = fopen($filename, "r");
    if (!$existingFile) {
        http_response_code(500);
        echo json_encode([
            "success" => false,
            "message" => "Cannot read existing results file."
        ]);
        exit;
    }
    $existingHeader = fgetcsv($existingFile);
    fclose($existingFile);

    if ($existingHeader !== $header) {
        http_response_code(500);
        echo json_encode([
            "success" => false,
            "message" => "Existing participant results file has an incompatible header."
        ]);
        exit;
    }
}

// Create file with header if it doesn't exist
$newFile = !file_exists($filename);
$fp = fopen($filename, "a");

if (!$fp) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => "Cannot open results file."
    ]);
    exit;
}

if ($newFile) {
    fputcsv($fp, $header);
}

// write one trial
fputcsv($fp, [
    date("Y-m-d H:i:s"),
    $data["game_id"],
    $data["participant"],
    intval($data["trial"]),
    intval($data["choice"]),
    $data["deck_id"],
    floatval($data["scale_factor"]),
    $data["cue"],
    intval($data["rt"]),
    floatval($data["value"]),
    floatval($data["balance"]),
]);

fclose($fp);

echo json_encode([
    "success" => true
]);
?>