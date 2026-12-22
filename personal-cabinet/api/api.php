<?php
// SNARK personal cabinet — API v1 (pilot)
// One entry point: POST api.php?a=<action>, JSON body, JSON answer.
// Identity comes ONLY from the session; CSRF token in the X-CSRF header on every action but me/login.
require __DIR__ . '/lib.php';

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

$open = ['me', 'login_google', 'login_dev', 'register', 'login_password', 'reset_request', 'reset_password'];
if (!in_array($a, $open, true) && !hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF'] ?? '')) fail('csrf', 403);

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
  $_SESSION['csrf'] = bin2hex(random_bytes(16));
  // the start balance is given once: the row exists from then on, a second INSERT is ignored
  q('INSERT IGNORE INTO account_balances(account_id,balance_usd) VALUES(?,?)', [$id, $c['start_balance']]);
  q('INSERT IGNORE INTO account_balances(account_id,balance_usd) VALUES(?,0)', [$c['platform_account']]);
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

function space_member($space, $u) { return in_array($u, $space['data']['members'] ?? [], true); }

function notify($to, $parent, $data) {
  $data['read'] = false;
  rec_add($to, 'notification', $parent, $data);
}

$uid = $_SESSION['uid'] ?? null;
if (!$uid && !empty($_COOKIE[RM_COOKIE]) && $a !== 'logout') $uid = remember_try();
if (!$uid && !in_array($a, $open, true)) fail('login required', 401);

switch ($a) {

// ---------- identity ----------
case 'me':
  if (!$uid) out(['user' => null, 'csrf' => $_SESSION['csrf']]);
  $b = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn();
  $n = 0; foreach (q("SELECT data FROM records WHERE owner_id=? AND kind='notification'", [$uid])->fetchAll(PDO::FETCH_COLUMN) as $d) if (empty(json_decode($d, true)['read'])) $n++;
  out(['user' => $uid, 'csrf' => $_SESSION['csrf'], 'profile' => profile_of($uid), 'balance' => $b, 'unread' => (int) $n]);

case 'login_google': {
  $tok = str_in($in, 'id_token', 4096, true);
  $ch = curl_init('https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($tok));
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
  $g = json_decode((string) curl_exec($ch), true);
  curl_close($ch);
  if (!is_array($g) || ($g['aud'] ?? '') !== $c['google_client_id']
      || !in_array($g['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)
      || (int) ($g['exp'] ?? 0) < time() || empty($g['sub'])) fail('Google sign-in not confirmed', 401);
  login_as('g:' . $g['sub']);           // 'g:' prefix: can never equal the platform account
  out(['user' => $_SESSION['uid'], 'csrf' => $_SESSION['csrf']]);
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

// ---------- forgotten password: a one-hour link by e-mail ----------
case 'reset_request': {
  $email = mb_strtolower(str_in($in, 'email', 254, true), 'UTF-8');
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('invalid email');
  $em = 'mail:' . hash('sha256', $email); $ip = 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
  limit_or_fail($em, 'reset_try', 3, 3600);       // 3 letters an hour per e-mail
  limit_or_fail($ip, 'reset_try', 10, 3600);
  hit_mark($em, 'reset_try'); hit_mark($ip, 'reset_try');
  $r = q('SELECT id FROM login_accounts WHERE email=?', [$email])->fetch();
  if ($r) {                                       // the answer is the same whether the account exists or not
    $tok = bin2hex(random_bytes(32));
    rec_add('rs:' . hash('sha256', $tok), 'reset', null, ['uid' => $r['id'], 'exp' => time() + 3600]);
    $ka = ($in['lang'] ?? '') === 'ka';
    $link = site_base() . 'index.html?reset=' . $tok;
    $subject = $ka ? 'Googuly 3D — პაროლის აღდგენა' : 'Googuly 3D — password reset';
    $text = $ka
      ? "გამარჯობა,\n\nახალი პაროლის დასაყენებლად გახსენით ეს ბმული (მოქმედებს 1 საათი):\n\n$link\n\nთუ ეს თქვენ არ მოგითხოვიათ, უბრალოდ წაშალეთ ეს წერილი.\n\nGooguly 3D"
      : "Hello,\n\nOpen this link to set a new password (valid for 1 hour):\n\n$link\n\nIf you did not ask for this, just delete this e-mail.\n\nGooguly 3D";
    if (!send_mail($email, $subject, $text)) error_log('cabinet api: reset mail was not accepted by the mail system');
  }
  out(['ok' => true]);
}

case 'reset_password': {
  $ip = 'ip:' . ($_SERVER['REMOTE_ADDR'] ?? '');
  limit_or_fail($ip, 'reset_fail', 20, 3600);
  $tok = $in['token'] ?? ''; $pw = $in['password'] ?? null;
  if (!is_string($pw) || strlen($pw) < 12 || strlen($pw) > 1024) fail('password must be at least 12 characters');
  $rec = is_string($tok) && preg_match('/^[0-9a-f]{64}$/', $tok)
    ? q("SELECT id, data FROM records WHERE owner_id=? AND kind='reset' LIMIT 1", ['rs:' . hash('sha256', $tok)])->fetch() : null;
  $d = $rec ? json_decode($rec['data'], true) : null;
  if (!$d || ($d['exp'] ?? 0) < time()) { hit_mark($ip, 'reset_fail'); fail('link expired or invalid', 410); }
  $uid2 = $d['uid'];
  q('UPDATE login_accounts SET password_hash=? WHERE id=?', [password_hash($pw, PASSWORD_DEFAULT), $uid2]);
  q('DELETE FROM records WHERE id=?', [$rec['id']]);                                   // the link works once
  q("DELETE FROM records WHERE kind='remember' AND JSON_UNQUOTE(JSON_EXTRACT(data,'$.uid'))=?", [$uid2]);  // other devices sign in again
  $e = q('SELECT email FROM login_accounts WHERE id=?', [$uid2])->fetchColumn();
  if ($e) q("DELETE FROM records WHERE owner_id=? AND kind='login_fail'", ['mail:' . hash('sha256', $e)]);
  login_as($uid2);
  if (!empty($in['remember'])) remember_set($uid2);
  out(['user' => $uid2, 'csrf' => $_SESSION['csrf']]);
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
    if ($r) rec_set($r['id'], $p); else rec_add($uid, 'profile', null, $p);
  });
  out(['ok' => true, 'profile' => profile_of($uid)]);
}

// ---------- preferences: the user's default skin for each editor ({"skins":{"3d":"3d-lightwave"}}) ----------
case 'prefs_get': {
  $r = q("SELECT data FROM records WHERE owner_id=? AND kind='preferences' ORDER BY id LIMIT 1", [$uid])->fetch();
  out(['prefs' => $r ? (json_decode($r['data'], true) ?: new stdClass) : new stdClass]);
}

case 'prefs_save': {
  $skins = $in['skins'] ?? null;
  if (!is_array($skins) || count($skins) > 20) fail('bad skins');
  foreach ($skins as $ed => $tool)
    if (!is_string($ed) || !preg_match('/^[a-z0-9-]{1,32}$/', $ed) || !is_string($tool) || !preg_match('/^[a-z0-9-]{1,64}$/', $tool)) fail('bad skins');
  $prefs = tx(function () use ($uid, $skins) {
    $r = q("SELECT id, data FROM records WHERE owner_id=? AND kind='preferences' ORDER BY id LIMIT 1 FOR UPDATE", [$uid])->fetch();
    $d = $r ? (json_decode($r['data'], true) ?: []) : [];
    $d['skins'] = array_slice(array_merge($d['skins'] ?? [], $skins), 0, 20, true);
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
  out(['drawings'=>array_map(fn($r)=>['id'=>(int)$r['id'],'title'=>$r['title'],'storage'=>$r['storage_kind'],
    'size'=>(int)$r['size_bytes'],'meta'=>json_decode($r['meta_json'],true),'updated'=>$r['updated_at']],$rows)]);
}
case 'drawing_save': {
  $title=str_in($in,'title',255,true);
  $format=str_in($in,'format',40,true);
  $content=$in['content']??null;
  if (!is_string($content) || strlen($content)>($c['max_drawing_bytes']??2097152)) fail('drawing too large; use external storage',413);
  $dir=$c['drawing_dir']??null;
  if (!is_string($dir)||!is_dir($dir)||!is_writable($dir)) fail('private drawing directory not configured',503);
  $key=bin2hex(random_bytes(20)).'.snark';
  $tmp=tempnam($dir,'snk_');
  if ($tmp===false) fail('storage unavailable',503);
  if (file_put_contents($tmp,$content,LOCK_EX)!==strlen($content)) {unlink($tmp);fail('storage failed',503);}
  chmod($tmp,0600);
  if (!rename($tmp,$dir.DIRECTORY_SEPARATOR.$key)) {unlink($tmp);fail('storage failed',503);}
  try {
    $id=tx(function() use ($uid,$title,$format,$key,$content){
      q("INSERT INTO account_drawings(owner_id,title,storage_kind,storage_ref,size_bytes,meta_json)
        VALUES(?,?,'snark',?,?,?)",[$uid,$title,$key,strlen($content),json_encode(['format'=>$format],JSON_UNESCAPED_UNICODE)]);
      return (int)db()->lastInsertId();
    });
  } catch(Throwable $e){unlink($dir.DIRECTORY_SEPARATOR.$key);throw $e;}
  out(['ok'=>true,'id'=>$id]);
}
case 'drawing_get': {
  $id=id_in($in,'id');
  $r=q('SELECT * FROM account_drawings WHERE id=? AND owner_id=?',[$id,$uid])->fetch();
  if (!$r) fail('drawing not found',404);
  $meta=json_decode($r['meta_json'],true);
  if ($r['storage_kind']!=='snark') out(['id'=>$id,'title'=>$r['title'],'external'=>true,'ref'=>$r['storage_ref'],'meta'=>$meta]);
  if (!preg_match('/^[a-f0-9]{40}\\.snark$/D',$r['storage_ref'])) fail('invalid storage reference',500);
  $file=rtrim($c['drawing_dir']??'','/\\').DIRECTORY_SEPARATOR.$r['storage_ref'];
  if (!is_file($file)) fail('drawing file unavailable',404);
  $content=file_get_contents($file);
  if ($content===false) fail('drawing file unavailable',503);
  out(['id'=>$id,'title'=>$r['title'],'format'=>$meta['format']??'snark','content'=>$content]);
}
case 'drawing_delete': {
  $id=id_in($in,'id');
  $r=tx(function() use ($uid,$id){
    $row=q('SELECT storage_kind,storage_ref FROM account_drawings WHERE id=? AND owner_id=? FOR UPDATE',[$id,$uid])->fetch();
    if (!$row) fail('drawing not found',404);
    q('DELETE FROM account_drawings WHERE id=? AND owner_id=?',[$id,$uid]);
    return $row;
  });
  if ($r['storage_kind']==='snark' && preg_match('/^[a-f0-9]{40}\\.snark$/D',$r['storage_ref'])) {
    $dir=$c['drawing_dir']??'';
    if ($dir!=='') @unlink(rtrim($dir,'/\\').DIRECTORY_SEPARATOR.$r['storage_ref']);
  }
  out(['ok'=>true]);
}

// ---------- paying for an operation ----------
case 'pay': {
  $op = str_in($in, 'op', 64, true); $nonce = str_in($in, 'nonce', 64, true);
  if (!isset($c['prices'][$op])) fail('unknown operation');
  $cost = $c['prices'][$op];
  // a repeated request (double click, retry) returns the first answer and is not charged again.
  // The session file is locked for the whole request, so two clicks of one user run one after the other.
  $done = $_SESSION['paid'] ?? [];
  if (isset($done[$nonce])) out($done[$nonce] + ['repeated' => true]);
  $res = tx(function () use ($uid, $cost, $c) {
    $acc = [$uid, $c['platform_account']]; sort($acc, SORT_STRING);
    foreach ($acc as $x) q('SELECT balance_usd FROM account_balances WHERE account_id=? FOR UPDATE', [$x]);
    $b = q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn();
    if ($b === false) fail('no balance row', 500);
    if (micro($b) < micro($cost)) return ['ok' => false, 'error' => 'not enough balance', 'balance' => $b];
    q('UPDATE account_balances SET balance_usd=balance_usd-? WHERE account_id=?', [$cost, $uid]);
    q('UPDATE account_balances SET balance_usd=balance_usd+? WHERE account_id=?', [$cost, $c['platform_account']]);
    return ['ok' => true, 'cost' => $cost, 'balance' => q('SELECT balance_usd FROM account_balances WHERE account_id=?', [$uid])->fetchColumn()];
  });
  $done[$nonce] = $res;
  $_SESSION['paid'] = array_slice($done, -50, null, true);   // remember the last 50 only
  out($res, $res['ok'] ? 200 : 402);
}

default:
  fail('unknown action', 404);
}
} catch (Answer $e) { send($e->body, $e->status); }
  catch (Throwable $e) { error_log('cabinet api: ' . $e->getMessage()); send(['error' => 'server error'], 500); }

