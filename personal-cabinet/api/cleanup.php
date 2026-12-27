<?php
// SNARK personal cabinet — 30-day cleanup of temporary threads.
// Run from the hosting's cron (command line only), e.g. once an hour:  php cleanup.php
// A thread with no new message for 30 days is deleted with its messages and notifications.
// Spaces, profiles, contacts, drawings and balances are never touched.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';
require __DIR__ . '/r2.php';
require __DIR__ . '/fs.php';

$days = (int) ($argv[1] ?? 30);
$ids = q("SELECT id FROM records WHERE kind='thread' AND updated_at < NOW(6) - INTERVAL ? DAY", [$days])->fetchAll(PDO::FETCH_COLUMN);
$gone = 0; $kept = 0; $later = 0;
foreach ($ids as $tid) {
  try {
    $r = tx(function () use ($tid, $days) {
      // lock the thread and look again: a message may have come in since the list was read
      $still = q("SELECT id FROM records WHERE id=? AND kind='thread' AND updated_at < NOW(6) - INTERVAL ? DAY FOR UPDATE", [$tid, $days])->fetchColumn();
      if (!$still) return 'kept';
      thread_purge($tid);
      return 'gone';
    });
    $r === 'gone' ? $gone++ : $kept++;
  } catch (Throwable $e) {
    $later++;                              // a deadlock after retries, or another error: try on the next run
    error_log("cabinet cleanup: thread $tid: " . $e->getMessage());
  }
}
q("DELETE FROM records WHERE kind IN ('login_fail','register_try','reset_try','reset_fail','verify_try','ai_use','remote_try','remote','feedback_try') AND created_at < NOW(6) - INTERVAL 1 DAY");   // old counters
q("DELETE FROM records WHERE kind IN ('reset','verify','newmail') AND created_at < NOW(6) - INTERVAL 3 DAY");   // e-mail links: at most 2 days valid
q("DELETE FROM records WHERE kind='remember' AND created_at < NOW(6) - INTERVAL 31 DAY");   // expired remember-me
// the drawings' trash: 3 days after deleting, the record and the content (R2 or the private folder) go for good
$binned = 0;
foreach (q("SELECT id,owner_id,meta_json FROM account_drawings WHERE meta_json LIKE '%\"deleted\"%'")->fetchAll() as $r) {
  $d = dw_meta($r)['deleted'] ?? null;
  if (!is_int($d) || $d > time() - FS_TRASH_DAYS * 86400) continue;
  try { dw_remove((string) $r['owner_id'], (int) $r['id']); $binned++; }
  catch (Throwable $e) { error_log('cabinet cleanup: drawing ' . $r['id'] . ': ' . $e->getMessage()); }
}
echo "trash: $binned drawings deleted for good\n";
echo "cleanup: $gone deleted, $kept became active again, $later left for the next run\n";
