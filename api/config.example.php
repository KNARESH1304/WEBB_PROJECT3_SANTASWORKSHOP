<?php
// Copy OUTSIDE public_html as ~/sw-config.php; chmod 600 (or Codd-required PHP permissions).
return [
 'host'=>'localhost',
 'database'=>'YOUR_ASSIGNED_DATABASE',
 'username'=>'YOUR_ASSIGNED_MYSQL_USER',
 'password'=>'YOUR_ASSIGNED_MYSQL_PASSWORD',
 // For an app-only outage test, temporarily change to true. Never change shared services.
 'simulate_failure'=>false,
];
