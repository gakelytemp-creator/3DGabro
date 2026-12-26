<?php
// Copy to config.php ON THE SERVER and fill in. config.php is never committed (see .gitignore).
return [
  'db_dsn'  => 'mysql:host=localhost;dbname=snark;charset=utf8mb4',
  'db_user' => 'snark',
  'db_pass' => 'CHANGE-ME',

  // Google Sign-In: the OAuth client id of googuly.online
  'google_client_id' => 'xxxxxxxx.apps.googleusercontent.com',

  // true only on a TEST server: lets the tests log in without Google
  'dev_login' => false,

  'secure_cookie' => true,          // https only
  'start_balance' => '2.000000',    // the gift, given once at the first login (the admin page can change it)
  'low_balance' => '1.000000',      // at or below this the money in the top bar turns orange
  'platform_account' => '__snark_platform__',
  // who may open admin.html: e-mail addresses (a confirmed e-mail account, or the address Google confirmed) or account ids
  'admins' => ['you@example.com'],
  // the assistant's estimated cost on the admin page: USD per 1 million tokens (check Google's current price)
  'ai_cost_per_mtok' => ['in' => '0.10', 'out' => '0.40'],

  // server-side prices of paid operations, USD (the browser never sends a price). The admin page can change them.
  // short form: 'op' => '0.05'; full form with the breakdown the user sees when pressing the price:
  'prices' => [
    'demo_op' => ['usd' => '0.05', 'name' => ['ka' => 'საცდელი ოპერაცია', 'en' => 'Test operation'],
                  'parts' => [['ka' => 'ასისტენტი (Gemini)', 'en' => 'Assistant (Gemini)', 'usd' => '0.03'], ['ka' => 'სერვერი', 'en' => 'Server', 'usd' => '0.02']]],
  ],

  'max_text' => 8000,               // one message, characters
  'messages_per_minute' => 20,      // per session
  // Absolute private directory OUTSIDE the public web root; create it on hosting.
  'drawing_dir' => '/home/USERNAME/snark-private-drawings',
  'max_drawing_bytes' => 2097152,
  // Cloudflare R2 (the drawings' content). Fill all four, and new drawings go to R2; leave empty — they stay in drawing_dir.
  // The token: R2 → Manage API tokens → Create API token → Object Read & Write → only the bucket below. Never put these in Git.
  'r2_account' => '',        // the Account ID (from the R2 endpoint https://<account>.r2.cloudflarestorage.com)
  'r2_bucket'  => 'cad-desks',
  'r2_key'     => '',        // Access Key ID
  'r2_secret'  => '',        // Secret Access Key
  // password-reset letters: sender address, and the only hosts allowed in links (never the raw Host header)
  // optional, only for tests: 'google_tokeninfo' => 'https://oauth2.googleapis.com/tokeninfo',
  // the voice assistant for everyone: the site's Gemini key, only here on the server
  'gemini_key' => '',
  'ai_daily_limit' => 300,            // requests per person per day
  // optional: 'ai_chat_model' => 'gemini-flash-latest', 'ai_tts_model' => 'gemini-3.8-flash-lite-tts'
  'mail_from' => 'noreply@googuly.online',
  'site_hosts' => ['googuly.online', 'www.googuly.online'],  // 2 MiB for initial SNARK JSON projects; big scans use external storage
];
