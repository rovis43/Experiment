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
    "trial",
    "choice",
    "value",
    "cue",
    "rt",
    "balance"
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

// Clean participant name
$participant = preg_replace('/[^A-Za-z0-9]/', '', $data["participant"]);
if ($participant == "") {
    $participant = "unknown";
}

$resultsDir = __DIR__ . "/results";
if (!is_dir($resultsDir)) {
    mkdir($resultsDir, 0775, true);
}

$filename = $resultsDir . "/" . $participant . ".csv";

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
    fputcsv($fp, [
        "Date",
        "Participant",
        "Trial",
        "Choice",
        "Value",
        "Cue",
        "ReactionTime_ms",
        "Balance"
    ]);
}

// write one trial
fputcsv($fp, [
    date("Y-m-d H:i:s"),
    $participant,
    intval($data["trial"]),
    intval($data["choice"]),
    floatval($data["value"]),
    $data["cue"],
    intval($data["rt"]),
    floatval($data["balance"])
]);

fclose($fp);

echo json_encode([
    "success" => true
]);
?>