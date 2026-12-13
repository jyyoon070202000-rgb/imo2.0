"use strict";
// IMO 2.0: regional comparison + field investigation workbench.
const PWB={data:null,promise:null,tab:"regions",selected:[],a:70,u:20,region:"all",review:"all",sort:"ahp",query:"",page:0,map:null};
const PW_COLORS=["#168769","#527cba","#c69436"];
const PW_REV={priority:"우선 현장검토",crop:"품종·작기 조건부",drain:"실제 배수관리 상태 확인",multi:"복합 제한요인 확인"};
const PW_EXTRA={eligible:"두 평가 가능 단작",both:"공식 전환 검토 후보",ahp:"AHP만 충족",pu:"PU만 충족",neither:"두 기준 모두 미충족",missing:"평가자료 부족"};
function pwReviewLabel(p){return p.cross==="both"?(p.review||"공식 후보"):PW_EXTRA[p.cross]||"추가 검토";}
function pwCheck(p){return PW_CHECK[p.reviewType]||({ahp:"기존 이모작 환경과의 차이 및 관측자료 확인",pu:"작기·배수·토양 등 농학 제한요인 확인",neither:"두 평가의 제한요인 및 추가 조사 필요성 확인",missing:"누락된 평가자료 확보 및 재평가"})[p.cross]||"현장 조건 확인";}
const PW_CHECK={priority:"봄철 보리 수확·벼 이앙 일정 및 실제 재배 조건 확인",crop:"품종 월동성·파종 및 수확 일정 확인",drain:"배수로·배수구·강우 후 체류수 확인",multi:"작기·배수·토양 등 복수 제한요인 확인"};
const PW_CROSS={both:"두 기준 충족",ahp:"AHP만 충족",pu:"PU만 충족",neither:"모두 미충족"};
const pwEsc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pwN=(v,d=0)=>v==null||!Number.isFinite(Number(v))?"–":Number(v).toLocaleString("ko-KR",{minimumFractionDigits:d,maximumFractionDigits:d});
const pwArea=rs=>rs.reduce((s,r)=>s+(r.area??0),0)/10000;
const pwBoth=r=>r.ahp!==null&&r.rank!==null;
function pwClass(r,a=70,u=20){if(!pwBoth(r))return "missing";return r.ahp>=a?(r.rank*100<=u+1e-9?"both":"ahp"):(r.rank*100<=u+1e-9?"pu":"neither");}
function pwRemoveMap(){if(PWB.map){PWB.map.remove();PWB.map=null;}}
function pwRegions(){return PWB.data.regions;}
function pwRegion(id){return pwRegions().find(r=>r.id===id);}
function pwRows(id){return PWB.data.rows.filter(r=>id==="all"||r.region===id);}
function pwRegionName(id){return pwRegion(id)?.name||id;}
function pwCard(k,v,sub=""){return `<div class="pwb-kpi"><span>${pwEsc(k)}</span><strong>${pwEsc(v)}</strong><small>${pwEsc(sub)}</small></div>`;}
function pwStats(id){const r=pwRegion(id),rows=pwRows(id),both=rows.filter(pwBoth),official=rows.filter(p=>p.cross==="both"),a=rows.filter(p=>p.ahp!==null);return{r,rows,both,official,a};}
function pwRenameNav(){
 const selectors='[data-page="budget"],[data-route="budget"],[data-nav="budget"],a[href="#budget"],nav a,nav button,aside a,aside button,.sidebar a,.sidebar button';
 document.querySelectorAll(selectors).forEach(el=>{
 const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
 while((n=w.nextNode())){const old=n.nodeValue;const next=old.replace(/(?:직불금\s*)?(?:예산\s*(?:시뮬레이터|시뮬레이션|분석|추정)|사업비\s*(?:시뮬레이션|시뮬레이터|추정)|지역 비교·현장조사)/g,"지역 비교·현장조사");if(old!==next)n.nodeValue=next;}
 });
}
async function renderPolicyWorkbench(){
    const root=document.getElementById("page-content");if(!root)return;
    pwRemoveMap();
    root.innerHTML=`<section id="pwb-root" class="pwb"><div class="pwb-head"><small>POLICY SOLUTIONS / REGIONAL DECISION SUPPORT</small><h1>지역 비교 및 현장조사</h1><p>지역 단위 평가 분포와 현장 확인 대상을 탐색합니다.</p></div><article class="panel feature-panel">실제 운영 데이터를 불러오는 중입니다.</article></section>`;
    const host=root.querySelector("#pwb-root");pwRenameNav();
    try{
        if(!PWB.data){if(!PWB.promise)PWB.promise=fetch("data/policy_workbench.json").then(r=>{if(!r.ok)throw Error("운영 데이터 로딩 실패");return r.json();});PWB.data=await PWB.promise;}
        if(!host.isConnected)return;
        if(!PWB.selected.length)PWB.selected=[...pwRegions()].sort((a,b)=>pwStats(b.id).official.length-pwStats(a.id).official.length).slice(0,3).map(r=>r.id);
        pwRender();
    }catch(e){PWB.promise=null;if(host.isConnected)host.querySelector("article").textContent="데이터 불러오기 오류: "+e.message;}
}
function pwRender(){
    const host=document.getElementById("pwb-root");if(!host)return;pwRemoveMap();
    host.innerHTML=`<div class="pwb-head"><small>POLICY SOLUTIONS / REGIONAL DECISION SUPPORT</small><h1>지역 비교 및 현장조사</h1><p>19개 연구지역의 농업환경 평가를 비교하고 조사 대상 필지를 탐색합니다.</p></div>
    <div class="pwb-tabs"><button data-pwb-tab="regions" class="${PWB.tab==="regions"?"active":""}">지역별 비교분석</button><button data-pwb-tab="survey" class="${PWB.tab==="survey"?"active":""}">현장조사 대상 탐색</button></div>
    <div id="pwb-body"></div><p class="pwb-note">이 시스템은 현장조사 및 사전 검토 지원용입니다. 재배 성공·사업 참여·지원 자격을 확정하지 않습니다. PU는 지역 내 상대적 환경 유사성으로, 지역 간 절대 적합성 순위가 아닙니다.</p>`;
    host.querySelectorAll("[data-pwb-tab]").forEach(b=>b.onclick=()=>{PWB.tab=b.dataset.pwbTab;pwRender();});
    if(PWB.tab==="regions")pwRenderRegions();else pwRenderSurvey();
    pwRenameNav();
}
function pwRenderRegions(){
    const body=document.getElementById("pwb-body"),rs=pwRegions();
    body.innerHTML=`<article class="panel feature-panel"><div class="feature-panel-title">비교 지역 선택 (최대 3개)</div><div class="pwb-region-select">${[0,1,2].map(i=>`<label>지역 ${i+1}<select data-pwb-region="${i}"><option value="">선택 안 함</option>${rs.map(r=>`<option value="${pwEsc(r.id)}" ${PWB.selected[i]===r.id?"selected":""} ${PWB.selected.includes(r.id)&&PWB.selected[i]!==r.id?"disabled":""}>${pwEsc(r.name)}</option>`).join("")}</select></label>`).join("")}</div><div class="pwb-kpis">${pwCard("전체 연구지역","19개")}${pwCard("전환 검토 후보","650필지")}${pwCard("후보 면적","295.21 ha")}${pwCard("두 평가 가능 단작","4,796필지")}</div></article><div id="pwb-reg-summary"></div>
    <article class="panel feature-panel"><div class="feature-panel-title">지역별 AHP · PU 교차평가 매트릭스</div><p class="pwb-note">선택 지역의 두 평가가 가능한 단작 추정 필지 전체를 표시합니다. 미충족 필지도 포함됩니다.</p><div class="pwb-controls"><label>AHP 최소 기준 <strong id="pwb-a-label"></strong><input id="pwb-a" type="range" min="50" max="95" step="1" value="${PWB.a}"></label><label>PU 지역 내 상위 기준 <strong id="pwb-u-label"></strong><input id="pwb-u" type="range" min="5" max="50" step="1" value="${PWB.u}"></label><button class="secondary-button" id="pwb-reset">기존 기준 초기화</button></div><div id="pwb-scatter"></div><div id="pwb-cross"></div><p class="pwb-note">기준 변경은 탐색용 민감도 분석입니다. 공식 후보·등급·현장검토 유형은 변경하지 않습니다.</p></article><div id="pwb-reviews"></div>`;
    body.querySelectorAll("[data-pwb-region]").forEach(s=>s.onchange=()=>{const i=Number(s.dataset.pwbRegion);PWB.selected[i]=s.value;PWB.selected=PWB.selected.filter(Boolean);pwRenderRegions();});
    document.getElementById("pwb-a").oninput=e=>{PWB.a=Number(e.target.value);pwUpdateMatrix();};
    document.getElementById("pwb-u").oninput=e=>{PWB.u=Number(e.target.value);pwUpdateMatrix();};
    document.getElementById("pwb-reset").onclick=()=>{PWB.a=70;PWB.u=20;pwRenderRegions();};
    pwUpdateRegionSummary();pwUpdateMatrix();
}
function pwSelected(){return PWB.selected.filter(Boolean).map(pwStats);}
function pwTable(head,body){return `<div class="table-scroll"><table class="data-table"><thead><tr>${head.map(h=>`<th>${pwEsc(h)}</th>`).join("")}</tr></thead><tbody>${body.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;}
function pwUpdateRegionSummary(){
    const ss=pwSelected(),host=document.getElementById("pwb-reg-summary");if(!ss.length){host.innerHTML='<article class="panel feature-panel">비교할 지역을 선택하세요.</article>';document.getElementById("pwb-reviews").innerHTML="";return;}
    const th=["평가 지표",...ss.map(s=>s.r.name)];
    const row=(n,fn)=>[pwEsc(n),...ss.map(fn)];
    const ratio=(n,d)=>d?`${pwN(n)} (${pwN(n/d*100,1)}%)`:"–";
    const gradeColors=["#168769","#75b595","#d6b15b","#bf7770"];
    host.innerHTML=`<article class="panel feature-panel"><div class="feature-panel-title">지역별 평가 및 후보 규모</div>${pwTable(th,[row("전체 연구 필지",s=>pwN(s.r.total)),row("단작 추정",s=>pwN(s.r.single)),row("이모작 추정",s=>pwN(s.r.double)),row("불확실·기타",s=>pwN(s.r.uncertain)),row("AHP 평가 가능",s=>ratio(s.a.length,s.rows.length)),row("PU 평가 가능",s=>ratio(s.rows.filter(p=>p.rank!==null).length,s.rows.length)),row("두 평가 가능",s=>ratio(s.both.length,s.rows.length)),row("두 평가 중 하나 이상 부족",s=>ratio(s.rows.length-s.both.length,s.rows.length)),row("공식 전환 검토 후보",s=>ratio(s.official.length,s.both.length)),row("공식 후보 면적",s=>pwN(pwArea(s.official),2)+" ha")])}<p class="pwb-note">평가 가능 비율의 분모는 해당 지역 단작 추정 필지, 공식 후보 비율의 분모는 두 평가 가능 필지입니다.</p></article><article class="panel feature-panel"><div class="feature-panel-title">AHP 공식 등급 분포</div><div class="pwb-legend">${gradeColors.map((c,i)=>`<span><i style="background:${c}"></i>${i+1}등급</span>`).join("")}</div>${ss.map(s=>`<div class="pwb-grade"><strong>${pwEsc(s.r.name)}</strong><div class="pwb-stack">${gradeColors.map((c,i)=>{const n=s.a.filter(p=>p.grade===i+1).length;return `<span style="width:${s.a.length?n/s.a.length*100:0}%;background:${c}" title="${i+1}등급 ${n}필지"></span>`;}).join("")}</div></div>`).join("")}${pwTable(th,[1,2,3,4].map(g=>row(g+"등급",s=>ratio(s.a.filter(p=>p.grade===g).length,s.a.length))))}<p class="pwb-note">등급 구성비 분모: 해당 지역 AHP 평가 가능 단작 필지. 등급은 기존 공식 결과를 유지합니다.</p></article>`;
    document.getElementById("pwb-reviews").innerHTML=`<article class="panel feature-panel"><div class="feature-panel-title">공식 후보의 현장검토 유형</div>${pwTable(th,Object.entries(PW_REV).map(([k,n])=>row(n,s=>{const p=s.official.filter(r=>r.reviewType===k);return pwN(p.length)+"필지 · "+pwN(pwArea(p),2)+" ha";})))}<div class="pwb-actions">${ss.map(s=>`<button class="secondary-button" data-pwb-survey="${pwEsc(s.r.id)}">${pwEsc(s.r.name)} 조사 목록</button>`).join("")}</div></article>`;
    document.querySelectorAll("[data-pwb-survey]").forEach(b=>b.onclick=()=>{PWB.region=b.dataset.pwbSurvey;PWB.review="all";PWB.page=0;PWB.tab="survey";pwRender();});
}
function pwUpdateMatrix(){
    const ss=pwSelected(),a=PWB.a,u=PWB.u;
    document.getElementById("pwb-a-label").textContent=a+"점";document.getElementById("pwb-u-label").textContent=u+"%";
    const L=70,T=32,W=820,H=360,X=v=>L+W*v/100,Y=v=>T+H*v/100;
    const bx=X(a),by=Y(u);
    let svg=`<svg viewBox="0 0 940 450" role="img" aria-label="지역별 교차평가 산점도"><rect x="${L}" y="${T}" width="${bx-L}" height="${by-T}" fill="#d6a34b" opacity=".13"/><rect x="${bx}" y="${T}" width="${L+W-bx}" height="${by-T}" fill="#168769" opacity=".16"/><rect x="${L}" y="${by}" width="${bx-L}" height="${T+H-by}" fill="#777" opacity=".07"/><rect x="${bx}" y="${by}" width="${L+W-bx}" height="${T+H-by}" fill="#527cba" opacity=".1"/>`;
    for(let v=0;v<=100;v+=20)svg+=`<line x1="${X(v)}" x2="${X(v)}" y1="${T}" y2="${T+H}" stroke="currentColor" opacity=".10"/><line x1="${L}" x2="${L+W}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".10"/><text x="${X(v)}" y="414" text-anchor="middle">${v}</text><text x="${L-12}" y="${Y(v)+4}" text-anchor="end">${v}%</text>`;
    svg+=`<rect x="${L}" y="${T}" width="${W}" height="${H}" fill="none" stroke="currentColor" opacity=".4"/><line x1="${bx}" x2="${bx}" y1="${T}" y2="${T+H}" stroke="currentColor" stroke-dasharray="5 4"/><line x1="${L}" x2="${L+W}" y1="${by}" y2="${by}" stroke="currentColor" stroke-dasharray="5 4"/><text x="${(L+bx)/2}" y="20" text-anchor="middle">PU만 충족</text><text x="${(bx+L+W)/2}" y="20" text-anchor="middle">두 기준 충족</text><text x="${(L+bx)/2}" y="${T+H-8}" text-anchor="middle">모두 미충족</text><text x="${(bx+L+W)/2}" y="${T+H-8}" text-anchor="middle">AHP만 충족</text>`;
    ss.forEach((s,i)=>s.both.forEach(p=>{svg+=`<circle cx="${X(p.ahp)}" cy="${Y(p.rank*100)}" r="3" fill="${PW_COLORS[i]}" fill-opacity=".58"><title>${pwEsc(s.r.name)} / ${pwEsc(p.id)} / AHP ${pwN(p.ahp,1)} / PU 상위 ${pwN(p.rank*100,1)}%</title></circle>`;}));
    svg+=`<text x="${L+W/2}" y="442" text-anchor="middle">AHP 농학적 적합성 점수</text><text transform="translate(17 ${T+H/2}) rotate(-90)" text-anchor="middle">PU 지역 내 상위 상대순위 (작을수록 높음)</text></svg>`;
    document.getElementById("pwb-scatter").innerHTML=`<div class="pwb-legend">${ss.map((s,i)=>`<span><i style="background:${PW_COLORS[i]}"></i>${pwEsc(s.r.name)} (${s.both.length}필지)</span>`).join("")}</div>${svg}`;
    const cols=["현재 교차평가 유형",...ss.map(s=>s.r.name)];
    document.getElementById("pwb-cross").innerHTML=pwTable(cols,[...Object.entries(PW_CROSS).map(([k,n])=>[pwEsc(n),...ss.map(s=>{const z=s.both.filter(p=>pwClass(p,a,u)===k).length;return s.both.length?`${pwN(z)} (${pwN(z/s.both.length*100,1)}%)`:"–";})]),["기존 공식 후보 수",...ss.map(s=>pwN(s.official.length))],["현재 기준 충족 면적",...ss.map(s=>pwN(pwArea(s.both.filter(p=>pwClass(p,a,u)==="both")),2)+" ha")],["자료 부족 (산점도 제외)",...ss.map(s=>pwN(s.rows.length-s.both.length))]]);
}
function pwRenderSurvey(){
    const body=document.getElementById("pwb-body");
    body.innerHTML=`<article class="panel feature-panel"><div class="feature-panel-title">단작 필지 현장조사 탐색</div><p class="pwb-note">전체 단작 추정 6,587필지를 탐색합니다. 공식 후보 650필지와 기준 미충족·자료 부족 필지를 구분하며, 추가 조사 대상은 공식 후보가 아닙니다.</p><div class="pwb-region-select"><label>행정구역<select id="pwb-s-region"><option value="all">전체 연구지역</option>${pwRegions().map(r=>`<option value="${pwEsc(r.id)}">${pwEsc(r.name)}</option>`).join("")}</select></label><label>조사 유형<select id="pwb-s-review"><option value="all">전체 단작 추정 (6,587)</option>${Object.entries(PW_EXTRA).map(([k,n])=>`<option value="${k}">${pwEsc(n)}</option>`).join("")}${Object.entries(PW_REV).map(([k,n])=>`<option value="${k}">${pwEsc(n)}</option>`).join("")}</select></label><label>정렬 기준<select id="pwb-s-sort"><option value="ahp">AHP 점수 높은 순</option><option value="area">면적 큰 순</option><option value="rank">PU 상대순위 (단일 지역만)</option><option value="id">지역·필지 ID</option></select></label></div><div class="pwb-actions"><input id="pwb-s-query" placeholder="지역명 또는 필지 ID 검색" type="search"><button class="secondary-button" id="pwb-download">현재 조사 목록 CSV 다운로드</button></div><div id="pwb-survey-results"></div></article><div id="pwb-detail"></div>`;
    const bind=(id,key)=>{const el=document.getElementById(id);el.value=PWB[key];el.onchange=()=>{PWB[key]=el.value;PWB.page=0;pwUpdateSurvey();};};
    bind("pwb-s-region","region");bind("pwb-s-review","review");bind("pwb-s-sort","sort");
    const q=document.getElementById("pwb-s-query");q.value=PWB.query;q.oninput=()=>{PWB.query=q.value;PWB.page=0;pwUpdateSurvey();};document.getElementById("pwb-download").onclick=pwDownload;pwUpdateSurvey();
}
function pwSurveyRows(){
    let rs=pwRows(PWB.region).filter(p=>PWB.review==="all"||(PWB.review==="eligible"?pwBoth(p):p.cross===PWB.review||p.reviewType===PWB.review));
    const q=PWB.query.trim().toLowerCase();if(q)rs=rs.filter(p=>[p.key,p.id,pwRegionName(p.region)].join(" ").toLowerCase().includes(q));
    const sort=PWB.sort;
    return rs.sort((a,b)=>sort==="area"?(b.area??0)-(a.area??0):sort==="rank"?(a.rank??1)-(b.rank??1):sort==="id"?pwRegionName(a.region).localeCompare(pwRegionName(b.region),"ko")||a.key.localeCompare(b.key):(b.ahp??-1)-(a.ahp??-1)||a.key.localeCompare(b.key));
}
function pwUpdateSurvey(){
    pwRemoveMap();document.getElementById("pwb-detail").innerHTML="";
    const sort=document.getElementById("pwb-s-sort");sort.querySelector('option[value="rank"]').disabled=PWB.region==="all";if(PWB.region==="all"&&PWB.sort==="rank"){PWB.sort="ahp";sort.value="ahp";}
    const rs=pwSurveyRows(),n=25,pages=Math.max(1,Math.ceil(rs.length/n));PWB.page=Math.max(0,Math.min(PWB.page,pages-1));const vis=rs.slice(PWB.page*n,(PWB.page+1)*n);
    const h=document.getElementById("pwb-survey-results");h.innerHTML=`<div class="pwb-kpis">${pwCard("검색 대상",pwN(rs.length)+"필지")}${pwCard("대상 면적",pwN(pwArea(rs),2)+" ha")}${pwCard("지도 형상 보유",pwN(rs.filter(r=>r.geometry).length)+"필지")}</div><p class="pwb-note">${pwEsc(PW_CHECK[PWB.review]||"공식 후보와 추가 검토 대상을 구분하여 확인하세요.")} · 정렬은 목록 탐색용이며 정책 우선순위의 확정 순위가 아닙니다.</p>${pwTable(["지역 / 필지 ID","면적(㎡)","AHP","PU 지역 내 순위","현장검토 유형","상세"],vis.map((p,i)=>[`${pwEsc(pwRegionName(p.region))}<br><small>${pwEsc(p.id)}</small>`,pwN(p.area,0),pwN(p.ahp,1),p.rank===null?"자료 부족":`상위 ${pwN(p.rank*100,1)}%`,pwEsc(pwReviewLabel(p)),`<button class="small-action" data-pwb-detail="${i}">확인</button>`]))}<div class="pwb-actions"><button class="secondary-button" id="pwb-prev" ${PWB.page===0?"disabled":""}>이전</button><span>${PWB.page+1} / ${pages}</span><button class="secondary-button" id="pwb-next" ${PWB.page+1>=pages?"disabled":""}>다음</button></div>`;
    h.querySelectorAll("[data-pwb-detail]").forEach(b=>b.onclick=()=>pwDetail(vis[Number(b.dataset.pwbDetail)]));document.getElementById("pwb-prev").onclick=()=>{PWB.page--;pwUpdateSurvey();};document.getElementById("pwb-next").onclick=()=>{PWB.page++;pwUpdateSurvey();};
}
function pwDetail(p){
    pwRemoveMap();const h=document.getElementById("pwb-detail");h.innerHTML=`<article class="panel feature-panel"><div class="feature-panel-title">현장조사 상세 · ${pwEsc(pwRegionName(p.region))}</div><p>${pwEsc(p.key)}</p><div class="pwb-kpis">${pwCard("AHP",pwN(p.ahp,1)+"점")}${pwCard("PU 지역 내 상대순위",p.rank===null?"자료 부족":"상위 "+pwN(p.rank*100,1)+"%")}${pwCard("면적",pwN(p.area)+"㎡")}${pwCard("배수등급",p.drain||"자료 없음")}</div><h3>${pwEsc(pwReviewLabel(p))}</h3><p>${pwEsc(pwCheck(p))}</p>${pwTable(["항목","기존 분석 결과"],[["가을 작기 여유일수",pwN(p.margin,1)+"일"],["밭 적성등급",pwEsc(p.soil||"자료 없음")],["유효토심",pwEsc(p.depth||"자료 없음")],["기존 진단 코드",pwEsc(p.codes||"자료 없음")]])}${p.geometry?'<div id="pwb-map"></div>':'<p class="pwb-note">현재 배포 데이터에 확인된 지도 형상이 없습니다. 필지 ID로 기존 지도에서 조회하세요.</p>'}<p class="pwb-note">봄 작기와 실제 현장 상태는 미검증입니다.</p></article>`;
    if(p.geometry&&typeof L!=="undefined"){
        try{PWB.map=L.map("pwb-map");L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"&copy; OpenStreetMap contributors",maxZoom:19}).addTo(PWB.map);const layer=L.geoJSON(p.geometry,{style:{color:"#0b7858",weight:3,fillColor:"#23ae82",fillOpacity:.38}}).addTo(PWB.map);PWB.map.fitBounds(layer.getBounds(),{padding:[30,30],maxZoom:18});}catch(e){pwRemoveMap();document.getElementById("pwb-map").textContent="지도 표시 오류: "+e.message;}
    }else if(p.geometry){document.getElementById("pwb-map").textContent="지도 라이브러리가 로드되지 않았습니다.";}
    h.scrollIntoView({behavior:"smooth",block:"start"});
}
function pwDownload(){
    const rows=pwSurveyRows();if(!rows.length){alert("다운로드할 필지가 없습니다.");return;}
    const head=["지역","Parcel_Key","필지 ID","면적_m2","AHP_공식","PU_점수","PU_지역내_상위비율_pct","AHP_등급","검토유형","배수등급","밭적성등급","유효토심","가을작기_여유일","현장확인사항","진단코드","현장검증"];
    const cell=v=>{let s=String(v??"");if(typeof v==="string"&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
    const vals=rows.map(p=>[pwRegionName(p.region),p.key,p.id,p.area,p.ahp,p.pu,p.rank===null?null:p.rank*100,p.grade,pwReviewLabel(p),p.drain,p.soil,p.depth,p.margin,pwCheck(p),p.codes,"미검증"]);
    const csv="\uFEFF"+[head,...vals].map(r=>r.map(cell).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="IMO_현장조사_대상.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",pwRenameNav);else pwRenameNav();

const pwNavObserver=new MutationObserver(()=>pwRenameNav());
pwNavObserver.observe(document.body,{subtree:true,childList:true,characterData:true});
pwRenameNav();



// IMO_BUDGET_CLEANUP_V1
(function () {

    function removeLegacyBudgetCard() {

        const root = document.getElementById("page-content");
        if (!root) return;

        const walker = document.createTreeWalker(
            root, NodeFilter.SHOW_TEXT
        );

        let node;

        while ((node = walker.nextNode())) {

            const text = node.nodeValue
                .replace(/\s+/g, "")
                .trim();

            if (text !== "전략작물직불금예산시뮬레이터")
                continue;

            let card = node.parentElement;

            while (card && card !== root) {

                const content = card.textContent;

                if (
                    content.includes("가정 지급단가") &&
                    content.includes("가정 필요 예산") &&
                    content.includes("억원 환산")
                ) {
                    card.style.setProperty(
                        "display", "none", "important"
                    );
                    break;
                }

                card = card.parentElement;
            }
        }
    }

    const observer = new MutationObserver(
        removeLegacyBudgetCard
    );

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });

    removeLegacyBudgetCard();

})();
