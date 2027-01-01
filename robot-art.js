'use strict';
// Bộ vẽ robot: một mô tả gọn (spec) thành một hình SVG có các bộ phận cử động được.
// Dùng chung cho nhân vật trên màn hình, thư viện robot và kiểm thử. Chỉ nhận giá trị trong danh sách nên spec từ AI không chèn được mã.
(root => {
  const OPTIONS = {
    head: { round: 'Tròn', square: 'Vuông bo góc', capsule: 'Viên thuốc', dome: 'Mái vòm' },
    ears: { none: 'Không có', antenna: 'Ăng-ten', headphones: 'Tai nghe', cat: 'Tai mèo', bunny: 'Tai thỏ', bear: 'Tai gấu', fins: 'Vây', horns: 'Sừng rồng' },
    eyes: { oval: 'Tròn sáng', smile: 'Cười', visor: 'Kính dải', star: 'Ngôi sao', heart: 'Trái tim', sharp: 'Sắc lạnh' },
    hat: { none: 'Không có', grad: 'Mũ cử nhân', crown: 'Vương miện', nonla: 'Nón lá', chef: 'Mũ đầu bếp', cap: 'Mũ lưỡi trai', helmet: 'Mũ phi hành gia', topknot: 'Búi tóc tiên', flower: 'Hoa cài', santa: 'Mũ Noel', horn: 'Sừng kỳ lân' },
    outfit: { none: 'Vỏ trơn', suit: 'Vest cà vạt', scarf: 'Khăn quàng', bow: 'Nơ', armor: 'Áo giáp', robe: 'Áo choàng dài', coat: 'Áo blouse', hoodie: 'Áo hoodie', aodai: 'Áo dài' },
    back: { none: 'Không có', wings: 'Cánh', cape: 'Áo choàng vai', pack: 'Ba lô tên lửa', halo: 'Vòng sáng' },
    item: { none: 'Không có', tablet: 'Máy tính bảng', book: 'Sách', sword: 'Kiếm ánh sáng', wand: 'Gậy phép', coffee: 'Ly cà phê', wrench: 'Cờ lê', flag: 'Cờ đỏ sao vàng', heart: 'Trái tim', brush: 'Cọ vẽ' },
    legs: { feet: 'Hai chân', hover: 'Bay lơ lửng', wheel: 'Bánh xe' },
  };
  const COLORS = ['main', 'accent', 'glow'];
  const BASE = { head: 'round', ears: 'antenna', eyes: 'oval', hat: 'none', outfit: 'none', back: 'none', item: 'none', legs: 'feet', glasses: false, main: '#eef5ff', accent: '#3f8cff', glow: '#5ce1ff' };
  const HEX = /^#[0-9a-f]{6}$/i;
  function cleanSpec(v) {
    const out = { ...BASE };
    for (const k of Object.keys(OPTIONS)) if (typeof v?.[k] === 'string' && Object.hasOwn(OPTIONS[k], v[k])) out[k] = v[k];
    for (const k of COLORS) if (typeof v?.[k] === 'string' && HEX.test(v[k])) out[k] = v[k].toLowerCase();
    out.glasses = v?.glasses === true;
    return out;
  }
  const PRESETS = [
    ['nova', 'Nova', 'Trợ lý trắng sáng, thân thiện', {}],
    ['secretary', 'Lam Anh', 'Thư ký vest xanh, luôn có lịch trong tay', { head: 'capsule', ears: 'headphones', eyes: 'smile', outfit: 'suit', item: 'tablet', glasses: true, main: '#f4f7fc', accent: '#27407a', glow: '#7cc7ff' }],
    ['mochi', 'Mochi', 'Mèo hồng, thích được khen', { ears: 'cat', eyes: 'oval', outfit: 'bow', item: 'heart', main: '#ffe3ec', accent: '#ff6f9f', glow: '#ffb3d1' }],
    ['immortal', 'Tiên Nhân', 'Tu tiên đạp mây, kiếm không rời tay', { head: 'dome', ears: 'none', eyes: 'sharp', hat: 'topknot', outfit: 'robe', back: 'halo', item: 'sword', legs: 'hover', main: '#f3fbf8', accent: '#2f8f83', glow: '#8dffe0' }],
    ['pegasus', 'Pegasus', 'Kỳ mã có cánh, màu trời đêm', { ears: 'fins', hat: 'horn', back: 'wings', outfit: 'none', legs: 'hover', main: '#e9e6ff', accent: '#7a5cff', glow: '#ffd86b' }],
    ['lua', 'Lúa', 'Nón lá, áo dài, chất Việt', { ears: 'none', eyes: 'smile', hat: 'nonla', outfit: 'aodai', item: 'flag', main: '#fff1dc', accent: '#d8343f', glow: '#ffe08a' }],
    ['titan', 'Titan', 'Giáp đen vàng, canh việc quan trọng', { head: 'square', ears: 'horns', eyes: 'visor', outfit: 'armor', back: 'cape', main: '#3a4358', accent: '#e0a526', glow: '#ffc94d' }],
    ['astro', 'Astro', 'Phi hành gia bay quanh màn hình', { head: 'round', ears: 'none', eyes: 'oval', hat: 'helmet', back: 'pack', legs: 'hover', main: '#f2f5fa', accent: '#ff7a3d', glow: '#68e0ff' }],
    ['doctor', 'Bác sĩ An', 'Áo blouse, nhắc bạn nghỉ ngơi', { head: 'capsule', ears: 'headphones', eyes: 'smile', outfit: 'coat', item: 'heart', main: '#e6f7f4', accent: '#1fa890', glow: '#7dffdf' }],
    ['tho', 'Thỏ Mơ', 'Tai thỏ tím, nhẹ nhàng buổi tối', { ears: 'bunny', eyes: 'star', outfit: 'scarf', item: 'wand', main: '#efe6ff', accent: '#9a6bff', glow: '#ffe27a' }],
    ['tho-may', 'Cờ Lê', 'Thợ máy cam, thích sửa mọi thứ', { head: 'square', ears: 'antenna', eyes: 'oval', hat: 'cap', item: 'wrench', legs: 'wheel', main: '#ffb347', accent: '#34445e', glow: '#9df3ff' }],
    ['neon', 'Neon', 'Hoodie đen, đèn neon, cà phê khuya', { head: 'capsule', ears: 'headphones', eyes: 'visor', outfit: 'hoodie', item: 'coffee', main: '#262c3d', accent: '#ff3fa4', glow: '#3df5ff' }],
  ].map(([id, name, note, spec]) => ({ id, name, note, spec: cleanSpec(spec) }));

  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  const light = (c, t) => mix(c, '#ffffff', t), dark = (c, t) => mix(c, '#0a1230', t);
  const lum = h => { const [r, g, b] = rgb(h); return (r * 299 + g * 587 + b * 114) / 255000; };
  let serial = 0;

  function robotSVG(input) {
    const s = cleanSpec(input), id = 'r' + (++serial), u = n => `url(#${id}${n})`;
    const M = s.main, A = s.accent, G = s.glow, edge = lum(M) < .35 ? light(M, .28) : dark(M, .42), edgeA = lum(A) < .3 ? light(A, .25) : dark(A, .35);
    const grad = (n, a, b, c) => `<linearGradient id="${id}${n}" x1=".25" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
    const defs = `<defs>${grad('m', light(M, .65), M, dark(M, .24))}${grad('a', light(A, .35), A, dark(A, .28))}${grad('w', '#ffffff', '#f3f6fb', '#c9d4e6')}${grad('d', '#2a3a5c', '#121c33', '#070d1c')}${grad('y', '#fff0b0', '#ffc940', '#c98a12')}`
      + `<radialGradient id="${id}g"><stop offset="0" stop-color="${G}" stop-opacity=".95"/><stop offset=".45" stop-color="${G}" stop-opacity=".35"/><stop offset="1" stop-color="${G}" stop-opacity="0"/></radialGradient>`
      + `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="${G}"/><stop offset="1" stop-color="${G}" stop-opacity="0"/></linearGradient>`
      + `<linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
    const m = `fill="${u('m')}" stroke="${edge}" stroke-width="1.6"`, a = `fill="${u('a')}" stroke="${edgeA}" stroke-width="1.6"`, w = `fill="${u('w')}" stroke="#9fb0c9" stroke-width="1.4"`, y = `fill="${u('y')}" stroke="#a87410" stroke-width="1.4"`;
    const mirror = part => part + `<g transform="matrix(-1 0 0 1 200 0)">${part}</g>`;
    const star = (x, yy, r, f) => `<path d="${[...Array(10)].map((_, i) => { const q = i % 2 ? r * .45 : r, t = -Math.PI / 2 + i * Math.PI / 5; return (i ? 'L' : 'M') + (x + q * Math.cos(t)).toFixed(1) + ' ' + (yy + q * Math.sin(t)).toFixed(1); }).join('')}Z" ${f}/>`;
    const heart = (x, yy, k, f) => `<path transform="translate(${x} ${yy}) scale(${k})" d="M0 9C-14 0-10-10-4-10-1-10 0-7 0-6 0-7 1-10 4-10 10-10 14 0 0 9Z" ${f}/>`;

    const back = {
      none: '',
      wings: `<g class="wing">${mirror(`<path d="M76 128C52 92 20 84 8 96c2 12 9 18 18 20-8 2-11 5-11 8 6 8 15 10 23 9-5 3-6 6-5 9 14 6 32 2 43-6Z" ${w}/><path d="M70 126C52 106 34 98 20 99M68 132C52 122 40 120 28 122" fill="none" stroke="${G}" stroke-width="2" stroke-linecap="round" opacity=".8"/>`)}</g>`,
      cape: `<path class="cape" d="M74 116C52 140 46 166 44 184c20-7 34 5 56 0 22 5 36-7 56 0-2-18-8-44-30-68Z" ${a}/><path d="M66 136c-6 16-9 28-10 42M134 136c6 16 9 28 10 42" fill="none" stroke="${dark(A, .4)}" stroke-width="2" opacity=".5"/>`,
      pack: `<rect x="56" y="112" width="88" height="46" rx="14" ${a}/><path class="jet" d="M62 158h14l-7 24ZM124 158h14l-7 24Z" fill="${u('f')}"/><rect x="61" y="150" width="16" height="10" rx="3" fill="#5a6a86"/><rect x="123" y="150" width="16" height="10" rx="3" fill="#5a6a86"/>`,
      halo: `<g class="halo"><circle cx="100" cy="72" r="66" fill="${u('g')}" opacity=".45"/><circle cx="100" cy="72" r="62" fill="none" stroke="${G}" stroke-width="2.5" opacity=".85"/><circle cx="100" cy="72" r="55" fill="none" stroke="${G}" stroke-width="1" stroke-dasharray="3 7" opacity=".8"/></g>`,
    }[s.back];
    const long = ['robe', 'aodai'].includes(s.outfit), cloud = long && s.legs === 'hover';
    const legs = {
      feet: `<g>${mirror(`<rect x="80" y="156" width="15" height="24" rx="6" ${m}/><path d="M74 186c0-9 6-12 13-12s11 4 11 12c0 2-1 3-3 3H77c-2 0-3-1-3-3Z" ${a}/>`)}</g>`,
      hover: long ? `<g class="cloud"><path d="M58 186c-9 0-10-11-1-12 1-9 14-11 18-4 5-8 19-8 23 0 6-8 20-6 22 2 10-5 21 2 17 9 5 4 1 8-4 8H58Z" fill="#fff" fill-opacity=".92" stroke="${light(G, .3)}" stroke-width="1.5"/></g>` : `<path class="jet" d="M86 162h28l-14 32Z" fill="${u('f')}"/><ellipse cx="100" cy="163" rx="17" ry="5.5" fill="#33425f" stroke="${edge}"/>`,
      wheel: `<rect x="92" y="156" width="16" height="16" rx="4" ${m}/><circle cx="100" cy="176" r="14" fill="#27324a" stroke="#0f1728" stroke-width="2"/><circle cx="100" cy="176" r="6.5" ${a}/>`,
    }[s.legs];
    const body = `<path d="M70 132c0-16 12-23 30-23s30 7 30 23v12c0 14-11 20-30 20s-30-6-30-20Z" ${m}/>`;
    const core = `<circle cx="100" cy="137" r="14" fill="${u('g')}"/><circle class="core" cx="100" cy="137" r="7" fill="${light(G, .35)}" stroke="${edge}" stroke-width="1.6"/>`;
    const outfit = {
      none: `<path d="M71 146c7 7 51 7 58 0v3c-2 11-13 15-29 15s-27-4-29-15Z" ${a}/>${core}`,
      suit: `<path d="M70 132c0-16 12-23 30-23s30 7 30 23v12c0 14-11 20-30 20s-30-6-30-20Z" ${a}/><path d="M85 111l15 32 15-32c-8-3-22-3-30 0Z" fill="#fff"/><path d="M85 110l-9 8 9 5-3 5 18 22V143ZM115 110l9 8-9 5 3 5-18 22V143Z" fill="${dark(A, .25)}"/><path d="M96 113h8l-2 7 4 15-6 8-6-8 4-15Z" fill="${G}" stroke="${dark(G, .4)}" stroke-width="1"/><path d="M113 138h10" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,
      scarf: `${core.replaceAll('137', '147')}<path d="M70 113c16 12 44 12 60 0 5 5 4 12 0 15-16 9-44 9-60 0-4-3-5-10 0-15Z" ${a}/><path class="cape" d="M112 126l16-3 6 30-14 3Z" ${a}/><path d="M118 148l14-3" stroke="${light(A, .5)}" stroke-width="3"/>`,
      bow: `${core.replaceAll('137', '148')}<path d="M100 121C86 108 76 112 78 121s11 13 22 0ZM100 121c14-13 24-9 22 0s-11 13-22 0Z" ${a}/><circle cx="100" cy="121" r="5" ${a}/>`,
      armor: `<path d="M70 126l30-11 30 11-3 23-27 15-27-15Z" ${a}/><path d="M78 130l22-8 22 8-2 15-20 11-20-11Z" fill="${u('d')}" stroke="${edgeA}"/>${core}<path d="M60 114q13-9 24 1l-5 15q-14 2-22-4ZM140 114q-13-9-24 1l5 15q14 2 22-4Z" ${a}/>`,
      robe: `<path d="M74 114c-8 20-15 42-19 62 28 9 62 9 90 0-4-20-11-42-19-62-14-7-38-7-52 0Z" ${w}/><path d="M80 111l20 30 20-30 8 5-24 38v27h-8v-27L72 116Z" ${a}/><path d="M66 146c22 8 46 8 68 0l2 9c-22 8-50 8-72 0Z" ${a}/><path d="M104 152l9 20-7 2-7-20Z" fill="${G}"/>`,
      coat: `<path d="M70 130c0-15 12-21 30-21s30 6 30 21l3 38c-9 3-19 4-29 4v-30h-8v30c-10 0-20-1-29-4Z" ${w}/><path d="M86 110l14 28 14-28Z" ${a}/><path d="M86 110l-8 8 22 26 22-26-8-8-14 28Z" ${w}/><path d="M116 149h12M122 143v12" stroke="#ff5d6c" stroke-width="3.4" stroke-linecap="round"/><path d="M84 112c-5 18 2 26 7 30" fill="none" stroke="#50627f" stroke-width="2.4"/><circle cx="92" cy="145" r="4.5" fill="#c9d4e6" stroke="#50627f" stroke-width="2"/>`,
      hoodie: `<path d="M69 130c0-15 12-22 31-22s31 7 31 22v16c0 13-12 19-31 19s-31-6-31-19Z" ${m}/><path d="M74 113c12 15 40 15 52 0 6 4 6 11 2 14-16 12-40 12-56 0-4-3-4-10 2-14Z" ${a}/><path d="M92 126v15M108 126v15" stroke="${light(G, .5)}" stroke-width="2.4" stroke-linecap="round"/><path d="M82 160l4-13h28l4 13" fill="none" stroke="${G}" stroke-width="2"/>`,
      aodai: `<path d="M75 113c-4 18-2 32-8 62 11 6 22 8 31 8v-24h4v24c9 0 20-2 31-8-6-30-4-44-8-62-14-6-36-6-50 0Z" ${a}/><path d="M88 108h24v9c-8 4-16 4-24 0Z" fill="${light(A, .18)}" stroke="${edgeA}"/><path d="M104 118c10 6 18 8 23 20" fill="none" stroke="${G}" stroke-width="2"/>${star(87, 138, 5, `fill="${G}"`)}${star(113, 156, 4, `fill="${G}"`)}${star(83, 162, 4, `fill="${G}"`)}`,
    }[s.outfit];
    const sleeve = ['suit', 'armor', 'aodai'].includes(s.outfit) ? a : ['robe', 'coat'].includes(s.outfit) ? w : m;
    const arm = (cls, extra) => `<g class="${cls}"><path d="M73 121c-10 0-18 9-19 24 0 5 11 6 12 1 1-7 4-12 10-14Z" ${sleeve}/>${extra || ''}<circle cx="59" cy="150" r="7.5" ${m}/></g>`;
    const held = {
      none: '', heart: `<g>${heart(52, 140, 1.5, `fill="#ff5b7f" stroke="#c42a52"`)}</g>`,
      tablet: `<g transform="rotate(-10 48 142)"><rect x="32" y="122" width="31" height="40" rx="5" fill="${u('d')}" stroke="#8fa4c2" stroke-width="2"/><path d="M38 131h19M38 138h13M38 145h16" stroke="${G}" stroke-width="2.6" stroke-linecap="round"/></g>`,
      book: `<g transform="rotate(-8 48 142)"><path d="M28 128c8-4 15-3 20 1 5-4 12-5 20-1v26c-8-4-15-3-20 1-5-4-12-5-20-1Z" ${a}/><path d="M32 130c6-2 11-1 16 2 5-3 10-4 16-2v20c-6-2-11-1-16 2-5-3-10-4-16-2Z" fill="#fff"/><path d="M48 132v20" stroke="#b9c6da"/></g>`,
      sword: `<g transform="rotate(-16 56 148)"><path d="M56 62l5 9v70H51V71Z" fill="${light(G, .5)}" stroke="${G}" stroke-width="2"/><path d="M56 68v70" stroke="#fff" stroke-width="2"/><rect x="43" y="140" width="26" height="5" rx="2.5" ${y}/><rect x="53" y="145" width="6" height="17" rx="2" ${a}/></g>`,
      wand: `<g transform="rotate(-18 56 148)"><rect x="54" y="104" width="4.6" height="58" rx="2.3" ${a}/><circle cx="56" cy="98" r="18" fill="${u('g')}"/>${star(56, 98, 11, y)}</g>`,
      coffee: `<path d="M40 130h25l-3 27H43Z" ${w}/><path d="M39 128h27v5H39Z" fill="#6b4630"/><path d="M41.500 139h22l-1 9h-20Z" ${a}/><path class="steam" d="M48 123c-4-5 4-7 0-13M57 123c-4-5 4-7 0-13" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`,
      wrench: `<g transform="rotate(-20 56 148)" fill="#c6d2e4" stroke="#64748f" stroke-width="1.6"><path d="M52 160v-38c-8-4-9-15-2-20v12h11v-12c7 5 6 16-2 20v38c0 4-7 4-7 0Z"/></g>`,
      flag: `<g><rect x="52" y="88" width="3.600" height="76" rx="1.800" fill="#c9a36a" stroke="#7a5a2c"/><path class="flag" d="M52 90H18c3 8 3 16 0 24h34Z" fill="#da251d" stroke="#9c1710"/>${star(35, 102, 7.5, 'fill="#ffdf3a"')}</g>`,
      brush: `<g transform="rotate(-18 56 148)"><rect x="53.500" y="116" width="5" height="48" rx="2.5" fill="#c9a36a" stroke="#7a5a2c"/><rect x="52" y="108" width="8" height="10" fill="#c6d2e4" stroke="#64748f"/><path d="M52 108c-3-9 4-13 4-20 3 7 7 12 4 20Z" ${a}/></g>`,
    }[s.item];

    const box = { round: [52, 36, 96, 74, 35], square: [52, 38, 96, 70, 18], capsule: [44, 42, 112, 65, 32], dome: null }[s.head];
    const shell = box ? `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" rx="${box[4]}" ${m}/>` : `<path d="M52 84C52 50 72 34 100 34s48 16 48 50v10c0 10-6 15-15 15H67c-9 0-15-5-15-15Z" ${m}/>`;
    const L = s.head === 'capsule' ? 44 : 52, top = { round: 36, square: 38, capsule: 42, dome: 34 }[s.head];
    const ears = {
      none: '', antenna: s.hat !== 'none' ? '' : `<path d="M100 ${top + 2}V20" stroke="${edge}" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="16" r="14" fill="${u('g')}"/><circle class="core" cx="100" cy="16" r="6.5" fill="${light(G, .25)}" stroke="${dark(G, .35)}" stroke-width="1.4"/>`,
      headphones: `<path d="M${L + 2} 74C${L + 4} ${top - 22} ${196 - L} ${top - 22} ${198 - L} 74" fill="none" stroke="${A}" stroke-width="6"/>${mirror(`<rect x="${L - 10}" y="58" width="17" height="32" rx="8" ${a}/><rect x="${L - 5}" y="66" width="4" height="16" rx="2" fill="${G}"/>`)}`,
      cat: mirror(`<path d="M${L + 6} 62l-3-34c0-4 3-5 6-3l29 17Z" ${m}/><path d="M${L + 11} 50l-1-16 15 9Z" fill="${A}" opacity=".85"/>`),
      bunny: mirror(`<g transform="rotate(-9 78 46)"><path d="M67 48C60 20 66 2 75 2s15 20 11 46Z" ${m}/><path d="M72 42c-4-18-1-31 3-31s7 14 5 31Z" fill="${A}" opacity=".7"/></g>`),
      bear: mirror(`<circle cx="${L + 12}" cy="44" r="15" ${m}/><circle cx="${L + 12}" cy="44" r="8" fill="${A}" opacity=".8"/>`),
      fins: mirror(`<path d="M${L + 4} 60l-20-15c-3-1-5 1-4 4l6 32 18 8Z" ${a}/><path d="M${L - 10} 56l4 22" stroke="${G}" stroke-width="2.4" stroke-linecap="round"/>`),
      horns: mirror(`<path d="M${L + 20} 46C${L + 2} 40 ${L - 4} 24 ${L + 2} 8c6 15 18 20 34 28Z" ${a}/>`),
    }[s.ears];
    const sx = s.head === 'capsule' ? 54 : 61, sw = 200 - 2 * sx, sy = s.head === 'capsule' ? 53 : 52, sh = s.head === 'capsule' ? 43 : 45;
    const screen = `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="${s.head === 'square' ? 11 : 21}" fill="${u('d')}" stroke="${dark(M, .5)}" stroke-width="2"/><path d="M${sx + 9} ${sy + 15}c2-7 7-10 15-10h20c-12 2-24 8-31 18-3 2-5-2-4-8Z" fill="#fff" opacity=".13"/>`;
    const ex = s.head === 'capsule' ? 26 : 20, eye = draw => draw(100 - ex) + draw(100 + ex), on = `fill="${light(G, .2)}"`, line = `fill="none" stroke="${light(G, .2)}" stroke-width="5" stroke-linecap="round"`;
    const eyes = {
      oval: eye(x => `<ellipse cx="${x}" cy="72" rx="7" ry="9.500" ${on}/><circle cx="${x + 2.4}" cy="68" r="2.4" fill="#fff"/>`),
      smile: eye(x => `<path d="M${x - 8} 76q8-13 16 0" ${line}/>`),
      visor: `<rect x="${sx + 8}" y="66" width="${sw - 16}" height="11" rx="5.500" ${on}/><rect class="scan" x="${sx + 12}" y="68.500" width="16" height="6" rx="3" fill="#fff" opacity=".9"/>`,
      star: eye(x => star(x, 73, 10.5, on)), heart: eye(x => heart(x, 74, .95, on)),
      sharp: eye(x => `<path d="M${x - 9} ${x < 100 ? 67 : 73}L${x + 9} ${x < 100 ? 73 : 67}V76q-9 6-18 0Z" ${on}/>`),
    }[s.eyes];
    const mouth = s.eyes === 'visor' ? '' : `<path class="mouth" d="M93 86q7 6 14 0" fill="none" stroke="${light(G, .2)}" stroke-width="2.8" stroke-linecap="round"/>`;
    const cheeks = ['visor', 'sharp'].includes(s.eyes) ? '' : eye(x => `<ellipse cx="${x + (x < 100 ? -8 : 8)}" cy="87" rx="5" ry="2.800" fill="#ff7fa6" opacity=".55"/>`);
    const glow = `<g opacity=".5">${eye(x => `<circle cx="${x}" cy="73" r="17" fill="${u('g')}"/>`)}</g>`;
    const glasses = s.glasses ? `${eye(x => `<rect x="${x - 15}" y="60" width="30" height="25" rx="10" fill="#fff" fill-opacity=".08" stroke="#f4f8ff" stroke-width="2.600"/>`)}<path d="M${115 - ex} 71q${ex - 15}-5 ${2 * ex - 30} 0" fill="none" stroke="#f4f8ff" stroke-width="2.600"/>` : '';
    const t = top;
    const hat = {
      none: '', grad: `<path d="M72 ${t + 9}v-14h56v14c-16 7-40 7-56 0Z" fill="#26334f" stroke="#0d1526"/><path d="M100 ${t - 22}l50 15-50 16-50-16Z" fill="#33456b" stroke="#0d1526" stroke-width="1.6"/><path d="M100 ${t - 7}l36 6v17" fill="none" stroke="#ffc940" stroke-width="2.6"/><circle cx="136" cy="${t + 19}" r="4" fill="#ffc940"/>`,
      crown: `<path d="M70 ${t + 9}l-5-29 18 13 17-21 17 21 18-13-5 29c-18 6-42 6-60 0Z" ${y}/><circle cx="100" cy="${t - 1}" r="4.500" fill="${A}"/><circle cx="82" cy="${t + 2}" r="3" fill="${G}"/><circle cx="118" cy="${t + 2}" r="3" fill="${G}"/>`,
      nonla: `<path d="M100 ${t - 30}c5 0 52 36 62 46-20 10-104 10-124 0 10-10 57-46 62-46Z" fill="#f3dfae" stroke="#a9874a" stroke-width="1.800"/><path d="M84 ${t - 17}c10 4 22 4 32 0M68 ${t - 4}c20 7 44 7 64 0M52 ${t + 8}c30 8 66 8 96 0" fill="none" stroke="#c9a662" stroke-width="1.600"/>`,
      chef: `<path d="M74 ${t + 9}v-14c-14-3-13-24 3-23 5-13 39-13 46 0 16-1 17 20 3 23v14c-16 6-36 6-52 0Z" ${w}/><path d="M88 ${t - 12}v13M100 ${t - 14}v15M112 ${t - 12}v13" stroke="#b9c6da" stroke-width="2"/>`,
      cap: `<path d="M62 ${t + 14}c0-22 15-32 38-32s38 10 38 32c-20-7-56-7-76 0Z" ${a}/><path d="M62 ${t + 13}c-12-3-24 1-28 6 14 5 34 2 52-5Z" fill="${dark(A, .2)}" stroke="${edgeA}"/><circle cx="100" cy="${t - 18}" r="3.500" fill="${G}"/>`,
      helmet: `<ellipse cx="100" cy="72" rx="64" ry="52" fill="#bfe9ff" fill-opacity=".16" stroke="#fff" stroke-width="5"/><ellipse cx="100" cy="72" rx="64" ry="52" fill="none" stroke="${A}" stroke-width="1.600"/><path d="M52 52c8-15 20-22 34-25" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"/><path d="M72 116h56v8H72Z" ${a}/>`,
      topknot: `<path d="M54 72c-3-30 18-46 46-46s49 16 46 46c-8-16-24-24-46-24s-38 8-46 24Z" fill="#29344f" stroke="#111a2e" stroke-width="1.600"/><circle cx="100" cy="17" r="13" fill="#29344f" stroke="#111a2e" stroke-width="1.600"/><path d="M76 20l48-7" stroke="#ffc940" stroke-width="4" stroke-linecap="round"/><path d="M90 28h20v6H90Z" ${y}/>`,
      flower: `<g transform="translate(${L + 20} ${t + 8})">${[0, 72, 144, 216, 288].map(r => `<ellipse cx="0" cy="-9" rx="6.500" ry="8.500" transform="rotate(${r})" ${a}/>`).join('')}<circle r="5" ${y}/></g>`,
      santa: `<path d="M64 ${t + 8}c4-28 26-42 52-34 14 4 22 16 24 28l-16-8c4 6 6 9 6 14Z" fill="#e0343f" stroke="#99141f" stroke-width="1.600"/><rect x="58" y="${t + 2}" width="84" height="13" rx="6.500" ${w}/><circle cx="141" cy="${t + 4}" r="8" ${w}/>`,
      horn: `<path d="M91 ${t + 5}L100 ${t - 32}l9 37c-6 3-12 3-18 0Z" ${y}/><path d="M93 ${t - 3}l13-5M95.500 ${t - 13}l8-4" stroke="#a87410" stroke-width="1.800"/>`,
    }[s.hat];
    const gloss = `<path d="M${L + 11} ${t + 24}c3-11 11-17 23-18l20 0c-15 3-26 8-34 19-5 6-10 5-9-1Z" fill="${u('s')}"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">${defs}<ellipse class="shadow" cx="100" cy="192" rx="${s.legs === 'hover' ? 26 : 38}" ry="4.500" fill="#050a18" opacity=".32"/>`
      + `<g class="figure">${back}${cloud ? '' : legs}<g transform="matrix(-1 0 0 1 200 0)">${arm('arm wave')}</g>${body}${outfit}${cloud ? legs : ''}${arm('arm hold', held)}`
      + `<g class="head">${ears}${shell}${gloss}${screen}${glow}<g class="eyes">${eyes}</g>${mouth}${cheeks}${glasses}${hat}</g></g></svg>`;
  }

  // ---------- Từ mô tả tiếng Việt sang robot, ngay trên máy ----------
  // Giữ dấu để phân biệt cầm/cam, tim/tím, thợ/thỏ; chỉ bỏ dấu khi người dùng gõ không dấu.
  const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const clean = t => String(t || '').normalize('NFC').toLowerCase().replace(/o([àáạảã])(?!\p{L})/gu, (_, v) => ({ à: 'òa', á: 'óa', ạ: 'ọa', ả: 'ỏa', ã: 'õa' })[v]).replace(/uỷ(?!\p{L})/gu, 'ủy').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const PALETTE = { 'trắng': '#f4f7fc', 'đen': '#262c3d', 'xám': '#8a97ad', 'bạc': '#cfd8e6', 'đỏ': '#e0343f', 'hồng': '#ff8fb5', 'hồng phấn': '#ffd3e2', 'cam': '#ff8a3d', 'vàng': '#ffc940', 'vàng kim': '#e0a526', 'xanh lá': '#3fbf6f', 'xanh lá cây': '#3fbf6f', 'xanh lục': '#3fbf6f', 'xanh ngọc': '#22b8a8', 'xanh dương': '#3f8cff', 'xanh biển': '#2f7be0', 'xanh trời': '#6cc4ff', 'xanh da trời': '#6cc4ff', 'xanh lam': '#3f8cff', 'xanh navy': '#27407a', 'xanh đậm': '#27407a', 'xanh': '#3f8cff', 'tím': '#8a5cff', 'nâu': '#8a5a3c', 'kem': '#fff1dc' };
  // [từ khóa, thay đổi]; dòng đứng trước được ưu tiên khi hai dòng cùng đổi một bộ phận.
  const WORDS = [
    ['thợ máy|thợ|kỹ sư|cơ khí|sửa chữa', { hat: 'cap', item: 'wrench' }], ['mèo', { ears: 'cat' }], ['thỏ', { ears: 'bunny' }], ['gấu|gấu trúc|panda', { ears: 'bear' }],
    ['rồng|sừng', { ears: 'horns' }], ['tai nghe|gamer|chơi game|dj|âm nhạc|ca sĩ', { ears: 'headphones' }], ['ăng ten|anten', { ears: 'antenna' }], ['vây cá|cá mập', { ears: 'fins' }],
    ['kỳ lân|kì lân|unicorn', { hat: 'horn' }], ['cử nhân|giáo viên|giáo sư|thầy giáo|cô giáo|sinh viên|học sinh', { hat: 'grad', item: 'book', glasses: true }], ['vương miện|vua|hoàng hậu|nữ hoàng|công chúa|hoàng tử', { hat: 'crown', back: 'cape' }],
    ['nón lá|nông dân|việt nam|miền tây', { hat: 'nonla' }], ['đầu bếp|nấu ăn|bếp', { hat: 'chef' }], ['mũ lưỡi trai|nón kết|thể thao|cầu thủ', { hat: 'cap' }], ['phi hành gia|vũ trụ|không gian', { hat: 'helmet', back: 'pack', legs: 'hover', ears: 'none' }],
    ['tiên nhân|tu tiên|tiên hiệp|đạo sĩ|thần tiên', { head: 'dome', ears: 'none', hat: 'topknot', outfit: 'robe', back: 'halo', item: 'sword', legs: 'hover', eyes: 'sharp' }], ['hoa|nữ tính|dịu dàng', { hat: 'flower' }], ['noel|giáng sinh', { hat: 'santa', outfit: 'scarf', main: '#f4f7fc', accent: '#e0343f' }],
    ['vest|thư ký|văn phòng|công sở|giám đốc|doanh nhân|luật sư|lịch sự', { outfit: 'suit', item: 'tablet' }], ['khăn quàng|khăn choàng|mùa đông', { outfit: 'scarf' }], ['nơ|dễ thương|đáng yêu|cute', { outfit: 'bow' }],
    ['áo giáp|giáp|chiến binh|chiến sĩ|hiệp sĩ|siêu nhân', { outfit: 'armor', head: 'square', eyes: 'visor' }], ['bác sĩ|y tá|bệnh viện|blouse', { outfit: 'coat', item: 'heart' }], ['hoodie|hacker|lập trình|lập trình viên|ngầu|cá tính|cyberpunk', { outfit: 'hoodie', eyes: 'visor' }], ['áo dài', { outfit: 'aodai' }], ['áo choàng dài|phù thủy|pháp sư', { outfit: 'robe', item: 'wand' }],
    ['cánh|thiên thần|pegasus', { back: 'wings' }], ['áo choàng|anh hùng|siêu anh hùng', { back: 'cape' }], ['tên lửa|phản lực', { back: 'pack', legs: 'hover' }], ['hào quang|vòng sáng|phát sáng', { back: 'halo' }],
    ['máy tính bảng|lịch làm việc|ghi chép', { item: 'tablet' }], ['sách', { item: 'book' }], ['kiếm', { item: 'sword' }], ['gậy phép|phép thuật|đũa phép', { item: 'wand' }], ['cà phê|cafe|coffee', { item: 'coffee' }], ['cờ lê|dụng cụ', { item: 'wrench' }], ['lá cờ|cờ đỏ|cờ tổ quốc', { item: 'flag' }], ['mắt tim|mắt trái tim', { eyes: 'heart' }], ['trái tim|tình yêu', { item: 'heart' }], ['họa sĩ|cọ vẽ|vẽ tranh|nghệ sĩ', { item: 'brush' }],
    ['mắt sao|ngôi sao|lấp lánh', { eyes: 'star' }], ['mắt cười|vui vẻ|tươi cười|hay cười|cười|thân thiện', { eyes: 'smile' }], ['lạnh lùng|nghiêm|nghiêm túc|sắc lạnh|dữ dằn|mạnh mẽ', { eyes: 'sharp' }],
    ['đeo kính|mắt kính|kính cận|cận thị|kính', { glasses: true }], ['đầu vuông|vuông', { head: 'square' }], ['đầu tròn|tròn|mập|mũm mĩm', { head: 'round' }], ['bay|lơ lửng', { legs: 'hover' }], ['bánh xe', { legs: 'wheel' }],
  ].map(([words, change]) => [words.split('|').sort((a, b) => b.length - a.length), change]);
  const NOT = 'không|đừng|bỏ', NOT_WHAT = ['đeo kính|kính', 'cánh', 'mũ', 'nón', 'kiếm', 'ăng ten', 'áo choàng', 'hoa', 'nơ', 'cười'];
  // Không dấu thì "cam", "tim", "do" quá mơ hồ với "cầm", "trái tim", "do" nên không đoán là màu.
  const VAGUE = new Set(['cam', 'tim', 'do', 'hoa', 'no', 'tho', 'vua', 'canh', 'bay', 'kiem', 'sach']);
  /** Trả { spec, matched }: matched là số đặc điểm nhận ra, 0 nghĩa là chưa hiểu mô tả. */
  function describe(text) {
    let t = clean(text), matched = 0; const spec = {}, bare = plain(t) === t, key = w => (bare ? plain(w) : w);
    const at = w => (bare && VAGUE.has(key(w)) ? -1 : ` ${t} `.indexOf(` ${key(w)} `));
    const cut = w => { t = ` ${t} `.split(` ${key(w)} `).join(` ${'_'.repeat(key(w).length)} `).slice(1, -1); };
    for (const no of NOT.split('|')) for (const what of NOT_WHAT.join('|').split('|')) for (const verb of ['', 'có ', 'cầm ', 'đội ', 'mặc ', 'đeo ']) if (at(`${no} ${verb}${what}`) >= 0) cut(`${no} ${verb}${what}`);
    for (const [words, change] of WORDS) { let hit = false; for (const w of words) if (at(w) >= 0) { cut(w); hit = true; } if (hit) { matched++; for (const [k, v] of Object.entries(change)) if (!(k in spec)) spec[k] = v; } }
    if (spec.glasses && spec.eyes === 'visor') spec.eyes = 'oval'; // kính dải sau cặp kính nhìn rối
    const colors = [];
    for (const k of Object.keys(PALETTE).sort((a, b) => b.length - a.length)) { const i = at(k); if (i >= 0) { colors.push([i, PALETTE[k]]); cut(k); } }
    colors.sort((a, b) => a[0] - b[0]);
    if (colors.length) {
      matched += colors.length; spec.main = colors[0][1];
      spec.accent = colors[1]?.[1] || (lum(spec.main) > .8 ? BASE.accent : dark(spec.main, .45));
      spec.glow = colors[2]?.[1] || BASE.glow;
    }
    return { spec: cleanSpec(spec), matched };
  }
  function randomSpec(rand = Math.random) {
    const pick = list => list[Math.floor(rand() * list.length)], spec = {};
    for (const k of Object.keys(OPTIONS)) spec[k] = pick(Object.keys(OPTIONS[k]));
    if (spec.hat !== 'none' && ['horns', 'bunny', 'cat'].includes(spec.ears)) spec.ears = 'none';
    const look = pick(PRESETS).spec; for (const k of COLORS) spec[k] = look[k];
    spec.glasses = rand() < .2; return cleanSpec(spec);
  }
  const api = { OPTIONS, BASE: cleanSpec({}), PRESETS, cleanSpec, robotSVG, describe, randomSpec };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.RobotArt = api;
})(globalThis);
