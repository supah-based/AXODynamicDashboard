// Original vector companions. The fins, eyes and body animate separately.
export function portrait(kind=0,level=0,tag='pet'){
 const [accent,dark,pearl,gill]=[
  ['#31eed4','#03546a','#fbffef','#ff89b0'],
  ['#ffb749','#9f3628','#fff5d6','#fa6048'],
  ['#b2fb71','#156150','#eeffce','#76e29f'],['#bb91ff','#6838da','#efe5ff','#b98aff'],['#ffb1df','#992452','#ffe6f4','#ff6da2'],['#5cf5fb','#132e42','#939fde','#64f5df']
 ][kind];
 const paint=n=>'url(#'+tag+n+')';
 const l=(n,x,y)=>'<linearGradient id="'+tag+n+'" x1="0" x2="0.05" y1="0" y2="1"><stop stop-color="'+x+'"/><stop offset="1" stop-color="'+y+'"/></linearGradient>';
 const radial=(n,x,y)=>'<radialGradient id="'+tag+n+'" cx=".45" cy=".2" r=".82"><stop stop-color="'+x+'"/><stop offset=".76" stop-color="'+pearl+'"/><stop offset="1" stop-color="'+y+'"/></radialGradient>';
 const both=draw=>['','translate(420 0) scale(-1 1)'].map(t=>'<g transform="'+t+'">'+draw+'</g>').join('');
 const fins=both('<g class="frill" stroke="#262e47" stroke-width="4" stroke-linejoin="round" fill="'+paint('fin')+'">'+
 '<path d="M142 131Q65 128 53 40Q77 48 90 61L87 41Q119 58 142 131Z"/>'+
 '<path d="M122 163Q53 177 20 100L48 109L39 91Q98 95 122 163Z"/>'+
 '<path d="M123 177Q95 228 33 209L47 196L22 190Q62 150 123 177Z"/>'+
 '<path d="M123 126Q81 95 67 62M108 150Q63 136 42 114M110 179Q80 178 47 196" stroke="#fff9ce" stroke-width="4" stroke-linecap="round" opacity=".62" fill="none"/></g>');
 const eyes=both('<ellipse cx="153" cy="158" rx="26" ry="33" fill="#22253f"/><g class="iris"><ellipse cx="153" cy="159" rx="22" ry="29" fill="'+paint('eye')+'"/><ellipse cx="155" cy="154" rx="17" ry="22" fill="#102037"/><circle cx="145" cy="144" r="8" fill="white"/><circle cx="165" cy="166" r="4.4" fill="white"/><path d="M141 176Q150 185 159 181" fill="none" stroke="#fffca9" stroke-width="3.7" stroke-linecap="round"/></g>'+
 '<ellipse cx="121" cy="187" rx="18" ry="9" fill="#ff8893" opacity=".65"/><path d="M116 183l-3 6m11-6-3 6" stroke="#ffefe0" stroke-width="2.6" stroke-linecap="round"/>');
 const paws=both('<path d="M169 250C165 265 141 292 130 272Q114 264 129 256Q126 244 139 247L161 231" fill="'+paint('skin')+'" stroke="#24304a" stroke-width="4"/><path d="M185 284Q158 284 154 304Q152 317 164 313Q173 322 181 313Q201 316 200 291" stroke="#24304a" stroke-width="4" fill="'+paint('skin')+'"/>');
 const crest=[
  'M190 82Q210 77 219 47Q236 56 229 84',
  'M181 87Q194 75 188 52L201 62Q220 46 210 24Q255 55 232 87',
  'M208 86Q151 81 158 41Q194 44 208 74Q223 34 266 36Q253 82 208 86'
 ][kind%3];
 const pin=level?'<path d="M139 206L281 210Q270 237 244 245L297 266L273 269L274 285L211 243Q151 253 139 206Z" fill="'+paint('eye')+'" stroke="#203048" stroke-width="4"/><circle cx="210" cy="245" r="14" fill="#143a44" stroke="#ffdc8c" stroke-width="4"/><path d="M210 235l8 10-8 9-8-9z" fill="'+accent+'"/>':'';
 const crown=level>=3?'<g transform="translate(163 -7) rotate(-8 44 31)" stroke="#623a23" stroke-width="3"><path d="M0 13L25 29L45 3L64 29L90 13L78 53Q45 61 11 53Z" fill="'+paint('gold')+'"/><path d="M45 24l9 12-9 12-9-12z" fill="'+accent+'"/></g>':'';
 return '<svg class="companion" viewBox="0 -20 420 366" aria-hidden="true"><defs>'+
 radial('skin','#fffef9',kind===1?'#efac84':'#8accce')+l('fin',gill,kind===2?'#148589':'#c7427e')+l('eye',dark,accent)+l('gold','#fffda0','#ff9d22')+'</defs>'+
 '<g class="float"><path class="tail" d="M241 270Q305 295 321 232Q346 227 357 203Q377 288 255 303Z" stroke="#24304a" stroke-width="4" fill="'+paint('fin')+'"/>'+
 (level>=2?both('<path d="M165 253Q90 269 70 219Q73 254 87 262L73 262Q93 306 160 275Z" fill="'+accent+'" stroke="#233d52" stroke-width="4"/>'):'')+
 '<ellipse cx="210" cy="251" rx="61" ry="54" fill="'+paint('skin')+'" stroke="#24304a" stroke-width="5"/><ellipse cx="210" cy="269" rx="34" ry="30" fill="#fffdf3"/>'+paws+pin+
 '<g class="nod">'+fins+
 '<path d="M90 164C96 100 149 64 210 66C273 64 325 100 330 164C338 210 289 230 210 230C131 230 82 210 90 164Z" stroke="#24304a" stroke-width="5" fill="'+paint('skin')+'"/>'+
 '<path d="M100 149Q120 75 207 72" fill="none" stroke="white" opacity=".8" stroke-linecap="round" stroke-width="6"/>'+
 '<path d="'+crest+'" fill="'+paint('eye')+'" stroke="#233048" stroke-linejoin="round" stroke-width="4"/>'+
 eyes+'<path d="M191 185Q211 196 229 185Q209 222 191 185Z" fill="#e77180" stroke="#462f46" stroke-linejoin="round" stroke-width="3.5"/>'+
 '<g fill="'+dark+'" opacity=".46"><circle cx="201" cy="114" r="3"/><circle cx="220" cy="113" r="3"/><circle cx="210" cy="104" r="5"/></g>'+crown+'</g></g></svg>';
}
export function crystal(i){
 const tint=['#8af9cf','#ffb691','#b8a1ff'][i];
 return '<svg class="gem" width="32" height="32" viewBox="0 0 32 32" fill="'+tint+'" aria-hidden="true"><path d="M16 1L28 10L23 24L16 31L8 24L4 10Z"/><path d="M16 1L11 12L4 10ZM16 1L21 12L28 10Z" fill="white" opacity=".65"/><path d="M16 31L11 12L4 10ZM16 31L21 12L28 10Z" fill="#11264b" opacity=".4"/><path d="M16 1L11 12H21Z" fill="white" opacity=".4"/></svg>';
}
