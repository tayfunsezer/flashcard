(function (LG) {
  // Rules content for the verb area: present patterns (fed to LG.conj.analyse), letter changes, the past rule
  // and evidence. A pattern is the infinitive ending plus the six present endings (ja, ty, on, my, wy, oni);
  // the list was measured on data/verbs.json with tests/dev/measure-patterns.js. Order matters: on a tie
  // (same match count, same ending length) LG.conj.analyse keeps the first listed pattern.
  // Evidence numbers are computed at runtime (evidence), never written here.

  const GROUPS = ['Start here', '-ać', '-eć', '-ić / -yć', '-ować / -ywać', '-nąć', '-ć / -ąć'];

  const GROUP_NOTES = {
    'Start here': 'The biggest patterns in the dictionary. Learn these first and leave the rest until you meet them.',
    '-ać': 'Four patterns share this ending. The present tells them apart: -am (czytam), -eję (leję), -ię (kłamię) or -ę with a changed letter (piszę).',
    '-eć': 'Several patterns. Most -eć verbs take -eję (tanieję); the others take -ę with -ysz (leżę, leżysz) or -isz (widzę, widzisz). All of them share one past rule: -ał, but -eli for men in the plural.',
    '-ić / -yć': 'After -ić the present is -ę, -isz, sometimes with a changed letter (płacę, proszę), -ię after b, p, w, m, n (robię) or -ję after a vowel (stroję). After -yć it is -ę, -ysz.',
    '-ować / -ywać': 'The most regular group: -uję, -ujesz ..., and the -ow- or -yw- stays in the past.',
    '-nąć': 'One present pattern: -nę, -niesz. The past is -nął for a man, -nęła and -nęli otherwise; some verbs drop -ną- in the past (gasnąć → gasł).',
    '-ć / -ąć': 'The small, awkward group. Verbs like pić and czuć add -j- (piję, czuję); -ąć verbs often change their base (zacząć → zacznę).',
  };

  function pat(id, group, ending, endings, rest) {
    return Object.assign({ id, group, ending, endings: endings.split(' ') }, rest);
  }

  const PATTERNS = [
    pat('ac-czytac', '-ać', 'ać', 'am asz a amy acie ają', {
      label: '-ać → -am, -asz', badge: 'regular', example: 'czytać',
      past: 'Drop -ć and add -łem, -łam ...: czytałem, czytała, czytali.',
      imperative: 'The base + -aj: czytaj, czytajmy, czytajcie.',
      explainEn: 'Verbs in -ać where nothing in the base changes. Drop -ać and add -am, -asz, -a, -amy, -acie, -ają.',
      explainTr: '-ać ile biten ve kökü değişmeyen fiiller. Şimdiki zaman -am, -asz, -a ...; geçmiş zaman -ał, -ała, -ali. Düzenli sınıf.',
      exceptions: 'dać and its prefixed verbs (dodać, oddać, podać, sprzedać ...) give dadzą for "oni", where the rule gives "dają".',
    }),
    pat('ac-lac', '-ać', 'ać', 'eję ejesz eje ejemy ejecie eją', {
      label: '-ać → -eję, -ejesz', badge: 'regular', example: 'lać',
      past: 'Drop -ć and add -łem, -łam ...: lałem, lała, lali.',
      imperative: 'The "ja" form without -ę: lej, lejmy, lejcie.',
      explainEn: 'Verbs in -ać that take -eję in the present: lać → leję, lejesz; śmiać → śmieję.',
      explainTr: '-ać ile biten, kökü değişmeyen ama şimdiki zamanda -j- gelen fiiller (lać → leję). Emir: lej. Türkçedeki kaynaştırma harfi y gibi (oku-y-orum): araya bir j girer.',
      exceptions: '',
    }),
    pat('ac-klamac', '-ać', 'ać', 'ię iesz ie iemy iecie ią', {
      label: '-ać → -ię, -iesz', badge: 'regular', example: 'kłamać',
      past: 'Drop -ć and add -łem, -łam ...: kłamałem, kłamała, kłamali.',
      imperative: 'The "ja" form without -ię: kłam, kłammy, kłamcie.',
      explainEn: 'Verbs in -ać whose base ends in p, b or m: an i comes before the ending (kłamać → kłamię, kłamiesz; łamać → łamię).',
      explainTr: 'Kökü p, b veya m ile biten -ać fiilleri: ekten önce bir i gelir (kłamać → kłamię, kłamiesz; łamać → łamię). Geçmiş: kłamał, kłamali. Emir: kłam.',
      exceptions: '',
    }),
    pat('ac-pisac', '-ać', 'ać', 'ę esz e emy ecie ą', {
      label: '-ać → -ę, -esz', badge: 'change', example: 'pisać',
      past: 'Drop -ć and add -łem, -łam ...; the base is the one of the infinitive again: pisałem, pisała, pisali.',
      imperative: 'The changed base alone: pisz, piszmy, piszcie.',
      explainEn: 'Verbs in -ać where the last letter of the base changes before -ę, -esz ...: s becomes sz (pisać → piszę), z becomes ż (kazać → każę), k becomes cz (płakać → płaczę), t becomes cz (szeptać → szepczę), w becomes j (dawać → daję). In brać and prać with their prefixed verbs, r becomes ior in "ja" and "oni" and ierz in the other forms (brać → biorę, bierzesz; prać → piorę, pierzesz).',
      explainTr: '-ać ile biten ve kişi ekinden önce bir harfi değişen fiiller: s→sz, z→ż, k→cz, t→cz, w→j (pisać → piszę); brać ve prać fiillerinde r, "ja" ve "oni" biçiminde ior, diğerlerinde ierz olur (brać → biorę, bierzesz); Türkçedeki gitmek → gidiyorum (t→d) gibi. Geçmişte kök mastardaki haline döner (pisał). Emir kipi kökün kendisidir: pisz.',
      exceptions: '',
    }),
    pat('ec-taniec', '-eć', 'eć', 'eję ejesz eje ejemy ejecie eją', {
      label: '-eć → -eję, -ejesz', badge: 'regular', example: 'tanieć',
      past: 'Drop -eć and add -ałem, -ała ..., but -eli for men in the plural: taniał, taniała, tanieli.',
      imperative: 'The "ja" form without -ę: taniej, taniejmy, taniejcie.',
      explainEn: 'Verbs in -eć that take -eję in the present, often "to become ...": tanieć → tanieję, istnieć → istnieję.',
      explainTr: '-eć ile biten, yumuşak kökli ve şimdiki zamanı -eję olan fiiller (tanieć → tanieję). Geçmiş: taniał, tanieli.',
      exceptions: 'oprzeć, wyprzeć and zaprzeć have the past oparł, oparła, oparli (wyparł, zaparł), not "oprzał".',
    }),
    pat('ec-umiec', '-eć', 'eć', 'em esz e emy ecie eją', {
      label: '-eć → -em, -esz', badge: 'regular', example: 'umieć',
      past: 'Drop -eć and add -ałem, -ała ..., but -eli for men in the plural: umiał, umiała, umieli.',
      imperative: 'umiej, umiejmy, umiejcie.',
      explainEn: 'A small group: umieć and rozumieć with their prefixed verbs. Present -em, -esz, -e, -emy, -ecie, but -eją for "oni".',
      explainTr: '-eć ile biten, yumuşak kökli fiiller; şimdiki zaman -em, -esz ... (umieć → umiem). Geçmişte eril tekil -ał, ama erkek çoğul -eli: umiał, umieli.',
      exceptions: '',
    }),
    pat('iec-wiedziec', '-eć', 'iedzieć', 'iem iesz ie iemy iecie iedzą', {
      label: '-wiedzieć → -wiem, -wiesz', badge: 'regular', example: 'wiedzieć',
      past: 'Drop -eć and add -ałem, -ała ..., but -eli for men in the plural: wiedział, wiedziała, wiedzieli.',
      imperative: 'wiedz, wiedzmy, wiedzcie.',
      explainEn: 'wiedzieć and its prefixed verbs (powiedzieć, odpowiedzieć ...): wiem, wiesz, wie, wiemy, wiecie, but wiedzą for "oni".',
      explainTr: 'wiedzieć ve önekli fiilleri (powiedzieć, odpowiedzieć ...): wiem, wiesz, wie, wiemy, wiecie, ama "oni" için wiedzą. Geçmiş: wiedział, wiedzieli. Emir: wiedz.',
      exceptions: '',
    }),
    pat('ec-lezec', '-eć', 'eć', 'ę ysz y ymy ycie ą', {
      label: '-eć → -ę, -ysz', badge: 'regular', example: 'leżeć',
      past: 'Drop -eć and add -ałem, -ała ..., but -eli for men in the plural: leżał, leżała, leżeli.',
      imperative: 'The base alone: leż, leżmy, leżcie.',
      explainEn: 'Verbs in -eć whose base ends in a hard letter (ż, sz, cz, rz): leżeć → leżę, leżysz.',
      explainTr: '-eć ile biten, son ünsüzü sert kalan fiiller (leżeć → leżę, leżysz). Emir: leż.',
      exceptions: '',
    }),
    pat('ec-myslec', '-eć', 'eć', 'ę isz i imy icie ą', {
      label: '-eć → -ę, -isz', badge: 'regular', example: 'myśleć',
      past: 'Drop -eć and add -ałem, -ała ..., but -eli for men in the plural: myślał, myślała, myśleli.',
      imperative: 'The base alone: myśl, myślmy, myślcie.',
      explainEn: 'A few verbs in -leć: myśleć → myślę, myślisz.',
      explainTr: '-leć ile biten birkaç fiil: myśleć → myślę, myślisz. Geçmiş: myślał, myśleli. Emir: myśl.',
      exceptions: '',
    }),
    pat('iec-cierpiec', '-eć', 'ieć', 'ię isz i imy icie ią', {
      label: '-ieć → -ię, -isz', badge: 'regular', example: 'cierpieć',
      past: 'Drop -eć and add -ałem, -ała ..., but -eli for men in the plural: cierpiał, cierpiała, cierpieli.',
      imperative: 'The base alone: cierp, cierpmy, cierpcie.',
      explainEn: 'Verbs in -ieć whose base ends in p or m keep the i: cierpieć → cierpię, cierpisz; grzmieć → grzmię.',
      explainTr: 'Kökü p veya m ile biten -ieć fiilleri i harfini korur: cierpieć → cierpię, cierpisz; grzmieć → grzmię. Geçmiş: cierpiał, cierpieli. Emir: cierp.',
      exceptions: '',
    }),
    pat('iec-widziec', '-eć', 'ieć', 'ę isz i imy icie ą', {
      label: '-ieć → -ę, -isz', badge: 'regular', example: 'widzieć',
      past: 'Drop -eć and add -ałem, -ała ..., but -eli for men in the plural: widział, widziała, widzieli.',
      imperative: 'Often the softened base: widź, widźmy, widźcie.',
      explainEn: 'Verbs in -ieć that drop the i before the ending: widzieć → widzę, widzisz; lecieć → lecę. In a few, s becomes sz in "ja" and "oni": musieć → muszę, musisz.',
      explainTr: '-eć / -ieć ile biten, son ünsüzü yumuşamış fiiller (widzieć → widzę, widzisz). Geçmiş: widział, widzieli. Emirde kök mümkünse yumuşar: widź.',
      exceptions: '',
    }),
    pat('ic-robic', '-ić / -yć', 'ić', 'ię isz i imy icie ią', {
      label: '-ić → -ię, -isz', badge: 'regular', example: 'robić',
      past: 'Drop -ć and add -łem, -łam ...: robiłem, robiła, robili.',
      imperative: 'The base alone, o often becomes ó: rób, róbmy, róbcie.',
      explainEn: 'Verbs in -ić whose base ends in b, p, w, m or n keep the i in "ja" and "oni": robić → robię, robisz, robią.',
      explainTr: 'Kökü b, p, w, m veya n ile biten -ić fiilleri "ja" ve "oni" biçiminde i harfini korur: robić → robię, robisz, robią. Geçmiş: robił, robili. Emirde o→ó olur: rób.',
      exceptions: '',
    }),
    pat('ic-stroic', '-ić / -yć', 'ić', 'ję isz i imy icie ją', {
      label: '-ić → -ję, -isz', badge: 'regular', example: 'stroić',
      past: 'Drop -ć and add -łem, -łam ...: stroiłem, stroiła, stroili.',
      imperative: 'strój, strójmy, strójcie.',
      explainEn: 'Verbs in -ić after a vowel (-oić, -aić): the i becomes j before -ę and -ą: stroić → stroję, stroisz, stroją.',
      explainTr: 'Ünlüden sonra gelen -ić fiilleri (-oić, -aić): -ę ve -ą önünde i harfi j olur: stroić → stroję, stroisz, stroją. Geçmiş: stroił, stroili. Emir: strój.',
      exceptions: '',
    }),
    pat('ic-placic', '-ić / -yć', 'ić', 'ę isz i imy icie ą', {
      label: '-ić → -ę, -isz', badge: 'regular', example: 'płacić',
      past: 'Drop -ć and add -łem, -łam ...: płaciłem, płaciła, płacili.',
      imperative: 'The base alone, softened: płać, płaćmy, płaćcie; proś.',
      explainEn: 'Verbs in -ić: drop -ić and add -ę, -isz, -i, -imy, -icie, -ą (płacić → płacę, płacisz). In many, a letter changes in "ja" and "oni" only: s becomes sz (prosić → proszę), z becomes ż (wozić → wożę), śc becomes szcz (puścić → puszczę), źdz becomes żdż (jeździć → jeżdżę).',
      explainTr: '-ić ile biten fiiller (płacić → płacę, płacisz). Birçoğunda yalnızca "ja" ve "oni" biçiminde bir harf değişir: s→sz (prosić → proszę), z→ż (wozić → wożę), śc→szcz (puścić → puszczę), źdz→żdż (jeździć → jeżdżę). Geçmiş: płacił, płacili. Emir: płać.',
      exceptions: '',
    }),
    pat('yc-wierzyc', '-ić / -yć', 'yć', 'ę ysz y ymy ycie ą', {
      label: '-yć → -ę, -ysz', badge: 'regular', example: 'wierzyć',
      past: 'Drop -ć and add -łem, -łam ...: wierzyłem, wierzyła, wierzyli.',
      imperative: 'The base alone: wierz, wierzmy, wierzcie.',
      explainEn: 'Verbs in -yć: drop -yć and add -ę, -ysz, -y, -ymy, -ycie, -ą (wierzyć → wierzę, wierzysz).',
      explainTr: '-yć ile biten fiiller; son ünsüz yumuşamaz (wierzyć → wierzysz). Emir: wierz.',
      exceptions: '',
    }),
    pat('owac', '-ować / -ywać', 'ować', 'uję ujesz uje ujemy ujecie ują', {
      label: '-ować → -uję, -ujesz', badge: 'regular', example: 'malować',
      past: 'The -ow- stays: malowałem, malowała, malowali.',
      imperative: 'The base + -uj: maluj, malujmy, malujcie.',
      explainEn: 'Verbs in -ować: drop -ować and add -uję, -ujesz, -uje, -ujemy, -ujecie, -ują. Nothing in the base changes.',
      explainTr: '-ować ile biten fiiller: -uję, -ujesz ...; geçmişte -ow- kalır (malować → malował). Emir: maluj.',
      exceptions: '',
    }),
    pat('ywac', '-ować / -ywać', 'ywać', 'uję ujesz uje ujemy ujecie ują', {
      label: '-ywać → -uję, -ujesz', badge: 'regular', example: 'odczytywać',
      past: 'The -yw- stays: odczytywałem, odczytywała, odczytywali.',
      imperative: 'The base + -uj: odczytuj, odczytujmy, odczytujcie.',
      explainEn: 'Verbs in -ywać, often the imperfective of a prefixed verb: drop -ywać and add -uję, -ujesz ... (odczytywać → odczytuję).',
      explainTr: '-ywać ile biten fiiller (odczytywać → odczytuję); geçmiş -ywał, -ywali. Emir: odczytuj.',
      exceptions: '',
    }),
    pat('iwac', '-ować / -ywać', 'iwać', 'uję ujesz uje ujemy ujecie ują', {
      label: '-iwać → -uję, -ujesz', badge: 'regular', example: 'oszukiwać',
      past: 'The -iw- stays: oszukiwałem, oszukiwała, oszukiwali.',
      imperative: 'The base + -uj: oszukuj, oszukujmy, oszukujcie.',
      explainEn: 'The same as -ywać, spelled -iwać after k and g: oszukiwać → oszukuję, oszukujesz.',
      explainTr: '-ywać ile aynı; k ve g harflerinden sonra -iwać yazılır: oszukiwać → oszukuję, oszukujesz. Geçmiş: oszukiwał, oszukiwali. Emir: oszukuj.',
      exceptions: '',
    }),
    pat('nac', '-nąć', 'nąć', 'nę niesz nie niemy niecie ną', {
      label: '-nąć → -nę, -niesz', badge: 'regular', example: 'ciągnąć',
      past: '-nąłem, -nąłeś, -nął for a man; -nęła, -nęło, -nęli, -nęły elsewhere: ciągnął, ciągnęła, ciągnęli. Some verbs drop -ną- (gasnąć → gasł, gasła).',
      imperative: 'The base + -nij: ciągnij, ciągnijmy, ciągnijcie.',
      explainEn: 'Verbs in -nąć: drop -ąć and add -ę, -iesz ... (ciągnąć → ciągnę, ciągniesz). After s, it becomes ś before -nie-: gasnąć → gaśniesz.',
      explainTr: '-nąć ile biten fiiller (ciągnąć → ciągnę, ciągniesz). Geçmişte dişil ve çoğul değişir: ciągnął, ama ciągnęła, ciągnęli. Emir: ciągnij.',
      exceptions: 'In the past, some verbs drop -ną-: gasnąć → gasł, gasła, gaśli; biegnąć → biegł, biegła, biegli.',
    }),
    pat('zaczac', '-ć / -ąć', 'ąć', 'nę niesz nie niemy niecie ną', {
      label: '-ąć → -nę, -niesz', badge: 'whole', example: 'zacząć',
      past: '-ąłem, -ął for a man; -ęła, -ęli, -ęły elsewhere: zaczął, zaczęła, zaczęli.',
      imperative: 'zacznij, zacznijmy, zacznijcie.',
      explainEn: 'Verbs in -ąć with -nę in the present: zacząć → zacznę, zaczniesz. Many of them change the base as well (ciąć → tnę, giąć → gnę), so learn them whole.',
      explainTr: '-ąć ile biten ve şimdiki zamanı -nę olan fiiller: zacząć → zacznę, zaczniesz. Birçoğunda kök de değişir (ciąć → tnę, giąć → gnę); bütün olarak öğrenin. Geçmiş: zaczął, ama zaczęła, zaczęli.',
      exceptions: '',
    }),
    pat('c-pic', '-ć / -ąć', 'ć', 'ję jesz je jemy jecie ją', {
      label: '-ć → -ję, -jesz', badge: 'regular', example: 'pić',
      past: 'Drop -ć and add -łem, -łam ...: piłem, piła, pili.',
      imperative: 'The base + -j: pij, pijmy, pijcie.',
      explainEn: 'Short verbs in -ić, -yć, -uć (pić, myć, czuć): keep the base and add -ję, -jesz ... (pić → piję, czuć → czuję).',
      explainTr: '-ć ile biten, kökü değişmeyen fiiller (pić → piję, pijesz). Geçmiş: piłem, piła, pili. Emir: pij. Türkçedeki kaynaştırma harfi y gibi (oku-y-orum): araya bir j girer.',
      exceptions: '',
    }),
  ];

  const START = ['owac', 'ac-czytac', 'ic-placic', 'ic-robic', 'yc-wierzyc'];

  // Labels equal what LG.conj.analyse reports for the example verbs (checked by tests/dev/measure-patterns.js).
  const LETTER_CHANGES = [
    { change: 's → sz', endsIn: '-ać, -ić', examples: 'pisać → piszę, prosić → proszę' },
    { change: 'z → ż', endsIn: '-ać, -ić', examples: 'pokazać → pokażę, wozić → wożę' },
    { change: 'k → cz', endsIn: '-ać', examples: 'skakać → skaczę, płakać → płaczę' },
    { change: 't → cz', endsIn: '-tać', examples: 'szeptać → szepczę, deptać → depczę' },
    { change: 'w → j', endsIn: '-wać', examples: 'dawać → daję, wstawać → wstaję' },
    { change: 'r → ior / ierz', endsIn: '-brać', examples: 'zabrać → zabiorę, zabierzesz' },
    { change: 'śc → szcz', endsIn: '-ścić', examples: 'puścić → puszczę, czyścić → czyszczę' },
    { change: 'źdz → żdż', endsIn: '-ździć', examples: 'jeździć → jeżdżę' },
  ];

  // Further labels LG.conj.analyse reports that are real letter changes in the data (r → rz: karać → karzę;
  // s → ś: gasnąć → gaśniesz; z → ź: grzęznąć → grzęźniesz; c → cz: czcić → czczę; zd → żdż: gwizdać → gwiżdżę;
  // w → wi: rwać → rwiesz; s → si: ssać → ssiesz; g → ż: łgać → łżę). Labels such as 'ech → ad' (jechać),
  // 't → tan' (dostać) are a different base, not a letter change, so they stay unknown.
  // 'r → ior' and 'r → ierz' are known only together (brać: biorę, bierzesz), as the cheat sheet row 'r → ior / ierz'.
  const CHANGE_PAIRS = [{ parts: ['r → ior', 'r → ierz'], label: 'r → ior / ierz' }];

  // analysis.changes with each complete pair replaced by its cheat sheet label (at the first part's place).
  function changeLabels(changes) {
    let out = (changes || []).slice();
    for (const pair of CHANGE_PAIRS) {
      if (!pair.parts.every((c) => out.includes(c))) continue;
      const at = Math.min(...pair.parts.map((c) => out.indexOf(c)));
      out = out.filter((c) => !pair.parts.includes(c));
      out.splice(at, 0, pair.label);
    }
    return out;
  }

  const KNOWN_CHANGES = LETTER_CHANGES.map((c) => c.change)
    .concat(['r → rz', 's → ś', 'z → ź', 'c → cz', 'zd → żdż', 'w → wi', 's → si', 'g → ż']);

  // The tier the verb page shows: a pattern badged 'whole', or a change the cheat sheet cannot explain, means the
  // verb is learned whole.
  function tierFor(analysis) {
    if (!analysis || analysis.tier === 'whole') return 'whole';
    const p = PATTERNS.find((x) => x.id === analysis.patternId);
    if (p && p.badge === 'whole') return 'whole';
    if (changeLabels(analysis.changes).some((c) => !KNOWN_CHANGES.includes(c))) return 'whole';
    return analysis.tier;
  }

  const DRILL = [
    ['pisać', 'piszę', 's → sz'], ['prosić', 'proszę', 's → sz'],
    ['pokazać', 'pokażę', 'z → ż'], ['wozić', 'wożę', 'z → ż'],
    ['skakać', 'skaczę', 'k → cz'], ['płakać', 'płaczę', 'k → cz'],
    ['szeptać', 'szepczę', 't → cz'], ['deptać', 'depczę', 't → cz'],
    ['dawać', 'daję', 'w → j'], ['wstawać', 'wstaję', 'w → j'],
    ['zabrać', 'zabiorę', 'r → ior / ierz'], ['wybrać', 'wybiorę', 'r → ior / ierz'],
    ['puścić', 'puszczę', 'śc → szcz'], ['jeździć', 'jeżdżę', 'źdz → żdż'],
  ];

  // Past forms in the order -łem, -łam, -łeś, -łaś, -ł, -ła, -ło, -liśmy, -łyśmy, -liście, -łyście, -li, -ły.
  const PAST = ['łem', 'łam', 'łeś', 'łaś', 'ł', 'ła', 'ło', 'liśmy', 'łyśmy', 'liście', 'łyście', 'li', 'ły'];
  const MASC_PL = [7, 9, 11];
  const MASC_SG = [0, 2, 4];

  // The rule follows the infinitive ending, which a pattern fixes, so patternId does not change the result
  // (it is part of the interface so a pattern-specific rule can be added later).
  function pastPredicted(word, patternId) {
    if (typeof word !== 'string' || !word.endsWith('ć')) return [];
    if (word.endsWith('ąć')) {
      const base = word.slice(0, -2);
      return PAST.map((e, i) => base + (MASC_SG.includes(i) ? 'ą' : 'ę') + e);
    }
    if (word.endsWith('eć')) {
      const base = word.slice(0, -2);
      return PAST.map((e, i) => base + (MASC_PL.includes(i) ? 'e' : 'a') + e);
    }
    const base = word.slice(0, -1);
    return PAST.map((e) => base + e);
  }

  // True only when the 13 past forms are exactly what pastPredicted gives (biegnąć → biegł is false).
  function pastFollowsRule(word, past) {
    const want = pastPredicted(word, null);
    return Array.isArray(past) && want.length === 13 && past.length === 13 && past.every((f, i) => f === want[i]);
  }

  // Whole percent, rounded down; 100 only when every verb fits.
  function pct(fit, n) {
    return fit === n ? 100 : Math.min(99, Math.floor((100 * fit) / n));
  }

  // Per pattern id: n verbs, fit = verbs that follow the present (no exception slot and not 'whole' by tierFor,
  // the same badge Look up shows), presentPct and pastPct.
  function evidence(rows) {
    const acc = new Map();
    for (const r of rows || []) {
      const id = r && r.analysis && r.analysis.patternId;
      if (!id) continue;
      let a = acc.get(id);
      if (!a) acc.set(id, (a = { n: 0, present: 0, past: 0 }));
      a.n++;
      if ((!r.analysis.exceptions || r.analysis.exceptions.length === 0) && tierFor(r.analysis) !== 'whole') a.present++;
      if (pastFollowsRule(r.word, r.past)) a.past++;
    }
    const out = new Map();
    for (const [id, a] of acc) {
      out.set(id, { n: a.n, fit: a.present, presentPct: pct(a.present, a.n), pastPct: pct(a.past, a.n) });
    }
    return out;
  }

  LG.rules = { PATTERNS, GROUPS, GROUP_NOTES, START, LETTER_CHANGES, KNOWN_CHANGES, DRILL, changeLabels, tierFor, pastPredicted, pastFollowsRule, evidence };
})(globalThis.LG = globalThis.LG || {});
