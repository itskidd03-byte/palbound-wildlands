import type { IconShape } from '../types';

/** Original inline SVG icon set. No external icon fonts or images are loaded. */
export function icon(shape: IconShape, c1: string, c2: string, cls = ''): string {
  const S = (inner: string) => `<svg class="ico ${cls}" viewBox="0 0 32 32" aria-hidden="true">${inner}</svg>`;
  const dk = 'rgba(0,0,0,.32)';
  switch (shape) {
    case 'cube':
      return S(`<path d="M16 3 28 9.5v13L16 29 4 22.5v-13Z" fill="${c2}"/><path d="M4 9.5 16 16v13L4 22.5Z" fill="${c1}"/><path d="M28 9.5 16 16v13l12-6.5Z" fill="${dk}"/><path d="M16 3 28 9.5 16 16 4 9.5Z" fill="${c2}" opacity=".95"/><path d="M4 9.5 16 16l12-6.5" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`);
    case 'log':
      return S(`<path d="M5 8h18v17H5z" fill="${c1}"/><path d="M8 8v17M12 8v17M16 8v17" stroke="${dk}" stroke-width="1.4"/><ellipse cx="23" cy="16.5" rx="5.5" ry="8.5" fill="${c2}"/><ellipse cx="23" cy="16.5" rx="3.2" ry="5.2" fill="none" stroke="${dk}" stroke-width="1.2"/><ellipse cx="23" cy="16.5" rx="1.2" ry="2" fill="${dk}"/><path d="M10 4h9v5h-9z" fill="${c2}" opacity=".9"/>`);
    case 'rock':
      return S(`<path d="M5 21 9 9l10-4 8 8-3 12H8Z" fill="${c1}"/><path d="M9 9l7 5-4 11M16 14l9-1-7-8" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1.5"/><circle cx="19" cy="17" r="2.4" fill="${c2}"/><circle cx="11" cy="21" r="1.6" fill="${c2}" opacity=".85"/>`);
    case 'gem':
      return S(`<path d="M8 6h16l5 8-13 15L3 14Z" fill="${c1}"/><path d="M8 6l4 8 4 15 4-15 4-8Z" fill="${c2}" opacity=".85"/><path d="M3 14h26M8 6l8 8 8-8" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/>`);
    case 'ingot':
      return S(`<path d="M7 11h18l4 12H3Z" fill="${c1}"/><path d="M7 11l4-5h10l4 5Z" fill="${c2}"/><path d="M7 11h18l2 5H5Z" fill="#fff" opacity=".25"/>`);
    case 'shard':
      return S(`<path d="M16 2l9 9-5 17-8 2-6-14Z" fill="${c1}"/><path d="M16 2l-3 14 7 12M13 16l-7-3 4-8" fill="none" stroke="${c2}" stroke-width="1.8"/><circle cx="16" cy="16" r="3" fill="${c2}" opacity=".85"/>`);
    case 'sphere':
      return S(`<circle cx="16" cy="16" r="12" fill="${c1}"/><path d="M4 16a12 12 0 0 1 24 0Z" fill="${c2}"/><path d="M4 16h24" stroke="#182338" stroke-width="3"/><circle cx="16" cy="16" r="3.4" fill="#182338"/><circle cx="16" cy="16" r="1.6" fill="${c2}"/><circle cx="11" cy="10" r="3" fill="#fff" opacity=".4"/>`);
    case 'pickaxe':
      return S(`<path d="M7 26 23 9" stroke="${c2}" stroke-width="3.4" stroke-linecap="round"/><path d="M8 11c6-6 13-7 19-2-5 0-9 2-13 6Z" fill="${c1}"/><path d="M8 11c2 5 3 9 2 15-4-3-7-7-8-12Z" fill="${c1}" opacity=".72"/>`);
    case 'axe':
      return S(`<path d="M8 27 22 7" stroke="${c2}" stroke-width="3.4" stroke-linecap="round"/><path d="M17 5c6 0 10 4 10 11-3-4-7-5-12-4Z" fill="${c1}"/><path d="M12 4c5 0 10 2 15 12-5-4-9-4-13-3Z" fill="${c1}" opacity=".7"/>`);
    case 'shovel':
      return S(`<path d="M8 26 20 12" stroke="${c2}" stroke-width="3.4" stroke-linecap="round"/><path d="M17 9c4-5 8-6 11-5 1 3 0 7-5 11Z" fill="${c1}"/><path d="M21 3l8 8" stroke="${c1}" stroke-width="3" stroke-linecap="round"/>`);
    case 'sword':
      return S(`<path d="M27 4 12 19l2 2L29 6Z" fill="${c2}"/><path d="M27 4l3 2-1 2-4-4Z" fill="${c1}"/><path d="M8 17l7 7M10 22l-6 6" stroke="${c1}" stroke-width="3.2" stroke-linecap="round"/><path d="M5 24l3 3-2 2-3-3Z" fill="${c2}"/>`);
    case 'hammer':
      return S(`<path d="M7 27 19 11" stroke="${c2}" stroke-width="3.4" stroke-linecap="round"/><path d="M15 5l11 7-5 7-11-7Z" fill="${c1}"/><path d="M15 5l3-2 10 7-2 4Z" fill="${c1}" opacity=".7"/>`);
    case 'bow':
      return S(`<path d="M8 4c15 4 15 20 0 24" fill="none" stroke="${c1}" stroke-width="3.2" stroke-linecap="round"/><path d="M8 5v22M8 16h20" stroke="${c2}" stroke-width="1.6"/><path d="M28 16l-5-3v6Z" fill="${c2}"/>`);
    case 'crossbow':
      return S(`<path d="M5 10c8 2 16 2 22 6-6 4-14 5-22 6" fill="none" stroke="${c1}" stroke-width="3" stroke-linecap="round"/><path d="M5 12l-2 8M27 13v11" stroke="${c2}" stroke-width="2"/><path d="M9 21h20" stroke="${c2}" stroke-width="3" stroke-linecap="round"/><path d="M29 21l-4-2.5v5Z" fill="${c2}"/>`);
    case 'armor':
      return S(`<path d="M10 4l6 3 6-3 5 5-3 6-1 13H9L8 12 5 6Z" fill="${c1}"/><path d="M16 7v21M10 15h12" stroke="${c2}" stroke-width="2"/><path d="M11 4l5 5 5-5" fill="none" stroke="${dk}" stroke-width="1.5"/>`);
    case 'food':
      return S(`<path d="M5 18a11 11 0 0 1 22 0Z" fill="${c1}"/><path d="M3 19h26v3H3z" fill="${c2}"/><path d="M9 25h14v2H9z" fill="${dk}"/><circle cx="16" cy="11" r="2.5" fill="${c2}"/>`);
    case 'berry':
      return S(`<circle cx="11" cy="19" r="6" fill="${c1}"/><circle cx="20" cy="21" r="6" fill="${c1}"/><circle cx="16" cy="13" r="5.5" fill="${c1}"/><path d="M16 8c0-4 4-6 8-5-1 4-4 6-8 5Z" fill="${c2}"/><circle cx="14" cy="11" r="1.5" fill="#fff" opacity=".5"/><circle cx="9" cy="17" r="1.2" fill="#fff" opacity=".4"/>`);
    case 'meat':
      return S(`<path d="M6 15c2-8 13-11 19-6 5 4 2 12-5 15-5 3-9 1-10-2-3 1-5-2-4-7Z" fill="${c1}"/><path d="M20 20c4-3 5-7 4-10" fill="none" stroke="${c2}" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="22" r="3" fill="${c2}"/>`);
    case 'hide':
      return S(`<path d="M10 4l6 3 6-3 2 7 5 5-5 4-2 8-6-3-6 3-2-8-5-4 5-5Z" fill="${c1}"/><path d="M12 12c2 4 6 5 9 3M13 21c2-2 5-2 7 0" fill="none" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/>`);
    case 'fiber':
      return S(`<path d="M16 28c-1-7-5-11-11-13 7 0 10 2 11 5 1-6 4-11 11-14-3 7-6 11-10 13" fill="none" stroke="${c1}" stroke-width="3" stroke-linecap="round"/><path d="M16 28c0-8 2-15 11-20M16 28c-1-7-4-12-11-17" fill="none" stroke="${c2}" stroke-width="1.8" stroke-linecap="round"/>`);
    case 'herb':
      return S(`<path d="M16 29V10" stroke="${c2}" stroke-width="2.5" stroke-linecap="round"/><path d="M16 18c-7 0-11-4-11-10 6 0 10 4 11 10ZM16 13c6 0 10-4 11-9-6 0-10 3-11 9ZM16 24c-5 0-8-2-9-6 5 0 8 2 9 6Z" fill="${c1}"/>`);
    case 'seed':
      return S(`<path d="M16 27C7 21 5 12 9 5c7 2 11 8 11 14 0 3-1 6-4 8Z" fill="${c1}"/><path d="M15 26c0-8 2-14 8-19" fill="none" stroke="${c2}" stroke-width="2" stroke-linecap="round"/><circle cx="22" cy="22" r="3" fill="${c2}"/>`);
    case 'potion':
      return S(`<path d="M12 4h8v7l5 9v7H7v-7l5-9Z" fill="${c2}" opacity=".7"/><path d="M8 19h16v7H8z" fill="${c1}"/><path d="M11 5h10v3H11z" fill="${c1}"/><circle cx="13" cy="22" r="1.6" fill="#fff" opacity=".5"/>`);
    case 'arrow':
      return S(`<path d="M5 27 25 7" stroke="${c1}" stroke-width="2.6" stroke-linecap="round"/><path d="M25 5l3 3-5 2-1-3Z" fill="${c2}"/><path d="M5 27l-1-5 5 1ZM8 20l-3 1 1 4-3 1" fill="none" stroke="${c2}" stroke-width="2.2" stroke-linecap="round"/>`);
    case 'core':
      return S(`<circle cx="16" cy="16" r="11" fill="${c1}" opacity=".35"/><path d="M16 4l4 8 8 4-8 4-4 8-4-8-8-4 8-4Z" fill="${c1}"/><circle cx="16" cy="16" r="4.5" fill="${c2}"/><circle cx="16" cy="16" r="2" fill="#fff" opacity=".7"/>`);
    case 'crystal':
      return S(`<path d="M16 2l7 10-7 18-7-18Z" fill="${c1}"/><path d="M16 2v28M9 12h14" fill="none" stroke="${c2}" stroke-width="1.8"/><path d="M23 18l4 5-4 6-2-7Z" fill="${c2}"/><path d="M8 20l-3 4 3 4 2-5Z" fill="${c2}" opacity=".8"/>`);
    case 'cloth':
      return S(`<path d="M5 8c7-4 15-4 22 0v16c-7 4-15 4-22 0Z" fill="${c1}"/><path d="M9 8v16M13 6v20M17 6v20M21 8v16" stroke="${c2}" stroke-width="1.4" opacity=".7"/>`);
    case 'egg':
      return S(`<ellipse cx="16" cy="18" rx="9" ry="12" fill="${c1}"/><circle cx="12" cy="15" r="2.2" fill="${c2}"/><circle cx="20" cy="21" r="2.6" fill="${c2}"/><circle cx="18" cy="11" r="1.4" fill="${c2}"/><ellipse cx="12" cy="10" rx="2" ry="3" fill="#fff" opacity=".35"/>`);
    case 'bone':
      return S(`<path d="M7 22 22 7" stroke="${c1}" stroke-width="5" stroke-linecap="round"/><circle cx="6" cy="20" r="3.4" fill="${c1}"/><circle cx="10" cy="27" r="3.4" fill="${c1}"/><circle cx="26" cy="11" r="3.4" fill="${c1}"/><circle cx="22" cy="4" r="3.4" fill="${c1}"/>`);
    case 'furnace':
      return S(`<path d="M5 6h22v23H5Z" fill="${c1}"/><path d="M5 6h22v5H5Z" fill="${c2}" opacity=".7"/><path d="M9 18c0-4 3-7 7-7s7 3 7 7v8H9Z" fill="#181b24"/><path d="M16 15c3 3 4 5 2 8-1-2-2-2-3-1-2 2-1 4 1 5-4 0-6-4-3-8 0 2 1 2 3 3-1-3 0-5 0-7Z" fill="${c2}"/><path d="M8 29h16" stroke="${dk}" stroke-width="2"/>`);
    case 'table':
      return S(`<path d="M4 10h24v5H4Z" fill="${c1}"/><path d="M6 15h4v14H6zM22 15h4v14h-4z" fill="${c2}"/><path d="M9 16h5v6H9zM18 16h5v6h-5z" fill="${dk}"/>`);
    case 'chest':
      return S(`<path d="M4 11h24v9H4Z" fill="${c1}"/><path d="M4 20h24v8H4Z" fill="${c1}" opacity=".8"/><path d="M4 11c0-5 5-7 12-7s12 2 12 7Z" fill="${c2}"/><path d="M15 18h5v6h-5Z" fill="${c2}"/><path d="M18 20v3" stroke="${dk}" stroke-width="2"/>`);
    case 'bed':
      return S(`<path d="M4 13h24v11H4Z" fill="${c1}"/><path d="M8 9h9v6H8z" fill="#fff" opacity=".85"/><path d="M17 12h10v5H17Z" fill="${c2}"/><path d="M4 24h4v7H4zM24 24h4v7h-4z" fill="${dk}"/>`);
    case 'farm':
      return S(`<path d="M3 23 16 17l13 6-13 7Z" fill="${c1}"/><path d="M5 22l10 6M9 19l10 7M14 17l11 7" stroke="${dk}" stroke-width="1.4"/><path d="M10 19v-7c0-4 4-5 4-9M17 18V9c0-4 4-4 4-8M22 20v-6c0-3 3-4 3-7" fill="none" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/><path d="M12 12c4-3 7 0 7 0M19 11c3-2 6 0 6 0" stroke="${c2}" stroke-width="2" fill="none"/>`);
    case 'gear':
      return S(`<path d="M13 3h6l1 4 3 1 4-2 3 5-3 3v3l3 3-3 5-4-2-3 1-1 4h-6l-1-4-3-1-4 2-3-5 3-3v-3l-3-3 3-5 4 2 3-1Z" fill="${c1}"/><circle cx="16" cy="17" r="5" fill="#141c2b"/><circle cx="16" cy="17" r="2.4" fill="${c2}"/>`);
    case 'flame':
      return S(`<path d="M16 2c2 6 9 9 9 18 0 6-4 10-9 10s-9-4-9-10c0-5 3-7 4-11 2 3 2 5 5 2 1-4 0-6 0-9Z" fill="${c1}"/><path d="M16 15c1 4 5 5 5 9 0 3-2 5-5 5s-5-2-5-5c0-3 3-5 5-9Z" fill="${c2}"/>`);
    case 'tower':
      return S(`<path d="M7 29 10 9h12l3 20Z" fill="${c1}"/><path d="M8 9h16V4H8z" fill="${c2}"/><path d="M12 4V1h3v3M17 4V1h3v3" fill="${c2}"/><path d="M13 19h6v6h-6z" fill="#172033"/><path d="M16 29V19" stroke="${dk}" stroke-width="2"/>`);
    case 'trap':
      return S(`<path d="M3 25h26v3H3Z" fill="${c1}"/><path d="M5 25 9 11l4 14 3-17 4 17 3-14 4 14Z" fill="${c2}"/><path d="M8 25v4M24 25v4" stroke="${c1}" stroke-width="2"/>`);
    case 'incubator':
      return S(`<path d="M4 21a12 12 0 0 1 24 0v6H4Z" fill="${c1}" opacity=".65"/><path d="M7 21c0-5 4-8 9-8s9 3 9 8" fill="none" stroke="${c2}" stroke-width="2.2"/><ellipse cx="16" cy="21" rx="6" ry="7" fill="${c2}"/><path d="M3 27h26v3H3Z" fill="${dk}"/><circle cx="12" cy="13" r="1.6" fill="#fff" opacity=".6"/>`);
    case 'bolt':
      return S(`<path d="M19 2 7 18h7l-3 12 14-17h-8Z" fill="${c2}"/><path d="M19 2 12 12h8Z" fill="${c1}"/>`);
    case 'drop':
      return S(`<path d="M16 2c5 7 10 11 10 18a10 10 0 0 1-20 0c0-7 5-11 10-18Z" fill="${c1}"/><path d="M11 19c0-3 2-6 5-9" fill="none" stroke="${c2}" stroke-width="2.4" stroke-linecap="round"/><circle cx="13" cy="23" r="2.2" fill="${c2}" opacity=".7"/>`);
    case 'star':
      return S(`<path d="M16 2l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z" fill="${c2}"/>`);
    case 'ring':
      return S(`<circle cx="16" cy="19" r="9" fill="none" stroke="${c1}" stroke-width="4.5"/><path d="M16 3l5 5-5 5-5-5Z" fill="${c2}"/><path d="M11 8h10" stroke="#fff" stroke-width="1.2" opacity=".7"/><circle cx="12" cy="17" r="1.6" fill="#fff" opacity=".55"/>`);
    case 'necklace':
      return S(`<path d="M6 5c1 12 5 17 10 17s9-5 10-17" fill="none" stroke="${c1}" stroke-width="3" stroke-linecap="round"/><path d="M16 20l5 5-5 6-5-6Z" fill="${c2}"/><path d="M16 22v7" stroke="#fff" stroke-width="1.1" opacity=".6"/><circle cx="10" cy="9" r="1.4" fill="${c1}"/><circle cx="22" cy="9" r="1.4" fill="${c1}"/>`);
    case 'bracelet':
      return S(`<ellipse cx="16" cy="16" rx="11" ry="7" fill="none" stroke="${c1}" stroke-width="4"/><circle cx="16" cy="9" r="4.2" fill="${c2}"/><circle cx="16" cy="9" r="1.6" fill="#fff" opacity=".7"/><circle cx="7" cy="19" r="1.5" fill="${c2}"/><circle cx="25" cy="19" r="1.5" fill="${c2}"/>`);
    case 'earring':
      return S(`<path d="M11 4c0 5 1 8 2 11M21 4c0 5-1 8-2 11" fill="none" stroke="${c1}" stroke-width="2.6" stroke-linecap="round"/><path d="M13 15l-4 8 5 6 5-6-4-8Z" fill="${c2}"/><path d="M13 15l3 14" stroke="#fff" stroke-width="1.1" opacity=".6"/><circle cx="13" cy="14" r="2.4" fill="${c1}"/><circle cx="19" cy="14" r="2.4" fill="${c1}"/>`);
    case 'crown':
      return S(`<path d="M4 11l5 6 7-11 7 11 5-6-3 15H7Z" fill="${c1}"/><path d="M7 20h18" stroke="${c2}" stroke-width="3"/><circle cx="16" cy="12" r="2.6" fill="${c2}"/><circle cx="8" cy="22" r="1.8" fill="${c2}"/><circle cx="16" cy="23" r="1.8" fill="${c2}"/><circle cx="24" cy="22" r="1.8" fill="${c2}"/>`);
    case 'machine':
    default:
      return S(`<rect x="4" y="8" width="24" height="19" rx="3" fill="${c1}"/><rect x="8" y="3" width="8" height="8" rx="2" fill="${c2}"/><circle cx="11" cy="19" r="3.2" fill="${c2}"/><path d="M17 16h7v2.5h-7zM17 21h7v2.5h-7z" fill="${dk}"/><path d="M20 8V3h5v5" fill="none" stroke="${c2}" stroke-width="2"/>`);
  }
}

export function palIcon(c1: string, c2: string, glyph = '✦'): string {
  return `<span class="pal-orb" style="--c1:${c1};--c2:${c2}"><i>${glyph}</i></span>`;
}
