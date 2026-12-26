<?php
// SNARK — move the drawings kept on the hosting's private disk into Cloudflare R2 (once, from the command line).
//   php r2_migrate.php          — shows what would move
//   php r2_migrate.php go       — moves: puts each file into R2, then points the record there, then removes the local file
// A file that fails stays where it was; run again later.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/lib.php';
require __DIR__ . '/r2.php';
if (!r2_on()) { echo "config.php has no R2 keys — nothing to do\n"; exit(1); }
$go = ($argv[1] ?? '') === 'go';
$dir = rtrim(cfg()['drawing_dir'] ?? '', '/\\');
$rows = q("SELECT id,owner_id,storage_ref,size_bytes FROM account_drawings WHERE storage_kind='snark'")->fetchAll();
$moved = 0; $failed = 0; $bytes = 0;
foreach ($rows as $r) {
  if (!preg_match('/^[a-f0-9]{40}\.snark$/D', $r['storage_ref'])) { $failed++; continue; }
  $file = $dir . DIRECTORY_SEPARATOR . $r['storage_ref'];
  if (!is_file($file)) { echo "missing: #{$r['id']}\n"; $failed++; continue; }
  $bytes += (int) $r['size_bytes'];
  if (!$go) { echo "would move #{$r['id']} ({$r['size_bytes']} b)\n"; continue; }
  try {
    $body = file_get_contents($file);
    $key = r2_dir((string) $r['owner_id']) . '/' . substr($r['storage_ref'], 0, 40) . '.snark';
    r2_put($key, $body);
    if (r2_get($key) !== $body) throw new RuntimeException('read-back differs');
    q("UPDATE account_drawings SET storage_kind='r2', storage_ref=? WHERE id=? AND storage_kind='snark'", [$key, $r['id']]);
    @unlink($file);
    $moved++;
  } catch (Throwable $e) { echo "failed #{$r['id']}: " . $e->getMessage() . "\n"; $failed++; }
}
echo ($go ? "moved $moved" : count($rows) . " to move") . ", failed $failed, " . round($bytes / 1024) . " KB\n";
