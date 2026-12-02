/* BrainSkillz: one custom line-icon set. 24 x 24 grid, 1.75 px stroke, round caps and joins. No emoji anywhere in the UI. */
(function () {
  const BS = (window.BS = window.BS || {});
  const P = {
    home: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6 10v9.2h12V10"/><path d="M10 19.2v-5h4v5"/>',
    map: '<path d="M9 4.5 4 6.6v13l5-2.1 6 2.1 5-2.1v-13L15 6.6Z"/><path d="M9 4.5v13M15 6.6v13"/>',
    versus: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.4 19.5c0-3.3 2.5-5.4 5.6-5.4s5.6 2.1 5.6 5.4"/><circle cx="16.6" cy="9.4" r="2.6"/><path d="M16.6 14.2c2.6 0 4.2 1.7 4.2 4.4"/>',
    me: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
    flame: '<path d="M12 3.2c.9 3.3 5.2 5.3 5.2 9.9a5.2 5.2 0 0 1-10.4 0c0-1.9.9-3.2 2-4.3.3 1.4 1 2.1 1.8 2.3C10.4 8.3 11 5.8 12 3.2Z"/>',
    brain: '<path d="M12 4.7a2.6 2.6 0 0 0-5-.5 2.9 2.9 0 0 0-2.3 4.7 2.9 2.9 0 0 0 .3 4.6 2.9 2.9 0 0 0 2.3 3.9 2.6 2.6 0 0 0 4.7.9"/><path d="M12 4.7a2.6 2.6 0 0 1 5-.5 2.9 2.9 0 0 1 2.3 4.7 2.9 2.9 0 0 1-.3 4.6 2.9 2.9 0 0 1-2.3 3.9 2.6 2.6 0 0 1-4.7.9"/><path d="M12 4.7v14.2M7.2 9.8c1.7 0 3 .8 3.7 2.2M16.6 12.6c-1.4 0-2.6-.6-3.4-1.6M8.2 15.2c.9.2 1.8 0 2.6-.5"/>',
    star: '<path d="m12 3.6 2.6 5.3 5.8.9-4.2 4.1 1 5.8L12 16.9l-5.2 2.8 1-5.8-4.2-4.1 5.8-.9Z"/>',
    starFill: '<path fill="currentColor" d="m12 3.6 2.6 5.3 5.8.9-4.2 4.1 1 5.8L12 16.9l-5.2 2.8 1-5.8-4.2-4.1 5.8-.9Z"/>',
    lock: '<rect x="5" y="10.8" width="14" height="9.2" rx="2.6"/><path d="M8.2 10.8V8a3.8 3.8 0 0 1 7.6 0v2.8"/>',
    timer: '<circle cx="12" cy="13.2" r="7"/><path d="M12 9.4v4l2.6 1.6M9.6 3.2h4.8"/>',
    sliders: '<path d="M4 7.5h9.5M18 7.5h2M4 16.5h2.5M11 16.5h9"/><circle cx="15.7" cy="7.5" r="2.2"/><circle cx="8.7" cy="16.5" r="2.2"/>',
    chevR: '<path d="m9.5 5 7 7-7 7"/>', chevL: '<path d="m14.5 5-7 7 7 7"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12.6 4.5 4.5L19 7.6"/>',
    sound: '<path d="M4 10v4h3.5l4.5 3.8V6.2L7.5 10Z"/><path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.7 7.7 0 0 1 0 10.8"/>',
    soundOff: '<path d="M4 10v4h3.5l4.5 3.8V6.2L7.5 10Z"/><path d="m16 9.6 5 4.8M21 9.6l-5 4.8"/>',
    music: '<path d="M9 17.6V6.2l10-2v11.4"/><circle cx="6.8" cy="17.8" r="2.2"/><circle cx="16.8" cy="15.8" r="2.2"/>',
    vibrate: '<rect x="8" y="4" width="8" height="16" rx="2.4"/><path d="M4.4 9v6M19.6 9v6"/>',
    moon: '<path d="M19.6 14.6A8 8 0 0 1 9.4 4.4a8 8 0 1 0 10.2 10.2Z"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3.4v2M12 18.6v2M3.4 12h2M18.6 12h2M5.9 5.9l1.4 1.4M16.7 16.7l1.4 1.4M18.1 5.9l-1.4 1.4M7.3 16.7l-1.4 1.4"/>',
    auto: '<circle cx="12" cy="12" r="8"/><path fill="currentColor" d="M12 4a8 8 0 0 1 0 16Z"/>',
    bell: '<path d="M6 16.2V11a6 6 0 0 1 12 0v5.2l1.6 2.1H4.4Z"/><path d="M10 21h4"/>',
    key: '<circle cx="8" cy="15.5" r="4"/><path d="m11 12.6 8.4-8.4M16.4 7.2l2.6 2.6"/>',
    info: '<circle cx="12" cy="12" r="8.8"/><path d="M12 11v5.2M12 7.7v.2"/>',
    play: '<path d="M8.2 5.2v13.6L19 12Z"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14"/>',
    retry: '<path d="M4.2 12a7.9 7.9 0 1 0 2.5-5.8"/><path d="M4.2 4.4v4.3h4.3"/>',
    skip: '<path d="M5.4 5.4 14 12l-8.6 6.6Z"/><path d="M18.6 5v14"/>',
    crown: '<path d="M4 18.4h16l.9-10-5 4-3.9-6.2-3.9 6.2-5-4Z"/>',
    bolt: '<path d="M13.2 3 5.4 13.6h6L10.8 21l7.8-10.6h-6Z"/>',
    gift: '<rect x="4" y="10.4" width="16" height="9.6" rx="2"/><path d="M3.2 7.2h17.6v3.2H3.2ZM12 7.2V20"/><path d="M12 7.2C11 4 7.2 3.6 7.2 5.8c0 1.6 2 1.4 4.8 1.4Zm0 0c1-3.2 4.8-3.6 4.8-1.4 0 1.6-2 1.4-4.8 1.4Z"/>',
    calendar: '<rect x="4" y="5.2" width="16" height="14.8" rx="3"/><path d="M4 10.2h16M8.2 3.2v3.8M15.8 3.2v3.8"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5 4.2 16.5"/><path d="m9.6 4.6 2.4 2 2.4-2M9.6 19.4l2.4-2 2.4 2"/>',
    cloud: '<path d="M7.4 18.2a4.2 4.2 0 0 1-.7-8.3 5.6 5.6 0 0 1 10.6-.6 4.5 4.5 0 0 1-.2 8.9Z"/>',
    userPlus: '<circle cx="10" cy="8.2" r="3.5"/><path d="M3.6 20c0-3.5 2.9-5.8 6.4-5.8s6.4 2.3 6.4 5.8"/><path d="M19 8v6M16 11h6"/>',
    logout: '<path d="M10 4.2H6.4a2 2 0 0 0-2 2v11.6a2 2 0 0 0 2 2H10"/><path d="m15 8 4 4-4 4M19 12H9.4"/>',
    eye: '<path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path d="M4.2 4.6 19.8 19.4M9.6 6.2A9 9 0 0 1 12 5.8c5.8 0 9.2 6.2 9.2 6.2a15.5 15.5 0 0 1-2.7 3.4M6.5 8.2A15.4 15.4 0 0 0 2.8 12S6.2 18.2 12 18.2c1.3 0 2.5-.3 3.5-.8"/>',
    trophy: '<path d="M8 4h8v5.2a4 4 0 0 1-8 0Z"/><path d="M8 6H5.2c0 2.8 1.2 4.2 3.2 4.6M16 6h2.8c0 2.8-1.2 4.2-3.2 4.6M12 13.2v4M8.4 20h7.2M9.4 17.2h5.2"/>',
    arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    help: '<circle cx="12" cy="12" r="8.8"/><path d="M9.6 9.6A2.5 2.5 0 0 1 12 8a2.4 2.4 0 0 1 .8 4.7c-.6.3-.8.7-.8 1.4M12 16.6v.1"/>',
    grid: '<rect x="4" y="4" width="6.4" height="6.4" rx="1.6"/><rect x="13.6" y="4" width="6.4" height="6.4" rx="1.6"/><rect x="4" y="13.6" width="6.4" height="6.4" rx="1.6"/><rect x="13.6" y="13.6" width="6.4" height="6.4" rx="1.6"/>',
    flag: '<path d="M6 21V4.2M6 5h11.2l-2.4 3.8 2.4 3.8H6"/>',
    ball: '<circle cx="12" cy="12" r="5"/>',
    scale: '<path d="M12 4v16M7 20h10M5 7.6h14"/><path d="m5 7.6-2.6 5.6a3.2 3.2 0 0 0 5.2 0ZM19 7.6l-2.6 5.6a3.2 3.2 0 0 0 5.2 0Z"/>',
    bulb: '<path d="M9.2 17.2h5.6M10 20h4M8.4 14.6A6 6 0 1 1 15.6 14.6c-.9.7-1.1 1.4-1.1 2.6h-5c0-1.2-.2-1.9-1.1-2.6Z"/>',
  };
  BS.ic = function (name, size, cls) {
    const s = size || 24;
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };
  BS.icNames = Object.keys(P);
})();
