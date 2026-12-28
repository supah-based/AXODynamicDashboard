// Lightweight render of the same fighter for first paint or unavailable WebGL.
export function portrait(kind=0){
 const index=Number.isInteger(kind)&&kind>=0&&kind<6?kind:0;
 return '<img class="runnerStill" src="/pet/runner-'+index+'.webp" width="520" height="600" alt="">';
}
export function crystal(i){
 const tint=['#8af9cf','#ffb691','#b8a1ff'][i];
 return '<svg class="gem" width="32" height="32" viewBox="0 0 32 32" fill="'+tint+'" aria-hidden="true"><path d="M16 1L28 10L23 24L16 31L8 24L4 10Z"/><path d="M16 1L11 12L4 10ZM16 1L21 12L28 10Z" fill="white" opacity=".65"/><path d="M16 31L11 12L4 10ZM16 31L21 12L28 10Z" fill="#11264b" opacity=".4"/><path d="M16 1L11 12H21Z" fill="white" opacity=".4"/></svg>';
}
