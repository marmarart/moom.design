<?php
// Privacy-first, cookieless real-human pageview collector for moom.design.
// Stores zero raw IPs or PII — only daily rotating salted hashes in ../logs/.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(204);
    exit;
}

$ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|curl|wget|python|go-http-client|playwright|puppeteer|selenium|ahrefs|semrush|mj12|bytespider|gptbot|claudebot|anthropic|applebot|bingpreview/i', $ua)) {
    http_response_code(204);
    exit;
}

$raw = file_get_contents('php://input', false, null, 0, 1024);
$data = json_decode($raw, true);
if (!is_array($data) || empty($data['p']) || $data['p'][0] !== '/') {
    http_response_code(204);
    exit;
}

$ip = $_SERVER['REMOTE_ADDR'] ?? '';
$day = gmdate('Y-m-d');
$salt = 'moom-human-stats-v1';
$visitor = substr(hash('sha256', $day . '|' . $salt . '|' . $ip . '|' . $ua), 0, 12);

$entry = [
    'ts'  => gmdate('c'),
    'v'   => $visitor,
    'p'   => substr(preg_replace('/[^a-zA-Z0-9\/._-]/', '', $data['p']), 0, 120),
    'r'   => substr(preg_replace('/[^a-zA-Z0-9._:-]/', '', (string)($data['r'] ?? '')), 0, 80),
    'w'   => max(0, min(9999, (int)($data['w'] ?? 0))),
    'd'   => max(0, min(3600, (int)($data['d'] ?? 0))),
    'cc'  => substr((string)($_SERVER['HTTP_CF_IPCOUNTRY'] ?? ''), 0, 8),
];

$logDir = dirname(__DIR__) . '/logs';
if (!is_dir($logDir) || !is_writable($logDir)) {
    http_response_code(204);
    exit;
}

$file = $logDir . '/human-stats-' . gmdate('Y-m') . '.jsonl';
@file_put_contents($file, json_encode($entry, JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);

http_response_code(204);
