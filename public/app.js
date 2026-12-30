{
const $=i=>document.getElementById(i), B=window.BASE, H=36e5, DAY=24*H;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt()+";");
const CATS={strike:["Military Strike","#ef4444"],diplomatic:["Diplomatic","#3987e5"],boat:["Boat Strike","#c98500"],posture:["Force Posture","#0899b5"],armed:["Armed Groups","#d55181"],humanitarian:["Humanitarian","#3f9b2f"]};
const KINETIC=["strike","boat","posture","armed"];
const BANDS=[[25,"Low","#22c55e"],[50,"Elevated","#edb200"],[75,"High","#fe6e00"],[101,"Critical","#fb2c36"]];
const bandOf=v=>BANDS.find(b=>v<b[0]);
const hasTime=e=>e.d.includes("T");
// a date-only report is placed at midday UTC, never later than its own snapshot
const T=e=>e.t??(e.t=hasTime(e)?Date.parse(e.d.replace(/(\d\d:\d\d)Z$/,"$1:00Z")):Math.min(Date.parse(e.d+"T12:00:00Z"),e.found||Date.parse(B.compiled)));
const fmtD=(t,o)=>new Date(t).toLocaleDateString("en-GB",{timeZone:"UTC",day:"numeric",month:"short",...o});
const when=e=>{const h=(Date.now()-T(e))/H;if(!hasTime(e))return fmtD(T(e));return h<1?Math.max(1,Math.round(h*60))+"m ago":h<24?Math.floor(h)+"h ago":fmtD(T(e))+" "+new Date(T(e)).toISOString().slice(11,16)+"Z"};
const meter=(v,c)=>`<div class="meter" style="--lvl:${c}">${[0,1,2,3].map(i=>`<u><b style="width:${Math.max(0,Math.min(100,(v-i*25)*4))}%"></b></u>`).join("")}<em style="left:${Math.min(99.5,v)}%"></em></div>`;
let events=[...B.events], f={range:"all",cat:"all",high:false,q:"",place:null}, sel=-1, lastSweep=null;
const sorted=()=>events.sort((a,b)=>T(b)-T(a));

function score(at=Date.now()){
  const w=events.filter(e=>T(e)<=at&&at-T(e)<48*H), k=w.filter(e=>KINETIC.includes(e.cat));
  const sev=k.length?d3.mean(k,e=>e.sev):0, cats=new Set(k.map(e=>e.cat)).size, places=new Set(w.map(e=>e.place)).size;
  const state=k.filter(e=>e.cat==="strike"&&e.sev>=8).length, fresh=w.length?d3.mean(w,e=>Math.max(0,1-(at-T(e))/(48*H))):0;
  const parts=[["Severity of military events",sev/10*30,30],["Range of event types",cats/4*15,15],["Geographic spread",Math.min(1,places/8)*15,15],["Volume of reports",Math.min(1,w.length/100)*15,15],["Strikes on a state's territory",Math.min(1,state/5)*10,10],["Freshness",fresh*15,15]];
  return {v:Math.round(d3.sum(parts,p=>p[1])),parts,w,k,sev,cats,places};
}
function top(){
  const now=Date.now(), s=score(now), p=score(now-DAY), b=bandOf(s.v), up=s.v-p.v, st=$("situation");
  st.style.setProperty("--lvl",b[2]);$("score").textContent=s.v;$("band").textContent=b[1].toUpperCase();
  $("trend").textContent=up>4?"↑ Escalating":up<-4?"↓ Easing":"→ Steady";$("meter").outerHTML=meter(s.v,b[2]).replace('class="meter"','id="meter" class="meter"');
  const d1=events.filter(e=>now-T(e)<DAY), h1=d1.filter(e=>e.sev>=7).length;
  $("headline").textContent=`${b[1]}${up>4?" and rising":up<-4?" and easing":""}: ${d1.length} reports in the last 24h, ${h1} high-severity.`;
  $("factors").innerHTML=[`Average severity ${s.sev.toFixed(1)}/10 across ${s.k.length} armed or military reports (48h)`,`${s.cats} of 4 military categories active`,`${s.places} places reporting activity (48h)`].map(x=>`<li>${x}</li>`).join("");
  const n=d3.range(14).map(i=>events.filter(e=>{const g=Math.floor((now-T(e))/DAY);return g===13-i}).length), x=i=>4+i*142/13, y=v=>23-v/(d3.max(n)||1)*19;
  $("spark").innerHTML=`<path d="M${n.map((v,i)=>x(i)+" "+y(v)).join("L")}" fill="none" stroke="#f4f6f6" stroke-width="2"/>`+n.map((v,i)=>`<rect x="${x(i)-5}" width="10" height="26" fill="transparent"><title>${fmtD(now-(13-i)*DAY)}: ${v}</title></rect>`).join("");
  const hi=events.filter(e=>e.sev>=7);$("showHigh").textContent=`Show all (${hi.length})`;
  $("hot").innerHTML=hi.slice(0,4).map(e=>`<li><button data-u="${esc(e.url)}"><span class="mut">${when(e).replace(" ago","").slice(0,7)}</span><span><i class="dot" style="--c:${CATS[e.cat][1]}"></i>${esc(e.title)}</span><span class="sev h">SEV ${e.sev}</span></button></li>`).join("");
  return s;
}
const inRange=e=>f.range==="all"||Date.now()-T(e)<{"24h":1,"7d":7,"30d":30}[f.range]*DAY;
const match=(e,c=true)=>inRange(e)&&(!c||f.cat==="all"||e.cat===f.cat)&&(!f.high||e.sev>=7)&&(!f.q||(e.title+" "+e.sum+" "+e.place+" "+e.src).toLowerCase().includes(f.q));
function filters(){
  $("range").innerHTML=["24h","7d","30d","all"].map(r=>`<button data-r="${r}" aria-pressed="${f.range===r}">${r==="all"?"All":r}</button>`).join("");
  const r=events.filter(inRange), b=(k,l,c,n,on)=>`<button data-c="${k}" aria-pressed="${on}">${c?`<i class="dot" style="--c:${c}"></i>`:""}${l} <span class="mut">(${n})</span></button>`;
  $("cats").innerHTML=b("high","High severity","#fb2c36",r.filter(e=>e.sev>=7).length,f.high)+b("all","All events","",r.length,f.cat==="all")+Object.entries(CATS).map(([k,[l,c]])=>b(k,l,c,r.filter(e=>e.cat===k).length,f.cat===k)).join("");
}
function feed(){
  const all=events.filter(e=>match(e)&&(!f.place||f.place.some(x=>x.url===e.url))),L=all.slice(0,250);$("n").textContent=`(${all.length})`;$("clear").hidden=!f.place;let last="";sel=-1;
  const today=new Date().toISOString().slice(0,10);
  $("feed").innerHTML=L.map(e=>{const k=new Date(T(e)).toISOString().slice(0,10),h=k!==last?`<div class="day">${k===today?"Today":fmtD(T(e),{weekday:"short",year:"numeric"})}</div>`:"";last=k;
    return h+`<article data-u="${esc(e.url)}"><header><span class="cat"><i class="dot" style="--c:${CATS[e.cat][1]}"></i>${CATS[e.cat][0]}</span><span>${esc(e.src)}</span><span>${when(e)}</span><span class="sev ${e.sev>=7?"h":""}">SEV ${e.sev}</span></header><h3><a href="${esc(e.url)}">${esc(e.title)}</a></h3>${e.sum?`<p>${esc(e.sum)}</p>`:""}<p>${esc(e.place)}</p></article>`}).join("")||`<article><h3>No events match</h3><p>Try a wider time range or clear the search.</p></article>`;
}
function pick(u){const a=[...document.querySelectorAll("#feed article")],i=a.findIndex(x=>x.dataset.u===u);if(i<0)return;a.forEach(x=>x.classList.remove("sel"));a[i].classList.add("sel");sel=i;const fd=$("feed");fd.scrollTop+=a[i].getBoundingClientRect().top-fd.getBoundingClientRect().top-34}

// ---- map ----
const R=3440.065, rad=Math.PI/180, nm=(a,b)=>{const x=Math.sin((b[1]-a[1])*rad/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2;return Math.round(2*R*Math.asin(Math.sqrt(x)))};
const HAV=[-82.35,23.13], svg=d3.select("#map"), gC=svg.append("g"), gL=svg.append("g"), gP=svg.append("g"), gE=svg.append("g");
let proj=d3.geoMercator(), z=d3.zoomIdentity, geo=null, posture=true;
const at=p=>{const q=proj(p);return [z.applyX(q[0]),z.applyY(q[1])]};
const zoom=d3.zoom().scaleExtent([.35,14]).filter(e=>e.touches?e.touches.length>1:!e.ctrlKey&&!e.button||e.type==="wheel").on("zoom",e=>{z=e.transform;gC.attr("transform",z);marks()});
svg.call(zoom).on("dblclick.zoom",null);
svg.on("mousemove",ev=>{const c=proj.invert(z.invert(d3.pointer(ev)));$("coord").textContent=`${Math.abs(c[1]).toFixed(1)}°${c[1]<0?"S":"N"} ${Math.abs(c[0]).toFixed(1)}°${c[0]<0?"W":"E"} · ${nm(c,HAV).toLocaleString("en-US")} NM from Havana`}).on("mouseleave",()=>$("coord").textContent="Made with Natural Earth");
function tip(ev,html){const t=$("tip"),b=$("mapbox").getBoundingClientRect();t.innerHTML=html;t.hidden=false;const x=ev.clientX-b.left,y=ev.clientY-b.top;t.style.left=Math.max(4,Math.min(x+14,b.width-t.offsetWidth-8))+"px";t.style.top=Math.max(4,Math.min(y+14,b.height-t.offsetHeight-8))+"px"}
const noTip=()=>$("tip").hidden=true;
const LAB=[["Cuba",-79,21.6],["Venezuela",-66,7],["Colombia",-73,3.6],["Haiti",-72.6,19.2],["Panama",-80.6,8.4],["Ecuador",-78.4,-1.5],["Peru",-75,-10],["Brazil",-52,-10],["Mexico",-102,23.5],["Honduras",-86.6,14.9],["Argentina",-65,-35],["Bolivia",-64.5,-17],["Chile",-71,-30],["Florida",-81.6,28],["Puerto Rico",-66.4,18.2]];
function size(){const m=$("map").getBoundingClientRect(),w=m.width,h=m.height;if(!w)return;proj.fitExtent([[20,40],[w-20,h-30]],{type:"MultiPoint",coordinates:[[-92,30],[-60,-1]]});if(geo)gC.selectAll("path").data(geo.features).join("path").attr("class","country").attr("d",d3.geoPath(proj));marks()}
function marks(){
  gL.selectAll("text").data(LAB).join("text").attr("class","lab").text(d=>d[0]).attr("x",d=>at([d[1],d[2]])[0]).attr("y",d=>at([d[1],d[2]])[1]+26);
  const g=[];for(const e of events.filter(e=>match(e))){const p=at([e.lon,e.lat]);let c=g.find(c=>Math.hypot(c.x-p[0],c.y-p[1])<40);c?c.ev.push(e):g.push({x:p[0],y:p[1],ev:[e]})}
  gE.selectAll("g.mk").data(g).join(en=>{const a=en.append("g").attr("class","mk");a.append("circle").attr("class","o");a.append("g").attr("class","ring");a.append("text");return a}).each(function(c){
    const r=Math.min(32,13+Math.sqrt(c.ev.length)*3), n=d3.select(this).attr("transform",`translate(${c.x},${c.y})`), by=d3.rollups(c.ev,v=>v.length,e=>e.cat).sort((a,b)=>b[1]-a[1]), area=c.ev.every(e=>e.acc==="area");
    n.select(".o").attr("r",r).attr("fill","#0a0d0ee6").attr("stroke",area?"#a3acad":"none").attr("stroke-dasharray","3 3");
    const arc=d3.arc().innerRadius(r-4).outerRadius(r-1).padAngle(by.length>1?.12:0);
    n.select(".ring").selectAll("path").data(d3.pie().sort(null).value(d=>d[1])(by)).join("path").attr("d",arc).attr("fill",d=>CATS[d.data[0]][1]);
    n.select("text").text(c.ev.length);
    n.on("mousemove",ev=>tip(ev,`<b>${esc([...new Set(c.ev.map(e=>e.place))].slice(0,3).join("; "))}</b><br>${by.map(d=>`<i class="dot" style="--c:${CATS[d[0]][1]}"></i>${CATS[d[0]][0]}: ${d[1]}`).join("<br>")}<br><span class="mut">Click to filter the feed</span>`)).on("mouseleave",noTip).on("click",()=>{f.place=c.ev;feed();noTip();if(innerWidth<=760)$("feedbox").scrollIntoView({behavior:"smooth"})})});
  gP.selectAll("path").data(posture?B.posture:[]).join("path").attr("d",d=>d3.symbol(d[4]==="ship"?d3.symbolTriangle:d3.symbolSquare,60)()).attr("fill","#f4f6f6").attr("stroke","#0a0d0e").attr("stroke-width",2).attr("transform",d=>`translate(${at([d[3],d[2]])})`).on("mousemove",(ev,d)=>tip(ev,`<b>${esc(d[0])}</b><br>${esc(d[1])}<br>${nm([d[3],d[2]],HAV)} NM from Havana`)).on("mouseleave",noTip);
}
$("legend").innerHTML=Object.values(CATS).map(c=>`<span><i class="dot" style="--c:${c[1]}"></i>${c[0]}</span>`).join("")+`<span>◌ Area-level reports</span><label><input type="checkbox" id="post" checked> ■ Sites ▲ ship</label>`;
$("post").onchange=e=>{posture=e.target.checked;marks()};
$("zin").onclick=()=>svg.call(zoom.scaleBy,1.6);$("zout").onclick=()=>svg.call(zoom.scaleBy,1/1.6);$("zreset").onclick=()=>svg.call(zoom.transform,d3.zoomIdentity);
const full=()=>document.fullscreenElement?document.exitFullscreen():$("mapbox").requestFullscreen?.().catch(()=>note("Full screen isn't available here."));$("full").onclick=full;
const mapRO=new ResizeObserver(size);mapRO.observe($("mapbox"));
fetch("geo.json").then(r=>r.json()).then(g=>{geo=g;size();drawTraffic()}).catch(()=>$("coord").textContent="Basemap unavailable; positions shown without it");

// ---- lower panels ----
let dayI=0;
function lower(s){
  const now=Date.now(), recent=events.filter(e=>now-T(e)<DAY).length, base=events.filter(e=>now-T(e)<30*DAY).length/30;
  const days=d3.range(5).map(i=>{const rate=base+(recent-base)*Math.exp(-i/3);return {i,rate,v:Math.round(s.v*(.6+.4*Math.exp(-i/3)))}});
  $("days").innerHTML=days.map(d=>{const b=bandOf(d.v);return `<button data-i="${d.i}" aria-pressed="${dayI===d.i}"><span>${d.i?fmtD(now+d.i*DAY,{weekday:"short"}):"Today"}</span>${meter(d.v,b[2])}<span>${b[1]}</span></button>`}).join("");
  const d=days[dayI];$("dayinfo").textContent=`Pattern level ${d.v}/100, from about ${d.rate.toFixed(1)} reports a day. The last 24h rate is assumed to fade toward the 30-day average of ${base.toFixed(1)} a day. Reports before the monitor started are thinly covered, so confidence is low at first.`;
  const n=events.length;$("ctotal").textContent=n+" total";
  $("cbars").innerHTML=Object.entries(CATS).map(([k,c])=>[c,events.filter(e=>e.cat===k).length]).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="bar"><div><span>${c[0]}</span><span><span class="mut">${Math.round(v/n*100)}%</span> &nbsp;<b>${v}</b></span></div><u><b style="--c:${c[1]};width:${v/n*100}%"></b></u></div>`).join("");
  const G={"Official / primary":/southcom|war\.gov|navy\.mil|af\.mil|faa\.gov|un\.org|state\.gov|whitehouse/,"Defense press":/usni|defensescoop|stripes|marinecorpstimes|aviationist|militarytimes|breakingdefense|twz|defensenews|defenseone|military\.com|armyrecognition|Task & Purpose|DroneXL/,"Regional & Latin American":/haitiantimes|colombiaone|todoalicante|riotimes|jamaica|insightcrime|dialogo|mercopress|eltoque|14ymedio|elpais|infobae|Latin Times|InSight Crime|Cayman|Antigua/,"South Florida":/local10|nbcmiami|miami|wsvn|cbs12|Local 10/};
  const src=d3.rollups(events,v=>v,e=>e.src).map(([name,v])=>({name,v,g:Object.keys(G).find(k=>G[k].test((v[0].host||v[0].url)+" "+name))||"International & national media"}));
  $("stotal").textContent=src.length+" outlets cited";
  $("slist").innerHTML=d3.groups(src,x=>x.g).sort((a,b)=>b[1].length-a[1].length).map(([g,l])=>`<details><summary>${esc(g)}<span class="mut">${l.length} outlet${l.length>1?"s":""}</span></summary>${l.sort((a,b)=>b.v.length-a.v.length).map(x=>`<p>${esc(x.name)} · ${x.v.length} report${x.v.length>1?"s":""}, latest ${fmtD(d3.max(x.v,T))}</p>`).join("")}</details>`).join("");
}
$("days").onclick=e=>{const b=e.target.closest("button");if(b){dayI=+b.dataset.i;lower(score())}};
const A=(u,t)=>`<a href="${u}">${t}</a>`;
const U={usni:"https://news.usni.org/2026/12/28/u-s-f-35s-strike-cuban-drone-facilities-in-havana-officials-say",wiki:"https://en.wikipedia.org/wiki/United_States_strikes_on_alleged_drug_traffickers_during_Operation_Southern_Spear",upi:"https://www.upi.com/Top_News/World-News/2026/12/23/latam-us-two-killed-boat-strike/3021798002336",aj:"https://aljazeera.com/news/2026/12/23/us-military-kills-two-people-in-strike-on-alleged-drug-boat-in-caribbean",ven:"https://en.wikipedia.org/wiki/2026_United_States_intervention_in_Venezuela",haiti:"https://www.aljazeera.com/news/2026/12/15/un-rights-chief-decries-death-toll-of-nearly-300-in-haiti-anti-gang-drive",axios:"https://www.axios.com/2026/12/28/cuba-us-airstrikes-havana-president-response",faa:"https://www.local10.com/news/world/2026/12/28/faa-bans-us-airlines-from-cuban-airspace-until-2-pm/",ext:"https://www.nacionale.com/en/articles/how-long-is-faa-ban-cuban-airspace-american-airlines-cuba-flights-jamaica-mexico",av:"https://www.aviacionline.com/english/commercial-aviation/latin-america-and-caribbean/central-america-and-caribbean/caribbean/flights-to-cuba-cancelled-and-rescheduled-after-a-us-military-operation-in-havana_a6b325d865854ea63b1483a85",cbs:"https://www.cbsnews.com/news/american-airlines-cuba-flights-canceled-faa-airspace-ban/",wsvn:"https://wsvn.com/news/us-world/cuba-military-capabilities-analysis/",ax2:"https://www.axios.com/2026/12/28/cuba-drone-program-us-strikes",cnbc:"https://www.cnbc.com/2026/12/28/oil-futures-stabilize-after-spike-following-us-strike-on-cuba.html",blaze:"https://blazetrends.com/brent-crude-stabilizes-at-90-61-after-us-strike-on-cuba/",forbes:"https://www.forbesmiddleeast.com/money/markets/us-strikes-cuba-as-trump-warns-of-stronger-attack",cfr:"https://www.cfr.org/global-conflict-tracker/conflict/u-s-confrontation-with-cuba",stripes:"https://www.stripes.com/theaters/americas/2026-04-14/us-strike-boat-death-toll-21379420.html",usni2:"https://news.usni.org/2026/06/01/at-least-200-people-killed-in-u-s-strikes-on-suspected-drug-boats",inter:"https://theintercept.com/2026/09/02/military-boat-strikes-killings-year/",avi:"https://theaviationist.com/2026/12/26/u-s-military-assets-surge-closer-to-cuba-amid-rising-tensions/",mct:"https://www.marinecorpstimes.com/news/your-marine-corps/2026/12/28/pentagon-reinforced-guantanamo-bay-ahead-of-us-strikes-on-cuba/",ajship:"https://www.aljazeera.com/news/2026/12/27/tracking-the-us-warship-spotted-off-cuba"};
$("notices").innerHTML=[["Closed to U.S. operators","FAA notice A0059/26, all altitudes",U.av,"Aviacionline"],["From 07:00 UTC, 28 Dec","First notice ran to 19:00 UTC",U.faa,"Local 10"],["Extended to 9 a.m. Tuesday","Time zone not stated in the report",U.ext,"Nacionale"],["American, Delta, others","Cuba flights cancelled or suspended",U.cbs,"CBS News"]].map(x=>`<div><b>${x[0]}</b>${x[1]}<br>${A(x[2],x[3])}</div>`).join("");
const tbl=(h,r)=>`<div class="scroll"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join("")}</tr></thead><tbody>${r.map(q=>`<tr>${q.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const places=[["Key West",24.55,-81.78],["Miami",25.77,-80.19],["Guantánamo Bay",19.91,-75.13],["Nassau",25.05,-77.35],["Cancún",21.16,-86.85],["Kingston",17.97,-76.79],["Port-au-Prince",18.54,-72.34],["San Juan",18.47,-66.11],["Caracas",10.48,-66.9],["Panama City",8.98,-79.52]];
$("ref").innerHTML=[
["Casualties",["Boat strikes, killed <b>262</b>","Havana strike, injured <b>1</b>","as of 22–28 Dec 2026"],tbl(["Event","Reported figure","Source"],[
 ["Strike on Havana, 28 Dec 2026","1 injured, per Cuba's government. No U.S. casualties reported.",A(U.axios,"Axios")],
 ["Boat strikes, Sept 2025 to 22 Dec 2026","At least 262 killed, including 15 missing and presumed dead. Al Jazeera gives at least 258.",A(U.wiki,"Wikipedia")+", "+A(U.aj,"Al Jazeera")],
 ["Raid on Caracas, 3 Jan 2026","32 Cuban personnel, per Cuba's government. Venezuelan military deaths are given as 23 or 47. Two civilians. Seven U.S. personnel injured.",A(U.ven,"Wikipedia")],
 ["Carrefour operation, Haiti, 2–10 Dec 2026","At least 297 killed and 150 injured, per the UN. Not a U.S. operation.",A(U.haiti,"Al Jazeera")]])],
["Boat-strike campaign",["Acknowledged strikes <b>79 to 87</b>","Killed <b>258 to 262</b>"],`<svg id="boat" height="240" style="width:100%" role="img" aria-label="Reported cumulative deaths in boat strikes, April to December 2026"></svg>`+tbl(["Reported on","Cumulative killed","Source"],[["14 Apr 2026","174",A(U.stripes,"Stars and Stripes")],["1 Jun 2026","200",A(U.usni2,"USNI News")],["2 Sep 2026","227",A(U.inter,"The Intercept")],["22 Dec 2026","262",A(U.wiki,"Wikipedia")]])+`<p>Counts come from different outlets and differ on whether the missing are included. ${A(U.upi,"UPI")} counts 79 acknowledged strikes. Wikipedia counts at least 87.</p>`],
["U.S. force posture",["Aircraft types named <b>5</b>","Ships reported <b>2</b>"],tbl(["Asset","What is reported","Source"],[["F-35A","Four struck the Havana naval base with GBU-39 bombs",A(U.usni,"USNI News")],["F-15E, A-10, KC-46, KC-135","Used in the operation, per Gen. Caine",A(U.usni,"USNI News")],["USS Hershel \"Woody\" Williams (ESB-4)","About 6.5 NM off Playa Covarrubias, Cuba, reported 27 Dec",A(U.ajship,"Al Jazeera")],["USNS Comfort (T-AH-20)","Left Miami to the southeast on 25 Dec. Position not known.",A(U.avi,"The Aviationist")],["Naval Station Guantanamo Bay","Reinforced before the strikes. Number not disclosed.",A(U.mct,"Marine Corps Times")]])],
["Cuban military capability",["Assessed as <b>limited</b>"],tbl(["Area","Assessment","Source"],[["Overall","IISS describes obsolete equipment, low availability and a largely conscript force",A(U.wsvn,"CNN via WSVN")],["Air defence","Soviet-era SA-2 and SA-3 systems",A(U.wsvn,"CNN via WSVN")],["Drones","Axios reported in May that U.S. intelligence put the total above 300, from Russia and Iran. Unconfirmed. Photos released by U.S. officials show small, basic drones.",A(U.ax2,"Axios")]])],
["Distances from Havana",["Key West <b>"+nm(HAV,[-81.78,24.55])+" NM</b>","Miami <b>"+nm(HAV,[-80.19,25.77])+" NM</b>"],tbl(["To","Distance"],places.map(p=>[p[0],nm(HAV,[p[2],p[1]]).toLocaleString("en-US")+" NM"]))+"<p>Great-circle distances, calculated between city centres.</p>"],
["Oil & economic impact",["Brent <b>about $91</b>","28 Dec 2026"],tbl(["Measure","Reported","Source"],[["Brent crude","$90.61 after a brief rise of about $1",A(U.blaze,"Blaze Trends")+", "+A(U.cnbc,"CNBC")],["U.S. stock futures","Lower, with Nasdaq-100 futures down 0.91%",A(U.forbes,"Forbes Middle East")],["Cuba's fuel supply","U.S. oil blockade since January 2026, with repeated nationwide blackouts",A(U.cfr,"CFR")]])],
["U.S. military action in the region",["<b>1961 to 2026</b>","Historical"],tbl(["Date","Operation"],[["Apr 1961","Bay of Pigs invasion, Cuba (CIA-backed exile force)"],["Oct 1962","Cuban Missile Crisis naval quarantine"],["Apr 1965","Intervention in the Dominican Republic"],["Oct 1983","Operation Urgent Fury, Grenada"],["Dec 1989","Operation Just Cause, Panama"],["Sep 1994","Operation Uphold Democracy, Haiti"],["Sep 2025","Boat strikes begin, later Operation Southern Spear"],["3 Jan 2026","Raid on Caracas and capture of Nicolás Maduro"],["28 Dec 2026","F-35 strike on Havana"]])]
].map(([t,m,b])=>`<details><summary>${t}${m.map(x=>`<span>${x}</span>`).join("")}</summary><div class="body">${b}</div></details>`).join("");
function boat(){const s=$("boat"),w=s.clientWidth;if(!w)return;const d=[["2026-04-14",174],["2026-06-01",200],["2026-09-02",227],["2026-12-22",262]].map(a=>[Date.parse(a[0]),a[1]]),x=d3.scaleUtc([Date.parse("2026-04-01"),Date.parse("2026-12-31")],[36,w-30]),y=d3.scaleLinear([0,300],[210,14]);
 s.innerHTML=[0,100,200,300].map(v=>`<line x1="36" x2="${w-10}" y1="${y(v)}" y2="${y(v)}" stroke="#bed2d21c"/><text x="28" y="${y(v)+4}" fill="#a3acad" font-size="12" text-anchor="end">${v}</text>`).join("")+x.ticks(w<500?4:8).map(t=>`<text x="${x(t)}" y="230" fill="#a3acad" font-size="12" text-anchor="middle">${d3.utcFormat("%b")(t)}</text>`).join("")+`<path d="${d3.line(p=>x(p[0]),p=>y(p[1]))(d)}" fill="none" stroke="#c98500" stroke-width="2"/>`+d.map(p=>`<circle cx="${x(p[0])}" cy="${y(p[1])}" r="5" fill="#c98500" stroke="#111718" stroke-width="2"><title>${fmtD(p[0])}: ${p[1]} killed</title></circle><text x="${x(p[0])}" y="${y(p[1])-11}" fill="#f4f6f6" font-size="13" text-anchor="middle">${p[1]}</text>`).join("")}
const boatRO=new ResizeObserver(boat);boatRO.observe($("boat"));

// ---- controls ----
function render(){sorted();const s=top();filters();feed();marks();lower(s);
  $("live").classList.toggle("on",!!lastSweep&&Date.now()-lastSweep<3*H);$("liveWord").textContent=lastSweep&&Date.now()-lastSweep<3*H?"LIVE":lastSweep?"OLD DATA":"WAITING";
  const t=lastSweep||Date.parse(B.compiled),m=Math.round((Date.now()-t)/6e4);$("liveText").textContent=m<1?"updated just now":m<60?`updated ${m}m ago`:`updated ${fmtD(t)} ${new Date(t).toISOString().slice(11,16)}Z`}
const note=m=>{$("msg").textContent=m;$("msg").hidden=!m};
const dlg=h=>{$("dlgBody").innerHTML=h;$("dlg").showModal()};$("dlgX").onclick=()=>$("dlg").close();
const keys=()=>dlg("<h2>Keyboard shortcuts</h2><p>/ search · R refresh · F full-screen map · ↑ ↓ move through events · Enter open the selected event · Esc close or clear</p>");$("help").onclick=keys;
$("how").onclick=()=>{const s=score();dlg("<h2>How the score works</h2><p class='mut'>It covers reports from the last 48 hours and adds six parts, up to 100. Severity is set by simple headline rules, so the score shows direction, not measurement.</p>"+tbl(["Part","Score"],s.parts.map(p=>[p[0],p[1].toFixed(1)+" / "+p[2]]))+`<p class="mut">0–24 low, 25–49 elevated, 50–74 high, 75 and over critical.</p>`)};
$("range").onclick=e=>{const b=e.target.closest("button");if(b){f.range=b.dataset.r;f.place=null;render()}};
$("cats").onclick=e=>{const b=e.target.closest("button");if(!b)return;const c=b.dataset.c;if(c==="high")f.high=!f.high;else{f.cat=c;if(c==="all")f.high=false}f.place=null;render()};
$("showHigh").onclick=()=>{f={...f,range:"all",cat:"all",high:true,place:null};render()};$("clear").onclick=()=>{f.place=null;feed()};
$("hot").onclick=e=>{const b=e.target.closest("button");if(!b)return;f={range:"all",cat:"all",high:false,q:"",place:null};$("q").value="";render();pick(b.dataset.u)};
$("q").oninput=e=>{f.q=e.target.value.trim().toLowerCase();f.place=null;feed();marks()};
addEventListener("keydown",e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const typing=/INPUT|TEXTAREA/.test(e.target.tagName);
  if(e.key==="Escape"){if(f.q){f.q=$("q").value="";render()}$("q").blur();return}if(typing||$("dlg").open)return;
  if(e.key==="/"){e.preventDefault();$("q").focus()}else if(e.key==="?")keys();else if(e.key==="r"&&!$("sweep").disabled)sweep();else if(e.key==="f")full();
  else if((e.key==="ArrowDown"||e.key==="ArrowUp")&&$("feedbox").contains(e.target)){e.preventDefault();const a=document.querySelectorAll("#feed article");sel=Math.max(0,Math.min(a.length-1,sel+(e.key==="ArrowDown"?1:-1)));pick(a[sel].dataset.u)}
  else if(e.key==="Enter"&&e.target===$("feed"))document.querySelector("#feed .sel a")?.click()});

// ---- live data from this site's own server ----
const norm=u=>{try{const x=new URL(u);return x.protocol==="https:"?x.href:""}catch{return""}};
let loading=false;
async function load(tell){
  if(loading)return;loading=true;
  try{const r=await fetch("data/latest.json",{cache:"no-cache"});if(!r.ok)throw 0;const j=await r.json(),have=new Set();
    traffic=j;drawTraffic();events=[...j.events,...B.events].filter(e=>{const k=norm(e.url);return k&&CATS[e.cat]&&!have.has(k)&&have.add(k)});lastSweep=j.checked||null;
    if(!$("feedbox").matches(":hover,:focus-within")||tell||first){render();first=false}
    note(j.checked&&j.ok<j.total/2?"Some news searches are failing, so new reports may be missing.":"");
  }catch{note("Couldn't load the latest data. Showing the last reports loaded.");render()}
  loading=false}
let first=true;
$("sweep").onclick=()=>load(true);const sweep=()=>load(true);

// ---- aircraft and ships ----
let traffic={},milOnly=false;
const stamp=t=>new Date(t).toLocaleDateString("en-GB",{timeZone:"UTC",day:"numeric",month:"short"})+" "+new Date(t).toISOString().slice(11,16)+"Z";
const mapLayers={};
function tmap(id,list,box,fill,label,shape="M0-8L5 6L0 3L-5 6Z",sel=null,pick=null){
  const el=$(id),w=el.clientWidth,h=el.clientHeight;if(!w||!geo)return;
  let m=mapLayers[id];if(!m){const s=d3.select(el);m=mapLayers[id]={s,land:s.append("g"),dots:s.append("g"),ring:s.append("circle").attr("r",15).attr("fill","none").attr("stroke","#ffd236").attr("stroke-width",2).attr("pointer-events","none"),z:d3.zoomIdentity};
    // A tap selects the nearest target within a finger's width.
    s.on("click",e=>{const[x,y]=d3.pointer(e,el);let best=null,far=26;for(const d of m.list){const p=m.at(d),q=Math.hypot(p[0]-x,p[1]-y);if(q<far){far=q;best=d}}m.pick(best)});
    m.zoom=d3.zoom().scaleExtent([.3,60]).filter(e=>e.touches?e.touches.length>1:(!e.ctrlKey&&!e.button)||e.type==="wheel").on("zoom",e=>{m.z=e.transform;m.draw()});s.call(m.zoom)}
  m.list=list;m.pick=pick;
  m.draw=()=>{const pr=d3.geoMercator().fitExtent([[10,10],[w-10,h-10]],{type:"MultiPoint",coordinates:box});m.pr=pr;m.at=d=>m.z.apply(pr([d.lon,d.lat]));const on=list.find(d=>d.id===sel);m.ring.attr("display",on?null:"none");if(on)m.ring.attr("transform",`translate(${m.at(on)})`);
    m.land.attr("transform",m.z).selectAll("path").data(geo.features).join("path").attr("class","country").attr("d",m.w===w?function(){return this.getAttribute("d")}:d3.geoPath(pr));m.w=w;
    m.dots.selectAll("path").data(list,d=>d.id).join("path").attr("d",shape).attr("fill",fill).attr("stroke","#0a0d0e").attr("transform",d=>{const q=m.z.apply(pr([d.lon,d.lat]));return `translate(${q}) rotate(${+d.dir||0})`}).selectAll("title").data(d=>[d]).join("title").text(label)};
  m.draw()}
const notes=(id,l)=>$(id).innerHTML=(l||[]).map(n=>`<li class="${n.level==="watch"?"watch":""}">${n.level==="watch"?"<b>Unusual or notable:</b> ":""}${esc(n.text)}</li>`).join("");
function line(id,pts,color,unit){const el=$(id),w=el.clientWidth;if(!w)return;if(pts.length<2){el.innerHTML=`<text x="0" y="20" fill="#a3acad" font-size="13">The history chart starts after a few checks.</text>`;return}
  const x=d3.scaleUtc(d3.extent(pts,p=>p[0]),[34,w-8]),y=d3.scaleLinear([0,d3.max(pts,p=>p[1])||1],[84,8]),mx=y.domain()[1];
  el.innerHTML=[0,mx].map(v=>`<line x1="34" x2="${w-8}" y1="${y(v)}" y2="${y(v)}" stroke="#bed2d21c"/><text x="28" y="${y(v)+4}" text-anchor="end" fill="#a3acad" font-size="12">${Math.round(v)}</text>`).join("")+`<path d="${d3.line(p=>x(p[0]),p=>y(p[1]))(pts)}" fill="none" stroke="${color}" stroke-width="2"/>`+x.domain().map((t,i)=>`<text x="${i?w-8:34}" y="104" text-anchor="${i?"end":"start"}" fill="#a3acad" font-size="12">${fmtD(t)}</text>`).join("")+pts.map(p=>`<circle cx="${x(p[0])}" cy="${y(p[1])}" r="6" fill="transparent"><title>${stamp(p[0])}: ${p[1]} ${unit}</title></circle>`).join("")}
const facts=l=>`<dl>${l.filter(x=>x[1]!==""&&x[1]!=null).map(([k,v])=>`<dt>${k}</dt><dd>${esc(String(v))}</dd>`).join("")}</dl>`;
const ll=d=>`${Math.abs(d.lat).toFixed(2)}°${d.lat<0?"S":"N"} ${Math.abs(d.lon).toFixed(2)}°${d.lon<0?"W":"E"}, ${nm([d.lon,d.lat],HAV)} NM from Havana`;
const hdg=v=>v==null?"":String(Math.round(v)%360).padStart(3,"0")+"°";
// aircraft: details come with the page's own data
const SQ={7500:"hijack code",7600:"radio failure code",7700:"emergency code"};let airSel=null;
function drawAirMap(){
  const a=traffic.air,list=(a?.list||[]).filter(p=>!milOnly||p.mil),p=list.find(p=>p.id===airSel);
  tmap("air-map",list,[[-103,29],[-58,4]],p=>p.mil?"#ef4444":"#d0d6d6",p=>`${p.call||p.id} ${p.type}`,undefined,airSel,p=>{airSel=p?p.id:null;drawAirMap()});
  $("air-sel").innerHTML=!p?`<span class="mut">${airSel?"That aircraft isn't in the latest check. ":""}Tap an aircraft for details. Zoom in to separate crowded ones.</span>`:`<h4>${esc(p.call||"No callsign")}${p.mil?" (military)":""}</h4>`+facts([
    ["Aircraft",p.desc||p.type||"Type unknown"],["Registration",p.reg],["Altitude",p.alt==="ground"?"On the ground":p.alt===null?"Unknown":p.alt.toLocaleString("en-US")+" ft"+(p.vr>300?", climbing":p.vr<-300?", descending":"")],
    ["Speed",p.kt+" kt"],["Track",hdg(p.dir)],["Squawk",p.sq?p.sq+(SQ[p.sq]?` (${SQ[p.sq]})`:""):""],["Position",ll(p)],["Heard",stamp(a.at-(p.age||0)*1e3)]])+
    `<div class="row"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://globe.adsbexchange.com/?icao=${encodeURIComponent(p.id)}">Follow live ↗</a><button id="air-x">Close</button></div>`;
  if(p)$("air-x").onclick=()=>{airSel=null;drawAirMap()}}
// ships: only counts are stored here. Tapping a circle asks Open Waters for that square, straight from the visitor's browser.
const OW="https://ais.openwaters.io/v1/vessels",NAV=["Under way","At anchor","Not under command","Restricted manoeuvrability","Constrained by draught","Moored","Aground","Fishing","Sailing"];
let cell=null,near=[],seaSel=null,seaMsg="",seaAsk=0;
const vessel=f=>{const p=f.properties;return{id:String(p.mmsi),name:p.name||"",tanker:p.type>=80,kt:p.sog,dir:p.heading??p.cog,cog:p.cog,nav:p.nav_status,flag:p.flag,imo:p.imo,callsign:p.callsign,dest:p.destination,eta:p.eta,at:p.position_at,lon:f.geometry?.coordinates[0],lat:f.geometry?.coordinates[1]}};
async function ask(u){const r=await fetch(u,{signal:AbortSignal.timeout(2e4),referrerPolicy:"no-referrer"});if(r.status===429)throw new Error("Open Waters is limiting requests. Wait a minute and try again.");if(!r.ok)throw new Error("Open Waters didn't answer. Try again later.");return r.json()}
const said=e=>/^Open Waters/.test(e.message)?e.message:"Couldn't reach Open Waters. Try again later.";
function seaZoom(c){const el=$("sea-map"),m=mapLayers["sea-map"];if(!m)return;const w=el.clientWidth,h=el.clientHeight;
  if(!c)return m.s.call(m.zoom.transform,d3.zoomIdentity);
  const a=m.pr([c.lon-.5,c.lat+.5]),b=m.pr([c.lon+.5,c.lat-.5]),k=Math.min(60,.8*Math.min(w/(b[0]-a[0]),h/(b[1]-a[1])));
  m.s.call(m.zoom.transform,d3.zoomIdentity.translate(w/2-k*(a[0]+b[0])/2,h/2-k*(a[1]+b[1])/2).scale(k))}
async function openCell(c){
  const me=++seaAsk;cell=c;near=[];seaSel=null;seaMsg="Loading ships…";drawSeaMap();seaZoom(c);
  try{const j=await ask(`${OW}?bbox=${c.lat-.5},${c.lon-.5},${c.lat+.5},${c.lon+.5}&kind=vessel&type=70-89&max_age=30m`);if(me!==seaAsk)return;
    near=j.features.map(vessel).filter(v=>Number.isFinite(v.lat)&&Number.isFinite(v.lon));seaMsg=near.length?"":"No cargo ships or tankers are being heard here right now."}
  catch(e){if(me!==seaAsk)return;seaMsg=said(e)}
  drawSeaMap()}
async function openShip(v){
  seaSel=v?v.id:null;drawSeaMap();if(!v||v.full)return;
  try{const d=vessel(await ask(`${OW}/${v.id}`));for(const k in d)if(d[k]!=null&&d[k]!==""&&k!=="id"&&k!=="tanker")v[k]=d[k];v.full=true}catch(e){v.err=said(e)}
  if(seaSel===v.id)drawSeaMap()}
function drawSeaMap(){
  const s=traffic.ships;if(s?.state!=="ok")return;const box=[[-88,28],[-60,9]],el=$("sea-sel");
  if(!cell){tmap("sea-map",s.cells.map(c=>({...c,id:c.lat+","+c.lon})),box,c=>c.tankers*2>c.n?"#c98500":"#3987e5",c=>`${c.n} ship${c.n===1?"":"s"}, ${c.tankers} tanker${c.tankers===1?"":"s"}`,
      c=>{const r=Math.min(15,3+2*Math.sqrt(c.n));return `M${-r} 0a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`},null,c=>c&&openCell(c));
    el.innerHTML='<span class="mut">Tap a circle to see the ships there.</span>';return}
  tmap("sea-map",near,box,v=>v.tanker?"#c98500":"#3987e5",v=>v.name||v.id,undefined,seaSel,openShip);
  const v=near.find(v=>v.id===seaSel),tk=near.filter(v=>v.tanker).length;
  el.innerHTML=(v?`<h4>${esc(v.name||"Name unknown")}</h4>`+facts([["Kind",v.tanker?"Tanker":"Cargo ship"],["Flag",v.flag],["Status",NAV[v.nav]],["Speed",v.kt==null?"Unknown":v.kt.toFixed(1)+" kt"],["Course",v.kt>=1?hdg(v.cog):""],["Destination",v.dest||(v.full?"Not given":v.err?"":"Loading…")],["ETA",v.eta?v.eta+"Z":""],["MMSI",v.id],["IMO",v.imo],["Call sign",v.callsign],["Position",ll(v)],["Heard",v.at?stamp(Date.parse(v.at)):""]])+(v.err?`<p class="mut">${esc(v.err)}</p>`:"")
    :`<span class="mut">${esc(seaMsg||`${near.length} ship${near.length===1?"":"s"} here now, ${tk} tanker${tk===1?"":"s"}. Tap one for details, or zoom in to separate them.`)}</span>`)+
    `<div class="row"><button id="sea-back">All areas</button>${v?'<button id="sea-x">Close</button>':""}</div>`;
  $("sea-back").onclick=()=>{seaAsk++;cell=null;near=[];seaSel=null;drawSeaMap();seaZoom(null)};if(v)$("sea-x").onclick=()=>openShip(null)}
function drawTraffic(){
  const a=traffic.air,s=traffic.ships,w=traffic.portwatch,H7=traffic.history||{air:[],sea:[]};
  $("air-status").textContent=!a?"Aircraft data isn't available yet.":`${a.list.length} aircraft at ${stamp(a.at)}, from ${a.source}.${a.stale?" The latest check failed, so this is older.":""}`;
  notes("air-notes",a?.notes);$("areas").innerHTML=a?.areas?tbl(["Area","Aircraft","Military","Usual"],a.areas.map(x=>[esc(x.name),x.n===null?"no data":+x.n,x.n===null?"–":+x.mil,x.usual==null?"–":Math.round(x.usual)])):"";line("air-hist",H7.air.map(h=>[h.t,h.near]),"#3987e5","aircraft within 250 NM");
  drawAirMap();
  const live=s?.state==="ok";$("sea-live").hidden=!live;
  $("sea-status").textContent=live?`${s.total} cargo ships and tankers heard at ${stamp(s.at)}.${s.stale?" The latest check failed, so this is older.":""}`:s?.message||"Ship data isn't available yet.";
  if(live){notes("sea-notes",s.notes);$("lanes").innerHTML=tbl(["Passage","Ships","Tankers","Stopped","Usual"],s.lanes.map(l=>[esc(l.name),+l.n,+l.tankers,+l.stopped,l.usual===null?"–":Math.round(l.usual)]));
    line("sea-hist",H7.sea.map(h=>[h.t,h.sea]),"#3987e5","cargo ships and tankers");
    drawSeaMap()}
  if(w?.state==="ok"){notes("pw-notes",[...w.notes.filter(n=>n.level==="watch"),...(w.notes.some(n=>n.level==="watch")?[]:[{level:"info",text:"No passage or port count is far from its earlier average."}])]);
    $("pw").innerHTML=tbl(["Passage or country","Latest week, a day","Earlier average","Tankers, latest week"],w.list.map(r=>[esc(r.name),(+r.week).toFixed(1),(+r.base).toFixed(1),(+r.tWeek).toFixed(1)]))+`<p class="mut">Latest day covered: ${esc(w.list.map(r=>r.latest).sort()[0])}. The earlier average covers up to 84 days before the latest week.</p>`}
  else{notes("pw-notes",[]);$("pw").innerHTML='<p class="mut">IMF PortWatch is over its request limit right now. Each update tries again.</p>'}}
$("mil").onclick=()=>{milOnly=!milOnly;$("mil").setAttribute("aria-pressed",milOnly);$("mil").textContent=milOnly?"Show all":"Military only";drawTraffic()};
const trRO=new ResizeObserver(drawTraffic);trRO.observe($("air-map"));
// If a newer version of the page has been published, reload once to get it.
const mine=document.documentElement.dataset.v;
async function fresh(){if(!mine||document.hidden)return;try{const r=await fetch("version.txt?"+Date.now(),{cache:"no-store"}),v=r.ok?(await r.text()).trim():"";let was="";try{was=sessionStorage.getItem("v")}catch{return}if(/^[0-9a-f]{7,40}$/.test(v)&&v!==mine&&was!==v){sessionStorage.setItem("v",v);location.reload()}}catch{}}
fresh();addEventListener("visibilitychange",()=>{if(!document.hidden){fresh();load()}});
render();load();setInterval(()=>{if(!document.hidden){fresh();load()}},3e5);
}
