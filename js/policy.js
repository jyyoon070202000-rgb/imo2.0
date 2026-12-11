
"use strict";

const POLICY = {
    regions: [],
    risks: [],
    parcels: [],
    config: null,
    ready: false,
    chart: null,
    scenarioChart: null,
    scenarioMap: null,
    scenarioLayer: null,
    scenarioResults: [],
    requestId: 0
};

const POLICY_REVIEWS = [
    "우선 현장검토(봄 작기 미확인)",
    "품종·작기 조건부 검토",
    "실제 배수관리 상태 확인",
    "복합 제한요인 확인"
];

const POLICY_COLORS = [
    "#169A76",
    "#B4CD85",
    "#E9B65B",
    "#D48B78"
];

function policyOptions() {

    return POLICY.regions.map(r => `
        <option value="${fEscape(r.region)}">
            ${fEscape(r.full_name)}
        </option>
    `).join("");
}

function policySum(rows,field) {

    return rows.reduce(
        (sum,r)=>sum+(Number(r[field])||0),
        0
    );
}

function policyKPI(label,value,caption="") {

    return `
        <div class="mini-kpi">
            <span>${fEscape(label)}</span>
            <strong>${fEscape(value)}</strong>
            <small>${fEscape(caption)}</small>
        </div>
    `;
}


// =========================================================
// 01. Policy dashboard
// =========================================================

function renderPolicyPage() {

    const root = $("page-content");

    root.innerHTML = `

        ${fHeading(
            "POLICY INTELLIGENCE",
            "정책 의사결정 지원",
            "지역별 이모작 전환 가능성과 농업환경 제한요인을 바탕으로 현장조사 및 정책 검토를 지원합니다."
        )}

        <section class="policy-hero">

            <div class="section-kicker">
                REGIONAL AGRICULTURAL STRATEGY
            </div>

            <h2>데이터로 설계하는 농업의 미래.</h2>

            <p>
                전환 검토 후보의 공간 분포,
                농업환경 제한요인, 전략작물 확대
                검토 면적을 지역 단위로 확인합니다.
            </p>

        </section>

        <article class="panel feature-panel">

            <div class="form-field">

                <label>정책 분석 대상 지역</label>

                <select id="policyRegion">

                    <option value="">
                        전체 19개 연구지역
                    </option>

                    ${policyOptions()}

                </select>

            </div>

        </article>

        <div class="farmer-result-kpis"
            id="policyKpis"></div>

        <article class="panel feature-panel">

            <div class="feature-panel-title">
                지역별 전환 검토 후보 면적
            </div>

            <div class="policy-chart">
                <canvas id="policyChart"></canvas>
            </div>

        </article>

        <article class="panel feature-panel">

            <div class="feature-panel-title">

                지역별 정책 분석 결과

                <button id="policyExport"
                    class="secondary-button">
                    CSV 내보내기
                </button>

            </div>

            <div class="table-scroll"
                id="policyTable"></div>

        </article>

        <article class="panel feature-panel">

            <div class="feature-panel-title">
                전환 검토 후보의 주요 제한요인
            </div>

            <div id="policyRiskTable"></div>

            <p class="feature-note">

                하나의 필지에 여러 제한요인이
                존재할 수 있으므로 항목별 개수와
                면적을 단순 합산하면 안 됩니다.

            </p>

        </article>

        <article class="panel feature-panel">

            <div class="feature-panel-title">
                전략작물직불금 예산 시뮬레이터
            </div>

            <div class="search-form-grid">

                <div class="form-field wide-field">

                    <label>검토 대상 유형</label>

                    <select id="budgetType">

                        <option value="">
                            전체 전환 검토 후보
                        </option>

                        ${POLICY_REVIEWS.map(v=>`
                            <option value="${fEscape(v)}">
                                ${fEscape(v)}
                            </option>
                        `).join("")}

                    </select>

                </div>

                <div class="form-field">

                    <label>가정 지급단가 (만원/ha)</label>

                    <input id="budgetUnit"
                        type="number" min="0"
                        step="1" value="50">

                </div>

                <div class="form-field">

                    <label>
                        가정 참여면적 비율:
                        <strong id="budgetRateText">50%</strong>
                    </label>

                    <input id="budgetRate"
                        type="range"
                        min="0" max="100"
                        step="5" value="50">

                </div>

            </div>

            <div class="farmer-result-kpis"
                id="budgetResults"></div>

            <p class="feature-note">

                입력한 지급단가는 예산 검토를 위한
                가정값이며 공식 직불금 단가가 아닙니다.
                실제 지급 대상과 지원 요건은
                해당 연도 사업지침을 확인해야 합니다.

            </p>

        </article>
    `;

    if (IMO.currentRegion) {

        $("policyRegion").value =
            IMO.currentRegion.name;
    }

    $("policyRegion").onchange = updatePolicy;

    ["budgetType","budgetUnit","budgetRate"].forEach(id=>{

        $(id).oninput = updateBudget;
    });

    $("policyExport").onclick = ()=>{

        const rows = filteredPolicyRegions().map(r=>({
            지역:r.full_name,
            전체필지:r.total,
            단작추정:r.single,
            이모작추정:r.double,
            불확실:r.uncertain,
            전환검토후보:r.candidate,
            후보면적_ha:r.candidate_area_ha,
            단작중후보비율:r.candidate_rate
        }));

        fDownloadCSV(
            rows,"IMO_지역별_정책분석.csv"
        );
    };

    updatePolicy();

    refreshIcons();
}

function filteredPolicyRegions() {

    const region = $("policyRegion").value;

    return POLICY.regions.filter(
        r=>!region || r.region===region
    );
}

function updatePolicy() {

    const rows = filteredPolicyRegions();

    $("policyKpis").innerHTML = [

        policyKPI(
            "분석 지역",rows.length+"개"
        ),

        policyKPI(
            "단작 추정 필지",
            fNumber(policySum(rows,"single"),0)+"개"
        ),

        policyKPI(
            "전환 검토 후보",
            fNumber(policySum(rows,"candidate"),0)+"개"
        ),

        policyKPI(
            "후보 면적",
            fNumber(policySum(rows,"candidate_area_ha"),2)+" ha"
        )

    ].join("");

    const sorted = [...rows].sort(
        (a,b)=>b.candidate_area_ha-a.candidate_area_ha
    );

    if (POLICY.chart) {

        POLICY.chart.destroy();
        POLICY.chart = null;
    }

    if (window.Chart) {

        POLICY.chart = new Chart(
            $("policyChart"), {

            type:"bar",

            data:{

                labels:sorted.map(r=>r.full_name),

                datasets:POLICY_REVIEWS.map((type,i)=>({

                    label:type,

                    data:sorted.map(r=>
                        r.reviews[type]?.area_ha || 0
                    ),

                    backgroundColor:POLICY_COLORS[i],

                    borderRadius:4
                }))
            },

            options:{
                indexAxis:"y",
                responsive:true,
                maintainAspectRatio:false,

                scales:{
                    x:{
                        stacked:true,
                        title:{
                            display:true,
                            text:"검토 후보 면적 (ha)"
                        }
                    },
                    y:{
                        stacked:true,
                        ticks:{autoSkip:false}
                    }
                },

                plugins:{
                    legend:{position:"bottom"}
                }
            }
        });
    }

    $("policyTable").innerHTML = `

        <table class="data-table farmer-table">

            <thead>

                <tr>
                    <th>정식 행정구역</th>
                    <th>전체 필지</th>
                    <th>단작 추정</th>
                    <th>검토 후보</th>
                    <th>후보 면적(ha)</th>
                    <th>단작 중 후보 비율</th>
                    <th>지도</th>
                </tr>

            </thead>

            <tbody>

                ${sorted.map(r=>`

                    <tr>

                        <td>${fEscape(r.full_name)}</td>

                        <td>${fNumber(r.total,0)}</td>

                        <td>${fNumber(r.single,0)}</td>

                        <td><strong>
                            ${fNumber(r.candidate,0)}
                        </strong></td>

                        <td>
                            ${fNumber(r.candidate_area_ha,2)}
                        </td>

                        <td>
                            ${hasNumber(r.candidate_rate)
                                ? fNumber(r.candidate_rate,1)+"%"
                                : "—"}
                        </td>

                        <td>
                            <button class="small-action"
                                data-region="${fEscape(r.id)}">
                                지도 보기
                            </button>
                        </td>

                    </tr>

                `).join("")}

            </tbody>

        </table>
    `;

    $("policyTable").querySelectorAll(
        "button[data-region]"
    ).forEach(button=>{

        button.onclick = ()=>{

            navigate("map");

            $("regionSelect").value =
                button.dataset.region;

            $("regionSelect").dispatchEvent(
                new Event("change")
            );
        };
    });

    const names = new Set(rows.map(r=>r.region));

    const risks = POLICY.risks.filter(
        r=>names.has(r.region)
    );

    // 지역별로 중복 제거된 필지 수를 합산
    // 서로 다른 제한요인 간 중복은 유지

    const grouped = new Map();

    for (const r of risks) {

        const key = JSON.stringify([
            r.type,r.field,r.category
        ]);

        if (!grouped.has(key)) {

            grouped.set(key,{
                ...r,count:0,area_ha:0
            });
        }

        const g = grouped.get(key);

        g.count += r.count;
        g.area_ha += r.area_ha;
    }

    const ranked = [...grouped.values()]
        .sort((a,b)=>b.count-a.count);

    $("policyRiskTable").innerHTML = `

        <div class="table-scroll">

            <table class="data-table">

                <thead>
                    <tr>
                        <th>구분</th>
                        <th>진단 항목</th>
                        <th>해당 필지</th>
                        <th>해당 면적(ha)</th>
                    </tr>
                </thead>

                <tbody>

                    ${ranked.map(r=>`

                        <tr>
                            <td>${fEscape(r.type||"미분류")}</td>
                            <td>${fEscape(
                                [r.category,r.field]
                                    .filter(Boolean).join(" · ")
                            )}</td>
                            <td>${fNumber(r.count,0)}</td>
                            <td>${fNumber(r.area_ha,2)}</td>
                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>
    `;

    updateBudget();
}


// =========================================================
// 02. Budget simulator
// =========================================================

function updateBudget() {

    const rows = filteredPolicyRegions();

    const type = $("budgetType").value;

    const rate = Number($("budgetRate").value);

    const unit = Number($("budgetUnit").value);

    setText("budgetRateText",rate+"%");

    if (
        !$("budgetUnit").checkValidity() ||
        $("budgetUnit").value==="" ||
        !Number.isFinite(unit)
    ) {

        $("budgetResults").textContent =
            "유효한 지급단가를 입력하세요.";

        return;
    }

    const area = rows.reduce((sum,r)=>

        sum + (
            type
            ? r.reviews[type]?.area_ha || 0
            : r.candidate_area_ha
        ),0
    );

    const participating = area*rate/100;

    const budget = participating*unit;

    $("budgetResults").innerHTML = [

        policyKPI(
            "전체 검토 면적",
            fNumber(area,2)+" ha"
        ),

        policyKPI(
            "가정 참여 면적",
            fNumber(participating,2)+" ha"
        ),

        policyKPI(
            "가정 필요 예산",
            fNumber(budget,1)+"만원"
        ),

        policyKPI(
            "억원 환산",
            fNumber(budget/10000,3)+"억원"
        )

    ].join("");
}


// =========================================================
// 03. Scenario interface
// =========================================================

const SCENARIO_LABELS = [
    "작기 확보",
    "배수성",
    "토양적성도",
    "정형성",
    "식생활력"
];

function renderScenarioPage() {

    const config = POLICY.config;

    const root = $("page-content");

    root.innerHTML = `

        ${fHeading(
            "SCENARIO LAB",
            "시나리오 및 민감도 분석",
            "농학적 평가 가중치와 가상 배수조건의 변화가 전환 검토 결과에 미치는 영향을 분석합니다."
        )}

        <section class="policy-hero">

            <div class="section-kicker">
                INTERACTIVE DECISION LAB
            </div>

            <h2>조건을 바꾸고, 가능성을 비교하다.</h2>

            <p>

                기존 평가모델은 보존하며
                변경된 가중치에 따른 결과만
                별도의 가상 시나리오로 계산합니다.

            </p>

        </section>

        <div class="notice">

            기존 AHP 산식 재현:
            ${config.reproduced_count.toLocaleString()} /
            ${config.eligible_count.toLocaleString()}필지

            · 후보 판정 불일치:
            ${config.candidate_mismatch}개

            · ${config.ready
                ? "시나리오 계산 가능"
                : "산식 확인 필요 — 계산 잠금"}

        </div>

        <div class="scenario-layout">

            <article class="panel feature-panel">

                <div class="feature-panel-title">

                    AHP 가중치 조절

                    <button id="scenarioReset"
                        class="secondary-button">
                        기본값 복원
                    </button>

                </div>

                ${SCENARIO_LABELS.map((label,i)=>`

                    <div class="scenario-slider">

                        <div class="scenario-slider-head">

                            <strong>${label}</strong>

                            <span id="weightText${i}">
                                ${config.weights[i]}%
                            </span>

                        </div>

                        <input type="range"
                            id="weight${i}"
                            min="0" max="100"
                            step=".5"
                            value="${config.weights[i]}">

                        <small>
                            기존 가중치 ${config.weights[i]}%
                        </small>

                    </div>

                `).join("")}

                <p class="feature-note"
                    id="normalizedWeights"></p>

                <div class="form-field">

                    <label>가상 배수점수 하한</label>

                    <select id="scenarioDrain">

                        <option value="">
                            현재 배수점수 유지
                        </option>

                        <option value=".5">
                            0.5 미만 → 0.5
                        </option>

                        <option value=".75">
                            0.75 미만 → 0.75
                        </option>

                        <option value="1">
                            1 미만 → 1.0
                        </option>

                    </select>

                </div>

                <div class="form-field"
                    style="margin-top:15px">

                    <label>분석 대상 지역</label>

                    <select id="scenarioRegion">

                        <option value="">
                            전체 연구지역
                        </option>

                        ${policyOptions()}

                    </select>

                </div>

                <div class="feature-actions">

                    <button id="scenarioRun"
                        class="primary-button"
                        ${config.ready?"":"disabled"}>

                        시나리오 계산

                    </button>

                    <button id="scenarioExport"
                        class="secondary-button"
                        disabled>

                        CSV 내보내기

                    </button>

                </div>

            </article>

            <article class="panel feature-panel">

                <div class="feature-panel-title">
                    후보 변화 분석
                </div>

                <div id="scenarioResults"
                    class="scenario-kpis">

                    가중치를 조절하고
                    시나리오 계산을 실행하세요.

                </div>

                <div class="scenario-chart">
                    <canvas id="scenarioChart"></canvas>
                </div>

                <p class="feature-note">

                    실제 배수 개선 효과나
                    재배 성공률을 예측하는 것이
                    아니라 점수 변경의 영향을
                    비교하는 분석입니다.

                </p>

            </article>

        </div>

        <article class="panel feature-panel">

            <div class="feature-panel-title">
                후보 변화 공간분석
            </div>

            <div class="form-field">

                <label>지도에서 확인할 지역</label>

                <select id="scenarioMapRegion">
                    ${policyOptions()}
                </select>

            </div>

            <div class="scenario-map-legend">

                <span>
                    <i style="background:#169A76"></i>
                    기존·변경 모두 후보
                </span>

                <span>
                    <i style="background:#70E3B0"></i>
                    신규 후보
                </span>

                <span>
                    <i style="background:#D98B76"></i>
                    후보에서 제외
                </span>

                <span>
                    <i style="background:#84968A"></i>
                    기타 필지
                </span>

            </div>

            <div id="scenarioMap"></div>

        </article>
    `;

    for(let i=0;i<5;i++){

        $("weight"+i).oninput =
            updateScenarioWeights;
    }

    $("scenarioReset").onclick=()=>{

        config.weights.forEach((w,i)=>{

            $("weight"+i).value=w;
        });

        $("scenarioDrain").value="";

        updateScenarioWeights();

        if(config.ready) runScenario();
    };

    $("scenarioRun").onclick=runScenario;

    $("scenarioExport").onclick=()=>

        fDownloadCSV(
            POLICY.scenarioResults,
            "IMO_가상시나리오_분석결과.csv"
        );

    $("scenarioMapRegion").onchange =
        renderScenarioMap;

    $("scenarioRegion").onchange=()=>{

        POLICY.scenarioResults=[];

        $("scenarioExport").disabled=true;

        $("scenarioResults").textContent =
            "분석지역이 변경되었습니다. 다시 계산하세요.";

        if(POLICY.scenarioChart){

            POLICY.scenarioChart.destroy();
            POLICY.scenarioChart=null;
        }

        if(POLICY.scenarioLayer){

            POLICY.scenarioLayer.clearLayers();
        }

        const name=$("scenarioRegion").value;

        if(name){

            $("scenarioMapRegion").value=name;
        }
    };

    updateScenarioWeights();

    if(config.ready) runScenario();

    refreshIcons();
}


// =========================================================
// 04. Normalized weights
// =========================================================

function updateScenarioWeights(){

    const raw=SCENARIO_LABELS.map((_,i)=>

        Number($("weight"+i).value)
    );

    const sum=raw.reduce((a,b)=>a+b,0);

    raw.forEach((v,i)=>{

        setText("weightText"+i,v.toFixed(1)+"%");
    });

    if(sum<=0){

        setText(
            "normalizedWeights",
            "가중치 합계가 0이므로 계산할 수 없습니다."
        );

        return null;
    }

    const normalized=raw.map(v=>v/sum);

    setText(
        "normalizedWeights",

        "합계 100% 자동 정규화: "+

        normalized.map((v,i)=>

            SCENARIO_LABELS[i]+" "+
            (v*100).toFixed(1)+"%"

        ).join(" · ")
    );

    return normalized;
}


// =========================================================
// 05. Scenario recalculation
// =========================================================

function runScenario(){

    if(!POLICY.config.ready){

        alert("기존 산식 재현 검사부터 통과해야 합니다.");

        return;
    }

    const weights=updateScenarioWeights();

    if(!weights)return;

    const config=POLICY.config;

    const region=$("scenarioRegion").value;

    const drainTarget=$("scenarioDrain").value;

    const rows=POLICY.parcels.filter(
        p=>!region || p["지역"]===region
    );

    const result=rows.map(p=>{

        let score=null;
        let grade=null;

        const original=isTrue(p.candidate_final);

        let candidate=false;

        let newDrain=p.drain_score;

        if(isTrue(p.sim_valid)){

            const values=config.components.map(
                key=>Number(p[key])
            );

            // 실제 AHP 평가 가능 필지에 한하여
            // 가상 배수점수 변경

            if(drainTarget!==""){

                values[1]=Math.max(
                    values[1],
                    Number(drainTarget)
                );
            }

            newDrain=values[1];

            score=100*values.reduce(
                (sum,v,i)=>sum+v*weights[i],0
            );

            // 기존 평가 제한조건 유지

            if(newDrain<config.drain_cap_threshold){

                score=Math.min(
                    score,
                    config.drain_cap_score
                );
            }

            grade=score>=80?1:
                  score>=70?2:
                  score>=55?3:4;

            candidate=(
                score>=config.ahp_threshold &&
                isTrue(p.pu_top20)
            );
        }

        const change=score===null
            ?"미평가"
            :original && candidate
                ?"후보 유지"
                :!original && candidate
                    ?"신규 후보"
                    :original && !candidate
                        ?"후보 제외"
                        :"기타";

        return {

            Parcel_Key:p.Parcel_Key,

            지역:p["지역"],

            면적_m2:p["통합면적_m2"],

            기존_AHP:p.AHP_final,

            시나리오_AHP:score,

            기존_등급:p.grade_final,

            시나리오_등급:grade,

            기존_배수점수:p.drain_score,

            시나리오_배수점수:newDrain,

            PU상위20:isTrue(p.pu_top20),

            기존후보:original,

            변경후보:score===null?null:candidate,

            변화유형:change,

            가중치:weights.map(v=>v.toFixed(6))
                .join("/"),

            가상배수하한:drainTarget
        };
    });

    POLICY.scenarioResults=result;

    const old=result.filter(r=>r.기존후보);

    const next=result.filter(r=>r.변경후보===true);

    const added=result.filter(
        r=>r.변화유형==="신규 후보"
    );

    const removed=result.filter(
        r=>r.변화유형==="후보 제외"
    );

    const kept=result.filter(
        r=>r.변화유형==="후보 유지"
    );

    const area=rows=>rows.reduce(
        (sum,r)=>sum+(Number(r.면적_m2)||0),0
    )/10000;

    $("scenarioResults").innerHTML=[

        policyKPI(
            "기존 후보",
            fNumber(old.length,0)+"개",
            fNumber(area(old),2)+" ha"
        ),

        policyKPI(
            "변경 후보",
            fNumber(next.length,0)+"개",
            fNumber(area(next),2)+" ha"
        ),

        policyKPI(
            "신규 후보",
            "+"+fNumber(added.length,0)+"개"
        ),

        policyKPI(
            "후보 제외",
            "-"+fNumber(removed.length,0)+"개"
        )

    ].join("");

    $("scenarioExport").disabled=false;

    if(POLICY.scenarioChart){

        POLICY.scenarioChart.destroy();
    }

    if(window.Chart){

        POLICY.scenarioChart=new Chart(
            $("scenarioChart"),{

            type:"bar",

            data:{

                labels:[
                    "후보 유지",
                    "신규 후보",
                    "후보 제외"
                ],

                datasets:[{

                    data:[
                        kept.length,
                        added.length,
                        removed.length
                    ],

                    backgroundColor:[
                        "#169A76",
                        "#8FE0B6",
                        "#D48B78"
                    ],

                    borderRadius:6
                }]
            },

            options:{

                responsive:true,
                maintainAspectRatio:false,

                plugins:{
                    legend:{display:false}
                },

                scales:{
                    y:{
                        beginAtZero:true,
                        ticks:{precision:0}
                    }
                }
            }
        });
    }

    if(region){

        $("scenarioMapRegion").value=region;
    }

    renderScenarioMap();
}


// =========================================================
// 06. Scenario change map
// =========================================================

async function renderScenarioMap(){

    if(!POLICY.scenarioResults.length)return;

    const request=++POLICY.requestId;

    const name=$("scenarioMapRegion").value;

    const region=IMO.manifest.find(
        r=>r.name===name
    );

    if(!region)return;

    const root=$("scenarioMap");

    if(!root || !window.L)return;

    try{

        const geojson=await loadJSON(region.geojson);

        if(
            request!==POLICY.requestId ||
            IMO.currentPage!=="scenario" ||
            root!==$("scenarioMap")
        )return;

        if(!POLICY.scenarioMap){

            POLICY.scenarioMap=L.map(root,{
                preferCanvas:true
            }).setView(region.center,13);

            L.tileLayer(
                "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
                {
                    maxZoom:19,
                    attribution:
                        "Tiles © Esri — World Imagery and contributors"
                }
            ).addTo(POLICY.scenarioMap);
        }

        if(POLICY.scenarioLayer){

            POLICY.scenarioMap.removeLayer(
                POLICY.scenarioLayer
            );
        }

        const lookup=new Map(

            POLICY.scenarioResults.map(
                r=>[String(r.Parcel_Key),r]
            )
        );

        const colors={
            "후보 유지":"#169A76",
            "신규 후보":"#70E3B0",
            "후보 제외":"#D98B76",
            "기타":"#84968A",
            "미평가":"#65726B"
        };

        POLICY.scenarioLayer=L.geoJSON(

            geojson,{

                style(feature){

                    const r=lookup.get(
                        String(feature.properties.Parcel_Key)
                    );

                    const type=r?.변화유형;

                    return {
                        color:"#D9EADC",
                        weight:.65,
                        fillColor:colors[type]||"#65726B",
                        fillOpacity: (r?.변경후보 === true || r?.기존후보 === true) ? 0.85 : 0.22
                    };
                },

                onEachFeature(feature,layer){

                    const p=feature.properties;

                    const r=lookup.get(
                        String(p.Parcel_Key)
                    );

                    const popup=document.createElement("div");

                    popup.textContent=
                        p.Parcel_Key+" · "+
                        (r?.변화유형||"시나리오 대상 아님")+
                        " / 기존 AHP "+
                        fNumber(r?.기존_AHP,2)+
                        " / 변경 AHP "+
                        fNumber(r?.시나리오_AHP,2);

                    layer.bindPopup(popup);
                }
            }

        ).addTo(POLICY.scenarioMap);

        POLICY.scenarioMap.invalidateSize();

        POLICY.scenarioMap.fitBounds(
            POLICY.scenarioLayer.getBounds(),
            {padding:[20,20],maxZoom:15}
        );

    }catch(error){

        if(request===POLICY.requestId){

            showNotice(
                "시나리오 지도 오류: "+error.message,
                true
            );
        }
    }
}


// =========================================================
// 07. Navigation integration
// =========================================================

const priorPolicyNavigate=navigate;

navigate=function(page){

    POLICY.requestId++;

    if(POLICY.chart){

        POLICY.chart.destroy();
        POLICY.chart=null;
    }

    if(POLICY.scenarioChart){

        POLICY.scenarioChart.destroy();
        POLICY.scenarioChart=null;
    }

    if(POLICY.scenarioMap){

        POLICY.scenarioMap.remove();
        POLICY.scenarioMap=null;
        POLICY.scenarioLayer=null;
    }

    priorPolicyNavigate(page);

    if(!POLICY.ready)return;

    if(page==="policy")renderPolicyPage();

    if(page==="scenario")renderScenarioPage();
};


// =========================================================
// 08. Initialization
// =========================================================

async function initializePolicy(){

    [
        POLICY.regions,
        POLICY.risks,
        POLICY.parcels,
        POLICY.config
    ]=await Promise.all([

        loadJSON("data/policy_regions.json"),

        loadJSON("data/policy_risks.json"),

        loadJSON("data/scenario_parcels.json"),

        loadJSON("data/scenario_config.json")

    ]);

    POLICY.ready=true;

    if(["policy","scenario"].includes(IMO.currentPage)){

        navigate(IMO.currentPage);
    }

    console.log("IMO POLICY & SCENARIO ready");
}

document.addEventListener(
    "DOMContentLoaded",
    ()=>initializePolicy().catch(error=>{

        console.error(error);

        showNotice(
            "정책 분석 연결 오류: "+error.message,
            true
        );
    })
);
