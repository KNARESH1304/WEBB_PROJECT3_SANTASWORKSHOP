<?php
declare(strict_types=1);
require __DIR__.'/../api/rules.php';
function check($ok,$label){if(!$ok){fwrite(STDERR,"FAIL $label\n");exit(1);}echo "PASS $label\n";}
check(slide(solved(4),4,12)===[1,2,3,4,5,6,7,8,9,10,11,12,0,13,14,15],'known chain');
check(slide(solved(4),4,0)===null,'invalid diagonal');
foreach(SIZES as $n){for($d=1;$d<=3;$d++)for($t=0;$t<30;$t++){ $g=generate($n,$d);$b=$g['board'];if(!validBoard($b,$n)||$b===solved($n))exit(1);foreach($g['path'] as $i){$b=slide($b,$n,$i);if($b===null||!validBoard($b,$n))exit(1);}if($b!==solved($n))exit(1);}check(true,"90 replayable $n x $n scrambles");}
check(prediction([])['difficulty']===2,'cold start');
check(prediction([.85])['difficulty']===3&&prediction([.8501])['difficulty']===2&&prediction([1.45])['difficulty']===2&&prediction([1.451])['difficulty']===1,'thresholds');
check(prediction([.7,1.1,.6])['difficulty']===3,'three completed runs');
check(themeFor('santa',3)==='santa'&&themeFor('auto',3)==='elf','preference precedence');
