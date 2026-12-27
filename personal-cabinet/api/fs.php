<?php
// SNARK — the drawings as files and folders (for the file window): folders live only in the database —
// a drawing's folder is in its meta_json ('folder', '/' by default); the list of folders (empty ones too) is one record
// per account (records: owner 'fs:<uid>', kind 'folders'). Moving or renaming never touches R2.

const FS_MAX_FOLDERS = 500, FS_MAX_DEPTH = 8, FS_MAX_NAME = 60;

// '/', or '/a/b' — every part 1..60 characters, no slashes, no control characters, not '.' or '..'
function fs_path($s): string {
  if (!is_string($s)) fail('bad folder', 400);
  $parts = array_values(array_filter(explode('/', str_replace('\\', '/', trim($s))), fn($p) => $p !== ''));
  if (count($parts) > FS_MAX_DEPTH) fail('folders too deep', 400);
  foreach ($parts as $p) {
    $p2 = trim($p);
    if ($p2 === '' || $p2 === '.' || $p2 === '..' || mb_strlen($p2) > FS_MAX_NAME || preg_match('/[\x00-\x1F\x7F]/u', $p2) || !mb_check_encoding($p2, 'UTF-8')) fail('bad folder name', 400);
  }
  return '/' . implode('/', array_map('trim', $parts));
}
function fs_parent(string $p): string { $i = strrpos($p, '/'); return $i <= 0 ? '/' : substr($p, 0, $i); }
function fs_inside(string $p, string $root): bool { return $root === '/' || $p === $root || str_starts_with($p, $root . '/'); }

function fs_folders(string $uid, bool $lock = false): array {   // [record id or 0, sorted list without '/']
  $r = q("SELECT id,data FROM records WHERE owner_id=? AND kind='folders' LIMIT 1" . ($lock ? ' FOR UPDATE' : ''), ['fs:' . $uid])->fetch();
  $d = $r ? json_decode($r['data'], true) : null;
  return [$r ? (int) $r['id'] : 0, is_array($d['list'] ?? null) ? $d['list'] : []];
}
function fs_folders_put(string $uid, int $rid, array $list): void {
  $list = array_values(array_unique(array_filter($list, fn($p) => is_string($p) && $p !== '/')));
  sort($list, SORT_STRING);
  if (count($list) > FS_MAX_FOLDERS) fail('too many folders', 400);
  if ($rid) rec_set($rid, ['list' => $list]); else rec_add('fs:' . $uid, 'folders', null, ['list' => $list]);
}
function fs_with_parents(array $list, string $p): array { while ($p !== '/') { $list[] = $p; $p = fs_parent($p); } return $list; }

function dw_meta(array $row): array { $m = json_decode($row['meta_json'] ?? '', true); return is_array($m) ? $m : []; }
function dw_folder(array $row): string { $f = dw_meta($row)['folder'] ?? '/'; return is_string($f) && $f !== '' ? $f : '/'; }

// one drawing's content, wherever it lives
function dw_content(array $r): string {
  $c = cfg();
  if ($r['storage_kind'] === 'r2') {
    if (!preg_match(R2_KEY_RE, $r['storage_ref'])) fail('invalid storage reference', 500);
    try { $s = r2_get($r['storage_ref']); } catch (Throwable $e) { fail('drawing file unavailable', 503); }
    if ($s === null) fail('drawing file unavailable', 404);
    return $s;
  }
  if ($r['storage_kind'] !== 'snark' || !preg_match('/^[a-f0-9]{40}\.snark$/D', $r['storage_ref'])) fail('drawing file unavailable', 404);
  $file = rtrim($c['drawing_dir'] ?? '', '/\\') . DIRECTORY_SEPARATOR . $r['storage_ref'];
  $s = is_file($file) ? file_get_contents($file) : false;
  if ($s === false) fail('drawing file unavailable', 404);
  return $s;
}
// store a new drawing (R2 when configured, else the private disk); returns its id
function dw_store(string $uid, string $title, string $format, string $content, string $folder = '/'): int {
  $c = cfg();
  $meta = json_encode($folder === '/' ? ['format' => $format] : ['format' => $format, 'folder' => $folder], JSON_UNESCAPED_UNICODE);
  if (r2_on()) {
    $key = r2_dir($uid) . '/' . bin2hex(random_bytes(20)) . '.snark';
    try { r2_put($key, $content); } catch (Throwable $e) { fail('storage failed', 503); }
    try {
      return tx(function () use ($uid, $title, $key, $content, $meta) {
        q("INSERT INTO account_drawings(owner_id,title,storage_kind,storage_ref,size_bytes,meta_json) VALUES(?,?,'r2',?,?,?)", [$uid, $title, $key, strlen($content), $meta]);
        return (int) db()->lastInsertId();
      });
    } catch (Throwable $e) { r2_del($key); throw $e; }
  }
  $dir = $c['drawing_dir'] ?? null;
  if (!is_string($dir) || !is_dir($dir) || !is_writable($dir)) fail('private drawing directory not configured', 503);
  $key = bin2hex(random_bytes(20)) . '.snark';
  $tmp = tempnam($dir, 'snk_');
  if ($tmp === false) fail('storage unavailable', 503);
  if (file_put_contents($tmp, $content, LOCK_EX) !== strlen($content)) { unlink($tmp); fail('storage failed', 503); }
  chmod($tmp, 0600);
  if (!rename($tmp, $dir . DIRECTORY_SEPARATOR . $key)) { unlink($tmp); fail('storage failed', 503); }
  try {
    return tx(function () use ($uid, $title, $key, $content, $meta) {
      q("INSERT INTO account_drawings(owner_id,title,storage_kind,storage_ref,size_bytes,meta_json) VALUES(?,?,'snark',?,?,?)", [$uid, $title, $key, strlen($content), $meta]);
      return (int) db()->lastInsertId();
    });
  } catch (Throwable $e) { unlink($dir . DIRECTORY_SEPARATOR . $key); throw $e; }
}
// remove one drawing: the record first, then its content
function dw_remove(string $uid, int $id): void {
  $c = cfg();
  $r = tx(function () use ($uid, $id) {
    $row = q('SELECT storage_kind,storage_ref FROM account_drawings WHERE id=? AND owner_id=? FOR UPDATE', [$id, $uid])->fetch();
    if (!$row) return null;
    q('DELETE FROM account_drawings WHERE id=? AND owner_id=?', [$id, $uid]);
    return $row;
  });
  if (!$r) return;
  if ($r['storage_kind'] === 'r2' && preg_match(R2_KEY_RE, $r['storage_ref'])) { if (r2_on()) r2_del($r['storage_ref']); }
  if ($r['storage_kind'] === 'snark' && preg_match('/^[a-f0-9]{40}\.snark$/D', $r['storage_ref'])) {
    $dir = $c['drawing_dir'] ?? '';
    if ($dir !== '') @unlink(rtrim($dir, '/\\') . DIRECTORY_SEPARATOR . $r['storage_ref']);
  }
}
function ids_in(array $in, string $k, int $max = 200): array {
  $v = $in[$k] ?? null;
  if (!is_array($v) || !$v || count($v) > $max) fail('bad ' . $k, 400);
  $out = [];
  foreach ($v as $x) { if (!is_int($x) && !(is_string($x) && ctype_digit($x))) fail('bad ' . $k, 400); $out[] = (int) $x; }
  return array_values(array_unique($out));
}
