Object.assign(paths,{
 folder:'M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
 mail:'M2 5h20v14H2zM2 6l10 7L22 6',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
 logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 help:'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3v.1',
 side:'M2 4h20v16H2zM9 4v16',next:'m9 6 6 6-6 6',right:'M4 12h16m-6-6 6 6-6 6',
})
// Layered, axonometric paper and circuit traces. The SVG has no network dependencies.
const artwork=()=>{
 const path='M-74 -4L-6 -39Q0 -42 6 -39L74 -4Q81 0 74 4L6 39Q0 42-6 39L-74 4Q-81 0-74 -4Z'
 let wires='',dots=''
 for(let i=0;i<6;i++){
  const v=154+i*28
  wires+='<path d="M0 '+v+' L'+(120+22*i)+' '+(v-60-11*i)+'h'+(106-10*i)+'l128 -65" />'
  dots+='<circle cx="'+(120+22*i)+'" cy="'+(v-60-11*i)+'" r="2.1"/>'
 }
 const traces='<g stroke="currentColor" fill="none" stroke-width=".8" opacity=".2">'+wires+'</g><g fill="#ff752e">'+dots+'</g>'
 return `<svg viewBox="0 0 800 202" class="art" aria-hidden="true">
 <defs>
 <linearGradient id="dp-fire" x1="0" y1="1" x2=".85" y2=".1"><stop stop-color="#ff3400"/><stop offset=".5" stop-color="#ff6109"/><stop offset="1" stop-color="#ffb76b"/></linearGradient>
 <linearGradient id="dp-metal" x2=".15" y2="1"><stop stop-color="#474747"/><stop offset="1" stop-color="#161616"/></linearGradient>
 <radialGradient id="dp-glow"><stop stop-color="#f85203" stop-opacity=".5"/><stop offset="1" stop-color="#ff541a" stop-opacity="0"/></radialGradient></defs>
 ${traces}<g transform="translate(800 0) scale(-1 1)">${traces}</g>
 <g transform="translate(400 119)"><ellipse ry="88" rx="245" fill="url(#dp-glow)"/>
 <path d="${path}" transform="translate(0 12) scale(1.48)" stroke="#ee7123" stroke-opacity=".42" fill="none" stroke-dasharray="2 4"/>
 <path d="${path}" transform="translate(0 10) scale(1.18)" stroke="#ee7123" stroke-opacity=".6" fill="none"/>
 <path d="${path}" transform="translate(0 9)" stroke="#787878" fill="#101010"/>
 <path d="${path}" stroke="#999" fill="url(#dp-metal)"/>
 <path d="${path}" transform="translate(0 -13)" stroke="#ff691d" fill="#421909"/>
 <path d="${path}" transform="translate(0 -19)" stroke="#ff9b6e" fill="#fb4b08"/>
 <g class="topSheet">
 <path d="${path}" transform="translate(0 -37)" stroke="#f74a00" fill="#b23604"/>
 <path d="${path}" transform="translate(0 -42)" stroke="#ffd2a0" fill="url(#dp-fire)"/>
 <path d="M-20 -42L0 -53 20 -42M0 -53v25" fill="none" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>
 <g fill="#ff912f"><path d="M-109 -64h5v5h-5zM95 -37h4v4h-4zM-163 -23h3v3h-3zM73 -82h4v4h-4zM-58 -89h3v3h-3zM131 -61h2v2h-2z"/></g></g></svg>`
}
