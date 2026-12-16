/* Original Theory Quest menu illustrations; M27 uses articulated rhythm poses. */
(function (host) {
  'use strict';
  var ink = '#352446', pink = '#F477A6', cyan = '#50CEC8', gold = '#FFD15B', paper = '#FFF9E7';
  function group(cls, x, y, art) { return '<g class="tq-icon-part ' + cls + '" style="transform-origin:' + x + 'px ' + y + 'px">' + art + '</g>'; }
  function eye(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 1.65) + '" fill="' + ink + '" stroke="none"/>'; }
  function smile(x, y) { return '<path d="M' + (x - 3.2) + ' ' + y + 'q3.2 3.6 6.4 0" fill="none" stroke-width="1.8"/>'; }
  function face(x, y, sing) { return eye(x - 4, y) + eye(x + 4, y) + (sing ? group('choir-mouth', x, y + 6, '<ellipse cx="' + x + '" cy="' + (y + 6) + '" rx="2.7" ry="3.5" fill="' + ink + '" stroke="none"/>') : smile(x, y + 5)); }
  function sparkle(x, y, s, fill) { return '<path d="M' + x + ' ' + (y-s) + 'l' + (s*.28) + ' ' + (s*.72) + ' ' + (s*.72) + ' ' + (s*.28) + '-' + (s*.72) + ' ' + (s*.28) + '-' + (s*.28) + ' ' + (s*.72) + '-' + (s*.28) + '-' + (s*.72) + '-' + (s*.72) + '-' + (s*.28) + ' ' + (s*.72) + '-' + (s*.28) + 'Z" fill="' + (fill || gold) + '" stroke="none"/>'; }
  function marcher(x, y, color, leg, cls) {
    return group('marcher ' + cls, x, y + 18, '<path d="M' + (x+9) + ' ' + y + 'V' + (y-30) + 'q10 0 12 9q-8-4-12-2" fill="' + color + '"/>' +
      '<path d="M' + (x-9) + ' ' + (y+1) + 'l-6-4m' + (leg?4:1) + ' ' + (leg?21:22) + 'l9-7m11-1 6 7" fill="none"/>' +
      '<ellipse cx="' + x + '" cy="' + y + '" rx="11" ry="10" fill="' + color + '"/>' +
      '<path d="M' + (x-8) + ' ' + (y+5) + 'q8 7 16 0q-3 7-8 7q-5 0-8-7" fill="' + ink + '" opacity=".12" stroke="none"/>' + face(x, y-1, false));
  }
  var drawings = [
    '<g fill="' + ink + '" opacity=".1" stroke="none"><ellipse cx="20" cy="86" rx="13" ry="3"/><ellipse cx="46" cy="76" rx="13" ry="3"/><ellipse cx="72" cy="65" rx="13" ry="3"/></g>' +
      marcher(19,66,pink,false,'marcher-a') + marcher(45,54,cyan,true,'marcher-b') + marcher(70,42,gold,false,'marcher-c') +
      group('rhythm-spark',14,25,sparkle(14,25,6,gold)) + '<path d="M83 22l5-4M87 29h5" fill="none" stroke="#DDA247" stroke-width="2.5"/>',
    '<path d="M10 76Q36 94 84 67" fill="none" stroke="#BEB0CE" stroke-width="3" stroke-dasharray="2 7"/>' +
      '<g stroke-width="2.3"><ellipse cx="13" cy="75" rx="7" ry="4" fill="' + gold + '"/><ellipse cx="30" cy="80" rx="7" ry="4" fill="' + paper + '"/><ellipse cx="48" cy="80" rx="7" ry="4" fill="' + cyan + '"/><ellipse cx="66" cy="76" rx="7" ry="4" fill="' + paper + '"/><ellipse cx="83" cy="68" rx="7" ry="4" fill="' + pink + '"/></g>' +
      group('courier courier-a',30,59,
        group('courier-wing wing-left',29,40,'<path d="M29 34Q9 23 8 37q8 12 20 8" fill="' + paper + '"/>') +
        '<path d="M40 39V11q10 2 12 10q-7-3-12-2" fill="' + pink + '"/><ellipse cx="30" cy="40" rx="13" ry="12" fill="' + pink + '"/>' + face(30,38,false) + '<path d="m22 54-4 5m20-4 4 5" fill="none" stroke-width="2.5"/>') +
      group('courier courier-b',65,73,
        group('courier-wing wing-right',65,54,'<path d="M65 48q19-16 22-2q-4 12-17 12" fill="' + paper + '"/>') +
        '<path d="M76 53V26q9 1 11 9q-6-2-11-2" fill="' + cyan + '"/><ellipse cx="65" cy="54" rx="13" ry="12" fill="' + cyan + '"/>' + face(65,52,false) + '<path d="m56 68-4 5m21-8 5 4" fill="none" stroke-width="2.5"/>') +
      group('rhythm-spark',61,13,sparkle(61,13,6,gold)),
    '<path d="M12 82h72l-6 8H18Z" fill="#B6A2DB"/><path d="M21 75v8m9-8v8m14-7v7m9-7v7m13-8v8m9-8v8" fill="none"/>' +
      group('singer singer-a',24,75,'<path d="M12 62Q10 43 24 43q14 0 14 19v13H13Z" fill="' + pink + '"/><path d="M16 71h18" stroke="' + ink + '" opacity=".13" stroke-width="7"/>' + face(24,55,true) + '<path d="m12 61-7-6" fill="none"/>') +
      group('singer singer-b',48,77,'<path d="M35 57V37q0-14 13-14t13 14v40H35Z" fill="' + gold + '"/><path d="M39 72h18" stroke="' + ink + '" opacity=".13" stroke-width="7"/>' + face(48,40,true)) +
      group('singer singer-c',73,75,'<path d="M59 62q0-19 14-19t12 19l-1 13H59Z" fill="' + cyan + '"/><path d="M63 71h17" stroke="' + ink + '" opacity=".13" stroke-width="7"/>' + face(73,55,true) + '<path d="m85 61 6-6" fill="none"/>') +
      group('choir-notes',48,24,'<path d="M20 28v-9l7-2v9M69 29v-9l7-2v9" fill="none" stroke-width="2.5"/><ellipse cx="17" cy="29" rx="4" ry="3" fill="' + cyan + '"/><ellipse cx="66" cy="30" rx="4" ry="3" fill="' + pink + '"/>') + group('rhythm-spark',48,11,sparkle(48,11,6,gold)),
    '<path d="M41 17h13v66H41Z" fill="' + gold + '"/><path d="M42 26h7m-7 11h5m-5 11h7m-7 11h5m-5 11h7" fill="none" stroke-width="2"/>' +
      '<path d="M8 86h27M61 48h27" fill="none" stroke="#9A86BA" stroke-width="4"/>' +
      group('jumper jumper-low',21,81,'<path d="M14 75l-4 6m17-6 5 5" fill="none"/><circle cx="21" cy="64" r="13" fill="' + pink + '"/>' + face(21,61,false) + '<path d="M10 60 5 55m28 6 6-6" fill="none" stroke-width="2.5"/>') +
      group('jumper jumper-high',75,46,'<path d="M69 40l-4 6m16-7 6 5" fill="none"/><circle cx="75" cy="27" r="13" fill="' + cyan + '"/>' + face(75,24,false) + '<path d="m62 26-6-3m32 2 4-5" fill="none" stroke-width="2.5"/>') +
      '<path d="M21 43q2-15 13-21m-7 1 7-1-1 7" fill="none" stroke="#AB6DB3" stroke-width="2.5"/>',
    '<path d="M7 71h24V54h24V37h25v48H7Z" fill="' + paper + '"/><path d="M31 54v31M55 37v48M8 79h71" fill="none" stroke-width="2.5"/>' +
      '<path d="M20 72h7v10h-7zM44 55h7v18h-7zM68 38h7v18h-7z" fill="' + ink + '" stroke="none"/>' +
      group('step-star',61,49,'<path d="m61 9 7 13 15 2-11 10 2 15-13-7-13 7 2-15-11-10 15-2Z" fill="' + gold + '"/><path d="m48 44 13-7 13 7-1 5-12-7-13 7Z" fill="#E6A44A" stroke="none"/>' + face(61,28,false)) +
      '<path d="m17 49 7-8m0 10 7-8" fill="none" stroke="#A894C6" stroke-width="2.8"/>' + group('rhythm-spark',87,18,sparkle(87,18,5,pink)),
    '<path d="M10 57h76l5 26H5Z" fill="#B5A2D8"/><path d="M7 76h82l2 7H5Z" fill="#8972B5" stroke="none"/>' +
      '<path d="M30 57q1-13 18-13t19 13" fill="' + cyan + '"/>' +
      group('dj-head',48,45,'<circle cx="48" cy="29" r="17" fill="' + gold + '"/><path d="M27 32v-7a21 21 0 0 1 42 0v7" fill="none" stroke-width="4"/><rect x="24" y="24" width="8" height="16" rx="4" fill="' + pink + '"/><rect x="64" y="24" width="8" height="16" rx="4" fill="' + pink + '"/>' + eye(42,28,1.9) + '<path d="m52 27 5 2-5 2" fill="none" stroke-width="2"/>' + smile(48,36)) +
      group('dj-arm arm-left',34,49,'<path d="M34 49 22 62" fill="none" stroke-width="4"/>') +
      group('dj-arm arm-right',62,49,'<path d="M62 49 74 62" fill="none" stroke-width="4"/>') +
      '<ellipse cx="26" cy="67" rx="14" ry="9" fill="' + pink + '"/><ellipse cx="70" cy="67" rx="14" ry="9" fill="' + cyan + '"/>' +
      group('disc-label disc-left',26,67,'<ellipse cx="26" cy="67" rx="5" ry="3.2" fill="' + paper + '" stroke-width="2"/><path d="m32 65 5-2" fill="none" stroke-width="2"/>') +
      group('disc-label disc-right',70,67,'<ellipse cx="70" cy="67" rx="5" ry="3.2" fill="' + paper + '" stroke-width="2"/><path d="m76 65 5-2" fill="none" stroke-width="2"/>') +
      '<path d="M48 62v12m-4-6h8" fill="none" stroke-width="2.5"/>' + group('rhythm-spark',11,20,sparkle(11,20,6,gold)) + sparkle(86,39,5,pink)
  ];
  host.TQMenuIcons = {
    markup: function (index) {
      if (index !== Math.floor(index) || index < 0 || index >= drawings.length) throw new RangeError('Unknown Theory Quest menu icon: ' + index);
      return '<svg class="quest-icon quest-icon-' + (index + 1) + '" viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><g fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + drawings[index] + '</g></svg>';
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
