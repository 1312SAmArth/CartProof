const paths={
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
 arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 card:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',
 box:'<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5"/>',
 truck:'<path d="M5 18H2V5h12v13H9m5-10h4l4 5v5h-2m-4 0h-2"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
 demo:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 sliders:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
 check:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 alert:'<path d="M10 4 2 18q-1 3 2 3h16q3 0 2-3L14 4q-2-3-4 0zM12 9v4m0 3v.5"/>',
 tag:'<path d="M3 4v8l9 9 9-9-9-9H4z"/><circle cx="8" cy="8" r="1"/>',
 code:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 3l-4 18"/>',
 save:'<path d="M12 2v13m-5-5 5 5 5-5M3 15v5h18v-5"/>',
 pulse:'<path d="M2 12h5l3-9 4 18 3-9h5"/>',
};
function icon(name,size=17){return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;}
function art(kind){
const drawings={
audio:`<g transform="rotate(-15 100 94)">
<path d="M39 104C9 -11 192 -11 161 104" fill="none" stroke="#111622" stroke-width="18"/>
<path d="M35 102C6 -15 193 -15 165 102" fill="none" stroke="url(#band)" stroke-width="13"/>
<path d="M36 74C41 2 158 1 165 77" fill="none" stroke="#abb1bf" stroke-opacity=".55" stroke-width="1.7"/>
<path d="M35 80l6 33m123-33-6 33" stroke="url(#band)" stroke-width="10"/>
<g transform="rotate(-17 52 123)">
<rect x="26" y="90" width="50" height="78" rx="23" fill="url(#band)"/>
<ellipse cx="63" cy="129" rx="25" ry="40" fill="url(#cushion)"/>
<ellipse cx="65" cy="129" rx="13" ry="26" fill="#0b0d14" stroke="#323742" stroke-width="2"/>
<path d="M36 90v22q0 6 6 6" stroke="#171c27" stroke-width="10" fill="none"/>
</g>
<g transform="rotate(19 146 123)">
<rect x="105" y="87" width="52" height="83" rx="25" fill="url(#cushion)"/>
<rect x="123" y="88" width="51" height="80" rx="24" fill="url(#band)"/>
<ellipse cx="153" cy="128" rx="25" ry="36" fill="url(#ear)" stroke="#4c5260"/>
<path d="M162 83v18q0 6-10 9" stroke="#171b25" stroke-width="10" fill="none"/>
<path d="m147 129 4 3 7-9" stroke="#bcc1d1" stroke-width="2.5" fill="none"/>
<path d="M168 145l-2 4" stroke="#e58f4b" stroke-width="2.3"/>
</g></g>`,
phone:`<g transform="rotate(12 100 90)"><rect x="57" y="11" width="87" height="162" rx="15" fill="url(#band)"/><rect x="59" y="13" width="81" height="157" rx="13" fill="url(#ear)"/><g stroke="#808592" stroke-width="2" fill="#0e1322"><circle cx="78" cy="34" r="12"/><circle cx="78" cy="62" r="12"/><circle cx="104" cy="47" r="12"/></g><circle cx="105" cy="26" r="4" fill="#fff1d0"/><path d="M92 100l6 6 10-13" stroke="#c4ccde" stroke-width="3" fill="none"/></g>`,
shoe:`<g transform="rotate(-14 100 90)"><path d="M14 112 28 56q15 27 52 5l9-12 50 45 38 12q16 6 12 24H14Z" fill="url(#ear)"/><path d="M13 111q95 26 176 7v15q-41 19-177-3z" fill="white"/><path d="m90 63-18 20m29-11-17 21m28-12L96 101" stroke="white" stroke-width="5"/><path d="M34 85q40 16 68 18" stroke="#f3a360" stroke-width="8" fill="none"/></g>`};
if(!Object.hasOwn(drawings,kind)) return icon('box',60);
return `<svg viewBox="0 0 200 190" aria-hidden="true"><defs>
<linearGradient id="band"><stop stop-color="#111622"/><stop offset=".22" stop-color="#69707e"/><stop offset=".44" stop-color="#2c313d"/><stop offset=".8" stop-color="#161a23"/><stop offset="1" stop-color="#414650"/></linearGradient>
<linearGradient id="ear" x2=".7" y2="1"><stop stop-color="#606673"/><stop offset="1" stop-color="#151925"/></linearGradient>
<radialGradient id="cushion"><stop stop-color="#141820"/><stop offset=".65" stop-color="#3a3f4e"/><stop offset="1" stop-color="#0b0d15"/></radialGradient>
<filter id="shadow"><feGaussianBlur stdDeviation="5"/></filter></defs>
<ellipse cx="99" cy="172" rx="61" ry="5" fill="#162346" opacity=".23" filter="url(#shadow)"/>${drawings[kind]}</svg>`;
}
