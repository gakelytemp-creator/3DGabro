<?php
// SNARK personal cabinet — API v1 (pilot)
// One entry point: POST api.php?a=<action>, JSON body, JSON answer.
// Identity comes ONLY from the session; CSRF token in the X-CSRF header on every action but me/login.
require __DIR__ . '/lib.php';
require __DIR__ . '/r2.php';
require __DIR__ . '/fs.php';   // folders and files for the file window   // Cloudflare R2: the drawings' content, when config.php has the R2 keys

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

class Answer extends Exception { public $body; public $status; function __construct($b, $s) { $this->body = $b; $this->status = $s; parent::__construct('answer'); } }
// out()/fail() throw: inside tx() the transaction is rolled back first, then the answer is sent
function out($x, $code = 200) { throw new Answer($x, $code); }
function fail($msg, $code = 400) { out(['error' => $msg], $code); }
function send($x, $code) { http_response_code($code); echo json_encode($x, JSON_UNESCAPED_UNICODE); exit; }

// compare two decimal strings (6 places) exactly, in integer micro-units
function micro($s) {
  $s = (string) $s; $neg = $s !== '' && $s[0] === '-'; if ($neg) $s = substr($s, 1);
  [$i, $f] = array_pad(explode('.', $s, 2), 2, '');
  $v = (int) $i * 1000000 + (int) str_pad(substr($f, 0, 6), 6, '0');
  return $neg ? -$v : $v;
}

try {
$c = cfg();
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($c['secure_cookie']), 'path' => '/']);
session_start();
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));

$a = $_GET['a'] ?? '';
$in = json_decode(file_get_contents('php://input') ?: '{}', true);
if (!is_array($in)) fail('bad JSON');

$open = ['me', 'login_google', 'login_dev', 'register', 'login_password', 'reset_request', 'reset_password', 'email_verify', 'prices'];
$getThumb = $a === 'thumb' && ($_SERVER['REQUEST_METHOD'] ?? '') === 'GET';   // a picture for <img>: read only, own drawings only
if (!$getThumb && !in_array($a, $open, true) && !hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF'] ?? '')) fail('csrf', 403);

function str_in($in, $k, $max, $need = false) {
  $v = $in[$k] ?? '';
  if (!is_string($v)) fail("$k must be text");
  $v = trim($v);
  if ($need && $v === '') fail("$k is empty");
  if (mb_strlen($v) > $max) fail("$k is too long (max $max)");
  return $v;
}
function id_in($in, $k) { $v = $in[$k] ?? null; if (!is_int($v) && !(is_string($v) && ctype_digit($v))) fail("$k must be a number"); return (int) $v; }

define('RM_COOKIE', 'snark_rm');
function remember_set($uid) {
  $tok = bin2hex(random_bytes(32));
  rec_add('rm:' . hash('sha256', $tok), 'remember', null, ['uid' => $uid, 'exp' => time() + 30 * 86400]);
  setcookie(RM_COOKIE, $tok, ['expires' => time() + 30 * 86400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty(cfg()['secure_cookie'])]);
}
function remember_forget() {
  if (!empty($_COOKIE[RM_COOKIE])) q("DELETE FROM records WHERE owner_id=? AND kind='remember'", ['rm:' . hash('sha256', $_COOKIE[RM_COOKIE])]);
  setcookie(RM_COOKIE, '', ['expires' => 1, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty(cfg()['secure_cookie'])]);
}
function remember_try() {                // no session, but a remember cookie: sign in again
  $tok = $_COOKIE[RM_COOKIE] ?? '';
  if (!is_string($tok) || !preg_match('/^[a-f0-9]{64}$/', $tok)) return null;
  $r = q("SELECT data FROM records WHERE owner_id=? AND kind='remember'", ['rm:' . hash('sha256', $tok)])->fetch();
  $d = $r ? json_decode($r['data'], true) : null;
  if (!$d || ($d['exp'] ?? 0) < time()) { remember_forget(); return null; }
  login_as($d['uid']);
  return $d['uid'];
}

function login_as($id) {
  $c = cfg();
  session_regenerate_id(true);
  $_SESSION['uid'] = $id;
  $_SESSION['pwv'] = pw_version($id);
  $_SESSION['csrf'] = bin2hex(random_bytes(16));
  // the start balance is given once: the row exists from then on, a second INSERT is ignored
  $gift = (string) (site_cfg()['start_balance'] ?? '0');
  if (micro($gift) < 0) $gift = '0';
  $new = q('INSERT IGNORE INTO account_balances(account_id,balance_usd) VALUES(?,?)', [$id, $gift])->rowCount() === 1;
  q('INSERT IGNORE INTO account_balances(account_id,balance_usd) VALUES(?,0)', [$c['platform_account']]);
  if ($new) ledger_add($id, 'gift', $gift, $gift, null, 'welcome gift');
}

// ---------- the frame: money history, site settings, admins, activity ----------
function frame_ready() {                         // the tables of schema_frame.sql exist (until they do, nothing breaks)
  static $ok = null;
  if ($ok === null) $ok = (bool) q("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name='account_ledger'")->fetchColumn();
  return $ok;
}
function ledger_add($acc, $kind, $amount, $after, $op = null, $note = null, $by = null) {
  if (!frame_ready()) return;
  q('INSERT INTO account_ledger(account_id,kind,amount_usd,balance_after,op,note,by_account) VALUES(?,?,?,?,?,?,?)',
    [$acc, $kind, $amount, $after, $op, $note === null ? null : mb_substr($note, 0, 255), $by]);
}
function daily_add($metric, $n = 1) {
  if (!frame_ready() || $n <= 0) return;
  q('INSERT INTO site_daily(day,metric,n) VALUES(CURDATE(),?,?) ON DUPLICATE KEY UPDATE n=n+VALUES(n)', [$metric, (int) $n]);
}
// settings the admin can change; config.php gives the starting values
function site_cfg() {
  static $s = null;
  if ($s === null) {
    $c = cfg();
    $s = ['start_balance' => $c['start_balance'] ?? '0', 'low_balance' => $c['low_balance'] ?? '1.000000',
          'ai_daily_limit' => (int) ($c['ai_daily_limit'] ?? 300), 'prices' => $c['prices'] ?? []];
    $r = q("SELECT data FROM records WHERE owner_id='__site__' AND kind='settings' ORDER BY id LIMIT 1")->fetchColumn();
    if ($r) foreach ((json_decode($r, true) ?: []) as $k => $v) if (array_key_exists($k, $s)) $s[$k] = $v;
  }
  return $s;
}
// one price: {id, usd, name{ka,en}, parts[{ka,en,usd}]} — a price may be written in config.php as just '0.05'
function price_list() {
  $out = [];
  foreach (site_cfg()['prices'] as $id => $p) {
    if (!is_array($p)) $p = ['usd' => (string) $p];
    $parts = [];
    foreach (($p['parts'] ?? []) as $x) if (is_array($x)) $parts[] = ['ka' => (string) ($x['ka'] ?? ''), 'en' => (string) ($x['en'] ?? ''), 'usd' => (string) ($x['usd'] ?? '0')];
    $out[] = ['id' => (string) $id, 'usd' => (string) ($p['usd'] ?? '0'), 'name' => ['ka' => (string) ($p['name']['ka'] ?? $id), 'en' => (string) ($p['name']['en'] ?? $id)], 'parts' => $parts];
  }
  return $out;
}
function price_of($op) { foreach (price_list() as $p) if ($p['id'] === $op) return $p; return null; }
function money_in($v) {                          // an amount typed by the admin: "5", "-2.5", "0.05"
  if (is_int($v) || is_float($v)) $v = (string) $v;
  if (!is_string($v) || !preg_match('/^-?\d{1,9}(\.\d{1,6})?$/', trim($v))) fail('amount: a number like 5 or 0.05');
  return trim($v);
}
function google_email($uid) {                    // the address Google confirmed, kept with the link
  $r = q("SELECT data FROM records WHERE kind='google_link' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.uid'))=? ORDER BY id DESC LIMIT 1", [$uid])->fetchColumn();
  return $r ? (json_decode($r, true)['email'] ?? null) : null;
}
function is_admin($uid) {
  if (!$uid) return false;
  $list = array_map(fn($x) => mb_strtolower((string) $x, 'UTF-8'), cfg()['admins'] ?? []);
  if (!$list) return false;
  if (in_array(mb_strtolower($uid, 'UTF-8'), $list, true)) return true;
  $e = email_of($uid);
  if ($e !== null && email_ok($uid, $e) && in_array($e, $list, true)) return true;
  $g = google_email($uid);
  return $g !== null && in_array(mb_strtolower($g, 'UTF-8'), $list, true);
}
function admin_or_fail($uid) { if (!is_admin($uid)) fail('admins only', 403); }
function seen($uid) {                            // first and last visit, written at most once a day
  if (!frame_ready()) return;
  q('INSERT INTO account_seen(account_id) VALUES(?) ON DUPLICATE KEY UPDATE last_at=IF(last_at < CURDATE(), NOW(6), last_at)', [$uid]);
}

function profile_of($u) {
  $r = q("SELECT data FROM records WHERE owner_id=? AND kind='profile' ORDER BY id LIMIT 1", [$u])->fetch();
  $p = $r ? json_decode($r['data'], true) : [];
  $full = trim(($p['name'] ?? '') . ' ' . ($p['surname'] ?? ''));
  $p['display'] = $full !== '' ? $full : 'ბატონო';
  return $p;
}

// simple counters kept as records (no new table): who, what, when
function limit_or_fail($who, $kind, $max, $seconds) {
  $n = q('SELECT COUNT(*) FROM records WHERE owner_id=? AND kind=? AND created_at > NOW(6) - INTERVAL ? SECOND', [$who, $kind, $seconds])->fetchColumn();
  if ($n >= $max) fail('too many attempts, try again later', 429);
}
function hit_mark($who, $kind) { rec_add($who, $kind, null, new stdClass); }

// address of the site folder for links in e-mails: only a known host, never whatever the request says
function site_base() {
  $hosts = cfg()['site_hosts'] ?? ['googuly.online', 'www.googuly.online'];
  $h = strtolower($_SERVER['HTTP_HOST'] ?? '');
  if (!in_array($h, $hosts, true)) throw new RuntimeException('host not allowed for links: ' . $h);
  $dir = rtrim(dirname(dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/'))), '/');   // .../personal-cabinet/api/api.php -> site folder
  $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
  return ($https || !empty(cfg()['secure_cookie']) ? 'https' : 'http') . '://' . $h . $dir . '/';
}
function send_mail($to, $subject, $text) {
  $from = cfg()['mail_from'] ?? 'noreply@googuly.online';
  $headers = "From: Googuly 3D <$from>\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
  return mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $text, $headers, '-f' . $from);
}
// ---- e-mail accounts: version of the password (sessions), verified address, one-use tokens, letters ----
function pw_version($uid) {
  if (strncmp($uid, 'e:', 2) !== 0) return '';
  $h = q('SELECT password_hash FROM login_accounts WHERE id=?', [$uid])->fetchColumn();
  return $h ? substr(hash('sha256', $h), 0, 16) : 'gone';
}
function email_of($uid) {
  if (strncmp($uid, 'e:', 2) !== 0) return null;
  $e = q('SELECT email FROM login_accounts WHERE id=?', [$uid])->fetchColumn();
  return $e === false ? null : $e;
}
function email_ok($uid, $email) {
  return (bool) q("SELECT 1 FROM records WHERE owner_id=? AND kind='email_ok' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.email'))=? LIMIT 1", [$uid, $email])->fetchColumn();
}
function email_mark_ok($uid, $email) { if (!email_ok($uid, $email)) rec_add($uid, 'email_ok', null, ['email' => $email]); }
function token_make($kind, $data, $ttl) {
  $tok = bin2hex(random_bytes(32));
  rec_add('tk:' . hash('sha256', $tok), $kind, null, $data + ['exp' => time() + $ttl]);
  return $tok;
}
function token_take($kind, $tok) {             // one use: found → deleted
  if (!is_string($tok) || !preg_match('/^[0-9a-f]{64}$/', $tok)) return null;
  $r = q('SELECT id, data FROM records WHERE owner_id=? AND kind=? LIMIT 1', ['tk:' . hash('sha256', $tok), $kind])->fetch();
  if (!$r) return null;
  q('DELETE FROM records WHERE id=?', [$r['id']]);
  $d = json_decode($r['data'], true);
  return ($d && ($d['exp'] ?? 0) >= time()) ? $d : null;
}
function letter($to, $lang, $what, $link = '') {
  $ka = $lang === 'ka';
  $L = [
    'verify'  => [$ka ? 'Googuly 3D — დაადასტურეთ ელ. ფოსტა' : 'Googuly 3D — confirm your e-mail',
                  $ka ? "გამარჯობა,\n\nელ. ფოსტის დასადასტურებლად გახსენით ეს ბმული (მოქმედებს 2 დღე):\n\n$link\n\nთუ ანგარიში თქვენ არ შეგიქმნიათ, უბრალოდ წაშალეთ ეს წერილი."
                      : "Hello,\n\nOpen this link to confirm your e-mail (valid for 2 days):\n\n$link\n\nIf you did not create an account, just delete this e-mail."],
    'reset'   => [$ka ? 'Googuly 3D — პაროლის აღდგენა' : 'Googuly 3D — password reset',
                  $ka ? "გამარჯობა,\n\nახალი პაროლის დასაყენებლად გახსენით ეს ბმული (მოქმედებს 1 საათი):\n\n$link\n\nთუ ეს თქვენ არ მოგითხოვიათ, უბრალოდ წაშალეთ ეს წერილი."
                      : "Hello,\n\nOpen this link to set a new password (valid for 1 hour):\n\n$link\n\nIf you did not ask for this, just delete this e-mail."],
    'changed' => [$ka ? 'Googuly 3D — პაროლი შეიცვალა' : 'Googuly 3D — your password was changed',
                  $ka ? "გამარჯობა,\n\nთქვენი ანგარიშის პაროლი ახლახან შეიცვალა. ყველა სხვა მოწყობილობაზე ანგარიშიდან გამოსვლა მოხდა.\n\nთუ ეს თქვენ არ გაგიკეთებიათ, მაშინვე აღადგინეთ პაროლი: $link"
                      : "Hello,\n\nThe password of your account was just changed. All other devices were signed out.\n\nIf this was not you, reset your password now: $link"],
    'newmail' => [$ka ? 'Googuly 3D — დაადასტურეთ ახალი ელ. ფოსტა' : 'Googuly 3D — confirm your new e-mail',
                  $ka ? "გამარჯობა,\n\nანგარიშის ელ. ფოსტის შესაცვლელად გახსენით ეს ბმული (მოქმედებს 2 დღე):\n\n$link\n\nთუ ეს თქვენ არ მოგითხოვიათ, უბრალოდ წაშალეთ ეს წერილი."
                      : "Hello,\n\nOpen this link to make this the e-mail of your account (valid for 2 days):\n\n$link\n\nIf you did not ask for this, just delete this e-mail."],
    'mailmoving' => [$ka ? 'Googuly 3D — ელ. ფოსტის შეცვლის მოთხოვნა' : 'Googuly 3D — e-mail change requested',
                  $ka ? "გამარჯობა,\n\nთქვენს ანგარიშზე მოთხოვნილია ელ. ფოსტის შეცვლა. ის შეიცვლება მხოლოდ მაშინ, როცა ახალ მისამართზე გაგზავნილ ბმულს გახსნიან.\n\nთუ ეს თქვენ არ ხართ, შეცვალეთ პაროლი: $link"
                      : "Hello,\n\nA change of e-mail was requested for your account. It happens only when the link sent to the new address is opened.\n\nIf this was not you, change your password: $link"],
    'mailmoved' => [$ka ? 'Googuly 3D — ელ. ფოსტა შეიცვალა' : 'Googuly 3D — your e-mail was changed',
                  $ka ? "გამარჯობა,\n\nთქვენი ანგარიშის ელ. ფოსტა შეიცვალა და ეს მისამართი ანგარიშს აღარ ეკუთვნის.\n\nთუ ეს თქვენ არ გაგიკეთებიათ, მოგვწერეთ: " . (cfg()['mail_from'] ?? 'noreply@googuly.online')
                      : "Hello,\n\nThe e-mail of your account was changed; this address no longer belongs to it.\n\nIf this was not you, write to us: " . (cfg()['mail_from'] ?? 'noreply@googuly.online')],
  ];
  [$subj, $text] = $L[$what];
  if (!send_mail($to, $subj, $text . "\n\nGooguly 3D")) error_log("cabinet api: $what mail was not accepted by the mail system");
}
function lang_in($in) { return (($in['lang'] ?? '') === 'ka') ? 'ka' : 'en'; }
function pw_ok($pw) { return is_string($pw) && strlen($pw) >= 12 && strlen($pw) <= 1024; }
function pw_set($uid, $pw) {                    // new hash, every remember-me of this account forgotten, this session kept
  q('UPDATE login_accounts SET password_hash=? WHERE id=?', [password_hash($pw, PASSWORD_DEFAULT), $uid]);
  q("DELETE FROM records WHERE kind='remember' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.uid'))=?", [$uid]);
  $_SESSION['pwv'] = pw_version($uid);
}

function space_member($space, $u) { return in_array($u, $space['data']['members'] ?? [], true); }

function notify($to, $parent, $data) {
  $data['read'] = false;
  rec_add($to, 'notification', $parent, $data);
}

$uid = $_SESSION['uid'] ?? null;
if ($uid && ($_SESSION['pwv'] ?? null) !== pw_version($uid)) { $_SESSION = []; session_regenerate_id(true); $_SESSION['csrf'] = bin2hex(random_bytes(16)); $uid = null; }   // password changed elsewhere
if (!$uid && !empty($_COOKIE[RM_COOKIE]) && $a !== 'logout') $uid = remember_try();
if (!$uid && !in_array($a, $open, true)) fail('login required', 401);

switch ($a) {

// ---------- identity ----------
case 'me':
  if (!$uid) out(['user' => null, 'csrf' => $_SESSION['csrf'], 'google_client_id' => $c['google_client_id'] ?? '']);
  $b = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn();
  $n = 0; foreach (q("SELECT data FROM records WHERE owner_id=? AND kind='notification'", [$uid])->fetchAll(PDO::FETCH_COLUMN) as $d) if (empty(json_decode($d, true)['read'])) $n++;
  $acc = email_of($uid);
  seen($uid);
  $prof = profile_of($uid);
  $gl = google_email($uid);
  out(['user' => $uid, 'csrf' => $_SESSION['csrf'], 'profile' => $prof, 'balance' => $b, 'unread' => (int) $n,
       'email' => $acc, 'email_verified' => $acc === null ? null : email_ok($uid, $acc), 'google_client_id' => $c['google_client_id'] ?? '',
       'avatar' => $prof['picture'] ?? null, 'google' => $gl !== null || strncmp($uid, 'g:', 2) === 0, 'google_email' => $gl,
       'has_password' => $acc !== null, 'admin' => is_admin($uid), 'low_balance' => (string) site_cfg()['low_balance']]);

case 'login_google': {
  if (empty($c['google_client_id'])) fail('Google sign-in is not configured', 503);
  $ip = 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
  limit_or_fail($ip, 'login_fail', 30, 900);
  $tok = str_in($in, 'id_token', 4096, true);
  $ch = curl_init(($c['google_tokeninfo'] ?? 'https://oauth2.googleapis.com/tokeninfo') . '?id_token=' . urlencode($tok));
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
  $g = json_decode((string) curl_exec($ch), true);
  curl_close($ch);
  if (!is_array($g) || ($g['aud'] ?? '') !== $c['google_client_id']
      || !in_array($g['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)
      || (int) ($g['exp'] ?? 0) < time() || empty($g['sub'])) { hit_mark($ip, 'login_fail'); fail('Google sign-in not confirmed', 401); }
  // the same person, the same account: a Google address that Google itself confirmed opens the e-mail account with that address
  $email = mb_strtolower((string) ($g['email'] ?? ''), 'UTF-8');
  $verified = ($g['email_verified'] ?? '') === true || ($g['email_verified'] ?? '') === 'true';
  // once linked, the Google account (its number, "sub") always opens the same account — even after the e-mail there is changed
  $gl = q("SELECT id, data FROM records WHERE owner_id=? AND kind='google_link' LIMIT 1", ['gl:' . $g['sub']])->fetch();
  $linked = $gl ? (json_decode($gl['data'], true)['uid'] ?? null) : null;
  if ($linked && strncmp($linked, 'e:', 2) === 0 && email_of($linked) === null) $linked = null;   // that account was deleted
  $acc = (!$linked && $verified && $email !== '') ? q('SELECT id FROM login_accounts WHERE email=?', [$email])->fetchColumn() : false;
  $u = $linked ?: ($acc ?: 'g:' . $g['sub']);           // 'g:' prefix: can never equal the platform account
  login_as($u);
  if ($acc) email_mark_ok($u, $email);
  $link = ['uid' => $u, 'email' => $verified ? $email : null];
  if ($gl) rec_set($gl['id'], $link); else rec_add('gl:' . $g['sub'], 'google_link', null, $link);
  $pic = (string) ($g['picture'] ?? '');            // the round picture in the header: only Google's own picture address
  if (!preg_match('#^https://[a-z0-9-]+\.googleusercontent\.com/[\w\-./=~%]+$#i', $pic) || strlen($pic) > 500) $pic = '';
  $pr = q("SELECT id, data FROM records WHERE owner_id=? AND kind='profile' ORDER BY id LIMIT 1", [$u])->fetch();
  if ($pr) { $pd = json_decode($pr['data'], true) ?: []; if (($pd['picture'] ?? '') !== $pic) { if ($pic === '') unset($pd['picture']); else $pd['picture'] = $pic; rec_set($pr['id'], $pd); } }
  if (!q("SELECT 1 FROM records WHERE owner_id=? AND kind='profile' LIMIT 1", [$u])->fetchColumn()) {
    $nm = trim((string) ($g['given_name'] ?? $g['name'] ?? ''));
    rec_add($u, 'profile', null, array_filter(['name' => mb_substr($nm, 0, 80), 'surname' => mb_substr(trim((string) ($g['family_name'] ?? '')), 0, 80), 'picture' => $pic]));
  }
  if (!empty($in['remember'])) remember_set($u);
  out(['user' => $u, 'csrf' => $_SESSION['csrf']]);
}


case 'register': {
  limit_or_fail('ip:' . ($_SERVER['REMOTE_ADDR'] ?? ''), 'register_try', 10, 3600);   // 10 new accounts an hour per address
  hit_mark('ip:' . ($_SERVER['REMOTE_ADDR'] ?? ''), 'register_try');
  $email = mb_strtolower(str_in($in, 'email', 254, true), 'UTF-8');
  $pw = $in['password'] ?? null;
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('invalid email');
  if (!is_string($pw) || strlen($pw) < 12 || strlen($pw) > 1024) fail('password must be at least 12 characters');
  $id = 'e:' . bin2hex(random_bytes(16));
  $hash = password_hash($pw, PASSWORD_DEFAULT);
  try { q('INSERT INTO login_accounts(id,email,password_hash) VALUES(?,?,?)', [$id,$email,$hash]); }
  catch (PDOException $e) {
    if (($e->errorInfo[1] ?? null) == 1062) fail('email already registered', 409);
    throw $e;
  }
  login_as($id);
  if (!empty($in['remember'])) remember_set($id);
  letter($email, lang_in($in), 'verify', site_base() . 'index.html?verify=' . token_make('verify', ['uid' => $id, 'email' => $email], 2 * 86400));
  out(['user'=>$id,'csrf'=>$_SESSION['csrf']]);
}

case 'login_password': {
  $email = mb_strtolower(str_in($in, 'email', 254, true), 'UTF-8');
  // failed tries are counted in the database, per e-mail and per address — a new cookie does not reset them
  $em = 'mail:' . hash('sha256', $email); $ip = 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
  limit_or_fail($em, 'login_fail', 8, 900);
  limit_or_fail($ip, 'login_fail', 30, 900);
  $pw = $in['password'] ?? null;
  $r = q('SELECT id,password_hash FROM login_accounts WHERE email=?', [$email])->fetch();
  if (!is_string($pw) || !$r || !password_verify($pw,$r['password_hash'])) { hit_mark($em, 'login_fail'); hit_mark($ip, 'login_fail'); fail('incorrect email or password', 401); }
  q("DELETE FROM records WHERE owner_id=? AND kind='login_fail'", [$em]);
  // No email-based auto-linking with Google accounts. Account linking requires a separately verified flow.
  login_as($r['id']);
  if (!empty($in['remember'])) remember_set($r['id']);
  out(['user'=>$r['id'],'csrf'=>$_SESSION['csrf']]);
}

// ---------- forgotten password: a one-hour, one-use link by e-mail ----------
case 'reset_request': {
  $email = mb_strtolower(str_in($in, 'email', 254, true), 'UTF-8');
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('invalid email');
  $em = 'mail:' . hash('sha256', $email); $ip = 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
  limit_or_fail($em, 'reset_try', 3, 3600);       // 3 letters an hour per e-mail
  limit_or_fail($ip, 'reset_try', 10, 3600);
  hit_mark($em, 'reset_try'); hit_mark($ip, 'reset_try');
  $r = q('SELECT id FROM login_accounts WHERE email=?', [$email])->fetch();
  if ($r) letter($email, lang_in($in), 'reset', site_base() . 'index.html?reset=' . token_make('reset', ['uid' => $r['id'], 'email' => $email], 3600));
  out(['ok' => true]);                            // the same answer whether the account exists or not
}

case 'reset_password': {
  $ip = 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
  limit_or_fail($ip, 'reset_fail', 20, 3600);
  $pw = $in['password'] ?? null;
  if (!pw_ok($pw)) fail('password must be at least 12 characters');
  $d = token_take('reset', $in['token'] ?? '');
  if (!$d) { hit_mark($ip, 'reset_fail'); fail('link expired or invalid', 410); }
  $u = $d['uid']; $email = email_of($u);
  if ($email === null) fail('link expired or invalid', 410);
  login_as($u);
  pw_set($u, $pw);
  if (!empty($in['remember'])) remember_set($u);
  if ($email === ($d['email'] ?? $email)) email_mark_ok($u, $email);   // the letter reached this inbox
  q("DELETE FROM records WHERE owner_id=? AND kind='login_fail'", ['mail:' . hash('sha256', $email)]);
  letter($email, lang_in($in), 'changed', site_base() . 'index.html');
  out(['user' => $u, 'csrf' => $_SESSION['csrf']]);
}

// ---------- e-mail confirmation (after registration, and for a new address) ----------
case 'email_verify': {
  $ip = 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
  limit_or_fail($ip, 'reset_fail', 20, 3600);
  $tok = $in['token'] ?? '';
  $d = token_take('verify', $tok) ?? token_take('newmail', $tok);
  if (!$d) { hit_mark($ip, 'reset_fail'); fail('link expired or invalid', 410); }
  $u = $d['uid']; $old = email_of($u);
  if ($old === null) fail('link expired or invalid', 410);
  if (!empty($d['new'])) {                        // change of address: only now the account moves to it
    try { q('UPDATE login_accounts SET email=? WHERE id=?', [$d['email'], $u]); }
    catch (PDOException $e) { if (($e->errorInfo[1] ?? null) == 1062) fail('email already registered', 409); throw $e; }
    if ($old !== $d['email']) letter($old, $d['lang'] ?? 'en', 'mailmoved');
  } elseif ($old !== $d['email']) fail('link expired or invalid', 410);
  email_mark_ok($u, $d['email']);
  out(['ok' => true, 'email' => $d['email']]);
}

case 'verify_resend': {
  $email = email_of($uid);
  if ($email === null) fail('no e-mail account');
  if (email_ok($uid, $email)) out(['ok' => true, 'verified' => true]);
  limit_or_fail('acct:' . $uid, 'verify_try', 3, 3600);
  hit_mark('acct:' . $uid, 'verify_try');
  letter($email, lang_in($in), 'verify', site_base() . 'index.html?verify=' . token_make('verify', ['uid' => $uid, 'email' => $email], 2 * 86400));
  out(['ok' => true]);
}

// ---------- signed in: change password (needs the current one), change e-mail (confirmed from the new inbox) ----------
case 'password_change': {
  $email = email_of($uid);
  if ($email === null) fail('no e-mail account');
  $em = 'mail:' . hash('sha256', $email);
  limit_or_fail($em, 'login_fail', 8, 900);
  $h = q('SELECT password_hash FROM login_accounts WHERE id=?', [$uid])->fetchColumn();
  if (!is_string($in['old'] ?? null) || !password_verify($in['old'], $h)) { hit_mark($em, 'login_fail'); fail('incorrect password', 401); }
  if (!pw_ok($in['new'] ?? null)) fail('password must be at least 12 characters');
  $had = !empty($_COOKIE[RM_COOKIE]);
  pw_set($uid, $in['new']);
  if ($had) remember_set($uid);                  // this device stays remembered, all others are signed out
  letter($email, lang_in($in), 'changed', site_base() . 'index.html');
  out(['ok' => true]);
}

case 'email_change': {
  $email = email_of($uid);
  if ($email === null) fail('no e-mail account');
  $em = 'mail:' . hash('sha256', $email);
  limit_or_fail($em, 'login_fail', 8, 900);
  limit_or_fail('acct:' . $uid, 'verify_try', 3, 3600);
  $h = q('SELECT password_hash FROM login_accounts WHERE id=?', [$uid])->fetchColumn();
  if (!is_string($in['password'] ?? null) || !password_verify($in['password'], $h)) { hit_mark($em, 'login_fail'); fail('incorrect password', 401); }
  $new = mb_strtolower(str_in($in, 'email', 254, true), 'UTF-8');
  if (!filter_var($new, FILTER_VALIDATE_EMAIL)) fail('invalid email');
  if ($new === $email) fail('same email');
  if (q('SELECT 1 FROM login_accounts WHERE email=?', [$new])->fetchColumn()) fail('email already registered', 409);
  hit_mark('acct:' . $uid, 'verify_try');
  $lang = lang_in($in);
  letter($new, $lang, 'newmail', site_base() . 'index.html?verify=' . token_make('newmail', ['uid' => $uid, 'email' => $new, 'new' => 1, 'lang' => $lang], 2 * 86400));
  letter($email, $lang, 'mailmoving', site_base() . 'index.html');
  out(['ok' => true]);
}

// ---------- the assistant through the site: the Gemini key stays in config.php, never in the browser ----------
// ---------- the year's statistics: only counters, added to (no log, no content) — one small record per account, a part per year
case 'stats_add': {
  $C = is_array($in['c'] ?? null) ? $in['c'] : []; $TOP = is_array($in['top'] ?? null) ? $in['top'] : []; $FONT = is_array($in['font'] ?? null) ? $in['font'] : [];
  $keys = ['m2', 'm3', 'obj', 'cmd', 'save', 'dxf', 'svg', 'ai', 'aiv', 'demo', 'ph', 'phm', 'txt'];
  $n = fn($v, $max) => max(0, min($max, (int) $v));
  tx(function () use ($uid, $C, $TOP, $FONT, $keys, $n) {
    $r = q("SELECT id, data FROM records WHERE owner_id=? AND kind='stats' LIMIT 1 FOR UPDATE", ['st:' . $uid])->fetch();
    $d = $r ? (json_decode($r['data'], true) ?: []) : [];
    $tz = new DateTimeZone('Asia/Tbilisi'); $now = new DateTime('now', $tz); $y = $now->format('Y');
    $Y = $d[$y] ?? []; $Y += ['h' => array_fill(0, 24, 0), 'wd' => array_fill(0, 7, 0), 'mo' => array_fill(0, 12, 0), 'top' => [], 'font' => []];
    foreach ($keys as $k) if (isset($C[$k])) $Y[$k] = ($Y[$k] ?? 0) + $n($C[$k], 600);
    $min = $n($C['m2'] ?? 0, 600) + $n($C['m3'] ?? 0, 600);   // the minutes go to this hour, weekday and month (Tbilisi time)
    if ($min) { $Y['h'][(int) $now->format('G')] += $min; $Y['wd'][(int) $now->format('w')] += $min; $Y['mo'][(int) $now->format('n') - 1] += $min; }
    $i = 0; foreach ($TOP as $k => $v) { if (++$i > 40) break; if (!is_string($k) || !preg_match('/^[A-Z][A-Z ]{0,24}$/', $k)) continue;
      if (!isset($Y['top'][$k]) && count($Y['top']) >= 80) continue; $Y['top'][$k] = ($Y['top'][$k] ?? 0) + $n($v, 1000); }
    $i = 0; foreach ($FONT as $k => $v) { if (++$i > 10) break; if (!is_string($k) || mb_strlen($k) > 40) continue;
      if (!isset($Y['font'][$k]) && count($Y['font']) >= 20) continue; $Y['font'][$k] = ($Y['font'][$k] ?? 0) + $n($v, 1000); }
    $d[$y] = $Y;
    if ($r) rec_set((int) $r['id'], $d); else rec_add('st:' . $uid, 'stats', null, $d);
  });
  out(['ok' => true]);
}
case 'stats_get': {
  $r = q("SELECT data FROM records WHERE owner_id=? AND kind='stats' LIMIT 1", ['st:' . $uid])->fetch();
  $d = $r ? (json_decode($r['data'], true) ?: []) : [];
  $y = (string) ($in['year'] ?? (new DateTime('now', new DateTimeZone('Asia/Tbilisi')))->format('Y'));
  out(['year' => $y, 'years' => array_keys($d), 'stats' => $d[$y] ?? null]);
}
case 'ai': {
  $key = $c['gemini_key'] ?? '';
  if ($key === '') fail('assistant not configured', 503);
  $p = $in['payload'] ?? null;
  if (!is_array($p) || !isset($p['contents']) || !is_array($p['contents'])) fail('bad payload');
  // the site decides the model: a voice request gets the voice model, anything else the talk model;
  // a model the browser names is used only if it is on the allowed list (an old setting in a browser cannot break it)
  $tts = !empty($p['generationConfig']['responseModalities']);
  $def = $tts ? ($c['ai_tts_model'] ?? 'gemini-3.8-flash-lite-tts') : ($c['ai_chat_model'] ?? 'gemini-flash-latest');
  $model = (string) ($in['model'] ?? '');
  if (!in_array($model, $c['ai_models'] ?? [$def], true)) $model = $def;
  limit_or_fail('acct:' . $uid, 'ai_use', (int) site_cfg()['ai_daily_limit'], 86400);   // per person per day (the admin can change it)
  hit_mark('acct:' . $uid, 'ai_use');
  $body = array_intersect_key($p, array_flip(['contents', 'system_instruction', 'generationConfig']));
  if (!empty($p['tools'])) $body['tools'] = [['google_search' => new stdClass]];   // the only tool allowed
  $json = json_encode($body, JSON_UNESCAPED_UNICODE);
  if ($json === false || strlen($json) > 6 * 1024 * 1024) fail('request too large', 413);
  $ch = curl_init(($c['gemini_base'] ?? 'https://generativelanguage.googleapis.com/v1beta/models/') . rawurlencode($model) . ':generateContent');   // gemini_base: only for tests
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_POSTFIELDS => $json, CURLOPT_TIMEOUT => 60,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'x-goog-api-key: ' . $key]]);
  $raw = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  $d = json_decode((string) $raw, true);
  if ($code !== 200 || !is_array($d)) fail((is_array($d) && isset($d['error']['message'])) ? 'Gemini: ' . $d['error']['message'] : 'assistant unavailable', 502);
  daily_add($tts ? 'ai_tts' : 'ai_chat');
  daily_add('ai_tok_in', (int) ($d['usageMetadata']['promptTokenCount'] ?? 0));
  daily_add('ai_tok_out', (int) ($d['usageMetadata']['candidatesTokenCount'] ?? 0) + (int) ($d['usageMetadata']['thoughtsTokenCount'] ?? 0));
  out(['candidates' => $d['candidates'] ?? []]);
}

// ---------- the phone as a remote: a QR joins the phone to this computer's channel; our server only introduces them.
// Any signed-in account may join with the QR (one use, 2 minutes, shown only on the computer's screen); the computer sees who joined
// and disconnects with one press. After the join only that phone's account and the computer's account may use the channel.
// (WebRTC offer/answer) and relays small messages when a direct link cannot be made ----------
case 'remote_open': {
  limit_or_fail('acct:' . $uid, 'remote_try', 30, 3600); hit_mark('acct:' . $uid, 'remote_try');
  $ch = bin2hex(random_bytes(12)); $tok = bin2hex(random_bytes(16));
  rec_add('ch:' . $ch, 'remote', null, ['uid' => $uid, 'tok' => hash('sha256', $tok), 'exp' => time() + 120, 'joined' => false,
    'offer' => null, 'answer' => null, 'q' => ['pc' => [], 'phone' => []]]);
  out(['channel' => $ch, 'token' => $tok, 'url' => site_base() . 'remote.html#c=' . $ch . '&t=' . $tok]);
}
case 'remote_join': case 'remote_put': case 'remote_get': case 'remote_close': {
  $ch = $in['channel'] ?? '';
  if (!is_string($ch) || !preg_match('/^[0-9a-f]{24}$/', $ch)) fail('bad channel');
  $side = ($in['side'] ?? '') === 'phone' ? 'phone' : 'pc';
  $res = tx(function () use ($a, $ch, $side, $uid, $in) {
    $r = q("SELECT id, data FROM records WHERE owner_id=? AND kind='remote' LIMIT 1 FOR UPDATE", ['ch:' . $ch])->fetch();
    $d = $r ? json_decode($r['data'], true) : null;
    if (!$d) return ['err' => 'no such link', 'code' => 404];
    $isPc = $d['uid'] === $uid && $side === 'pc'; $isPhone = ($d['puid'] ?? null) === $uid && $side === 'phone';
    if ($a !== 'remote_join' && !$isPc && !$isPhone && !($a === 'remote_close' && ($d['uid'] === $uid || ($d['puid'] ?? null) === $uid))) return ['err' => 'no such link', 'code' => 404];
    if ($d['exp'] < time()) return ['err' => 'link expired', 'code' => 410];
    if ($a === 'remote_close') { q('DELETE FROM records WHERE id=?', [$r['id']]); return ['ok' => true]; }
    if ($a === 'remote_join') {
      if ($d['joined']) return ['err' => 'already joined', 'code' => 409];
      if (!is_string($in['token'] ?? null) || !hash_equals($d['tok'], hash('sha256', $in['token']))) return ['err' => 'bad token', 'code' => 403];
      $d['joined'] = true; $d['exp'] = time() + 12 * 3600; $d['tok'] = '';          // one use; the link then lives 12 hours
      $d['puid'] = $uid; $d['pname'] = profile_of($uid)['display'];                   // who holds the phone (the computer shows it)
      rec_set($r['id'], $d); return ['ok' => true, 'offer' => $d['offer']];
    }
    if ($a === 'remote_put') {
      if ($side === 'pc' && is_string($in['offer'] ?? null) && strlen($in['offer']) < 20000) { $d['offer'] = $in['offer']; $d['answer'] = null; }   // a new page of the computer: the phone answers again
      if ($side === 'phone' && is_string($in['answer'] ?? null) && strlen($in['answer']) < 20000) $d['answer'] = $in['answer'];
      $to = $side === 'pc' ? 'phone' : 'pc';
      foreach ((is_array($in['msgs'] ?? null) ? $in['msgs'] : []) as $m) {
        $j = json_encode($m, JSON_UNESCAPED_UNICODE);
        if ($j !== false && strlen($j) <= 1500000 && count($d['q'][$to]) < 200) $d['q'][$to][] = $m;
      }
      rec_set($r['id'], $d); return ['ok' => true];
    }
    $msgs = $d['q'][$side]; $d['q'][$side] = [];                                         // remote_get: take what waits for this side
    if ($msgs) rec_set($r['id'], $d, false);
    return ['joined' => $d['joined'], 'offer' => $side === 'phone' ? $d['offer'] : null, 'answer' => $side === 'pc' ? $d['answer'] : null, 'msgs' => $msgs,
      'phone' => $side === 'pc' ? ($d['pname'] ?? null) : null, 'other' => $side === 'pc' && isset($d['puid']) && $d['puid'] !== $d['uid']];
  });
  if (isset($res['err'])) fail($res['err'], $res['code']);
  out($res);
}

case 'login_dev': {                      // TEST servers only
  if (empty($c['dev_login'])) fail('not here', 404);
  $n = str_in($in, 'name', 40, true);
  if (!preg_match('/^[a-z0-9_-]+$/', $n)) fail('name: a-z 0-9 _ -');
  login_as('dev:' . $n);
  out(['user' => $_SESSION['uid'], 'csrf' => $_SESSION['csrf']]);
}

case 'logout':
  remember_forget(); $_SESSION = []; session_destroy(); out(['ok' => true]);

// ---------- profile ----------
case 'profile_get': {
  $u = str_in($in, 'user', 128) ?: $uid;
  out(['user' => $u, 'profile' => profile_of($u)]);
}

case 'profile_save': {
  $p = [];
  foreach (['name' => 80, 'surname' => 80, 'location' => 200, 'about' => 1000] as $k => $max) $p[$k] = str_in($in, $k, $max);
  tx(function () use ($uid, $p) {
    $r = q("SELECT id FROM records WHERE owner_id=? AND kind='profile' ORDER BY id LIMIT 1 FOR UPDATE", [$uid])->fetch();
    if ($r) { $old = json_decode(q('SELECT data FROM records WHERE id=?', [$r['id']])->fetchColumn(), true) ?: [];
      if (!empty($old['picture'])) $p['picture'] = $old['picture'];    // the Google picture stays
      rec_set($r['id'], $p); } else rec_add($uid, 'profile', null, $p);
  });
  out(['ok' => true, 'profile' => profile_of($uid)]);
}

// ---------- preferences: the user's default skin for each editor ({"skins":{"3d":"3d-lightwave"}}) ----------
case 'prefs_get': {
  $r = q("SELECT data FROM records WHERE owner_id=? AND kind='preferences' ORDER BY id LIMIT 1", [$uid])->fetch();
  out(['prefs' => $r ? (json_decode($r['data'], true) ?: new stdClass) : new stdClass]);
}

case 'prefs_save': {
  $skins = $in['skins'] ?? [];
  if (!is_array($skins) || count($skins) > 20) fail('bad skins');
  $asst = $in['assistant'] ?? null;               // {voice: 'Kore', typed: 'page'|'on'|'off'}
  if ($asst !== null) {
    if (!is_array($asst)) fail('bad assistant');
    $asst = array_intersect_key($asst, ['voice' => 1, 'typed' => 1]);
    if (isset($asst['voice']) && (!is_string($asst['voice']) || !preg_match('/^[A-Za-z]{2,20}$/', $asst['voice']))) fail('bad voice');
    if (isset($asst['typed']) && !in_array($asst['typed'], ['page', 'on', 'off'], true)) fail('bad typed');
  }
  foreach ($skins as $ed => $tool)
    if (!is_string($ed) || !preg_match('/^[a-z0-9-]{1,32}$/', $ed) || !is_string($tool) || !preg_match('/^[a-z0-9-]{1,64}$/', $tool)) fail('bad skins');
  $prefs = tx(function () use ($uid, $skins, $asst) {
    $r = q("SELECT id, data FROM records WHERE owner_id=? AND kind='preferences' ORDER BY id LIMIT 1 FOR UPDATE", [$uid])->fetch();
    $d = $r ? (json_decode($r['data'], true) ?: []) : [];
    $d['skins'] = array_slice(array_merge($d['skins'] ?? [], $skins), 0, 20, true);
    if ($asst !== null) $d['assistant'] = array_merge($d['assistant'] ?? [], $asst);
    if ($r) rec_set($r['id'], $d); else rec_add($uid, 'preferences', null, $d);
    return $d;
  });
  out(['ok' => true, 'prefs' => $prefs]);
}

// ---------- contacts: every item has its own "hidden" box; a hidden item can be shown to chosen people ----------
case 'contacts_get': {
  $u = str_in($in, 'user', 128) ?: $uid;
  $r = q("SELECT data FROM records WHERE owner_id=? AND kind='contacts' ORDER BY id LIMIT 1", [$u])->fetch();
  $items = $r ? (json_decode($r['data'], true)['items'] ?? []) : [];
  if ($u !== $uid) {                     // someone else's: public items, and hidden ones shared with me
    $items = array_values(array_filter($items, fn($i) => empty($i['hidden']) || in_array($uid, $i['shared_with'] ?? [], true)));
    $items = array_map(fn($i) => ['id' => $i['id'], 'type' => $i['type'], 'value' => $i['value']], $items);
  }
  out(['user' => $u, 'items' => $items]);
}

case 'contacts_save': {                  // the owner sends the whole list; sharing of kept items is preserved
  $list = $in['items'] ?? null;
  if (!is_array($list) || count($list) > 30) fail('items: a list, at most 30');
  tx(function () use ($uid, $list) {
    $r = q("SELECT id,data FROM records WHERE owner_id=? AND kind='contacts' ORDER BY id LIMIT 1 FOR UPDATE", [$uid])->fetch();
    $old = [];
    if ($r) foreach (json_decode($r['data'], true)['items'] ?? [] as $i) $old[$i['id']] = $i;
    $items = [];
    foreach ($list as $i) {
      if (!is_array($i)) fail('item must be an object');
      $id = (isset($i['id']) && is_string($i['id']) && isset($old[$i['id']])) ? $i['id'] : bin2hex(random_bytes(4));
      $items[] = ['id' => $id, 'type' => str_in($i, 'type', 40, true), 'value' => str_in($i, 'value', 300, true),
                  'hidden' => !empty($i['hidden']), 'shared_with' => $old[$id]['shared_with'] ?? []];
    }
    if ($r) rec_set($r['id'], ['items' => $items]); else rec_add($uid, 'contacts', null, ['items' => $items]);
  });
  out(['ok' => true]);
}

case 'contact_share': {                  // show (or stop showing) one hidden item to one person
  $item = str_in($in, 'item', 16, true); $to = str_in($in, 'to', 128, true); $allow = !empty($in['allow']);
  tx(function () use ($uid, $item, $to, $allow) {
    $r = q("SELECT id,data FROM records WHERE owner_id=? AND kind='contacts' ORDER BY id LIMIT 1 FOR UPDATE", [$uid])->fetch();
    if (!$r) fail('no contacts', 404);
    $d = json_decode($r['data'], true); $found = false;
    foreach ($d['items'] as &$i) if ($i['id'] === $item) {
      $found = true; $s = array_values(array_diff($i['shared_with'] ?? [], [$to]));
      if ($allow) $s[] = $to; $i['shared_with'] = $s;
    }
    unset($i);
    if (!$found) fail('no such item', 404);
    rec_set($r['id'], $d);
  });
  out(['ok' => true]);
}

// ---------- spaces ----------
case 'space_list': {
  $rows = q("SELECT id,owner_id,data FROM records WHERE kind='space' ORDER BY id")->fetchAll();
  out(['spaces' => array_map(function ($r) use ($uid) { $d = json_decode($r['data'], true);
    return ['id' => (int) $r['id'], 'title' => $d['title'], 'members' => count($d['members'] ?? []), 'member' => in_array($uid, $d['members'] ?? [], true)]; }, $rows)]);
}

case 'space_create': {
  $t = str_in($in, 'title', 120, true);
  $id = rec_add($uid, 'space', null, ['title' => $t, 'members' => [$uid]]);
  out(['id' => $id]);
}

case 'space_join': {
  $sid = id_in($in, 'space'); $join = !array_key_exists('join', $in) || !empty($in['join']);
  tx(function () use ($uid, $sid, $join) {
    $s = rec_get($sid, 'space', true);
    if (!$s) fail('no such space', 404);
    $m = array_values(array_diff($s['data']['members'] ?? [], [$uid]));
    if ($join) $m[] = $uid;
    $s['data']['members'] = $m; rec_set($sid, $s['data'], false);
  });
  out(['ok' => true]);
}

// ---------- temporary threads ----------
case 'thread_list': {
  $sid = id_in($in, 'space'); $s = rec_get($sid, 'space');
  if (!$s) fail('no such space', 404);
  if (!space_member($s, $uid)) fail('join the space first', 403);
  $rows = q("SELECT t.id,t.owner_id,t.data,t.updated_at,(SELECT COUNT(*) FROM records m WHERE m.kind='message' AND m.parent_id=t.id) n
             FROM records t WHERE t.kind='thread' AND t.parent_id=? ORDER BY t.updated_at DESC", [$sid])->fetchAll();
  out(['threads' => array_map(fn($r) => ['id' => (int) $r['id'], 'title' => json_decode($r['data'], true)['title'],
       'author' => $r['owner_id'], 'messages' => (int) $r['n'], 'last' => $r['updated_at']], $rows)]);
}

case 'thread_create': {
  $sid = id_in($in, 'space'); $t = str_in($in, 'title', 200, true); $text = str_in($in, 'text', $c['max_text'], true);
  $tid = tx(function () use ($uid, $sid, $t, $text) {
    $s = rec_get($sid, 'space', true);
    if (!$s) fail('no such space', 404);
    if (!space_member($s, $uid)) fail('join the space first', 403);
    $tid = rec_add($uid, 'thread', $sid, ['title' => $t]);
    rec_add($uid, 'message', $tid, ['text' => $text]);
    return $tid;
  });
  out(['id' => $tid]);
}

case 'thread_get': {
  $tid = id_in($in, 'thread'); $t = rec_get($tid, 'thread');
  if (!$t) fail('no such thread (it may have been cleaned up)', 404);
  $s = rec_get($t['parent_id'], 'space');
  if (!$s || !space_member($s, $uid)) fail('join the space first', 403);
  $m = q("SELECT id,owner_id,data,created_at FROM records WHERE kind='message' AND parent_id=? ORDER BY created_at,id", [$tid])->fetchAll();
  out(['id' => $tid, 'title' => $t['data']['title'], 'author' => $t['owner_id'], 'last' => $t['updated_at'],
       'messages' => array_map(fn($r) => ['id' => (int) $r['id'], 'author' => $r['owner_id'], 'text' => json_decode($r['data'], true)['text'], 'at' => $r['created_at']], $m)]);
}

case 'message_add': {
  $tid = id_in($in, 'thread'); $text = str_in($in, 'text', $c['max_text'], true);
  $now = time(); $_SESSION['msg_times'] = array_values(array_filter($_SESSION['msg_times'] ?? [], fn($x) => $x > $now - 60));
  if (count($_SESSION['msg_times']) >= $c['messages_per_minute']) fail('too many messages, wait a minute', 429);
  $_SESSION['msg_times'][] = $now;
  $mid = tx(function () use ($uid, $tid, $text) {
    // ORDER (tests/test_cleanup_race.py): 1) lock the thread, refuse if gone; 2) insert; 3) touch the thread
    $t = rec_get($tid, 'thread', true);
    if (!$t) fail('no such thread (it may have been cleaned up)', 404);
    $s = rec_get($t['parent_id'], 'space');
    if (!$s || !space_member($s, $uid)) fail('join the space first', 403);
    $mid = rec_add($uid, 'message', $tid, ['text' => $text]);
    q('UPDATE records SET updated_at=NOW(6) WHERE id=?', [$tid]);
    // tell the others in this thread (its author and everyone who wrote in it)
    $who = q("SELECT DISTINCT owner_id FROM records WHERE kind='message' AND parent_id=?", [$tid])->fetchAll(PDO::FETCH_COLUMN);
    $who[] = $t['owner_id'];
    foreach (array_unique($who) as $to) if ($to !== $uid)
      notify($to, $tid, ['category' => 'thread', 'thread' => $tid, 'space' => (int) $t['parent_id'], 'from' => $uid, 'title' => $t['data']['title']]);
    return $mid;
  });
  out(['id' => $mid]);
}

case 'thread_delete': {
  $tid = id_in($in, 'thread');
  tx(function () use ($uid, $tid) {
    $t = rec_get($tid, 'thread', true);
    if (!$t) fail('no such thread', 404);
    if ($t['owner_id'] !== $uid) fail('only its author can delete it', 403);
    thread_purge($tid);
  });
  out(['ok' => true]);
}

// ---------- notifications (the bell) ----------
case 'notifications': {
  $rows = q("SELECT id,data,created_at FROM records WHERE owner_id=? AND kind='notification' ORDER BY id DESC LIMIT 100", [$uid])->fetchAll();
  out(['items' => array_map(fn($r) => ['id' => (int) $r['id'], 'at' => $r['created_at']] + json_decode($r['data'], true), $rows)]);
}

case 'notifications_read': {             // ids: a list, or "all"
  $ids = $in['ids'] ?? 'all';
  $rows = q("SELECT id,data FROM records WHERE owner_id=? AND kind='notification'", [$uid])->fetchAll();
  foreach ($rows as $r) if ($ids === 'all' || (is_array($ids) && in_array((int) $r['id'], array_map('intval', $ids), true))) {
    $d = json_decode($r['data'], true);
    if (empty($d['read'])) { $d['read'] = true; rec_set($r['id'], $d, false); }
  }
  out(['ok' => true]);
}


case 'drawing_list': {
  $rows = q('SELECT id,title,storage_kind,size_bytes,meta_json,updated_at FROM account_drawings WHERE owner_id=? ORDER BY updated_at DESC LIMIT 200',[$uid])->fetchAll();
  $rows=array_values(array_filter($rows,fn($r)=>!dw_trashed($r)));   // the trash is seen only in the file window
  out(['drawings'=>array_map(fn($r)=>['id'=>(int)$r['id'],'title'=>$r['title'],'storage'=>$r['storage_kind'],
    'size'=>(int)$r['size_bytes'],'meta'=>json_decode($r['meta_json'],true),'updated'=>$r['updated_at']],$rows)]);
}
case 'drawing_save': {
  $title=str_in($in,'title',255,true);
  $format=str_in($in,'format',40,true);
  [$content,$extra,$thumb]=dw_input($in);   // text (old files) or the Snark container (ZIP)
  $folder=isset($in['folder'])?fs_path($in['folder']):'/';
  if ($folder!=='/') tx(function() use ($uid,$folder){ [$rid,$list]=fs_folders($uid,true); if(!in_array($folder,$list,true)) fs_folders_put($uid,$rid,fs_with_parents($list,$folder)); });
  out(['ok'=>true,'id'=>dw_store((string)$uid,$title,$format,$content,$folder,$extra,$thumb)]);
}
case 'drawing_update': {   // "Save" over a drawing that exists
  $id=id_in($in,'id');
  $format=str_in($in,'format',40,true);
  [$content,$extra,$thumb]=dw_input($in);
  if (!dw_overwrite((string)$uid,$id,$format,$content,$extra,$thumb)) fail('drawing not found',404);
  out(['ok'=>true,'id'=>$id]);
}
case 'drawing_get': {
  $id=id_in($in,'id');
  $r=q('SELECT * FROM account_drawings WHERE id=? AND owner_id=?',[$id,$uid])->fetch();
  if (!$r || dw_trashed($r)) fail('drawing not found',404);
  $meta=dw_meta($r);
  if ($r['storage_kind']!=='snark'&&$r['storage_kind']!=='r2') out(['id'=>$id,'title'=>$r['title'],'external'=>true,'ref'=>$r['storage_ref'],'meta'=>$meta]);
  out(['id'=>$id,'title'=>$r['title'],'format'=>$meta['format']??'snark']+dw_out($r));
}
case 'drawing_delete': {
  $id=id_in($in,'id');
  if (!q('SELECT 1 FROM account_drawings WHERE id=? AND owner_id=?',[$id,$uid])->fetch()) fail('drawing not found',404);
  dw_trash((string)$uid,$id);   // into the trash: 3 days, then cleanup.php removes it
  out(['ok'=>true]);
}

// ---------- the file window: folders (in the database only) and files ----------
case 'fs_list': {
  [,$list]=fs_folders((string)$uid);
  $rows=q('SELECT id,title,size_bytes,meta_json,updated_at FROM account_drawings WHERE owner_id=? ORDER BY title LIMIT 2000',[$uid])->fetchAll();
  $files=[];
  $trash=[];
  foreach($rows as $r){ $f=dw_folder($r); $m=dw_meta($r);
    $one=['id'=>(int)$r['id'],'title'=>$r['title'],'folder'=>$f,'size'=>(int)$r['size_bytes'],'format'=>$m['format']??'snark','updated'=>$r['updated_at']]+(!empty($m['thumb'])?['thumb'=>1]:[]);
    if(isset($m['deleted'])){ $one['deleted']=(int)$m['deleted']; $one['purge']=(int)$m['deleted']+FS_TRASH_DAYS*86400; $trash[]=$one; continue; }
    if($f!=='/') $list=fs_with_parents($list,$f);
    $files[]=$one; }
  $list=array_values(array_unique($list));sort($list,SORT_STRING);
  out(['folders'=>$list,'files'=>$files,'trash'=>$trash,'now'=>time()]);
}
case 'fs_mkdir': {
  $p=fs_path($in['path']??null); if($p==='/') fail('bad folder',400);
  tx(function() use ($uid,$p){ [$rid,$list]=fs_folders((string)$uid,true); if(in_array($p,$list,true)) fail('folder exists',409); fs_folders_put((string)$uid,$rid,fs_with_parents($list,$p)); });
  out(['ok'=>true]);
}
case 'fs_rename_file': {
  $id=id_in($in,'id'); $t=str_in($in,'title',255,true);
  q('UPDATE account_drawings SET title=? WHERE id=? AND owner_id=?',[$t,$id,$uid]);
  out(['ok'=>true]);
}
case 'fs_move': {   // files into a folder
  $ids=ids_in($in,'ids'); $to=fs_path($in['folder']??'/');
  tx(function() use ($uid,$ids,$to){
    [$rid,$list]=fs_folders((string)$uid,true); if($to!=='/'&&!in_array($to,$list,true)) fs_folders_put((string)$uid,$rid,fs_with_parents($list,$to));
    foreach($ids as $id){ $r=q('SELECT meta_json FROM account_drawings WHERE id=? AND owner_id=? FOR UPDATE',[$id,$uid])->fetch(); if(!$r) continue;
      $m=dw_meta($r); if($to==='/') unset($m['folder']); else $m['folder']=$to;
      q('UPDATE account_drawings SET meta_json=? WHERE id=? AND owner_id=?',[json_encode($m,JSON_UNESCAPED_UNICODE),$id,$uid]); }
  });
  out(['ok'=>true]);
}
case 'fs_copy': {   // files into a folder, as new drawings
  $ids=ids_in($in,'ids',50); $to=fs_path($in['folder']??'/'); $new=[];
  foreach($ids as $id){ $r=q('SELECT * FROM account_drawings WHERE id=? AND owner_id=?',[$id,$uid])->fetch(); if(!$r) continue;
    $content=dw_content($r); $m=dw_meta($r); $t=null; try{ $t=dw_thumb_get($r); }catch(Throwable $e){}
    $new[]=dw_store((string)$uid,$r['title'],$m['format']??'snark',$content,$to,array_intersect_key($m,['zip'=>1,'sum'=>1]),dw_thumb_ok($t)?$t:null); }
  if($to!=='/') tx(function() use ($uid,$to){ [$rid,$list]=fs_folders((string)$uid,true); if(!in_array($to,$list,true)) fs_folders_put((string)$uid,$rid,fs_with_parents($list,$to)); });
  out(['ok'=>true,'ids'=>$new]);
}
case 'fs_folder_move': {   // rename a folder, or move it into another one, with everything inside
  $from=fs_path($in['path']??null); $to=fs_path($in['to']??null);
  if($from==='/'||$to==='/') fail('bad folder',400);
  if(fs_inside($to,$from)) fail('a folder cannot go into itself',400);
  tx(function() use ($uid,$from,$to){
    [$rid,$list]=fs_folders((string)$uid,true);
    if(in_array($to,$list,true)) fail('folder exists',409);
    $re=fn($p)=>$to.substr($p,strlen($from));
    $list=array_map(fn($p)=>fs_inside($p,$from)?$re($p):$p,$list); $list=fs_with_parents($list,$to);
    fs_folders_put((string)$uid,$rid,$list);
    foreach(q('SELECT id,meta_json FROM account_drawings WHERE owner_id=? FOR UPDATE',[$uid])->fetchAll() as $r){ $f=dw_folder($r);
      if(fs_inside($f,$from)&&$f!=='/'){ $m=dw_meta($r); $m['folder']=$re($f); q('UPDATE account_drawings SET meta_json=? WHERE id=?',[json_encode($m,JSON_UNESCAPED_UNICODE),$r['id']]); } }
  });
  out(['ok'=>true]);
}
case 'fs_delete': {   // files and folders (with everything inside)
  $ids=isset($in['ids'])&&$in['ids']?ids_in($in,'ids'):[]; $dirs=[];
  foreach(($in['folders']??[]) as $p){ $p=fs_path($p); if($p!=='/') $dirs[]=$p; }
  if($dirs){
    foreach(q('SELECT id,meta_json FROM account_drawings WHERE owner_id=?',[$uid])->fetchAll() as $r){ $f=dw_folder($r); foreach($dirs as $d) if($f!=='/'&&fs_inside($f,$d)){ $ids[]=(int)$r['id']; break; } }
    tx(function() use ($uid,$dirs){ [$rid,$list]=fs_folders((string)$uid,true); fs_folders_put((string)$uid,$rid,array_filter($list,function($p) use ($dirs){ foreach($dirs as $d) if(fs_inside($p,$d)) return false; return true; })); });
  }
  foreach(array_unique($ids) as $id) dw_trash((string)$uid,(int)$id);   // into the trash, not gone
  out(['ok'=>true]);
}
case 'thumb': {   // GET: the thumbnail of one of one's own drawings (for <img> in the file window)
  $id=(int)($_GET['id']??0);
  $r=$id>0?q('SELECT * FROM account_drawings WHERE id=? AND owner_id=?',[$id,$uid])->fetch():null;
  $t=null; if($r){ try{ $t=dw_thumb_get($r); }catch(Throwable $e){} }
  if(!dw_thumb_ok($t)){ http_response_code(404); exit; }
  header('Content-Type: image/webp'); header('Cache-Control: private, max-age=604800'); header('X-Content-Type-Options: nosniff');
  echo $t; exit;
}
case 'fs_info': {   // the details of one drawing (the ⚙ panel of the file window): dates, author, what is inside
  $id=id_in($in,'id');
  $r=q('SELECT * FROM account_drawings WHERE id=? AND owner_id=?',[$id,$uid])->fetch();
  if(!$r) fail('drawing not found',404);
  $m=dw_meta($r); $parts=null; $count=null; $kinds=[];
  if(is_array($m['sum']??null)){ $sm=$m['sum']; $count=$sm['objects']??null; $kinds=$sm['kinds']??[]; if(!empty($sm['parts'])) $parts=implode(' + ',$sm['parts']); }
  elseif(!isset($m['deleted'])&&in_array($r['storage_kind'],['snark','r2'],true)){
    try{ $d=json_decode(dw_content($r),true);
      if(is_array($d)){
        if(is_array($d['objs']??null)){ $count=count($d['objs']);
          foreach($d['objs'] as $o){ if(!is_array($o)) continue; if(is_string($o['name']??null)&&preg_match('/^([A-Za-z]+)_\d+$/D',$o['name'],$mm)){ $kinds[$mm[1]]=($kinds[$mm[1]]??0)+1; continue; } foreach(['kind','type','t','shape'] as $k) if(is_string($o[$k]??null)&&strlen($o[$k])<=24){ $kinds[$o[$k]]=($kinds[$o[$k]]??0)+1; break; } } }
        if(is_array($d['sol3']??null)) $parts='2D + 3D';
      } }catch(Throwable $e){}
  }
  arsort($kinds);
  out(array_merge(['id'=>$id,'title'=>$r['title'],'format'=>$m['format']??'snark','folder'=>dw_folder($r),'size'=>(int)$r['size_bytes'],
    'created'=>$r['created_at'],'updated'=>$r['updated_at'],'author'=>(function($u){ $p=profile_of($u); $f=trim(($p['name']??'').' '.($p['surname']??'')); return $f!==''?$f:(email_of($u)??''); })($uid),'objects'=>$count,'kinds'=>array_slice($kinds,0,8,true),'parts'=>$parts,'container'=>!empty($m['zip']),'editor'=>$m['sum']['editor']??null],!empty($m['sum']['author'])?['author'=>$m['sum']['author']]:[]));   // the passport's author, when the file has one
}
case 'fs_restore': {   // out of the trash, back into its folder (made again if it is gone)
  $ids=ids_in($in,'ids');
  tx(function() use ($uid,$ids){
    [$rid,$list]=fs_folders((string)$uid,true); $add=$list;
    foreach($ids as $id){ $r=q('SELECT meta_json FROM account_drawings WHERE id=? AND owner_id=? FOR UPDATE',[$id,$uid])->fetch(); if(!$r) continue;
      $m=dw_meta($r); if(!isset($m['deleted'])) continue; unset($m['deleted']);
      $f=dw_folder($r); if($f!=='/') $add=fs_with_parents($add,$f);
      q('UPDATE account_drawings SET meta_json=? WHERE id=? AND owner_id=?',[json_encode($m,JSON_UNESCAPED_UNICODE),$id,$uid]); }
    if($add!==$list) fs_folders_put((string)$uid,$rid,$add);
  });
  out(['ok'=>true]);
}
case 'fs_purge': {   // delete forever: the chosen ones from the trash, or all of the trash
  $all=!empty($in['all']); $ids=$all?[]:ids_in($in,'ids');
  $rows=q('SELECT id,meta_json FROM account_drawings WHERE owner_id=?',[$uid])->fetchAll(); $n=0;
  foreach($rows as $r) if(dw_trashed($r)&&($all||in_array((int)$r['id'],$ids,true))){ dw_remove((string)$uid,(int)$r['id']); $n++; }
  out(['ok'=>true,'purged'=>$n]);
}

// ---------- paying for an operation ----------
case 'pay': {
  $op = str_in($in, 'op', 64, true); $nonce = str_in($in, 'nonce', 64, true);
  $price = price_of($op);
  if (!$price) fail('unknown operation');
  $cost = $price['usd'];
  if (micro($cost) < 0) fail('bad price', 500);
  // a repeated request (double click, retry) returns the first answer and is not charged again.
  // The session file is locked for the whole request, so two clicks of one user run one after the other.
  $done = $_SESSION['paid'] ?? [];
  if (isset($done[$nonce])) out($done[$nonce] + ['repeated' => true]);
  $res = tx(function () use ($uid, $cost, $c, $op, $price) {
    $acc = [$uid, $c['platform_account']]; sort($acc, SORT_STRING);
    foreach ($acc as $x) q('SELECT balance_usd FROM account_balances WHERE account_id=? FOR UPDATE', [$x]);
    $b = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn();
    if ($b === false) fail('no balance row', 500);
    if (micro($b) < micro($cost)) return ['ok' => false, 'error' => 'not enough balance', 'balance' => $b];
    q('UPDATE account_balances SET balance_usd=balance_usd-? WHERE account_id=?', [$cost, $uid]);
    q('UPDATE account_balances SET balance_usd=balance_usd+? WHERE account_id=?', [$cost, $c['platform_account']]);
    $after = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn();
    ledger_add($uid, 'pay', '-' . ltrim($cost, '-'), $after, $op, $price['name']['en']);
    ledger_add($c['platform_account'], 'pay', $cost, q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$c['platform_account']])->fetchColumn(), $op, $uid);
    return ['ok' => true, 'cost' => $cost, 'balance' => $after];
  });
  $done[$nonce] = $res;
  $_SESSION['paid'] = array_slice($done, -50, null, true);   // remember the last 50 only
  out($res, $res['ok'] ? 200 : 402);
}

// ---------- the wallet: balance, every movement, the price list ----------
case 'prices':
  out(['prices' => price_list(), 'currency' => 'USD']);

case 'wallet': {
  $b = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn();
  $before = isset($in['before']) ? id_in($in, 'before') : 0;
  $rows = frame_ready() ? q('SELECT id,kind,amount_usd,balance_after,op,note,created_at FROM account_ledger WHERE account_id=?' . ($before ? ' AND id<?' : '') . ' ORDER BY id DESC LIMIT 100',
    $before ? [$uid, $before] : [$uid])->fetchAll() : [];
  out(['balance' => $b === false ? '0' : $b, 'low_balance' => (string) site_cfg()['low_balance'], 'prices' => price_list(), 'history_ready' => frame_ready(),
       'history' => array_map(fn($r) => ['id' => (int) $r['id'], 'kind' => $r['kind'], 'amount' => $r['amount_usd'], 'after' => $r['balance_after'],
         'op' => $r['op'], 'note' => $r['kind'] === 'admin' || $r['kind'] === 'pay' || $r['kind'] === 'refund' ? $r['note'] : null, 'at' => $r['created_at']], $rows)]);
}

// ---------- feedback: a mistake or an idea, straight to the admin page ----------
case 'feedback': {
  $text = str_in($in, 'text', 4000, true);
  $page = str_in($in, 'page', 300);
  $kind = in_array($in['kind'] ?? '', ['bug', 'idea', 'other'], true) ? $in['kind'] : 'other';
  limit_or_fail('acct:' . $uid, 'feedback_try', 20, 86400); hit_mark('acct:' . $uid, 'feedback_try');
  rec_add($uid, 'feedback', null, ['text' => $text, 'page' => $page, 'kind' => $kind, 'agent' => mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 300), 'done' => false]);
  out(['ok' => true]);
}

// ---------- my data: everything kept about me, as one file; and deleting the account ----------
case 'my_data': {
  $rec = q("SELECT kind,data,created_at FROM records WHERE owner_id=? AND kind IN ('profile','preferences','contacts','notification','feedback','email_ok')", [$uid])->fetchAll();
  $dr = q('SELECT id,title,size_bytes,meta_json,created_at,updated_at FROM account_drawings WHERE owner_id=? ORDER BY id', [$uid])->fetchAll();
  $lg = frame_ready() ? q('SELECT kind,amount_usd,balance_after,op,note,created_at FROM account_ledger WHERE account_id=? ORDER BY id', [$uid])->fetchAll() : [];
  $seen = frame_ready() ? q('SELECT first_at,last_at FROM account_seen WHERE account_id=?', [$uid])->fetch() : null;
  out(['account' => $uid, 'email' => email_of($uid), 'google_email' => google_email($uid), 'exported_at' => date('c'),
       'balance_usd' => q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn(), 'seen' => $seen ?: null,
       'records' => array_map(fn($r) => ['kind' => $r['kind'], 'at' => $r['created_at'], 'data' => json_decode($r['data'], true)], $rec),
       'drawings' => array_map(fn($r) => ['id' => (int) $r['id'], 'title' => $r['title'], 'size' => (int) $r['size_bytes'], 'meta' => json_decode($r['meta_json'], true), 'created' => $r['created_at'], 'updated' => $r['updated_at']], $dr),
       'money_history' => $lg]);
}

case 'account_delete': {
  if (($in['confirm'] ?? '') !== 'DELETE') fail('confirm with DELETE');
  if (strncmp($uid, 'e:', 2) === 0) {             // an e-mail account: the password once more
    $em = 'mail:' . hash('sha256', (string) email_of($uid));
    limit_or_fail($em, 'login_fail', 8, 900);
    $h = q('SELECT password_hash FROM login_accounts WHERE id=?', [$uid])->fetchColumn();
    if (!is_string($in['password'] ?? null) || !$h || !password_verify($in['password'], $h)) { hit_mark($em, 'login_fail'); fail('incorrect password', 401); }
  }
  if ($uid === cfg()['platform_account'] || strncmp($uid, '__', 2) === 0) fail('not this account', 403);
  $files = tx(function () use ($uid) {
    $f = q('SELECT storage_kind,storage_ref FROM account_drawings WHERE owner_id=?', [$uid])->fetchAll();
    q('DELETE FROM account_drawings WHERE owner_id=?', [$uid]);
    foreach (q("SELECT id FROM records WHERE owner_id=? AND kind='thread' FOR UPDATE", [$uid])->fetchAll(PDO::FETCH_COLUMN) as $tid) thread_purge($tid);
    q('DELETE FROM records WHERE owner_id=?', [$uid]);
    q("DELETE FROM records WHERE owner_id=? AND kind='stats'", ['st:' . $uid]);   // the year's counters go too
    q("DELETE FROM records WHERE owner_id=? AND kind='folders'", ['fs:' . $uid]);   // and the list of folders
    q("DELETE FROM records WHERE kind IN ('remember','google_link') AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.uid'))=?", [$uid]);
    q('DELETE FROM login_accounts WHERE id=?', [$uid]);
    if (frame_ready()) q('DELETE FROM account_seen WHERE account_id=?', [$uid]);
    // the balance row and the money history stay (numbers only, no name): coming back with the same Google account gives no second gift
    return $f;
  });
  $dir = rtrim(cfg()['drawing_dir'] ?? '', '/\\');
  foreach ($files as $f) if ($dir !== '' && $f['storage_kind'] === 'snark' && preg_match('/^[a-f0-9]{40}\.snark$/D', $f['storage_ref'])) @unlink($dir . DIRECTORY_SEPARATOR . $f['storage_ref']);
  if (r2_on()) foreach ($files as $f) if ($f['storage_kind'] === 'r2' && preg_match(R2_KEY_RE, $f['storage_ref'])) r2_del($f['storage_ref']);   // and their content in R2
  remember_forget(); $_SESSION = []; session_destroy();
  out(['ok' => true]);
}

// ---------- admin: numbers, money, settings, feedback (only the accounts listed in config.php 'admins') ----------
case 'r2_check': {   // admins: is R2 connected? writes, reads and deletes one small test object
  admin_or_fail($uid);
  if (!r2_on()) out(['ok'=>false,'why'=>'config.php has no R2 keys (r2_account, r2_bucket, r2_key, r2_secret)']);
  $k='u/check/'.bin2hex(random_bytes(6)).'.txt';$t0=microtime(true);$body='snark r2 check '.gmdate('c');
  try { r2_put($k,$body); $back=r2_get($k); r2_del($k); }
  catch(Throwable $e){ out(['ok'=>false,'why'=>$e->getMessage().' · '.r2_shape()]); }
  out(['ok'=>$back===$body,'ms'=>(int)round((microtime(true)-$t0)*1000)]);
}
case 'admin_stats': {
  admin_or_fail($uid);
  $plat = cfg()['platform_account'];
  $users = (int) q("SELECT COUNT(*) FROM account_balances WHERE account_id<>?", [$plat])->fetchColumn();
  $out = ['users' => $users, 'ready' => frame_ready(),
    'balances_left' => q("SELECT COALESCE(SUM(balance_usd),0) FROM account_balances WHERE account_id<>?", [$plat])->fetchColumn(),
    'platform' => q('SELECT COALESCE(SUM(balance_usd),0) FROM account_balances WHERE account_id=?', [$plat])->fetchColumn(),
    'feedback_open' => (int) q("SELECT COUNT(*) FROM records WHERE kind='feedback' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.done'))='false'")->fetchColumn(),
    'settings' => site_cfg(), 'ai_cost' => cfg()['ai_cost_per_mtok'] ?? ['in' => '0.10', 'out' => '0.40']];
  if (frame_ready()) {
    foreach (['new_1' => 'first_at >= NOW() - INTERVAL 1 DAY', 'new_7' => 'first_at >= NOW() - INTERVAL 7 DAY', 'new_30' => 'first_at >= NOW() - INTERVAL 30 DAY',
              'active_1' => 'last_at >= NOW() - INTERVAL 1 DAY', 'active_7' => 'last_at >= NOW() - INTERVAL 7 DAY', 'active_30' => 'last_at >= NOW() - INTERVAL 30 DAY'] as $k => $w)
      $out[$k] = (int) q("SELECT COUNT(*) FROM account_seen WHERE $w")->fetchColumn();
    $sum = fn($kind) => q("SELECT COALESCE(SUM(amount_usd),0) FROM account_ledger WHERE kind=? AND account_id<>?", [$kind, $plat])->fetchColumn();
    $out['gifts'] = $sum('gift'); $out['opening'] = $sum('opening'); $out['spent'] = $sum('pay'); $out['refunds'] = $sum('refund');
    $out['admin_in'] = $sum('admin'); $out['topups'] = $sum('topup');
    $out['by_op'] = q("SELECT op, COUNT(*) n, COALESCE(SUM(-amount_usd),0) usd FROM account_ledger WHERE kind='pay' AND account_id<>? GROUP BY op ORDER BY usd DESC LIMIT 20", [$plat])->fetchAll();
    $out['days'] = q("SELECT day, metric, n FROM site_daily WHERE day >= CURDATE() - INTERVAL 30 DAY ORDER BY day")->fetchAll();
  }
  out($out);
}

case 'admin_users': {                            // newest first, or found by e-mail / account id
  admin_or_fail($uid);
  $find = mb_strtolower(str_in($in, 'find', 254), 'UTF-8');
  $plat = cfg()['platform_account'];
  $sql = frame_ready()
    ? "SELECT b.account_id, b.balance_usd, la.email, s.first_at, s.last_at FROM account_balances b LEFT JOIN login_accounts la ON la.id=b.account_id LEFT JOIN account_seen s ON s.account_id=b.account_id WHERE b.account_id<>?"
    : "SELECT b.account_id, b.balance_usd, la.email, NULL first_at, NULL last_at FROM account_balances b LEFT JOIN login_accounts la ON la.id=b.account_id WHERE b.account_id<>?";
  $args = [$plat];
  if ($find !== '') {
    $ids = q("SELECT JSON_UNQUOTE(JSON_EXTRACT(data,'$.uid')) FROM records WHERE kind='google_link' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.email')) LIKE ?", ['%' . $find . '%'])->fetchAll(PDO::FETCH_COLUMN);
    $sql .= ' AND (la.email LIKE ? OR b.account_id LIKE ?' . ($ids ? ' OR b.account_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')' : '') . ')';
    array_push($args, '%' . $find . '%', '%' . $find . '%', ...$ids);
  }
  $sql .= frame_ready() ? ' ORDER BY s.last_at DESC LIMIT 100' : ' LIMIT 100';
  $rows = q($sql, $args)->fetchAll();
  out(['users' => array_map(fn($r) => ['id' => $r['account_id'], 'email' => $r['email'] ?? google_email($r['account_id']), 'name' => profile_of($r['account_id'])['display'],
    'balance' => $r['balance_usd'], 'first' => $r['first_at'], 'last' => $r['last_at']], $rows)]);
}

case 'admin_user': {
  admin_or_fail($uid);
  $who = str_in($in, 'id', 128, true);
  $b = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$who])->fetchColumn();
  if ($b === false) fail('no such account', 404);
  $h = frame_ready() ? q('SELECT id,kind,amount_usd,balance_after,op,note,by_account,created_at FROM account_ledger WHERE account_id=? ORDER BY id DESC LIMIT 300', [$who])->fetchAll() : [];
  out(['id' => $who, 'email' => email_of($who) ?? google_email($who), 'name' => profile_of($who)['display'], 'balance' => $b,
       'drawings' => (int) q('SELECT COUNT(*) FROM account_drawings WHERE owner_id=?', [$who])->fetchColumn(), 'history' => $h]);
}

case 'admin_adjust': {                           // put money in or take it out, always with a reason; it shows in the history
  admin_or_fail($uid);
  if (!frame_ready()) fail('run schema_frame.sql first', 503);
  $who = str_in($in, 'id', 128, true); $amt = money_in($in['amount'] ?? null); $why = str_in($in, 'reason', 200, true);
  if (micro($amt) === 0) fail('amount is zero');
  if ($who === cfg()['platform_account']) fail('not the platform account');
  $res = tx(function () use ($who, $amt, $why, $uid) {
    $b = q('SELECT balance_usd FROM account_balances WHERE account_id=? FOR UPDATE', [$who])->fetchColumn();
    if ($b === false) fail('no such account', 404);
    if (micro($b) + micro($amt) < 0) fail('the balance cannot go below zero', 409);
    q('UPDATE account_balances SET balance_usd=balance_usd+? WHERE account_id=?', [$amt, $who]);
    $after = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$who])->fetchColumn();
    ledger_add($who, 'admin', $amt, $after, null, $why, $uid);
    return $after;
  });
  $ka = micro($amt) > 0 ? "ანგარიშზე ჩაირიცხა \$$amt" : "ანგარიშიდან ჩამოიჭრა \$" . ltrim($amt, '-');
  $en = micro($amt) > 0 ? "\$$amt was added to your balance" : "\$" . ltrim($amt, '-') . " was taken from your balance";
  notify($who, null, ['category' => 'wallet', 'ka' => "$ka — $why", 'en' => "$en — $why"]);
  out(['ok' => true, 'balance' => $res]);
}

case 'admin_settings_save': {                    // gift, low-balance mark, assistant limit, prices
  admin_or_fail($uid);
  $s = [];
  if (array_key_exists('start_balance', $in)) { $s['start_balance'] = money_in($in['start_balance']); if (micro($s['start_balance']) < 0) fail('gift below zero'); }
  if (array_key_exists('low_balance', $in)) { $s['low_balance'] = money_in($in['low_balance']); if (micro($s['low_balance']) < 0) fail('below zero'); }
  if (array_key_exists('ai_daily_limit', $in)) { $s['ai_daily_limit'] = id_in($in, 'ai_daily_limit'); if ($s['ai_daily_limit'] > 100000) fail('limit too big'); }
  if (array_key_exists('prices', $in)) {
    if (!is_array($in['prices']) || count($in['prices']) > 100) fail('prices: a list');
    $s['prices'] = [];
    foreach ($in['prices'] as $p) {
      if (!is_array($p) || !is_string($p['id'] ?? null) || !preg_match('/^[a-z0-9_]{1,64}$/', $p['id'])) fail('price id: a-z 0-9 _');
      $usd = money_in($p['usd'] ?? null); if (micro($usd) < 0) fail('price below zero');
      $parts = [];
      foreach (array_slice(is_array($p['parts'] ?? null) ? $p['parts'] : [], 0, 10) as $x) {
        $pu = money_in($x['usd'] ?? '0');
        $parts[] = ['ka' => mb_substr((string) ($x['ka'] ?? ''), 0, 120), 'en' => mb_substr((string) ($x['en'] ?? ''), 0, 120), 'usd' => $pu];
      }
      $s['prices'][$p['id']] = ['usd' => $usd, 'name' => ['ka' => mb_substr((string) ($p['name']['ka'] ?? $p['id']), 0, 120), 'en' => mb_substr((string) ($p['name']['en'] ?? $p['id']), 0, 120)], 'parts' => $parts];
    }
  }
  tx(function () use ($s) {
    $r = q("SELECT id, data FROM records WHERE owner_id='__site__' AND kind='settings' ORDER BY id LIMIT 1 FOR UPDATE")->fetch();
    $d = array_merge($r ? (json_decode($r['data'], true) ?: []) : [], $s);
    if ($r) rec_set($r['id'], $d); else rec_add('__site__', 'settings', null, $d);
  });
  out(['ok' => true]);
}

case 'admin_feedback': {
  admin_or_fail($uid);
  if (isset($in['done'])) {                      // mark one as handled (or not)
    $id = id_in($in, 'done');
    $r = rec_get($id, 'feedback'); if (!$r) fail('not found', 404);
    $r['data']['done'] = empty($in['undo']); rec_set($id, $r['data'], false);
  }
  $rows = q("SELECT id,owner_id,data,created_at FROM records WHERE kind='feedback' ORDER BY id DESC LIMIT 200")->fetchAll();
  out(['items' => array_map(fn($r) => ['id' => (int) $r['id'], 'from' => $r['owner_id'], 'email' => email_of($r['owner_id']) ?? google_email($r['owner_id']), 'at' => $r['created_at']] + json_decode($r['data'], true), $rows)]);
}

default:
  fail('unknown action', 404);
}
} catch (Answer $e) { send($e->body, $e->status); }
  catch (Throwable $e) { error_log('cabinet api: ' . $e->getMessage()); send(['error' => 'server error'], 500); }

