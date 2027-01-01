// Closed silhouette in two independently transformable pieces. The lower
// shell carries the same rose-cut jewel as the baby stage portrait.
let serial = 0;
export function eggMarkup() {
  const id = 'pearl' + (++serial) + '-';
  const rim = 'M84 289 132 316 154 281 203 329 254 299 292 318 344 269 361 288 428 263';
  const top = rim + ' C415 145 336 40 256 40 C174 40 88 166 84 289Z';
  const bottom = rim + ' C449 389 366 472 256 472 C161 472 77 400 84 289Z';
  const veins = 'M154 281l13-27-9-13 13-27-3-22m-10 49-18-9-11-18M292 318l-9-27 21-16-3-23 23-19 3-27m-26 46-19-20M361 288l13-27-7-10 12-27';
  const roots = 'M132 316l-10 23 14 29-1 16m1-16 18 7M203 329l6 21-14 17 10 24-5 25m-5-49-22-6M344 269l-4 31 16 24-10 32 12 14-7 29-22 20m27-95 21-8 9-14';
  const stars = [[185,104,10],[318,172,5],[272,342,11],[161,374,4],[365,109,6],[110,243,4]];
  const gleam = ([x,y,r]) => `<path fill="#fffdf3" transform="translate(${x} ${y}) scale(${r})" d="M0-1.42Q.08-.1 1 0Q.08.11 0 1.42Q-.08.11-1 0Q-.08-.1 0-1.42"/>`;
  const crack = d => `<g class="rv-fissure" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity="0">
    <path d="${d}" stroke="#ff6aaf" stroke-width="15" filter="url(#haze)"/>
    <path d="${d}" stroke="#ffdd99" stroke-width="5"/><path d="${d}" stroke="#fff" stroke-width="2.8"/>
    <path d="${rim}" stroke="#fffef0" stroke-width="8"/></g>`;
  const shell = d => `<path d="${d}" fill="url(#pearl)" stroke="url(#gold)" stroke-width="5"/>
    <path d="${d}" fill="url(#aura)" stroke="#fff9df" stroke-width="2.5"/>`;
  const wing = `<g stroke="url(#gold)" stroke-width="3" fill="url(#enamel)">
    <path d="M239 215Q209 207 203 151Q229 159 239 215Z"/>
    <path d="M233 225Q192 221 179 185Q211 188 233 225Z"/>
    <path d="M231 236Q196 245 184 224Q208 217 231 236Z"/>
    <path d="M214 171l14 28m-36-5 25 18m-22 17 15 1" stroke="#fff3de" fill="none" stroke-width="2"/></g>`;
  const flecks = Array.from({length: 58}, (_,i) => {
    const a = i * 2.4, r = 132 * Math.sqrt((i + 1) / 58);
    return `<circle cx="${(256 + Math.sin(a)*r).toFixed(1)}" cy="${(182 + Math.cos(a)*r*.77).toFixed(1)}" r="${.7+i%4*.43}" fill="${i%3?'#fffde1':'#cd746b'}" opacity=".58"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="pearl" gradientUnits="userSpaceOnUse" cx="254" cy="252" r="220" fx="188" fy="133">
      <stop stop-color="#fffef5"/><stop offset=".29" stop-color="#fff1d2"/><stop offset=".53" stop-color="#ffd9d8"/>
      <stop offset=".71" stop-color="#ffb5ce"/><stop offset=".88" stop-color="#cc74ab"/><stop offset=".946" stop-color="#934f93"/><stop offset="1" stop-color="#ff97cd"/>
    </radialGradient>
    <radialGradient id="aura" gradientUnits="userSpaceOnUse" cx="256" cy="256" r="1" gradientTransform="translate(256 256) scale(176 217) translate(-256 -256)">
      <stop offset=".6" stop-color="#79fffa" stop-opacity="0"/><stop offset=".83" stop-color="#ce75e2" stop-opacity=".18"/>
      <stop offset=".937" stop-color="#82d8ff" stop-opacity=".37"/><stop offset="1" stop-color="#fff8d8" stop-opacity=".9"/>
    </radialGradient>
    <linearGradient id="gold" x2=".22" y2="1">
      <stop stop-color="#fffce9"/><stop offset=".23" stop-color="#e99b67"/><stop offset=".42" stop-color="#fff8c7"/>
      <stop offset=".62" stop-color="#c46955"/><stop offset=".78" stop-color="#ffd585"/><stop offset="1" stop-color="#fff7df"/>
    </linearGradient>
    <linearGradient id="enamel" x2=".25" y2="1">
      <stop stop-color="#fffbcf"/><stop offset=".32" stop-color="#ffb181"/><stop offset=".8" stop-color="#f36588"/><stop offset="1" stop-color="#a22562"/>
    </linearGradient>
    <linearGradient id="shine" x2=".45" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
    <radialGradient id="opal" fx=".27" fy=".2"><stop stop-color="#fff"/><stop offset=".32" stop-color="#99ffea"/><stop offset=".76" stop-color="#20bcaa"/><stop offset="1" stop-color="#105076"/></radialGradient>
    <filter id="haze" x="-60%" y="-70%" width="220%" height="240%"><feGaussianBlur stdDeviation="7"/></filter>
  </defs>
  <g class="rv-shell-bottom">
    ${shell(bottom)}
    <path d="M109 377Q215 501 414 355Q374 459 256 466Q157 463 109 377" fill="#ffb1d9" opacity=".58"/>
    <path d="M103 358C158 433 329 466 418 331" stroke="url(#gold)" stroke-width="2.6" fill="none"/>
    <path d="M126 380C192 446 342 449 405 360" fill="none" stroke="#ffedba" stroke-width="3" stroke-dasharray=".1 8" stroke-linecap="round"/>
    <path d="M147 354l12-5 13 14-10 6zm201 20 17-22 11 5-15 17zm41-44 12-12 8 3-11 13z" fill="#ac4374" opacity=".62"/>
    <path d="M256 326 296 359 256 410 216 359Z" fill="#862758" opacity=".68" filter="url(#haze)"/>
    <path d="M256 319 298 355 256 410 214 355Z" fill="#882756" stroke="url(#gold)" stroke-width="6" stroke-linejoin="round"/>
    <path d="M256 325 292 355 256 403 220 355Z" fill="#ff5493" stroke="#fffadf" stroke-width="2"/>
    <path d="M256 325 275 351 292 355Z" fill="#ffafbf"/><path d="M256 325 240 357 275 351Z" fill="#ff83a6"/>
    <path d="M220 355 240 357 256 403Z" fill="#ff2f77"/><path d="M240 357 275 351 256 403Z" fill="#cc135e"/>
    <path d="M275 351 292 355 256 403Z" fill="#830c54"/><path d="M220 355 255 363 292 355 255 370Z" fill="#fff4dd"/>
    ${stars.slice(2,4).map(gleam).join('')}${crack(roots)}
  </g>
  <g class="rv-shell-top">
    ${shell(top)}
    <path d="M105 235C136 97 241 10 320 79Q226 61 175 209Z" fill="url(#shine)" opacity=".8"/>
    <path d="M120 189Q151 100 225 56Q162 99 138 171Z" fill="white" opacity=".86"/>
    <ellipse cx="176" cy="125" rx="13" ry="33" transform="rotate(39 176 125)" fill="#fff" opacity=".82"/>
    <path d="M329 81 Q394 145 414 244 Q383 150 329 81" fill="#fffacb" opacity=".76"/>
    ${flecks}
    ${wing}<g transform="translate(512 0) scale(-1 1)">${wing}</g>
    <path d="M256 170Q257 201 285 221Q259 238 256 268Q252 238 227 221Q251 201 256 170Z" stroke="url(#gold)" stroke-width="3" fill="#ce627b"/>
    <ellipse cx="256" cy="220" rx="17" ry="22" fill="url(#opal)" stroke="url(#gold)" stroke-width="3"/>
    <ellipse cx="250" cy="211" rx="4" ry="6" fill="white" transform="rotate(28 250 211)"/>
    <path d="M256 128 264 149 256 165 248 149Z" fill="url(#enamel)" stroke="url(#gold)" stroke-width="2"/>
    <path d="${rim}" fill="none" stroke="#bf6c75" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="${rim}" fill="none" stroke="#fffadf" stroke-width="3" transform="translate(0 -3)"/>
    ${[stars[0],stars[1],stars[4],stars[5]].map(gleam).join('')}${crack(veins)}
  </g>
</svg>`.replaceAll('id="','id="'+id).replaceAll('url(#','url(#'+id);
}
