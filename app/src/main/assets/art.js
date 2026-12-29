/* Lightweight, local SVG interface. */
const Art = (() => {
  const paths = {
    modes:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
    mini:'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM3 9h18M3 15h18M12 3v18',
    sprint:'M14 2 4 14h7l-1 8 10-13h-7Z',
    lotus:'M12 20C6 19 2 15 2 9c5 0 10 5 10 11Zm0 0c6-1 10-5 10-11-5 0-10 5-10 11ZM8 11q0-4 4-9 4 5 4 9',
    bookmark:'M6 3h12v18l-6-4-6 4Z',
    send:'m3 11 18-8-8 18-2-8-8-2Zm8 2L21 3',
    more:'M4 12h.1M12 12h.1M20 12h.1M5 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0Zm8 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0Zm8 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
    redo:'m16 4 5 5-5 5M21 9H9a5.5 5.5 0 0 0 0 11h9',
    snow:'M12 2v20M3.5 7l17 10M3.5 17l17-10M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4M17 18l-1-4 4-1M4 13l4 1-1 4M17 6l-1 4 4 1',
    key:'M13 8a5 5 0 1 1 3 5l-3 3h-3v3H7v2H3v-4L13 8ZM17 7h.5',
    lock:'M6 11V8a6 6 0 0 1 12 0v3M4 11h16v10H4Zm8 4v2',
    plus:'M12 4v16M4 12h16',
    home:'M3 10.1 12 3l9 7.1V20a1 1 0 0 1-1 1h-5.3v-6a1.4 1.4 0 0 0-1.4-1.4h-2.6A1.4 1.4 0 0 0 9.3 15v6H4a1 1 0 0 1-1-1Z',
    levels:'M4.6 3H9a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4.6A1.6 1.6 0 0 1 4.6 3ZM15 3h4.4A1.6 1.6 0 0 1 21 4.6V9a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4.6A1.6 1.6 0 0 1 3 19.4V15a1 1 0 0 1 1-1ZM15 14h5a1 1 0 0 1 1 1v4.4a1.6 1.6 0 0 1-1.6 1.6H15a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Z',
    awards:'M6 3h12v5c0 4-2 7-6 7s-6-3-6-7V3Zm0 2H2v1c0 3 1 5 5 6m11-7h4v1c0 3-1 5-5 6m-5 3v3m-4.5 3h9M9 21c1.8-1 3-2.3 3-3.5 0 1.2 1.2 2.5 3 3.5',
    stats:'M4 20V10a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v10m2 0V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v16m2 0v-6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6M2 21h20',
    cog:'M10 3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1l.5 1.6 2 .9 1.5-.8a1 1 0 0 1 1.3.2l1.2 1.6a1 1 0 0 1 0 1.2l-1 1.6.5 1.8 1.7 1a1 1 0 0 1 .3 1.1l-.5 2a1 1 0 0 1-1 .7l-2 .2-1.2 1.6.2 1.7a1 1 0 0 1-.6 1.1l-2 .9a1 1 0 0 1-1.1-.2L12 20l-1.8 1.2a1 1 0 0 1-1.1.2l-2-.9a1 1 0 0 1-.6-1.1l.2-1.7-1.2-1.6-2-.2a1 1 0 0 1-1-.7l-.5-2a1 1 0 0 1 .3-1.1l1.7-1 .5-1.8-1-1.6a1 1 0 0 1 0-1.2l1.2-1.6A1 1 0 0 1 6 4.7l1.5.8 2-.9Zm5.5 9a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
    play:'M6 4.6a1.6 1.6 0 0 1 2.4-1.4l12 7.4a1.6 1.6 0 0 1 0 2.8l-12 7.4A1.6 1.6 0 0 1 6 19.4Z',
    next:'m9 5 7 7-7 7',back:'m14.5 5-7 7 7 7',arrow:'M3 12h17m-7-7 7 7-7 7',
    close:'m6 6 12 12M6 18 18 6',check:'m4 12 5 5L20 6',down:'m6 9 6 6 6-6',
    heart:'M12 21S2 15 2 8.5a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 15 12 21 12 21Z',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6.5V12l3.5 2',
    pause:'M7.5 5h2v14h-2zm7 0h2v14h-2z',
    undo:'m8 4-5 5 5 5M3 9h12a5.5 5.5 0 0 1 0 11H9',
    erase:'m4 10 7.5 7.5M14 20h7M7 20l-4.5-4.5a2 2 0 0 1 0-2.8l10-10a2 2 0 0 1 2.8 0l6 6a2 2 0 0 1 0 2.8L12.8 20Z',
    notes:'m15 4 5 5M3 21l5.5-1.5L21 7a2 2 0 0 0 0-2.8L19.8 3a2 2 0 0 0-2.8 0L4.5 15.5Zm9 0h9M4.5 15.5l4 4',
    hint:'M9 18c0-4-4-4.2-4-9a7 7 0 0 1 14 0c0 4.8-4 5-4 9ZM10 21h4M9 9a3 3 0 0 1 3-3',
    flame:'M12 22c5 0 8-3.7 8-8.5 0-3.6-1.8-6.5-4-8 .2 3.1-1.5 4-1.5 4C15 5.5 12 2.6 9 1c1.4 5.6-5 7-5 13 0 4.4 3.4 8 8 8Z',
    star:'m12 2.2 3.05 6.3 6.95 1-5 4.9 1.18 6.9L12 18l-6.18 3.3L7 14.4l-5-4.9 6.95-1z',
    retry:'M3 11a9 9 0 1 1 2.6 7.4M3 4v7h7',
    calendar:'M3 8V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM7 2v4m10-4v4M3 9h18m-13 6 2.5 2.5L16 12',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM2 12h2m16 0h2M12 2v2m0 16v2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon:'M20.8 14.6A9.2 9.2 0 0 1 9.4 3.2 9.2 9.2 0 1 0 20.8 14.6Z',
    help:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM9.1 9a3 3 0 1 1 4.7 2.2c-1.2.9-1.8 1.2-1.8 2.6m0 3h.01',
    sound:'M3 9h4l5-4v14l-5-4H3ZM16 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13.5 0a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
    leaf:'M4 18C-1 7 13 6 19 2c5 14-4 21-13 17M2 22l13-12',
    mountain:'m2 20 7-14 3 5 3.5-8L22 20ZM6 12l3 2 3-3 3 2 3-3',
    flower:'M12 8C7-1 1 7 7.5 10 0 9 1 18 8.7 15c-5.1 7.9 6.6 9.1 5.7.6C21 22 25 11 16.7 11 25 4 13-1 12 8Zm2 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    shield:'M12 2 3.5 5.5V12c0 5 4.5 8.5 8.5 10 4-1.5 8.5-5 8.5-10V5.5ZM8 12l3 3 5-6',
    gem:'M2 9 6.5 3h11L22 9 12 21Zm0 0h20M12 21 8 9l4-6 4 6-4 12',
    crown:'M4 17 2 6l6 5 4-8 4 8 6-5-2 11ZM5 21h14',
    bars:'M4 20v-3m5 3v-7m5 7V9m5 11V4'
  };
  function icon(id, size=22, fill=false) {
    return `<svg aria-hidden="true" class="icon ${id}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="${fill?1.1:1.75}" stroke-linecap="round" stroke-linejoin="round"><path fill-rule="evenodd" d="${paths[id]}"/></svg>`;
  }
  const crane=`<svg class="crane" viewBox="0 0 100 80" aria-hidden="true">
    <circle cx="52" cy="40" r="32" fill="#efb870" opacity=".25"/>
    <path d="M2 33 19 18 36 42 23 48 17 27Z" fill="#d95038"/>
    <path d="m19 18 23 22 11 23-22-9z" fill="#f58859"/>
    <path d="M29 52 16 26 19 18z" fill="#a4382b"/>
    <path d="m34 44-1-38 25 37 37-18-32 31-20 9Z" fill="#da533a"/>
    <path d="M35 44 33 6l13 42Z" fill="#ffb982"/>
    <path d="m30 47 49-41-17 49-18 10Z" fill="#f67a50"/>
    <path d="m44 65 35-59-17 49Z" fill="#b53f32"/>
    <path d="m30 47 49-41-38 46Z" fill="#ffc394"/>
    <path d="m62 55 33-30-28 15Z" fill="#ea6844"/>
    <path d="M26 70h38m-27 4h16m10-9h13" stroke="#dd9c65" opacity=".7" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  const seal=`<svg viewBox="0 0 27 31" class="seal" aria-hidden="true"><rect width="27" height="31" rx="5" fill="#d34e35"/><g stroke="#fff1d2" fill="none" stroke-width="1.25"><rect x="4" y="6" width="19" height="19" rx="1.7"/><path d="M10.3 6v19m6.4-19v19M4 12.3h19M4 18.7h19"/></g><path fill="#fff1d2" d="M4 7h6v5H4zm13 6h6v5h-6zm-6 6h5v6h-5z"/></svg>`;
  function waves() {
    return `<svg class="waves" width="215" height="140" aria-hidden="true"><defs><pattern id="seigaiha" width="54" height="28" patternUnits="userSpaceOnUse">${[[0,14],[54,14],[27,28]].map(([x,y])=>[6,11,16,21,26].map(r=>`<path d="M${x-r} ${y}a${r} ${r} 0 0 1 ${2*r} 0" stroke="currentColor" fill="none" stroke-width="1.2"/>`).join('')).join('')}</pattern></defs><rect width="100%" height="100%" fill="url(#seigaiha)"/></svg>`;
  }
  return {icon,crane,seal,waves};
})();
