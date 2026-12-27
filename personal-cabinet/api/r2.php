<?php
// SNARK — Cloudflare R2 (S3-compatible) storage for drawings: PUT / GET / DELETE of one object, signed with AWS Signature V4.
// No SDK: curl + hash_hmac. The keys live only in config.php: r2_account, r2_bucket, r2_key, r2_secret (an R2 API token
// limited to this one bucket, Object Read & Write). Without them the drawings stay on the hosting's private disk, as before.

// an account's folder in the bucket: a short hash of the account id (ids are like 'g:…' or 'dev:…' — not for paths)
function r2_dir(string $uid): string { return 'u/' . substr(hash('sha256', $uid), 0, 16); }
const R2_KEY_RE = '#^u/[a-f0-9]{16}/[a-f0-9]{40}\\.snark$#D';

// the S3 secret: Cloudflare shows it as 64 hex characters; it is the SHA-256 of the token's own value —
// so if config.php holds the token value instead (any other form), its SHA-256 is the secret
function r2_secret(): string {
  $s = trim((string) (cfg()['r2_secret'] ?? ''));
  return preg_match('/^[a-f0-9]{64}$/D', $s) ? $s : hash('sha256', $s);
}
// what config.php holds, by shape only (lengths, never the values) — for the admin's check
function r2_shape(): string {
  $c = cfg(); $k = trim((string) ($c['r2_key'] ?? '')); $s = trim((string) ($c['r2_secret'] ?? ''));
  return 'key ' . strlen($k) . (preg_match('/^[a-f0-9]{32}$/D', $k) ? ' hex ✓' : ' (expected 32 hex)') .
         ', secret ' . strlen($s) . (preg_match('/^[a-f0-9]{64}$/D', $s) ? ' hex ✓' : ' → used as the token value (SHA-256)') .
         ((string) ($c['r2_key'] ?? '') !== $k || (string) ($c['r2_secret'] ?? '') !== $s ? ', spaces trimmed' : '');
}

function r2_on(): bool {
  $c = cfg();
  foreach (['r2_account','r2_bucket','r2_key','r2_secret'] as $k) if (empty($c[$k]) || !is_string($c[$k])) return false;
  return true;
}

// Signature V4: the Authorization header for one request (kept separate so it can be checked against AWS's own example)
function sigv4_auth(string $method, string $host, string $path, string $query, array $headers, string $payloadHash,
                    string $region, string $service, string $key, string $secret, string $amzdate): string {
  $date = substr($amzdate, 0, 8);
  $h = [];
  foreach ($headers as $k => $v) $h[strtolower($k)] = trim(preg_replace('/\s+/', ' ', (string) $v));
  $h['host'] = $host;
  ksort($h);
  $canonHeaders = ''; foreach ($h as $k => $v) $canonHeaders .= $k . ':' . $v . "\n";
  $signed = implode(';', array_keys($h));
  $canon = $method . "\n" . $path . "\n" . $query . "\n" . $canonHeaders . "\n" . $signed . "\n" . $payloadHash;
  $scope = $date . '/' . $region . '/' . $service . '/aws4_request';
  $toSign = "AWS4-HMAC-SHA256\n" . $amzdate . "\n" . $scope . "\n" . hash('sha256', $canon);
  $k = hash_hmac('sha256', $date, 'AWS4' . $secret, true);
  $k = hash_hmac('sha256', $region, $k, true);
  $k = hash_hmac('sha256', $service, $k, true);
  $k = hash_hmac('sha256', 'aws4_request', $k, true);
  $sig = hash_hmac('sha256', $toSign, $k);
  return 'AWS4-HMAC-SHA256 Credential=' . $key . '/' . $scope . ', SignedHeaders=' . $signed . ', Signature=' . $sig;
}

// one request to the bucket; returns [http status, body]
function r2_req(string $method, string $objKey, string $body = '', string $ctype = 'application/octet-stream'): array {
  $c = cfg();
  if (!preg_match('#^[A-Za-z0-9/_.-]{1,400}$#', $objKey) || str_contains($objKey, '..')) throw new RuntimeException('bad object key');
  $host = $c['r2_account'] . '.r2.cloudflarestorage.com';
  $base = 'https://' . $host;
  if (!empty($c['r2_endpoint'])) { $base = rtrim($c['r2_endpoint'], '/'); $host = parse_url($base, PHP_URL_HOST) . (parse_url($base, PHP_URL_PORT) ? ':' . parse_url($base, PHP_URL_PORT) : ''); }   // only for a test server
  $path = '/' . rawurlencode($c['r2_bucket']) . '/' . implode('/', array_map('rawurlencode', explode('/', $objKey)));
  $amzdate = gmdate('Ymd\THis\Z');
  $hash = hash('sha256', $body);
  $hdr = ['x-amz-content-sha256' => $hash, 'x-amz-date' => $amzdate];
  if ($method === 'PUT') $hdr['content-type'] = $ctype;
  $auth = sigv4_auth($method, $host, $path, '', $hdr, $hash, 'auto', 's3', trim($c['r2_key']), r2_secret(), $amzdate);
  $send = ['Authorization: ' . $auth];
  foreach ($hdr as $k => $v) $send[] = $k . ': ' . $v;
  $ch = curl_init($base . $path);
  curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => $send,
    CURLOPT_TIMEOUT => 60, CURLOPT_CONNECTTIMEOUT => 10]);
  if ($method === 'PUT') curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
  $res = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
  $err = curl_error($ch);
  curl_close($ch);
  if ($res === false) throw new RuntimeException('R2 unreachable: ' . $err);
  return [$code, $res];
}

// what R2 said, in a few words (its error code and message — never our keys), and the server's clock against R2's
function r2_why(int $code, string $res): string {
  $c = preg_match('#<Code>([^<]{1,80})</Code>#', $res, $m) ? $m[1] : '';
  $t = preg_match('#<Message>([^<]{1,200})</Message>#', $res, $n) ? $n[1] : '';
  return 'R2 ' . $code . ($c !== '' ? ' ' . $c : '') . ($t !== '' ? ': ' . $t : '') . ' (server time ' . gmdate('H:i:s') . ' UTC)';
}
function r2_put(string $objKey, string $body): void {
  [$code, $res] = r2_req('PUT', $objKey, $body);
  if ($code !== 200) { $w = r2_why($code, $res); error_log($w); throw new RuntimeException($w); }
}
function r2_get(string $objKey): ?string {
  [$code, $res] = r2_req('GET', $objKey);
  if ($code === 404) return null;
  if ($code !== 200) { $w = r2_why($code, $res); error_log($w); throw new RuntimeException($w); }
  return $res;
}
function r2_del(string $objKey): void {
  [$code, $res] = r2_req('DELETE', $objKey);
  if ($code !== 204 && $code !== 200 && $code !== 404) error_log("R2 DELETE $code: " . substr($res, 0, 300));   // a leftover object costs little; the record is gone anyway
}
