<?php
/**
 * contact.php — moom.design contact form handler
 * Sends the inquiry to vladimir@moom.design (Reply-To = sender) via the local
 * SMTP relay (this host disables PHP mail()/sendmail), and appends every
 * submission to a private JSONL log outside the webroot so a lead is never
 * lost even if the mail is delayed or dropped.
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(array('ok' => false, 'error' => 'Method not allowed.'));
    exit;
}

/* ---- Honeypot: humans never see/fill this field ---- */
$hp = trim((string)($_POST['website'] ?? ''));
if ($hp !== '') {
    http_response_code(200);
    echo json_encode(array('ok' => true));
    exit;
}

/* ---- Timing gate: form must be filled in 3s..2h ---- */
$t0 = (int)($_POST['t0'] ?? 0);
$elapsed = $t0 > 0 ? (time() - $t0) : 0;
if ($elapsed !== 0 && ($elapsed < 3 || $elapsed > 7200)) {
    http_response_code(200);
    echo json_encode(array('ok' => true));
    exit;
}

/* ---- Collect + trim (mbstring-safe clamp) ---- */
function clamp_text($s, $max) {
    $s = trim((string)$s);
    if (function_exists('mb_substr')) {
        return mb_substr($s, 0, $max);
    }
    return substr($s, 0, $max);
}

$name     = clamp_text($_POST['name'] ?? '', 120);
$email    = clamp_text($_POST['email'] ?? '', 254);
$interest = clamp_text($_POST['interest'] ?? '', 160);
$details  = clamp_text($_POST['details'] ?? '', 8000);

/* strip CR/LF from anything that will land in email headers */
$name  = str_replace(array("\r", "\n"), ' ', $name);
$email = str_replace(array("\r", "\n"), '', $email);

if ($name === '' || $details === '') {
    http_response_code(400);
    echo json_encode(array('ok' => false, 'error' => 'Please fill in your name and project details.'));
    exit;
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(array('ok' => false, 'error' => 'Please enter a valid email address.'));
    exit;
}

/* ---- Rate limit: max 4 submissions / hour / IP ---- */
$rlDir = dirname(__DIR__) . '/_submissions';
if (!is_dir($rlDir)) { @mkdir($rlDir, 0750, true); }
$ip     = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$ipKey  = preg_replace('/[^a-zA-Z0-9]/', '_', $ip);
$rlFile = $rlDir . '/rl_' . $ipKey . '.json';
$now    = time();
$window = 3600;
$max    = 4;
$rl     = array('t' => array());
if (is_file($rlFile)) {
    $decoded = json_decode((string)@file_get_contents($rlFile), true);
    if (is_array($decoded) && isset($decoded['t']) && is_array($decoded['t'])) {
        $rl = $decoded;
    }
}
$kept = array();
foreach ($rl['t'] as $ts) {
    if ($now - (int)$ts < $window) { $kept[] = (int)$ts; }
}
$rl['t'] = $kept;
if (count($rl['t']) >= $max) {
    http_response_code(429);
    echo json_encode(array('ok' => false, 'error' => 'Too many messages from this connection. Please email me directly: vladimir@moom.design'));
    exit;
}
$rl['t'][] = $now;
@file_put_contents($rlFile, json_encode($rl), LOCK_EX);

/* ---- Send via local SMTP relay (mail() is disabled on this host) ---- */
function smtp_send($envelope_from, $to, $data) {
    $fp = @fsockopen('localhost', 25, $errno, $errstr, 15);
    if (!$fp) { return false; }
    stream_set_timeout($fp, 15);

    $read = function () use ($fp) {
        $buf = '';
        while (($line = fgets($fp, 515)) !== false) {
            $buf .= $line;
            if (isset($line[3]) && $line[3] === ' ') { break; }
        }
        return $buf;
    };
    $cmd = function ($c) use ($fp) { fwrite($fp, $c . "\r\n"); };

    $r = $read();
    if (substr($r, 0, 3) !== '220') { fclose($fp); return false; }
    $cmd('EHLO moom.design'); $read();
    $cmd('MAIL FROM:<' . $envelope_from . '>');
    if (substr($read(), 0, 3) !== '250') { fclose($fp); return false; }
    $cmd('RCPT TO:<' . $to . '>');
    if (substr($read(), 0, 3) !== '250') { fclose($fp); return false; }
    $cmd('DATA');
    if (substr($read(), 0, 3) !== '354') { fclose($fp); return false; }
    fwrite($fp, $data . "\r\n.\r\n");
    $ok = substr($read(), 0, 3) === '250';
    $cmd('QUIT');
    fclose($fp);
    return $ok;
}

$to      = 'vladimir@moom.design';
$subject = 'New project inquiry — ' . $name;
$body    = "Name: {$name}\n"
         . "Email: {$email}\n"
         . "Interest: " . ($interest !== '' ? $interest : '-') . "\n\n"
         . "{$details}\n\n"
         . "—\nSent from the moom.design contact form on " . date('c') . "\n"
         . "IP: {$ip}";

$headers = "From: moom.design <no-reply@moom.design>\r\n"
         . "Reply-To: {$name} <{$email}>\r\n"
         . "MIME-Version: 1.0\r\n"
         . "Content-Type: text/plain; charset=UTF-8\r\n"
         . "Content-Transfer-Encoding: 8bit\r\n"
         . "Subject: {$subject}";
$message = $headers . "\r\n\r\n" . $body;

$mailSent = smtp_send('vladimir@moom.design', $to, $message);

/* ---- Always append to the fallback log ---- */
$logFile = $rlDir . '/leads.jsonl';
$entry = array(
    'ts'        => date('c'),
    'name'      => $name,
    'email'     => $email,
    'interest'  => $interest,
    'details'   => $details,
    'ip'        => $ip,
    'mail_sent' => (bool)$mailSent,
);
@file_put_contents($logFile, json_encode($entry, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);

http_response_code(200);
echo json_encode(array('ok' => true, 'mail' => $mailSent));
