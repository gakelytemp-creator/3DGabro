<?php
// SNARK personal cabinet — shared helpers for api.php and cleanup.php

function cfg() {
  static $c = null;
  if ($c === null) $c = require __DIR__ . '/config.php';
  return $c;
}

function db() {
  static $pdo = null;
  if ($pdo === null) {
    $c = cfg();
    $pdo = new PDO($c['db_dsn'], $c['db_user'], $c['db_pass'], [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
      PDO::ATTR_EMULATE_PREPARES => false,
    ]);
  }
  return $pdo;
}

function q($sql, $args = []) { $s = db()->prepare($sql); $s->execute($args); return $s; }

function rec_get($id, $kind = null, $lock = false) {
  $sql = 'SELECT * FROM records WHERE id=?' . ($kind ? ' AND kind=?' : '') . ($lock ? ' FOR UPDATE' : '');
  $r = q($sql, $kind ? [$id, $kind] : [$id])->fetch();
  if ($r) $r['data'] = json_decode($r['data'], true);
  return $r ?: null;
}

function rec_add($owner, $kind, $parent, $data) {
  q('INSERT INTO records(owner_id,kind,parent_id,data) VALUES(?,?,?,?)',
    [$owner, $kind, $parent, json_encode($data, JSON_UNESCAPED_UNICODE)]);
  return (int) db()->lastInsertId();
}

function rec_set($id, $data, $touch = true) {
  q('UPDATE records SET data=?' . ($touch ? ', updated_at=NOW(6)' : '') . ' WHERE id=?',
    [json_encode($data, JSON_UNESCAPED_UNICODE), $id]);
}

// Run $fn in one transaction; on a deadlock (1213) roll back and try again (a few times).
function tx($fn, $tries = 3) {
  for ($i = 1; ; $i++) {
    db()->beginTransaction();
    try { $r = $fn(); db()->commit(); return $r; }
    catch (Throwable $e) {
      if (db()->inTransaction()) db()->rollBack();
      $dead = $e instanceof PDOException && isset($e->errorInfo[1]) && $e->errorInfo[1] == 1213;
      if (!$dead || $i >= $tries) throw $e;
      usleep(50000 * $i);
    }
  }
}

// Delete one thread with everything that hangs on it (messages, its notifications).
// The caller has the thread locked inside a transaction.
function thread_purge($tid) {
  q("DELETE FROM records WHERE kind IN ('message','notification') AND parent_id=?", [$tid]);
  q("DELETE FROM records WHERE id=? AND kind='thread'", [$tid]);
}
