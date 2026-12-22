/* Line-specific acting direction. Story dialogue remains in story.json. */
window.EXPRESSIONS = {
 victor_in:['neutral','teasing','surprised','thoughtful'],victor_out:['neutral','teasing'],
 isla_in:['neutral','amused','skeptical'],isla_out:['neutral','amused','skeptical'],
 julian_in:['neutral','grin','sheepish'],julian_out:['neutral','grin','sheepish'],
 eleanor_out:['neutral','amused','teasing','thoughtful']
};
window.DIRECTION={};
function direct(expression,ids){for(const id of ids.split(' '))window.DIRECTION[id]=expression;}
direct('teasing','S02_003 S02_011 S02_013 C_station_0_0 S03_002 S03_005 S04_011 S04_020 S04_029 S05_003 S06_005 S06_009 S06_015 S06_017 S06_019 S06_023 S06_030 S06_034 C_eleanor_news_0_0');
direct('surprised','S05_006 S05_009 S05_011 S05_014 S05_029 S05_042 C_eleanor_news_1_0');
direct('thoughtful','S04_015 S04_031 S05_021 S05_024 S05_032 S05_034 S06_011 S06_021 S06_026 C_reunion_0_0 C_reunion_1_0 S06_037');
direct('skeptical','S02_015 S02_020 S02_022 S03_007 S03_017 S03_021 S03_023 S04_009 S04_023 S04_026 S05_008 S05_013 S05_020 S05_026 S05_037 S05_039 S05_043 C_eleanor_news_0_1');
direct('sheepish','S02_008 S02_017 S02_021 C_station_0_1 S03_008 S03_018 S03_020 S04_010 S04_022 S04_028 S05_012');
direct('neutral','S02_005 C_station_1_1 S03_010 S03_012 S03_015 S04_006 S04_012 S04_014 S04_033 S05_002 S05_022 S05_028 S05_033 S05_035 S05_038 S05_041 C_eleanor_news_1_1 S06_002 S06_006 S06_010 S06_036');
direct('teasing','S06_004 S06_008 S06_012 S06_014 S06_016 S06_018 S06_020 S06_022 S06_024 S06_031 S06_033 C_reunion_0_1');
direct('thoughtful','S06_027 C_reunion_1_1');
