/* BrainSkillz artwork: every picture here is drawn for this app (plain SVG strings, no outside assets). */
(function () {
  const BS = (window.BS = window.BS || {});
  const A = (BS.art = {});
  const svg = (vb, body, w, h, extra) => '<svg viewBox="' + vb + '" width="' + (w || '100%') + '" height="' + (h || w || '100%') + '" ' + (extra || '') + ' aria-hidden="true">' + body + '</svg>';

  // ---- flat white glyphs for buttons (24 x 24) ----
  const G = {
    pad: '<path fill-rule="evenodd" d="M7.2 6h9.6A6.2 6.2 0 0 1 23 12.200v1.300a4.500 4.500 0 0 1-8.100 2.700l-.8-1H9.900l-.8 1A4.500 4.500 0 0 1 1 13.500v-1.300A6.200 6.200 0 0 1 7.200 6Zm-.2 3v2H5v2h2v2h2v-2h2v-2H9V9Zm9.500.400a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800Zm-2.2 3a1.400 1.400 0 1 0 0 2.8 1.400 1.400 0 0 0 0-2.800Z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M6 12 18 5M6 12l12 7" stroke="currentColor" stroke-width="2" fill="none"/>',
    cart: '<circle cx="9" cy="20" r="1.9"/><circle cx="17.5" cy="20" r="1.9"/><path d="M2 3h3.4l.7 2.4H22l-3.2 8.8H8.4l-.7 1.7H19.5v1.9H5.9l-.9-1.5 1.7-3L3.8 4.9H2Z"/>',
    gear: '<path fill-rule="evenodd" d="M10.2 2.5h3.6l.5 2.6 1.5.7 2.3-1.5 2.5 2.5-1.5 2.3.7 1.5 2.7.5v3.6l-2.7.5-.7 1.5 1.5 2.3-2.5 2.5-2.3-1.5-1.5.7-.5 2.7h-3.6l-.5-2.7-1.5-.7-2.3 1.5-2.5-2.5 1.5-2.3-.7-1.5-2.7-.5v-3.6l2.7-.5.7-1.5-1.5-2.3 2.5-2.5 2.3 1.5 1.5-.7ZM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z"/>',
    thumb: '<path d="M2.5 10h3.8v11H2.5ZM7.8 10.2 12.6 3c1.7 0 2.6 1.200 2.2 2.900L14 9.500h6c1.2 0 2 1.1 1.700 2.300l-2 7.7c-.2.900-1 1.500-1.900 1.500h-10Z"/>',
    gridPlus: '<path d="M3 3h8v8H3Zm10 0h8v8h-8ZM3 13h8v8H3Zm13 0h2v3h3v2h-3v3h-2v-3h-3v-2h3Z"/>',
    info: '<path fill-rule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.3 8.5h2.600v7h-2.600Zm0-4h2.600v2.500h-2.600Z"/>',
    left: '<path d="M20 11H8l5.4-5.4L12 4.2 4.2 12l7.8 7.8 1.4-1.4L8 13h12Z"/>',
    right: '<path d="M4 11h12l-5.4-5.4L12 4.2l7.8 7.8-7.8 7.8-1.4-1.4L16 13H4Z"/>',
    replay: '<path d="M5.600 13.200a6.500 6.500 0 0 1 11-6M18.400 10.800a6.500 6.500 0 0 1-11 6" fill="none" stroke="currentColor" stroke-width="2.300"/><path d="M19.300 4.200v6.400h-6.400ZM4.700 19.800v-6.400h6.400Z"/>',
    ribbon: '<path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="m12 2.5 2 1.5 2.5-.1.7 2.4 2.1 1.4-.9 2.3.9 2.3-2.1 1.4-.7 2.4-2.5-.1-2 1.500-2-1.500-2.5.100-.7-2.4-2.1-1.4.9-2.3-.9-2.3 2.1-1.4.7-2.4 2.500.100ZM8.5 16 7 21.500l5-2 5 2-1.5-5.500"/><circle cx="12" cy="10" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    check: '<path d="m4 12.8 1.9-1.9 3.9 3.9 8.3-8.3L20 8.4 9.8 18.6Z"/>',
    x: '<path d="M5.2 3.8 12 10.600l6.800-6.800 1.400 1.400L13.400 12l6.800 6.800-1.400 1.400L12 13.400l-6.800 6.800-1.400-1.400L10.600 12 3.8 5.200Z"/>',
    minus: '<path d="M5 10.8h14v2.4H5Z"/>',
    plus: '<path d="M10.8 5h2.4v5.8H19v2.4h-5.8V19h-2.4v-5.8H5v-2.4h5.800Z"/>',
    sound: '<path d="M4 9v6h4l5 5V4L8 9Zm11.500-.5v7a4.500 4.500 0 0 0 0-7Z"/>',
  };
  A.glyph = (name, size) => '<svg viewBox="0 0 24 24" width="' + (size || 22) + '" height="' + (size || 22) + '" fill="currentColor" aria-hidden="true">' + (G[name] || '') + '</svg>';

  // ---- stars ----
  const STAR = 'M50 8 61.8 34.8 91 37.8 69.2 57.4 75.4 86.2 50 71.4 24.6 86.2 30.8 57.4 9 37.8 38.2 34.8Z';
  A.star = function (on, size) {
    const c = on ? '#FF7043' : '#9E9E9E';
    const face = on ? '' : '<circle cx="40" cy="50" r="3.6" fill="#555"/><circle cx="60" cy="50" r="3.6" fill="#555"/><path d="M40 66q10-8 20 0" fill="none" stroke="#555" stroke-width="3.6" stroke-linecap="round"/>';
    return svg('0 0 100 96', '<path d="' + STAR + '" fill="' + c + '" stroke="' + c + '" stroke-width="12" stroke-linejoin="round"/>' + face, size || '100%', size || '100%');
  };

  // ---- the Brain (our currency): orange line brain with a spark ----
  A.brain = function (size, color) {
    const c = color || '#FF5722';
    return svg('0 0 64 64', '<g fill="none" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M31 15c-3-5-12-5-13 2-7 0-10 8-6 12-5 4-3 13 3 14 0 8 10 11 16 6Z"/><path d="M33 15c3-5 12-5 13 2 7 0 10 8 6 12 5 4 3 13-3 14 0 8-10 11-16 6Z"/>'
      + '<path d="M20 25c4-1 7 1 7 5M16 39c4-3 8-2 10 1M44 25c-4-1-7 1-7 5M48 39c-4-3-8-2-10 1"/><path d="M32 2v6M22 4l3 5M42 4l-3 5"/></g>', size || 40);
  };

  // ---- mascot: Kiko the fox cub as orange line art, juggling two balls ----
  A.mascot = function (size) {
    const o = '#FF5722', k = '#222';
    return svg('0 0 100 100', '<g fill="none" stroke="' + o + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'
      + '<path d="M31 22 27 6l15 9q8-3 16 0l15-9-4 16c5 6 7 11 7 16-6 11-16 16-26 18-10-2-20-7-26-18 0-5 2-10 7-16Z"/>'
      + '<path d="M26 40q12 0 24 12 12-12 24-12"/><path d="M41 57q-5 12-3 24h24q2-12-3-24"/><path d="M38 66 20 54M62 66l18-12"/><path d="M42 81l-4 11h-7M58 81l4 11h7"/>'
      + '<path d="M64 80c14 4 24-4 22-18"/></g>'
      + '<circle cx="39" cy="31" r="3.4" fill="' + k + '"/><circle cx="61" cy="31" r="3.4" fill="' + k + '"/><path d="M45.5 46h9L50 51.500Z" fill="' + k + '"/>'
      + '<circle cx="14" cy="45" r="8" fill="' + k + '"/><circle cx="87" cy="42" r="8" fill="' + k + '"/>', size || 56);
  };

  A.padlock = (size) => svg('0 0 64 72', '<path d="M16 32V22a16 16 0 0 1 32 0v10" fill="none" stroke="#000" stroke-width="8"/><rect x="6" y="31" width="52" height="38" rx="7" fill="#000"/><circle cx="32" cy="46" r="6" fill="#777"/><path d="M29 49h6l2 12H27Z" fill="#777"/>', size || 56, size || 63);

  // ---- black silhouettes for the card pairs ----
  const I = {
    apple: '<path d="M50 30c8-9 34-8 34 18 0 24-16 44-25 42-4-1-5-3-9-3s-5 2-9 3c-9 2-25-18-25-42 0-26 26-27 34-18Z"/><path d="M50 28q-1-13 9-19l4 4q-8 6-8 15Z"/>',
    tooth: '<path d="M24 14c9-6 17 2 26 2s17-8 26-2c14 10 6 34 1 46-4 12-4 28-12 28-8 0-5-27-15-27s-7 27-15 27c-8 0-8-16-12-28-5-12-13-36 1-46Z"/>',
    monitor: '<rect x="8" y="18" width="84" height="52" rx="4"/><path d="M42 70h16l4 12H38Z"/><rect x="28" y="80" width="44" height="6" rx="2"/>',
    star: '<path d="M50 8 61.8 36 92 38.6 69 58.4 76 88 50 72.2 24 88 31 58.4 8 38.6 38.2 36Z"/>',
    dress: '<path d="M38 8h5q7 8 14 0h5l-4 20 4 8q16 30 22 52-34 10-68 0 6-22 22-52l4-8Z"/>',
    bulb: '<path d="M50 8c18 0 31 13 31 29 0 17-15 21-15 35H34c0-14-15-18-15-35C19 21 32 8 50 8Z"/><rect x="36" y="76" width="28" height="7" rx="3"/><rect x="40" y="85" width="20" height="7" rx="3"/>',
    camera: '<path fill-rule="evenodd" d="M34 18h32l7 11h13q6 0 6 6v42q0 6-6 6H14q-6 0-6-6V35q0-6 6-6h13Zm16 20a18 18 0 1 0 0 36 18 18 0 0 0 0-36Z"/><circle cx="50" cy="56" r="9"/>',
    heart: '<path d="M50 88C22 68 8 52 8 35c0-14 10-23 22-23 9 0 16 5 20 13 4-8 11-13 20-13 12 0 22 9 22 23 0 17-14 33-42 53Z"/>',
    pear: '<path d="M52 24c12 0 14 14 17 24 4 8 13 12 13 24 0 14-14 20-32 20S18 86 18 72c0-12 9-16 13-24 3-10 9-24 21-24Z"/><path d="M49 24q-1-12 8-18l4 4q-7 5-6 14Z"/>',
    cherry: '<circle cx="28" cy="72" r="18"/><circle cx="72" cy="72" r="18"/><path d="M30 56Q38 28 60 14q4 24 14 42" fill="none" stroke="#111" stroke-width="6"/><path d="M60 14q18-8 28 6-18 8-28-6Z"/>',
    clock: '<path fill-rule="evenodd" d="M50 8a42 42 0 1 0 0 84 42 42 0 0 0 0-84Zm-5 14h10v25l17 10-5 9-22-13Z"/>',
    battery: '<path d="M40 8h20v8h12q5 0 5 5v66q0 5-5 5H28q-5 0-5-5V21q0-5 5-5h12Z"/><path d="M34 34h32M34 52h32M34 70h32" stroke="#fff" stroke-width="5"/>',
    cross: '<path d="M36 10h28v26h26v28H64v26H36V64H10V36h26Z"/>',
    shirt: '<path d="M32 12h10q8 10 16 0h10l24 16-10 18-10-5v47H28V41l-10 5L8 28Z"/>',
    umbrella: '<path d="M50 10c24 0 42 17 44 40-8-8-18-8-24 0-6-8-14-8-17 0v28q0 12-12 12t-12-11h8q0 4 4 4t4-5V50c-3-8-11-8-17 0-6-8-16-8-24 0C8 27 26 10 50 10Z"/>',
    house: '<path d="M50 10 94 48H82v42H60V64H40v26H18V48H6Z"/>',
  };
  A.ICONS = Object.keys(I);
  A.sil = (name, size) => svg('0 0 100 100', '<g fill="#161616">' + (I[name] || I.star) + '</g>', size || '100%');

  // ---- the same pictures in colour, for the big black discs ----
  const TONE = { heart: '#FFE8E8', bulb: '#E4E4E4', star: '#FDD835' };
  A.token = function (name) {
    if (name === 'apple') return A.fruit('greenApple', '100%');
    if (name === 'cherry') return svg('0 0 100 100', '<path d="M30 60Q38 30 56 16M72 60Q62 40 56 16" fill="none" stroke="#4CAF50" stroke-width="5"/><path d="M56 16q18-12 34 0-18 14-34 0Z" fill="#43A047"/><circle cx="29" cy="72" r="18" fill="#F44336"/><circle cx="71" cy="72" r="18" fill="#E53935"/>', '100%');
    if (name === 'pear') return svg('0 0 100 100', '<path d="M52 24c12 0 14 14 17 24 4 8 13 12 13 24 0 14-14 20-32 20S18 86 18 72c0-12 9-16 13-24 3-10 9-24 21-24Z" fill="#FDD835"/><path d="M49 25q-2-14 8-20" stroke="#6D4C41" stroke-width="4" fill="none"/><path d="M54 12q14-12 28-2-14 12-28 2Z" fill="#4CAF50"/>', '100%');
    const c = TONE[name] || '#FFFFFF';
    return A.sil(name, '100%').replace('fill="#161616"', 'fill="' + c + '"').replace(/stroke="#111"/g, 'stroke="' + c + '"').replace(/stroke="#fff"/g, 'stroke="#555"');
  };

  // ---- aquarium fish ----
  A.fish = function (i, size) {
    const [body, fin, flip] = [['#E8B23A', '#D9602B', 0], ['#6C7A86', '#47535E', 1], ['#3D7FD0', '#F2C23A', 0], ['#E5632E', '#F7A04B', 1]][i % 4];
    return svg('0 0 100 60', '<g' + (flip ? ' transform="translate(100 0) scale(-1 1)"' : '') + '><path d="M70 30 96 10q-6 20 0 40Z" fill="' + fin + '"/><path d="M36 12q16-14 28 2ZM42 46q12 14 22 2Z" fill="' + fin + '"/><path d="M8 30Q30 4 60 14q14 8 16 16-2 8-16 16Q30 56 8 30Z" fill="' + body + '"/><circle cx="25" cy="25" r="5" fill="#fff"/><circle cx="24" cy="25" r="2.6" fill="#111"/><path d="M40 20q8 10 0 20" fill="none" stroke="' + fin + '" stroke-width="3"/></g>', size || 70, (size || 70) * 0.6);
  };
  // ---- donut and gift box (shell game) ----
  A.donut = (size) => svg('0 0 100 100', '<circle cx="50" cy="50" r="30" fill="none" stroke="#C98A48" stroke-width="28"/><circle cx="50" cy="48" r="30" fill="none" stroke="#F06292" stroke-width="20"/><path d="M30 28l5 5M62 20l-3 7M78 46l-7 2M70 72l-5-5M36 76l3-7M20 52h8" stroke="#fff" stroke-width="4" stroke-linecap="round"/>', size || 80);
  A.gift = (size) => svg('0 0 100 100', '<path d="M10 49 50 62v35L10 83Z" fill="#E8584F"/><path d="M90 49 50 62v35l40-14Z" fill="#D5493F"/>'
    + '<path d="M6 39l44 14v11L6 50Z" fill="#EA5F55"/><path d="M94 39 50 53v11l44-14Z" fill="#D94C43"/><path d="M50 25 94 39 50 53 6 39Z" fill="#F2746B"/>'
    + '<path d="M23 33.600 33.500 30.300 77.500 44.300 67 47.600ZM77 33.600 66.500 30.300 22.500 44.300 33 47.600ZM22.500 44.300 33 47.600v43.400L22.500 87.300ZM77.500 44.300 67 47.600v43.400l10.500-3.700Z" fill="#212121"/>'
    + '<path d="M50 35C37 8 15 17 28 29q9 8 22 6Zm0 0c13-27 35-18 22-6q-9 8-22 6Z" fill="none" stroke="#212121" stroke-width="6.500" stroke-linejoin="round"/>', size || 90);
  // ---- wheel: black tyre, 8 holes, one orange spoke ----
  A.wheel = function (color) {
    let holes = '';
    const pt = (deg) => (50 + 35 * Math.cos(deg * Math.PI / 180)).toFixed(1) + ' ' + (50 + 35 * Math.sin(deg * Math.PI / 180)).toFixed(1);
    for (let k = 0; k < 10; k++) holes += '<path d="M50 50 L' + pt(k * 36 + 7) + ' A35 35 0 0 1 ' + pt(k * 36 + 29) + 'Z" fill="' + (k === 0 && !color ? '#FF5722' : '#F2F2F2') + '"/>';
    return svg('0 0 100 100', '<circle cx="50" cy="50" r="48" fill="' + (color || '#1E1E1E') + '"/>' + holes + '<circle cx="50" cy="50" r="13" fill="' + (color || '#1E1E1E') + '"/><circle cx="50" cy="50" r="5" fill="#F2F2F2"/>');
  };
  // ---- fruit (balance game) ----
  const F = {
    apple: '<path d="M50 32c8-9 32-8 32 18 0 22-15 40-23 38-4-1-5-3-9-3s-5 2-9 3c-8 2-23-16-23-38 0-26 24-27 32-18Z" fill="#E53935"/><path d="M50 30q0-14 10-20" stroke="#6D4C41" stroke-width="5" fill="none"/><path d="M54 18q14-12 24-2-12 10-24 2Z" fill="#43A047"/>',
    greenApple: '<path d="M50 32c8-9 32-8 32 18 0 22-15 40-23 38-4-1-5-3-9-3s-5 2-9 3c-8 2-23-16-23-38 0-26 24-27 32-18Z" fill="#8BC34A"/><path d="M50 30q0-14 10-20" stroke="#6D4C41" stroke-width="5" fill="none"/>',
    banana: '<path d="M18 22q6 44 50 52 10 2 18-4-4 22-32 22Q14 90 10 46q0-14 8-24Z" fill="#FDD835"/><path d="M14 16l10 2-4 10-8-4Z" fill="#6D4C41"/>',
    grapes: '<g fill="#7B1FA2"><circle cx="34" cy="38" r="13"/><circle cx="60" cy="36" r="13"/><circle cx="47" cy="52" r="13"/><circle cx="72" cy="52" r="13"/><circle cx="28" cy="60" r="13"/><circle cx="58" cy="70" r="13"/><circle cx="43" cy="82" r="12"/></g><path d="M48 28q-2-16 14-20" stroke="#6D4C41" stroke-width="5" fill="none"/>',
    strawberry: '<path d="M50 28c22-8 38 6 32 24-6 20-22 38-32 40-10-2-26-20-32-40-6-18 10-32 32-24Z" fill="#E53935"/><path d="M30 20l14 8 6-18 6 18 14-8-6 16q-14-6-28 0Z" fill="#43A047"/><g fill="#FFE082"><circle cx="36" cy="46" r="2.600"/><circle cx="54" cy="44" r="2.600"/><circle cx="66" cy="52" r="2.600"/><circle cx="44" cy="62" r="2.600"/><circle cx="58" cy="68" r="2.600"/></g>',
    orange: '<circle cx="50" cy="56" r="34" fill="#FB8C00"/><path d="M50 24q8-16 24-12-8 16-24 12Z" fill="#43A047"/>',
  };
  A.FRUITS = Object.keys(F);
  A.fruit = (name, size) => svg('0 0 100 100', F[name] || F.apple, size || 40);
})();
