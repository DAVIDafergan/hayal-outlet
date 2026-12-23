// Draws the house catalogue: every garment in every colour, as webp with transparent background.
import { createRequire } from 'module'; import fs from 'fs'; import sharp from 'sharp';
const require = createRequire(import.meta.url);
const COL={black:'#2a2d31',white:'#f1f1ec',olive:'#626a45',grey:'#a3a8a9',navy:'#2c3d5b',sand:'#cdbb97',maroon:'#86283f'};
const mix=(h,t,a)=>{const p=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16));const A=p(h),B=p(t);return '#'+A.map((v,i)=>Math.round(v*(1-a)+B[i]*a).toString(16).padStart(2,'0')).join('')};
const G={
 boxer:c=>({parts:[
  {d:'M178 322 Q400 346 622 322 C632 440 652 590 676 716 Q672 728 660 731 Q556 752 452 734 Q444 732 441 724 L404 600 Q400 592 396 600 L359 724 Q356 732 348 734 Q244 752 140 731 Q128 728 124 716 C148 590 168 440 178 322Z',
   folds:['M210 350 Q190 520 170 700','M590 350 Q612 520 634 700','M330 380 Q300 470 330 560','M480 390 Q505 480 470 580','M250 400 Q262 560 232 720','M555 420 Q545 560 575 720'],
   seams:['M318 340 C296 440 330 540 392 592','M482 340 C504 440 470 540 408 592','M400 345 L400 590','M129 694 Q246 728 354 708','M671 694 Q554 728 446 708','M127 702 Q246 736 352 716','M673 702 Q554 736 448 716']},
  {d:'M174 238 Q400 262 626 238 Q632 239 632 246 L627 318 Q626 325 619 326 Q400 350 181 326 Q174 325 173 318 L168 246 Q168 239 174 238Z',fill:mix(c,c==='#2a2d31'?'#ffffff':'#000000',.14),rib:1,seams:['M173 252 Q400 276 627 252','M178 312 Q400 336 622 312']}],label:[372,282]}),
 tank:c=>({parts:[
  {d:'M296 140 Q400 172 504 140 L520 320 L280 320Z',fill:mix(c,'#000000',.3)},
  {d:'M262 128 Q286 118 312 126 C316 230 340 300 400 302 C460 300 484 230 488 126 Q514 118 538 128 C540 250 560 330 622 372 C614 500 618 700 628 862 Q626 874 612 876 Q400 900 188 876 Q174 874 172 862 C182 700 186 500 178 372 C240 330 260 250 262 128Z',ribAll:1,
   folds:['M240 420 Q300 600 250 850','M560 430 Q510 600 560 850','M400 330 Q380 560 410 860','M320 380 Q350 520 320 700'],
   seams:['M284 126 C290 262 330 328 400 330 C470 328 510 262 516 126','M286 124 C290 250 262 350 196 384','M514 124 C510 250 538 350 604 384','M174 842 Q400 868 626 842','M174 850 Q400 876 626 850']}],label:[374,836]}),
 tee:c=>({parts:[
  {d:'M294 144 Q400 172 506 144 L480 250 L320 250Z',fill:mix(c,'#000000',.32)},
  {d:'M290 138 C312 200 350 222 400 222 C450 222 488 200 510 138 C566 152 610 170 640 188 C692 262 728 330 752 400 Q752 410 744 414 Q690 446 636 462 Q628 462 624 454 L606 412 C600 540 604 720 612 862 Q610 874 598 876 Q400 898 202 876 Q190 874 188 862 C196 720 200 540 194 412 L176 454 Q172 462 164 462 Q110 446 56 414 Q48 410 48 400 C72 330 108 262 160 188 C190 170 234 152 290 138Z',
   folds:['M205 300 Q260 420 215 560','M595 300 Q540 420 585 560','M300 420 Q330 640 280 860','M510 440 Q480 640 530 860','M120 300 Q150 360 130 430','M680 300 Q650 360 670 430','M400 300 Q420 420 390 560'],
   seams:['M274 142 C300 218 344 246 400 246 C456 246 500 218 526 142','M190 178 C214 260 208 340 194 420','M610 178 C586 260 592 340 606 420','M58 392 Q114 424 170 440','M742 392 Q686 424 630 440','M190 844 Q400 868 610 844','M190 852 Q400 876 610 852']}]}),
 thermal:c=>({parts:[
  {d:'M298 122 Q400 146 502 122 L480 215 L320 215Z',fill:mix(c,'#000000',.32)},
  {d:'M294 118 C314 170 352 190 400 190 C448 190 486 170 506 118 C556 128 598 146 622 170 C668 330 708 560 726 806 Q726 818 714 820 L652 828 Q640 828 638 816 C630 660 616 520 594 400 C590 540 594 720 600 850 Q598 862 586 864 Q400 884 214 864 Q202 862 200 850 C206 720 210 540 206 400 C184 520 170 660 162 816 Q160 828 148 828 L86 820 Q74 818 74 806 C92 560 132 330 178 170 C202 146 244 128 294 118Z',ribAll:1,
   folds:['M170 300 Q150 540 120 780','M630 300 Q650 540 680 780','M300 380 Q330 600 280 840','M510 380 Q480 600 530 840','M205 300 Q240 400 210 500','M595 300 Q560 400 590 500'],
   seams:['M280 120 C302 186 346 212 400 212 C454 212 498 186 520 120','M206 160 C222 240 214 330 206 400','M594 160 C578 240 586 330 594 400','M78 768 L164 778','M722 768 L636 778','M202 830 Q400 852 598 830']}]}),
 hoodie:c=>({parts:[
  {d:'M264 176 C264 92 330 66 400 66 C470 66 536 92 536 176 C520 236 460 262 400 262 C340 262 280 236 264 176Z',fill:mix(c,'#000000',.12),folds:['M290 110 Q300 180 350 240','M510 110 Q500 180 450 240']},
  {d:'M318 170 C322 124 360 106 400 106 C440 106 478 124 482 170 C470 214 436 240 400 240 C364 240 330 214 318 170Z',fill:mix(c,'#000000',.45)},
  {d:'M270 180 C300 236 350 262 400 262 C450 262 500 236 530 180 C580 188 616 204 640 228 C688 380 722 580 738 780 L638 796 C630 680 618 570 598 470 C596 580 600 700 606 812 L194 812 C200 700 204 580 202 470 C182 570 170 680 162 796 L62 780 C78 580 112 380 160 228 C184 204 220 188 270 180Z',
   folds:['M160 360 Q150 560 110 760','M640 360 Q650 560 690 760','M250 340 Q290 440 240 560','M550 340 Q510 440 560 560','M400 300 Q410 420 395 560'],
   seams:['M210 200 C228 290 216 390 202 470','M590 200 C572 290 584 390 598 470','M290 590 L510 590 L566 720 L566 800','M290 590 L234 720 L234 800']},
  {d:'M192 806 Q400 822 608 806 L612 862 Q610 870 602 872 Q400 890 198 872 Q190 870 188 862Z',fill:mix(c,'#000000',.1),rib:1},
  {d:'M62 776 L162 792 L160 844 Q158 850 150 850 L66 838 Q58 836 58 828Z',fill:mix(c,'#000000',.1),rib:1},
  {d:'M738 776 L638 792 L640 844 Q642 850 650 850 L734 838 Q742 836 742 828Z',fill:mix(c,'#000000',.1),rib:1}],
  extra:`<path d="M358 250 C352 320 362 370 356 430" stroke="${mix(c,'#ffffff',.55)}" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M442 250 C450 310 438 360 446 410" stroke="${mix(c,'#ffffff',.55)}" stroke-width="8" fill="none" stroke-linecap="round"/>`}),
 pants:c=>({parts:[
  {d:'M232 150 Q400 170 568 150 C592 340 612 620 622 872 Q622 882 612 884 L470 892 Q460 892 458 882 C446 700 428 540 404 420 Q400 412 396 420 C372 540 354 700 342 882 Q340 892 330 892 L188 884 Q178 882 178 872 C188 620 208 340 232 150Z',
   folds:['M270 240 Q250 540 230 870','M530 240 Q550 540 570 870','M340 240 Q350 420 300 640','M462 240 Q450 420 500 640','M300 700 Q280 780 300 870'],
   seams:['M400 168 L400 416','M248 196 C262 260 250 310 232 340','M552 196 C538 260 550 310 568 340','M180 856 L342 866','M620 856 L458 866']},
  {d:'M228 104 Q400 126 572 104 L574 158 Q400 180 226 158Z',fill:mix(c,'#000000',.1),rib:1}],
  extra:`<path d="M388 150 C366 200 372 240 362 282" stroke="${mix(c,'#ffffff',.6)}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M412 150 C432 196 424 226 436 262" stroke="${mix(c,'#ffffff',.6)}" stroke-width="7" fill="none" stroke-linecap="round"/>`}),
 pajama:c=>{const t=G.tee(c),p=G.pants(mix(c,'#ffffff',c==='#f1f1ec'?0:.16));return{groups:[{t:'translate(270 120) scale(.74)',g:p,check:1},{t:'translate(-10 60) scale(.72)',g:t}]}},
 shorts:c=>({parts:[
  {d:'M206 262 Q400 284 594 262 C624 420 652 580 670 732 Q670 744 658 746 Q560 766 456 750 Q446 748 444 738 L404 530 Q400 522 396 530 L356 738 Q354 748 344 750 Q240 766 142 746 Q130 744 130 732 C148 580 176 420 206 262Z',
   folds:['M240 340 Q210 540 190 740','M560 340 Q590 540 610 740','M330 340 Q340 480 290 700','M470 340 Q460 480 510 700'],
   seams:['M400 280 L400 526','M224 300 C246 380 228 440 190 480','M576 300 C554 380 572 440 610 480','M134 716 Q246 738 352 722','M666 716 Q554 738 448 722']},
  {d:'M202 206 Q400 230 598 206 L600 268 Q400 292 200 268Z',fill:mix(c,'#000000',.1),rib:1}],
  extra:`<path d="M388 262 C364 310 374 350 362 392" stroke="${mix(c,'#ffffff',.6)}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M412 262 C434 304 424 340 438 372" stroke="${mix(c,'#ffffff',.6)}" stroke-width="7" fill="none" stroke-linecap="round"/>`}),
 socks:c=>{const s={parts:[
  {d:'M232 250 L398 250 C402 390 398 500 404 590 C420 650 500 700 560 744 C610 786 600 852 540 862 C470 872 400 838 330 790 C262 742 232 690 230 610 C236 500 236 380 232 250Z',
   folds:['M270 300 Q262 480 268 640','M360 300 Q366 480 362 600','M300 700 Q380 780 480 820'],
   seams:['M404 590 C360 600 300 640 280 730','M500 700 C470 740 466 800 486 850']},
  {d:'M224 130 Q314 118 404 130 L402 254 Q314 264 228 254Z',fill:mix(c,'#000000',.08),rib:1,seams:['M225 166 Q314 154 404 166','M225 182 Q314 170 404 182']}]};
  return{groups:[{t:'translate(120 40) rotate(3 400 500) scale(.92)',g:s},{t:'translate(-60 40) rotate(-3 400 500) scale(.92)',g:s}]}},
 towel:c=>({parts:[
  {d:'M170 300 Q400 280 630 300 Q650 302 650 322 L650 770 Q650 790 630 792 Q400 812 170 792 Q150 790 150 770 L150 322 Q150 302 170 300Z',terry:1,
   folds:[],seams:[]},
  {d:'M150 676 Q400 696 650 676 L650 700 Q400 720 150 700Z',fill:mix(c,'#ffffff',.35)},
  {d:'M150 716 Q400 736 650 716 L650 724 Q400 744 150 724Z',fill:mix(c,'#ffffff',.35)}],label:[590,740]})
};
// Variants, so that packs and technical items do not share one picture.
const casc=(k,sc,pts)=>c=>({groups:pts.map(([x,y],i)=>({t:`translate(${x} ${y}) scale(${sc})`,g:G[k](i===pts.length-1?c:mix(c,i%2?'#000000':'#ffffff',.1))}))});
G.boxer3=casc('boxer',.74,[[14,40],[102,205],[190,370]]);
G.boxer6=casc('boxer',.5,[[0,-20],[340,-20],[0,265],[340,265],[0,550],[340,550]].map(([x,y])=>[x+30,y+40]));
G.tank3=casc('tank',.66,[[-20,20],[135,130],[290,240]]);
G.tee3=casc('tee',.62,[[0,20],[75,165],[150,310]]);
G.boxersport=c=>{const g=G.boxer(c),p=mix(c,c==='#2a2d31'?'#ffffff':'#000000',.3);g.parts.splice(1,0,{d:'M178 322 L258 332 C240 470 226 610 214 744 Q160 741 124 716 C148 590 168 440 178 322Z',fill:p,seams:['M258 340 C240 470 226 610 214 736']},{d:'M622 322 L542 332 C560 470 574 610 586 744 Q640 741 676 716 C652 590 632 440 622 322Z',fill:p,seams:['M542 340 C560 470 574 610 586 736']});g.parts[3].fill=p;g.parts.push({d:'M171 276 Q400 300 629 276 L628 292 Q400 316 172 292Z',fill:'#e9ecdf'});delete g.label;return g};
G.tanksport=c=>{const g=G.tank(c),p=mix(c,c==='#2a2d31'?'#ffffff':'#000000',.3);delete g.parts[1].ribAll;g.parts[1].mesh=1;g.parts.push({d:'M178 372 C212 352 226 338 236 316 C262 500 258 700 244 884 Q200 882 172 862 C182 700 186 500 178 372Z',fill:p},{d:'M622 372 C588 352 574 338 564 316 C538 500 542 700 556 884 Q600 882 628 862 C618 700 614 500 622 372Z',fill:p},{d:'M244 470 Q400 492 556 470 L557 490 Q400 512 243 490Z',fill:'#e9ecdf'});delete g.label;return g};
G.thermalpants=c=>({parts:[{d:'M250 150 Q400 170 550 150 C572 340 566 560 560 800 L470 806 C452 660 430 520 404 400 Q400 392 396 400 C370 520 348 660 330 806 L240 800 C234 560 228 340 250 150Z',ribAll:1,folds:['M290 240 Q270 500 290 780','M510 240 Q530 500 510 780'],seams:['M400 168 L400 396','M400 168 C352 230 340 300 372 380','M400 168 C448 230 460 300 428 380']},{d:'M246 100 Q400 122 554 100 L556 158 Q400 180 244 158Z',fill:mix(c,'#000000',.22),rib:1},{d:'M240 796 L330 802 L326 884 L250 880Z',fill:mix(c,'#000000',.16),rib:1},{d:'M560 796 L470 802 L474 884 L550 880Z',fill:mix(c,'#000000',.16),rib:1}],label:[373,116]});
const sock1=(c,st)=>{const g=G.socks(c).groups[0].g;return st?{...g,parts:[{...g.parts[0],ribAll:1},...[300,350,400].map(y=>({d:`M234 ${y} L400 ${y} L400 ${y+22} L234 ${y+22}Z`,fill:mix(c,'#ffffff',.55)})),g.parts[1]]}:g};
G.sockswarm=c=>({groups:[{t:'translate(120 40) rotate(3 400 500) scale(.92)',g:sock1(c,1)},{t:'translate(-60 40) rotate(-3 400 500) scale(.92)',g:sock1(c,1)}]});
G.socks5=c=>({groups:[320,235,150,65,-20].map((x,i)=>({t:`translate(${x} ${120+i*14}) scale(.74)`,g:sock1(i===4?c:mix(c,i%2?'#000000':'#ffffff',.1))}))});
G.teepocket=c=>{const g=G.tee(c);g.parts.push({d:'M450 320 L560 320 L558 430 L505 452 L452 430Z',fill:mix(c,'#000000',.05),seams:['M452 340 L558 340','M458 344 L458 426 L505 445 L552 426 L552 344']});return g};
let uid=0;
function draw(g,c,check){
  if(g.groups) return g.groups.map(x=>`<g transform="${x.t}">${draw(x.g,c,x.check)}</g>`).join('');
  const dark=c==='#2a2d31'||c==='#2c3d5b';
  return `<g filter="url(#drop)">`+g.parts.map(p=>{const id='c'+(uid++),f=p.fill||c;
   return `<clipPath id="${id}"><path d="${p.d}"/></clipPath><path d="${p.d}" fill="${f}"/><g clip-path="url(#${id})">
   ${check&&!p.rib?'<rect width="800" height="1000" fill="url(#check)"/>':''}
   ${p.rib?'<rect width="800" height="1000" fill="url(#rib)"/>':''}${p.mesh?'<rect width="800" height="1000" fill="url(#mesh)"/>':''}${p.ribAll?'<rect width="800" height="1000" fill="url(#ribf)"/>':''}
   <rect width="800" height="1000" fill="url(#side)"/>
   ${(p.folds||[]).map((d,i)=>`<path d="${d}" fill="none" stroke="#000" stroke-opacity="${dark?.34:.11}" stroke-width="${26+i%3*10}" filter="url(#b14)"/><path d="${d}" transform="translate(26 0)" fill="none" stroke="#fff" stroke-opacity="${dark?.07:.15}" stroke-width="${18+i%2*8}" filter="url(#b14)"/>`).join('')}
   <path d="${p.d}" fill="none" stroke="#000" stroke-opacity="${dark?.5:.24}" stroke-width="24" filter="url(#b8)"/>
   <rect width="800" height="1000" filter="url(#${p.terry?'terry':'fab'})" opacity="${p.terry?.5:.34}" style="mix-blend-mode:${dark?'screen':'multiply'}"/></g>
   ${(p.seams||[]).map(d=>`<path d="${d}" fill="none" stroke="${mix(f,dark?'#ffffff':'#000000',dark?.3:.36)}" stroke-width="2.2" stroke-dasharray="7 4.5" stroke-linecap="round"/>`).join('')}
   <path d="${p.d}" fill="none" stroke="${mix(f,'#000000',.35)}" stroke-opacity=".55" stroke-width="1.6"/>`}).join('')+(g.extra||'')
   +(g.label?`<g transform="translate(${g.label[0]} ${g.label[1]})"><rect width="54" height="30" rx="3" fill="#b3224a"/><path d="M12 23V10h12v13M34 9l10 14M44 9q0 7-5 8M34 23q0-6 4-7" stroke="#fff" stroke-width="3.4" fill="none"/></g>`:'')+`</g>`;
}
const defs=`<defs>
<filter id="drop" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#28301c" flood-opacity=".26"/><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#28301c" flood-opacity=".2"/></filter>
<filter id="b14" x="-60%" y="-30%" width="220%" height="160%"><feGaussianBlur stdDeviation="14"/></filter><filter id="b8"><feGaussianBlur stdDeviation="9"/></filter>
<filter id="fab"><feTurbulence type="fractalNoise" baseFrequency=".9 .5" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .9 0 0 0 -.25"/></filter>
<filter id="terry"><feTurbulence type="turbulence" baseFrequency=".22" numOctaves="3" seed="2"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .3  0 0 0 0 .3  1.6 0 0 0 -.2"/></filter>
<pattern id="mesh" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.900" fill="#000" opacity=".2"/><circle cx="9" cy="9" r="1.900" fill="#000" opacity=".2"/></pattern><pattern id="rib" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="2.6" height="7" fill="#000" opacity=".17"/></pattern>
<pattern id="ribf" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="2.4" height="9" fill="#000" opacity=".085"/><rect x="4" width="2" height="9" fill="#fff" opacity=".1"/></pattern>
<pattern id="check" width="64" height="64" patternUnits="userSpaceOnUse"><rect width="26" height="64" fill="#000" opacity=".16"/><rect width="64" height="26" fill="#000" opacity=".16"/><rect x="42" width="4" height="64" fill="#fff" opacity=".4"/><rect y="42" width="64" height="4" fill="#fff" opacity=".4"/></pattern>
<linearGradient id="side" x1="0" x2="1" y1="0" y2=".25"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient></defs>`;
const {chromium}=require('playwright');
const b=await chromium.launch();const pg=await b.newPage({viewport:{width:800,height:1000}});
const only=process.argv[2]?.split(',');const cols=process.argv[3]?.split(',')||Object.keys(COL);
for(const k of only||Object.keys(G))for(const cn of cols){
  await pg.setContent(`<style>*{margin:0}body{background:transparent}</style><svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">${defs}${draw(G[k](COL[cn]),COL[cn])}</svg>`);
  const png=await pg.screenshot({omitBackground:true});await sharp(png).webp({quality:84,alphaQuality:90}).toFile(`public/garments/${k}-${cn}.webp`);
}
await b.close();
