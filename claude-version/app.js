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
  const state=k.filter(e=>e.cat==="strike"&&e.sev>=9).length, fresh=w.length?d3.mean(w,e=>Math.max(0,1-(at-T(e))/(48*H))):0;
  const parts=[["Severity of military events",sev/10*30,30],["Range of event types",cats/4*15,15],["Geographic spread",Math.min(1,places/8)*15,15],["Volume of reports",Math.min(1,w.length/30)*15,15],["Strikes on a state's territory",Math.min(1,state/2)*10,10],["Freshness",fresh*15,15]];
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
  const L=events.filter(e=>match(e)&&(!f.place||f.place.includes(e)));$("n").textContent=`(${L.length})`;$("clear").hidden=!f.place;let last="";sel=-1;
  const today=new Date().toISOString().slice(0,10);
  $("feed").innerHTML=L.map(e=>{const k=new Date(T(e)).toISOString().slice(0,10),h=k!==last?`<div class="day">${k===today?"Today":fmtD(T(e),{weekday:"short",year:"numeric"})}</div>`:"";last=k;
    return h+`<article data-u="${esc(e.url)}"><header><span class="cat"><i class="dot" style="--c:${CATS[e.cat][1]}"></i>${CATS[e.cat][0]}</span><span>${esc(e.src)}</span><span>${when(e)}</span><span class="sev ${e.sev>=7?"h":""}">SEV ${e.sev}</span></header><h3><a href="${esc(e.url)}">${esc(e.title)}</a></h3>${e.sum?`<p>${esc(e.sum)}</p>`:""}<p>${esc(e.place)}${e.found?" · added by a sweep":""}</p></article>`}).join("")||`<article><h3>No events match</h3><p>Try a wider time range or clear the search.</p></article>`;
}
function pick(u){const a=[...document.querySelectorAll("#feed article")],i=a.findIndex(x=>x.dataset.u===u);if(i<0)return;a.forEach(x=>x.classList.remove("sel"));a[i].classList.add("sel");sel=i;const fd=$("feed");fd.scrollTop+=a[i].getBoundingClientRect().top-fd.getBoundingClientRect().top-34}

// ---- map ----
const R=3440.065, rad=Math.PI/180, nm=(a,b)=>{const x=Math.sin((b[1]-a[1])*rad/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin((b[0]-a[0])*rad/2)**2;return Math.round(2*R*Math.asin(Math.sqrt(x)))};
const HAV=[-82.35,23.13], svg=d3.select("#map"), gC=svg.append("g"), gL=svg.append("g"), gP=svg.append("g"), gE=svg.append("g");
let proj=d3.geoMercator(), z=d3.zoomIdentity, geo=null, posture=true;
const at=p=>{const q=proj(p);return [z.applyX(q[0]),z.applyY(q[1])]};
const zoom=d3.zoom().scaleExtent([.35,14]).on("zoom",e=>{z=e.transform;gC.attr("transform",z);marks()});
svg.call(zoom).on("dblclick.zoom",null);
svg.on("mousemove",ev=>{const c=proj.invert(z.invert(d3.pointer(ev)));$("coord").textContent=`${Math.abs(c[1]).toFixed(1)}°${c[1]<0?"S":"N"} ${Math.abs(c[0]).toFixed(1)}°${c[0]<0?"W":"E"} · ${nm(c,HAV).toLocaleString("en-US")} NM from Havana`}).on("mouseleave",()=>$("coord").textContent="Made with Natural Earth");
function tip(ev,html){const t=$("tip"),b=$("mapbox").getBoundingClientRect();t.innerHTML=html;t.hidden=false;const x=ev.clientX-b.left,y=ev.clientY-b.top;t.style.left=Math.max(4,Math.min(x+14,b.width-t.offsetWidth-8))+"px";t.style.top=Math.max(4,Math.min(y+14,b.height-t.offsetHeight-8))+"px"}
const noTip=()=>$("tip").hidden=true;
const LAB=[["Cuba",-79,21.6],["Venezuela",-66,7],["Colombia",-73,3.6],["Haiti",-72.6,19.2],["Panama",-80.6,8.4],["Ecuador",-78.4,-1.5],["Peru",-75,-10],["Brazil",-52,-10],["Mexico",-102,23.5],["Honduras",-86.6,14.9],["Argentina",-65,-35],["Bolivia",-64.5,-17],["Chile",-71,-30],["Florida",-81.6,28],["Puerto Rico",-66.4,18.2]];
function size(){const w=$("mapbox").clientWidth,h=$("mapbox").clientHeight;proj.fitExtent([[20,40],[w-20,h-30]],{type:"MultiPoint",coordinates:[[-92,30],[-60,-1]]});if(geo)gC.selectAll("path").data(geo.features).join("path").attr("class","country").attr("d",d3.geoPath(proj));marks()}
function marks(){
  gL.selectAll("text").data(LAB).join("text").attr("class","lab").text(d=>d[0]).attr("x",d=>at([d[1],d[2]])[0]).attr("y",d=>at([d[1],d[2]])[1]+26);
  const g=[];for(const e of events.filter(e=>match(e))){const p=at([e.lon,e.lat]);let c=g.find(c=>Math.hypot(c.x-p[0],c.y-p[1])<40);c?c.ev.push(e):g.push({x:p[0],y:p[1],ev:[e]})}
  gE.selectAll("g.mk").data(g).join(en=>{const a=en.append("g").attr("class","mk");a.append("circle").attr("class","o");a.append("g").attr("class","ring");a.append("text");return a}).each(function(c){
    const r=13+Math.sqrt(c.ev.length)*4, n=d3.select(this).attr("transform",`translate(${c.x},${c.y})`), by=d3.rollups(c.ev,v=>v.length,e=>e.cat).sort((a,b)=>b[1]-a[1]), area=c.ev.every(e=>e.acc==="area");
    n.select(".o").attr("r",r).attr("fill","#0a0d0ee6").attr("stroke",area?"#a3acad":"none").attr("stroke-dasharray","3 3");
    const arc=d3.arc().innerRadius(r-4).outerRadius(r-1).padAngle(by.length>1?.12:0);
    n.select(".ring").selectAll("path").data(d3.pie().sort(null).value(d=>d[1])(by)).join("path").attr("d",arc).attr("fill",d=>CATS[d.data[0]][1]);
    n.select("text").text(c.ev.length);
    n.on("mousemove",ev=>tip(ev,`<b>${esc([...new Set(c.ev.map(e=>e.place))].slice(0,3).join("; "))}</b><br>${by.map(d=>`<i class="dot" style="--c:${CATS[d[0]][1]}"></i>${CATS[d[0]][0]}: ${d[1]}`).join("<br>")}<br><span class="mut">Click to filter the feed</span>`)).on("mouseleave",noTip).on("click",()=>{f.place=c.ev;feed();noTip()})});
  gP.selectAll("path").data(posture?B.posture:[]).join("path").attr("d",d=>d3.symbol(d[4]==="ship"?d3.symbolTriangle:d3.symbolSquare,60)()).attr("fill","#f4f6f6").attr("stroke","#0a0d0e").attr("stroke-width",2).attr("transform",d=>`translate(${at([d[3],d[2]])})`).on("mousemove",(ev,d)=>tip(ev,`<b>${esc(d[0])}</b><br>${esc(d[1])}<br>${nm([d[3],d[2]],HAV)} NM from Havana`)).on("mouseleave",noTip);
}
$("legend").innerHTML=Object.values(CATS).map(c=>`<span><i class="dot" style="--c:${c[1]}"></i>${c[0]}</span>`).join("")+`<span>◌ Area-level reports</span><label><input type="checkbox" id="post" checked> ■ Sites ▲ ship</label>`;
$("post").onchange=e=>{posture=e.target.checked;marks()};
$("zin").onclick=()=>svg.call(zoom.scaleBy,1.6);$("zout").onclick=()=>svg.call(zoom.scaleBy,1/1.6);$("zreset").onclick=()=>svg.call(zoom.transform,d3.zoomIdentity);
const full=()=>document.fullscreenElement?document.exitFullscreen():$("mapbox").requestFullscreen?.().catch(()=>note("Full screen isn't available here."));$("full").onclick=full;
const mapRO=new ResizeObserver(size);mapRO.observe($("mapbox"));
fetch("geo.json").then(r=>r.json()).then(g=>{geo=g;size()}).catch(()=>$("coord").textContent="Basemap unavailable; positions shown without it");

// ---- lower panels ----
let dayI=0;
function lower(s){
  const now=Date.now(), recent=events.filter(e=>now-T(e)<DAY).length, base=events.filter(e=>now-T(e)<30*DAY).length/30;
  const days=d3.range(5).map(i=>{const rate=base+(recent-base)*Math.exp(-i/3);return {i,rate,v:Math.round(s.v*(.6+.4*Math.exp(-i/3)))}});
  $("days").innerHTML=days.map(d=>{const b=bandOf(d.v);return `<button data-i="${d.i}" aria-pressed="${dayI===d.i}"><span>${d.i?fmtD(now+d.i*DAY,{weekday:"short"}):"Today"}</span>${meter(d.v,b[2])}<span>${b[1]}</span></button>`}).join("");
  const d=days[dayI];$("dayinfo").textContent=`Pattern level ${d.v}/100, from about ${d.rate.toFixed(1)} reports a day. The last 24h rate is assumed to fade toward the 30-day average of ${base.toFixed(1)} a day. Older events are thinly covered, so confidence is low.`;
  const n=events.length;$("ctotal").textContent=n+" total";
  $("cbars").innerHTML=Object.entries(CATS).map(([k,c])=>[c,events.filter(e=>e.cat===k).length]).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<div class="bar"><div><span>${c[0]}</span><span><span class="mut">${Math.round(v/n*100)}%</span> &nbsp;<b>${v}</b></span></div><u><b style="--c:${c[1]};width:${v/n*100}%"></b></u></div>`).join("");
  const G={"Official / primary":/southcom|war\.gov|navy\.mil|af\.mil|faa\.gov|un\.org|state\.gov|whitehouse/,"Defense press":/usni|defensescoop|stripes|marinecorpstimes|aviationist|militarytimes|breakingdefense|twz|defensenews|defenseone|military\.com|armyrecognition|Task & Purpose|DroneXL/,"Regional & Latin American":/haitiantimes|colombiaone|todoalicante|riotimes|jamaica|insightcrime|dialogo|mercopress|eltoque|14ymedio|elpais|infobae|Latin Times|InSight Crime|Cayman|Antigua/,"South Florida":/local10|nbcmiami|miami|wsvn|cbs12|Local 10/};
  const src=d3.rollups(events,v=>v,e=>e.src).map(([name,v])=>({name,v,g:Object.keys(G).find(k=>G[k].test(v[0].url+" "+name))||"International & national media"}));
  $("stotal").textContent=src.length+" outlets cited";
  $("slist").innerHTML=d3.groups(src,x=>x.g).sort((a,b)=>b[1].length-a[1].length).map(([g,l])=>`<details><summary>${esc(g)}<span class="mut">${l.length} outlet${l.length>1?"s":""}</span></summary>${l.sort((a,b)=>b.v.length-a.v.length).map(x=>`<p>${esc(x.name)} · ${x.v.length} report${x.v.length>1?"s":""}, latest ${fmtD(d3.max(x.v,T))}</p>`).join("")}</details>`).join("");
}
$("days").onclick=e=>{const b=e.target.closest("button");if(b){dayI=+b.dataset.i;lower(score())}};
const A=(u,t)=>`<a href="${u}">${t}</a>`;
const U={usni:"https://news.usni.org/2026/12/28/u-s-f-35s-strike-cuban-drone-facilities-in-havana-officials-say",wiki:"https://en.wikipedia.org/wiki/United_States_strikes_on_alleged_drug_traffickers_during_Operation_Southern_Spear",upi:"https://www.upi.com/Top_News/World-News/2026/12/23/latam-us-two-killed-boat-strike/3021798002336",aj:"https://aljazeera.com/news/2026/12/23/us-military-kills-two-people-in-strike-on-alleged-drug-boat-in-caribbean",ven:"https://en.wikipedia.org/wiki/2026_United_States_intervention_in_Venezuela",haiti:"https://www.aljazeera.com/news/2026/12/15/un-rights-chief-decries-death-toll-of-nearly-300-in-haiti-anti-gang-drive",axios:"https://www.axios.com/2026/12/28/cuba-us-airstrikes-havana-president-response",faa:"https://www.local10.com/news/world/2026/12/28/faa-bans-us-airlines-from-cuban-airspace-until-2-pm/",ext:"https://www.nacionale.com/en/articles/how-long-is-faa-ban-cuban-airspace-american-airlines-cuba-flights-jamaica-mexico",av:"https://www.aviacionline.com/english/commercial-aviation/latin-america-and-caribbean/central-america-and-caribbean/caribbean/flights-to-cuba-cancelled-and-rescheduled-after-a-us-military-operation-in-havana_a6b325d865854ea63b1483a85",cbs:"https://www.cbsnews.com/news/american-airlines-cuba-flights-canceled-faa-airspace-ban/",wsvn:"https://wsvn.com/news/us-world/cuba-military-capabilities-analysis/",ax2:"https://www.axios.com/2026/12/28/cuba-drone-program-us-strikes",cnbc:"https://www.cnbc.com/2026/12/28/oil-futures-stabilize-after-spike-following-us-strike-on-cuba.html",blaze:"https://blazetrends.com/brent-crude-stabilizes-at-90-61-after-us-strike-on-cuba/",forbes:"https://www.forbesmiddleeast.com/money/markets/us-strikes-cuba-as-trump-warns-of-stronger-attack",cfr:"https://www.cfr.org/global-conflict-tracker/conflict/u-s-confrontation-with-cuba",stripes:"https://www.stripes.com/theaters/americas/2026-04-14/us-strike-boat-death-toll-21379420.html",usni2:"https://news.usni.org/2026/06/01/at-least-200-people-killed-in-u-s-strikes-on-suspected-drug-boats",inter:"https://theintercept.com/2026/09/02/military-boat-strikes-killings-year/",avi:"https://theaviationist.com/2026/12/26/u-s-military-assets-surge-closer-to-cuba-amid-rising-tensions/",mct:"https://www.marinecorpstimes.com/news/your-marine-corps/2026/12/28/pentagon-reinforced-guantanamo-bay-ahead-of-us-strikes-on-cuba/",ajship:"https://www.aljazeera.com/news/2026/12/27/tracking-the-us-warship-spotted-off-cuba"};
$("air").innerHTML=[["Closed to U.S. operators","FAA notice A0059/26, all altitudes",U.av,"Aviacionline"],["From 07:00 UTC, 28 Dec","First notice ran to 19:00 UTC",U.faa,"Local 10"],["Extended to 9 a.m. Tuesday","Time zone not stated in the report",U.ext,"Nacionale"],["American, Delta, others","Cuba flights cancelled or suspended",U.cbs,"CBS News"]].map(x=>`<div><b>${x[0]}</b>${x[1]}<br>${A(x[2],x[3])}</div>`).join("");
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
  $("live").classList.toggle("on",!!lastSweep&&Date.now()-lastSweep<2*H);$("liveWord").textContent=lastSweep&&Date.now()-lastSweep<2*H?"LIVE":"SNAPSHOT";
  const t=lastSweep||Date.parse(B.compiled),m=Math.round((Date.now()-t)/6e4);$("liveText").textContent=m<1?"updated just now":m<60?`updated ${m}m ago`:`updated ${fmtD(t)} ${new Date(t).toISOString().slice(11,16)}Z`}
const note=m=>{$("msg").textContent=m;$("msg").hidden=!m};
const dlg=h=>{$("dlgBody").innerHTML=h;$("dlg").showModal()};$("dlgX").onclick=()=>$("dlg").close();
const keys=()=>dlg("<h2>Keyboard shortcuts</h2><p>/ search · R check for updates · F full-screen map · ↑ ↓ move through events · Enter open the selected event · Esc close or clear</p>");$("help").onclick=keys;
$("how").onclick=()=>{const s=score();dlg("<h2>How the score works</h2><p class='mut'>It covers reports from the last 48 hours and adds six parts, up to 100. Severity ratings are editorial, so the score shows direction, not measurement.</p>"+tbl(["Part","Score"],s.parts.map(p=>[p[0],p[1].toFixed(1)+" / "+p[2]]))+`<p class="mut">0–24 low, 25–49 elevated, 50–74 high, 75 and over critical.</p>`)};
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

// ---- live sweeps: Claude searches the web, results are kept in the shared store ----
let db=null, sample=null, auto=false, timer=0;
const norm=u=>{try{const x=new URL(u);return x.protocol==="https:"?x.hostname.replace(/^www\./,"")+x.pathname.replace(/\/$/,""):""}catch{return""}};
const id=u=>{let h=5381;for(const c of norm(u))h=(h*33^c.charCodeAt())>>>0;return "e"+h.toString(36)};
function clean(r,srcs,now){
  if(!r||!CATS[r.cat]||!r.title||!norm(r.url))return null;if(srcs&&!srcs.has(norm(r.url)))return null;
  const d=String(r.d||""),ok=/^\d{4}-\d\d-\d\d(T\d\d:\d\dZ)?$/.test(d),t=Date.parse(d.length>10?d.replace("Z",":00Z"):d),la=+r.lat,lo=+r.lon,sv=Math.round(+r.sev);
  if(!ok||!(t<=now+H)||t<now-60*DAY||!(Math.abs(la)<=60)||!(lo>-125&&lo<-28)||!(sv>=1&&sv<=10))return null;
  return {d,cat:r.cat,sev:sv,place:String(r.place||"").slice(0,80),lat:la,lon:lo,acc:r.acc==="site"?"site":"area",src:String(r.src||"").slice(0,60),title:String(r.title).slice(0,220),sum:String(r.sum||"").slice(0,320),url:String(r.url),found:now};
}
function merge(l){const have=new Set(events.map(e=>norm(e.url)));let n=0;for(const e of l)if(e&&!have.has(norm(e.url))){have.add(norm(e.url));events.push(e);n++}return n}
const stopAuto=()=>{auto=false;clearInterval(timer);$("auto").textContent="Auto: off";$("auto").setAttribute("aria-pressed","false")};
async function sweep(){
  const b=$("sweep");if(b.disabled)return;
  if(!sample){note("Checking for updates needs the page open in Claude while signed in. Showing the saved snapshot.");return}
  b.disabled=true;b.textContent="Searching…";note("Searching the web for new reports. This can take a minute or two.");
  try{
    if(!(await sample.limits()).webSearch)throw{code:"no_search"};
    const now=Date.now(),newest=events.slice(0,25).map(e=>"- "+e.title).join("\n");
    const res=await sample(`It is ${new Date(now).toISOString()} (UTC). Search the web for the newest news on military and security events in the U.S. Southern Command area: Cuba, the Caribbean, Venezuela, Colombia, Ecuador, Haiti, Central America, Panama and South America. Run several searches, covering U.S. strikes and Cuba, SOUTHCOM boat strikes, force movements, Haiti, Colombia and Venezuela.
Already listed (do not repeat):
${newest}
Reply with only a JSON array of up to 15 items from the last 3 days, no prose. Each item: {"d":"YYYY-MM-DD" or "YYYY-MM-DDTHH:MMZ" (UTC, only if the article gives the time),"cat":"strike|boat|posture|armed|diplomatic|humanitarian","sev":1-10,"place":"short place name","lat":number,"lon":number,"acc":"site|area","src":"outlet name","title":"the article's headline","sum":"one factual sentence, attributed, or empty","url":"exact https URL of a page your search returned"}.
cat: strike = attack by a state on land targets; boat = strike on a vessel; posture = deployments, exercises, airspace; armed = gangs, cartels, guerrillas. sev: 9-10 state-on-state attack or mass casualties, 7-8 lethal attack or major rupture, 4-6 significant, 1-3 minor. Include only what a page you found says. If there is nothing new, reply [].`,{webSearch:true,cache:false});
    const m=res.text.match(/\[[\s\S]*\]/);if(res.truncated||!m)throw{code:"bad_answer"};
    const raw=JSON.parse(m[0]),srcs=new Set((res.sources||[]).map(s=>norm(s.url))),got=raw.map(r=>clean(r,srcs,now)).filter(Boolean),before=new Set(events),n=merge(got);
    lastSweep=now;render();let saved=true;
    if(db)try{for(const e of events)if(!before.has(e)){const{t,...x}=e;await db.doc("events/"+id(e.url)).set(x)}await db.doc("state/live").set({at:now})}catch{saved=false}
    const drop=raw.length-got.length;note((n?`Added ${n} new report${n>1?"s":""}.`:"No new reports found.")+(drop?` Skipped ${drop} that didn't match a page the search returned or lacked a usable date or place.`:"")+(saved?"":" They show here but couldn't be saved for other visits."));
  }catch(e){stopAuto();note({not_granted:"Permission to ask Claude was declined, so the page shows saved reports only.",rate_limited:"You've reached a usage limit. Try again later.",no_search:"Web search isn't available in this view. Showing saved reports."}[e?.code]||"The check didn't finish. The reports below are unchanged. Try again.")}
  b.disabled=false;b.textContent="Check for updates";
}
$("sweep").onclick=sweep;
$("auto").onclick=()=>{if(auto)return stopAuto();auto=true;$("auto").textContent="Auto: 30 min";$("auto").setAttribute("aria-pressed","true");timer=setInterval(()=>{if(!document.hidden)sweep()},30*6e4);sweep()};
render();setInterval(()=>{if(!document.hidden&&!$("feedbox").matches(":hover,:focus-within"))render()},6e4);
if(window.claude?.use){
  claude.use("sample").then(s=>{sample=s;$("auto").hidden=!s});
  claude.use("db").then(d=>{if(!d)return;db=d;
    d.collection("events").orderBy("found","desc").limit(300).onSnapshot(q=>{const now=Date.now();if(merge(q.docs.map(x=>{const v=x.data(),c=clean(v,null,Math.max(now,+v.found||0));return c&&{...c,found:+v.found||now}})))render()},()=>{});
    d.doc("state/live").onSnapshot(s=>{const a=s.exists&&+s.data().at;if(a>0&&a<=Date.now()+6e4){lastSweep=Math.max(a,lastSweep||0);render()}},()=>{})});
}
}
