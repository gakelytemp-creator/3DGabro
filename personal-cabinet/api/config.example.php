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
  'start_balance' => '200.000000',  // given once, at the first login
  'platform_account' => '__snark_platform__',

  // server-side prices of paid operations, USD units (the browser never sends a price)
  'prices' => [
    'demo_op' => '7.000000',
  ],

  'max_text' => 8000,               // one message, characters
  'messages_per_minute' => 20,      // per session
  // Absolute private directory OUTSIDE the public web root; create it on hosting.
  'drawing_dir' => '/home/USERNAME/snark-private-drawings',
  'max_drawing_bytes' => 2097152,
  // password-reset letters: sender address, and the only hosts allowed in links (never the raw Host header)
  // optional, only for tests: 'google_tokeninfo' => 'https://oauth2.googleapis.com/tokeninfo',
  // the voice assistant for everyone: the site's Gemini key, only here on the server
  'gemini_key' => '',
  'ai_daily_limit' => 300,            // requests per person per day
  // optional: 'ai_chat_model' => 'gemini-flash-latest', 'ai_tts_model' => 'gemini-3.8-flash-lite-tts'
  'mail_from' => 'noreply@googuly.online',
  'site_hosts' => ['googuly.online', 'www.googuly.online'],  // 2 MiB for initial SNARK JSON projects; big scans use external storage
];
