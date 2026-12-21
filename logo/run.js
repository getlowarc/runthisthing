// Makes the running logo that shows while things load: node logo/run.js
// joints and lengths come from icon.svg. Angles are degrees, 0 hangs straight down and + is forward
import { writeFileSync } from "node:fs";

const R=Math.PI/180,T=52,K=41,F=14.5,N=24,duty=.26,hip=[95,107],sh=[114,59],still=1/3; // where he matches the logo
const h=t=>90.5-3*Math.cos(4*Math.PI*(t-.13)); // hip above the ground, twice each stride
const stance=p=>{const u=p/duty,toe=35-79*u,pitch=u<.45?0:-58*((u-.45)/.55)**1.6,ax=toe-F*Math.cos(pitch*R),ay=h(p)+F*Math.sin(pitch*R),
 d=Math.min(Math.hypot(ax,ay),T+K-.3),k=180-Math.acos((T*T+K*K-d*d)/(2*T*K))/R,th=Math.atan2(ax,ay)/R+Math.acos((T*T+d*d-K*K)/(2*T*d))/R;return [th,k,pitch-(th-k)]};
const keys=[];for(let i=0;i<=5;i++){const p=duty*i/5;keys.push([p,...stance(p)])}
keys.push([still,-34.3,30.9,.8],[.43,-20,80,-14],[.55,9,106,-4],[.68,54,110,4],[still+.5,84.6,92.1,15.1],[.92,62,42,12]);
const at=(p,c)=>{p=((p%1)+1)%1;const n=keys.length,g=i=>{const w=Math.floor(i/n),k=keys[((i%n)+n)%n];return [k[0]+w,k[c]]};let i=keys.findLastIndex(k=>k[0]<=p);const [a,b,d,e]=[g(i-1),g(i),g(i+1),g(i+2)],m=(x,y,z)=>{const l=(y[1]-x[1])/(y[0]-x[0]),r=(z[1]-y[1])/(z[0]-y[0]),u=y[0]-x[0],v=z[0]-y[0];return (l*v+r*u)/(u+v)},m1=m(a,b,d),m2=m(b,d,e),H=d[0]-b[0],s=(p-b[0])/H;
 return (2*s**3-3*s*s+1)*b[1]+(s**3-2*s*s+s)*H*m1+(3*s*s-2*s**3)*d[1]+(s**3-s*s)*H*m2};
const swing=p=>Math.cos(2*Math.PI*(p-still)),r=n=>+n.toFixed(1);
const parts={t:p=>`rotate(${r(-at(p,1))}deg)`,k:p=>`rotate(${r(at(p,2))}deg)`,f:p=>`rotate(${r(-at(p,3))}deg)`,s:p=>`translate(${r(3*swing(p))}px,${r(swing(p))}px) rotate(${r(17.1-64.2*swing(p))}deg)`,e:p=>`rotate(${r(-63.7-16.1*swing(p))}deg)`,b:p=>`translateY(${r(90.5-h(p))}px)`,h:p=>`rotate(${r(1.5*Math.cos(4*Math.PI*(p-.2)))}deg)`};
const frames=Object.entries(parts).map(([n,f])=>`@keyframes run-${n}{${Array.from({length:N+1},(_,i)=>`${r(i/N*100)}%{transform:${f(i/N)}}`).join("")}}`).join("");
const line=(d,w,x="")=>`<path d="${d}" stroke-width="${w}"${x}/>`,dot=(y,q)=>`<circle cy="${y}" r="${q}"/>`,at2=(p,x)=>`<g transform="translate(${p})">${x}</g>`;
/** x widens it for cutting, small has no gaps in the clothes, like icon.svg */
export const make=(small=false)=>{const gap=small?14:8;
 const leg=(c,x=0)=>at2(hip,`<g class="run-t ${c}">${x?"":line("M0 0V29",28)}${line(`M0 ${small||x?29:35}V${T}`,18+x)}${dot(T,9+x/2)}${at2([0,T],`<g class="run-k ${c}">${line(`M0 0V${K}`,18+x)}${dot(K,9+x/2)}${at2([0,K],`<g class="run-f ${c}">${line(`M0 0H${F}`,18+x,' stroke-linecap="round"')}</g>`)}</g>`)}</g>`);
 const sleeve=c=>at2(sh,`<g class="run-s ${c}">${line("M0 0V25",20)}</g>`);
 const arm=(c,b,x=0)=>at2(sh,`<g class="run-s ${c}">${line(`M0 ${small||x?25:29.5}V38`,14+x)}${dot(38,7+x/2)}${at2([0,38],`<g class="run-e ${c}">${line("M0 0V35",14+x)}${b?`<path d="M-25.6 30.7L25.6 39.3" stroke-width="10" style="stroke:var(--g,#0b7a3e)"/>`:""}${dot(35,10+x/2)}</g>`)}</g>`);
 const body=(x=0)=>at2(hip,`<g class="run-h">${x?"":'<circle cx="41" cy="-83" r="17"/>'}<path d="M21 -45L0 -3" stroke-width="${31+x}" stroke-linecap="round"/><circle r="${14+x/2}"/></g>`);
 const mask=(id,g)=>`<mask id="run-${id}" maskUnits="userSpaceOnUse" x="-60" y="-60" width="340" height="340"><path d="M-60 -60H280V280H-60Z" style="fill:#fff;stroke:none"/><g style="color:#000">${g}</g></mask>`,cut=(id,g)=>`<g mask="url(#run-${id})">${g}</g>`;
 const all=".run-"+Object.keys(parts).join(",.run-"),limbs="tkfse".split("").map(n=>`.run-${n}.o`).join();
 return `<svg xmlns="http://www.w3.org/2000/svg" class="run" viewBox="8 -4 190 210" height="64" aria-hidden="true"><style>.run path{fill:none;stroke:currentColor}.run circle{fill:currentColor}${all}{animation:run-t .72s linear infinite}${Object.keys(parts).slice(1).map(n=>`.run-${n}{animation-name:run-${n}}`).join("")}.run .o{animation-delay:-.36s}@media(prefers-reduced-motion){${all}{animation-play-state:paused;animation-delay:${r(-still*720)}ms}${limbs}{animation-delay:${r(-still*720-360)}ms}}${frames}</style>`+
 `<g class="run-b">${mask("m",arm("",0,gap))}${mask("n",leg("",gap))}${mask("a",body(gap))}${cut("m",cut("n",cut("a",arm("o"))+leg("o"))+sleeve("o")+body()+leg("")+sleeve(""))}${arm("",1)}</g></svg>`};

if(import.meta.main)for(const folder of ["public","sandbox"])writeFileSync(new URL(`../${folder}/run.svg`,import.meta.url),make()+"\n");
