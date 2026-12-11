
"use strict";

const RESEARCH = {
    charts: []
};

function researchTable(headers, rows){

    return `
        <div class="table-scroll">
            <table class="data-table">
                <thead>
                    <tr>
                        ${headers.map(h=>`<th>${fEscape(h)}</th>`).join("")}
                    </tr>
                </thead>
                <tbody>
                    ${rows.map(row=>`
                        <tr>
                            ${row.map(v=>`<td>${fEscape(v)}</td>`).join("")}
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function researchCard(title,content){

    return `
        <article class="panel feature-panel">
            <div class="feature-panel-title">
                ${title}
            </div>
            ${content}
        </article>
    `;
}


// =====================================================
// 1. 연구 방법론
// =====================================================

function renderMethodology(){

    const s=IMO.summary;

    const stages=[
        ["database","농업환경 데이터 구축",
         "논 필지 경계, Sentinel-2 위성영상, 토양특성, 토양화학성, 기상환경 및 필지 형상 자료를 통합합니다."],

        ["satellite","NDVI 작부유형 판별",
         "다년도 생육주기와 계절별 NDVI 변화를 분석하여 단작 추정, 이모작 추정, 불확실 필지를 구분합니다."],

        ["layers","토양 및 공간환경 분석",
         "토양검정 자료의 공간보간과 검증을 통해 필지별 토양환경 추정값을 구축합니다."],

        ["calculator","AHP 농학적 평가",
         "작기 확보, 배수성, 토양적성도, 정형성, 식생활력을 기존 가중치로 종합 평가합니다."],

        ["network","PU Learning 환경 유사성",
         "이모작 추정 필지의 관측 환경을 활용하여 단작 필지의 환경 유사성 점수를 산출합니다."],

        ["git-merge","AHP × PU 교차평가",
         "농학적 적합성과 환경 유사성을 독립적으로 평가한 후 전환 검토 후보를 선정합니다."],

        ["clipboard-check","제한요인 및 현장검토",
         "배수, 작기, 품종, 월동환경 등의 제한요인과 추가 확인사항을 제공합니다."],

        ["map","GIS 의사결정 지원",
         "실제 필지의 공간 분포와 평가 근거를 농업인 및 정책 담당자에게 제공합니다."]
    ];

    $("page-content").innerHTML=`

        ${fHeading(
            "RESEARCH METHODOLOGY",
            "연구 방법론",
            "위성영상 및 농업환경 데이터를 활용한 벼·보리 이모작 전환 적합 필지 선정"
        )}

        <section class="policy-hero">
            <div class="section-kicker">
                SCIENTIFIC DECISION FRAMEWORK
            </div>

            <h2>관측에서 분석으로, 분석에서 의사결정으로.</h2>

            <p>
                농학적 평가와 데이터 기반 환경 유사성을
                결합한 공간 의사결정 지원 연구입니다.
            </p>
        </section>

        <div class="farmer-result-kpis">
            ${policyKPI("연구 대상 지역",s.region_count+"개")}
            ${policyKPI("전체 필지",fNumber(s.total,0)+"개")}
            ${policyKPI("최종 검토 후보",fNumber(s.priority,0)+"개")}
            ${policyKPI("세부 진단",fNumber(s.diagnosis_count,0)+"건")}
        </div>

        ${researchCard("01. 연구 목적",`

            <p class="research-paragraph">
                현재 벼 단작으로 추정되는 논 중
                벼·보리 이모작 전환을 검토할 만한 필지를
                선정하고, 농업환경 제한요인과 대응방안을
                제공하는 것을 목적으로 합니다.
            </p>

            <div class="research-definition">
                이모작 전환 적합성은 두 작물의 생육 및
                농작업 기간 확보, 기후·토양·수분환경,
                필지 공간 특성을 종합적으로 검토하는
                농학적 개념입니다.
            </div>
        `)}

        ${researchCard("02. 전체 연구 수행 절차",`

            <div class="research-flow">

                ${stages.map((r,i)=>`

                    <div class="research-flow-item">

                        <div class="research-step">
                            ${String(i+1).padStart(2,"0")}
                        </div>

                        <i data-lucide="${r[0]}"></i>

                        <div>
                            <h3>${r[1]}</h3>
                            <p>${r[2]}</p>
                        </div>

                    </div>

                `).join("")}

            </div>
        `)}

        ${researchCard("03. 데이터 구축 체계",

            researchTable(
                ["데이터","활용 목적","주요 자료원"],
                [
                    ["논 필지 공간정보","분석 단위 및 형상 분석","FarmMap 및 공간정보 자료"],
                    ["NDVI","작부유형 및 식생활력","Sentinel-2"],
                    ["NDMI·NDWI","가을 수분환경 특성","Sentinel-2"],
                    ["토양물리성","배수·토심·토성·적성등급","흙토람"],
                    ["토양화학성","토양환경 및 영양상태","토양검정 자료"],
                    ["기상환경","작기 및 월동환경 검토","ERA5 계열 기상자료"],
                    ["필지 형상","농작업 및 공간 특성","GIS 공간분석"]
                ]
            )+`

            <div class="research-links">
                <a href="https://dataspace.copernicus.eu/"
                   target="_blank" rel="noopener">Copernicus</a>
                <a href="https://soil.rda.go.kr/"
                   target="_blank" rel="noopener">흙토람</a>
                <a href="https://cds.climate.copernicus.eu/"
                   target="_blank" rel="noopener">Copernicus Climate Data Store</a>
                <a href="https://www.rda.go.kr/"
                   target="_blank" rel="noopener">농촌진흥청</a>
            </div>
        `)}

        ${researchCard("04. NDVI 기반 작부유형 판별",`

            <div class="research-formula">
                NDVI = (NIR − Red) / (NIR + Red)
            </div>

            <p class="research-paragraph">
                다년도 NDVI 시계열에서 봄철과 여름철의
                생육 피크, 중간 감소 및 재상승 패턴을
                분석하여 작부유형을 추정합니다.
                단일 연도의 일시적인 생육 변화만으로
                이모작을 확정하지 않습니다.
            </p>

            ${researchTable(
                ["판정 유형","필지 수","활용"],
                [
                    ["단작 추정",fNumber(s.single,0),"전환 검토 대상"],
                    ["이모작 추정",fNumber(s.double,0),"관측 기반 참조 집단"],
                    ["불확실",fNumber(s.uncertain,0),"판정 보류 및 추가 확인"]
                ]
            )}

            <p class="feature-note">
                NDVI는 실제 재배작물 조사자료를 대체하지
                않으며, 이모작 추정 필지가 모두 벼·보리
                이모작이라고 확정할 수 없습니다.
            </p>
        `)}

        ${researchCard("05. 토양화학성 공간보간",`

            <div class="research-three-grid">

                ${[
                    ["TIN","불규칙 삼각망 보간"],
                    ["IDW","거리역가중 보간"],
                    ["Kriging","공간 자기상관 기반 보간"]
                ].map(r=>`
                    <div class="research-model-card">
                        <h3>${r[0]}</h3>
                        <p>${r[1]}</p>
                    </div>
                `).join("")}

            </div>

            <p class="research-paragraph">
                토양검정 지점의 공간적 분포와
                지역별·성분별 검증 결과를 고려하여
                보간자료를 검토합니다.
            </p>

            <p class="feature-note">
                공간보간 추정값은 필지 내 직접 실측값이
                아니며, 검정지점의 밀도와 거리,
                측정 시점에 따라 불확실성이 존재합니다.
            </p>
        `)}

        ${researchCard("06. AHP 농학적 적합성 평가",`

            <div class="research-formula">
                AHP = 100 × (0.410C + 0.325D
                + 0.110S + 0.080R + 0.075V)
            </div>

            ${researchTable(
                ["평가항목","가중치","평가 의미"],
                [
                    ["작기 확보(C)","41%","수확·파종 작업기간 확보"],
                    ["배수성(D)","32.5%","토양 배수환경"],
                    ["토양적성도(S)","11%","토양의 재배환경 특성"],
                    ["정형성(R)","8%","필지의 공간적 형상"],
                    ["식생활력(V)","7.5%","다년도 생육 수준 및 안정성"]
                ]
            )}

            <p class="research-paragraph">
                기존 가중치를 유지하며, 필수 평가조건과
                배수 제한에 따른 점수 상한을 적용합니다.
                평가 제외와 자료 부족은 별도로 관리합니다.
            </p>

            ${researchTable(
                ["등급","종합점수"],
                [
                    ["1등급","80점 이상"],
                    ["2등급","70점 이상 ~ 80점 미만"],
                    ["3등급","55점 이상 ~ 70점 미만"],
                    ["4등급","55점 미만"]
                ]
            )}
        `)}

        ${researchCard("07. PU Learning 환경 유사성 평가",`

            <div class="research-three-grid">

                <div class="research-model-card">
                    <h3>Positive</h3>
                    <p>NDVI 기반 이모작 추정 참조 필지</p>
                </div>

                <div class="research-model-card">
                    <h3>Unlabeled</h3>
                    <p>현재 이모작 적합 여부가 확인되지 않은 필지</p>
                </div>

                <div class="research-model-card">
                    <h3>PU Score</h3>
                    <p>관측된 이모작 환경과의 유사성 평가</p>
                </div>

            </div>

            <h3 class="research-subheading">
                최종 모델 입력변수
            </h3>

            ${researchTable(
                ["변수","해석"],
                [
                    ["로그 필지 면적","농작업 및 규모 관련 공간 특성"],
                    ["직사각형도","필지의 정형성"],
                    ["가을 NDMI 잔차","식생활력 영향을 일부 제거한 수분지표"],
                    ["가을 NDWI 잔차","식생활력 영향을 일부 제거한 수분 관련 지표"]
                ]
            )}

            <p class="research-paragraph">
                수분지표에 포함된 식생의 영향을 줄이기
                위해 NDVI와의 관계를 고려한 잔차를
                활용합니다. 이는 토양 배수성을 직접
                측정한 지표는 아닙니다.
            </p>

            <p class="feature-note">
                PU 점수는 보리 재배 성공 확률이 아니며,
                농업인의 재배 선택과 지역 특성 등
                관측되지 않은 요인의 영향을 받을 수 있습니다.
            </p>
        `)}

        ${researchCard("08. AHP × PU 최종 교차평가",`

            <div class="research-matrix">

                <div class="matrix-cell matrix-priority">
                    <small>AHP 높음 · PU 높음</small>
                    <h3>전환 검토 후보</h3>
                    <p>세부 제한요인 및 현장조건 확인</p>
                </div>

                <div class="matrix-cell">
                    <small>AHP 높음 · PU 낮음</small>
                    <h3>잠재 전환 후보</h3>
                    <p>환경 유사성 추가 검토</p>
                </div>

                <div class="matrix-cell">
                    <small>AHP 낮음 · PU 높음</small>
                    <h3>농학 제한요인 확인</h3>
                    <p>작기·토양·배수 등 확인</p>
                </div>

                <div class="matrix-cell">
                    <small>AHP 낮음 · PU 낮음</small>
                    <h3>낮은 우선순위</h3>
                    <p>추가 자료 확보 및 재평가</p>
                </div>

            </div>

            <div class="research-definition">
                최종 후보 선정 기준:
                단작 추정 필지 중 AHP 70점 이상,
                지역 내 PU 상위 20% 교차 충족.
                이후 농학적 제한요인을 별도 분류합니다.
            </div>

            <p class="feature-note">
                AHP와 PU 점수를 단순 곱하거나
                임의의 통합 가중치로 합산하지 않습니다.
                두 평가의 역할을 구분합니다.
            </p>
        `)}

        ${researchCard("09. 평가기준 및 학술적 근거",`

            <p class="research-paragraph">
                평가기준은 문헌 및 농업기관 자료,
                기존 연구 기준, 관측자료 기반 분석,
                탐색용 가정을 구분하여 해석합니다.
            </p>

            <div id="researchCriteria">
                평가기준 자료를 불러오는 중입니다.
            </div>
        `)}

        ${researchCard("10. 최종 연구 결과 활용",`

            <div class="research-three-grid">

                <div class="research-model-card">
                    <h3>농업인</h3>
                    <p>맞춤 필지 탐색 및 제한요인 확인</p>
                </div>

                <div class="research-model-card">
                    <h3>정책 담당자</h3>
                    <p>지역별 후보 면적과 현장조사 검토</p>
                </div>

                <div class="research-model-card">
                    <h3>연구자</h3>
                    <p>평가모델 검증 및 민감도 분석</p>
                </div>

            </div>
        `)}

    `;

    loadResearchCriteria();
    refreshIcons();
}


// =====================================================
// 2. 실제 평가기준 자료 연결
// =====================================================

async function loadResearchCriteria(){

    try{

        const raw=await loadJSON("data/criteria.json");

        const root=$("researchCriteria");

        if(!root)return;

        let rows=Array.isArray(raw)
            ?raw
            :Object.values(raw).flat();

        rows=rows.filter(r=>
            r && typeof r==="object"
        );

        if(!rows.length){

            root.textContent=
                "별도 평가기준 자료를 확인해야 합니다.";

            return;
        }

        const columns=[...new Set(
            rows.flatMap(r=>Object.keys(r))
        )];

        root.innerHTML=`

            <p class="feature-note">
                등록된 평가기준 ${rows.length}건
            </p>

            <details>

                <summary>전체 평가기준 및 출처 보기</summary>

                <div class="criteria-table">

                    ${researchTable(
                        columns,
                        rows.map(r=>columns.map(
                            c=>r[c]===null ||
                               r[c]===undefined
                                ?"자료 미확인"
                                :typeof r[c]==="object"
                                    ?JSON.stringify(r[c])
                                    :String(r[c])
                        ))
                    )}

                </div>

            </details>

            <button id="criteriaCSV"
                class="secondary-button"
                style="margin-top:14px">

                평가기준 CSV 내보내기

            </button>
        `;

        $("criteriaCSV").onclick=()=>
            fDownloadCSV(rows,"IMO_평가기준.csv");

    }catch(error){

        if($("researchCriteria")){

            $("researchCriteria").textContent=
                "평가기준 연결 오류: "+error.message;
        }
    }
}


// =====================================================
// 3. 모델 검증 및 신뢰도
// =====================================================

function renderValidation(){

    const s=IMO.summary;

    const pct=(n,d)=>d>0
        ?(n/d*100).toFixed(2)+"%"
        :"산정 불가";

    $("page-content").innerHTML=`

        ${fHeading(
            "MODEL VALIDATION",
            "모델 검증 및 신뢰도",
            "모델의 활용 가능성과 불확실성을 함께 검토합니다."
        )}

        <section class="policy-hero">

            <div class="section-kicker">
                TRANSPARENT & RESPONSIBLE AI
            </div>

            <h2>결과뿐 아니라, 결과의 근거까지.</h2>

            <p>
                평가자료의 확보 수준, 모델 적용 범위,
                공간 검증 및 연구 한계를 확인합니다.
            </p>

        </section>

        <div class="farmer-result-kpis">

            ${policyKPI(
                "AHP 평가 가능률",
                pct(s.single_AHP,s.single),
                fNumber(s.single_AHP,0)+"개 / 단작 추정 필지"
            )}

            ${policyKPI(
                "PU 평가 가능률",
                pct(s.single_ML,s.single),
                fNumber(s.single_ML,0)+"개 / 단작 추정 필지"
            )}

            ${policyKPI(
                "동시 평가 가능률",
                pct(s.single_both,s.single),
                fNumber(s.single_both,0)+"개 / 단작 추정 필지"
            )}

            ${policyKPI(
                "전환 검토 후보 비율",
                pct(s.priority,s.single),
                fNumber(s.priority,0)+"개 / 단작 추정 필지"
            )}

        </div>

        ${researchCard("01. 분석자료 확보 및 평가 가능 범위",`

            <div style="position:relative;height:300px">
                <canvas id="validationCoverage"></canvas>
            </div>

            ${researchTable(
                ["항목","필지 수","단작 추정 필지 대비"],
                [
                    ["전체 단작 추정",fNumber(s.single,0),"100%"],
                    ["AHP 평가 가능",fNumber(s.single_AHP,0),
                        pct(s.single_AHP,s.single)],
                    ["PU 평가 가능",fNumber(s.single_ML,0),
                        pct(s.single_ML,s.single)],
                    ["두 모델 동시 평가 가능",
                        fNumber(s.single_both,0),
                        pct(s.single_both,s.single)],
                    ["최종 검토 후보",fNumber(s.priority,0),
                        pct(s.priority,s.single)]
                ]
            )}

            <p class="feature-note">
                평가 가능률은 데이터 확보 및 모델 적용
                가능성을 나타내며 모델 정확도가 아닙니다.
            </p>
        `)}

        ${researchCard("02. 모델별 성능 검증",`

            <div id="researchMetrics">
                검증 결과 자료를 확인하는 중입니다.
            </div>
        `)}

        ${researchCard("03. 연구 검증 체계",`

            <div class="research-three-grid">

                ${[
                    ["지역 단위 검증",
                     "학습지역과 검증지역을 구분하여 지역 간 일반화 가능성을 검토"],

                    ["공간 블록 검증",
                     "인접 필지의 공간적 유사성이 검증 성능에 미치는 영향 검토"],

                    ["시간 분리 검증",
                     "과거 환경자료와 이후 작부 변화의 관계 검토"],

                    ["입력변수 비교",
                     "변수군별 성능과 데이터 누수 가능성 검토"],

                    ["토양보간 검증",
                     "보간방법에 따른 예측오차 및 공간적 적용성 검토"],

                    ["민감도 분석",
                     "가중치 및 평가조건 변화에 따른 결과 안정성 검토"]
                ].map(r=>`

                    <div class="research-model-card">
                        <h3>${r[0]}</h3>
                        <p>${r[1]}</p>
                    </div>

                `).join("")}

            </div>

            <p class="feature-note">
                검증 종류별 대상 지역, 표본 수 및
                평가 목적이 서로 다를 수 있습니다.
                서로 다른 실험의 성능을 직접 비교하지 않습니다.
            </p>
        `)}

        ${researchCard("04. 최종 전환 검토 유형",`

            <div id="validationReviews"></div>

            <p class="feature-note">
                전환 검토 후보는 실제 재배 가능성이
                확정된 필지가 아닙니다.
                제한요인별 현장 확인이 필요합니다.
            </p>
        `)}

        ${researchCard("05. 연구의 한계",`

            <div class="research-limitations">

                ${[
                    ["작부유형 추정",
                     "NDVI 기반 판정과 실제 작물 및 재배 이력이 다를 수 있습니다."],

                    ["농업인의 선택",
                     "경제성, 노동력, 기계 보유 여부, 재배 선호 등은 직접 반영하지 못했습니다."],

                    ["환경 유사성의 해석",
                     "관측된 이모작 환경과 비슷하다는 사실이 성공적인 전환을 보장하지 않습니다."],

                    ["토양화학성",
                     "공간보간 자료에는 검정지점 분포와 측정연도에 따른 불확실성이 있습니다."],

                    ["배수환경",
                     "토양 배수등급과 실제 농가의 배수시설 및 관리 상태가 다를 수 있습니다."],

                    ["작기 확보",
                     "봄철 보리 수확 및 벼 이앙 일정의 현장 검증이 필요합니다."],

                    ["경제성 및 정책",
                     "수량, 생산비, 수익성, 실제 직불금 자격은 별도 조사해야 합니다."]
                ].map(r=>`

                    <div class="limitation-row">
                        <i data-lucide="info"></i>
                        <div>
                            <strong>${r[0]}</strong>
                            <p>${r[1]}</p>
                        </div>
                    </div>

                `).join("")}

            </div>
        `)}

        ${researchCard("06. 추가 연구 방향",`

            <div class="research-definition">
                실제 농가의 재배 이력과 수량자료 확보,
                현장 배수 및 토양 조사, 품종별 작기 검증,
                독립적인 외부지역 검증을 통해
                전환 적합성 평가의 신뢰도를 높일 수 있습니다.
            </div>
        `)}

    `;

    const reviews=Object.entries(s.review_distribution);

    $("validationReviews").innerHTML=researchTable(
        ["최종 검토 유형","필지 수","후보 내 비율"],
        reviews.map(([label,n])=>[
            label,
            fNumber(n,0),
            pct(n,s.priority)
        ])
    );

    if(window.Chart){

        RESEARCH.charts.push(
            new Chart($("validationCoverage"),{

                type:"bar",

                data:{
                    labels:[
                        "AHP 평가 가능",
                        "PU 평가 가능",
                        "동시 평가 가능",
                        "최종 검토 후보"
                    ],

                    datasets:[{
                        data:[
                            s.single_AHP,
                            s.single_ML,
                            s.single_both,
                            s.priority
                        ],
                        backgroundColor:[
                            "#258C65",
                            "#55AD85",
                            "#89C6A2",
                            "#145D43"
                        ],
                        borderRadius:6
                    }]
                },

                options:{
                    indexAxis:"y",
                    maintainAspectRatio:false,
                    animation:false,
                    plugins:{legend:{display:false}},
                    scales:{
                        x:{
                            beginAtZero:true,
                            max:s.single
                        }
                    }
                }
            })
        );
    }

    loadResearchMetrics();
    refreshIcons();
}


// =====================================================
// 4. 실제 성능검증 자료 연결
// =====================================================

async function loadResearchMetrics(){

    try{

        const data=await loadJSON(
            "data/research_metrics.json"
        );

        const root=$("researchMetrics");

        if(!root)return;

        if(!Array.isArray(data) || !data.length){

            root.innerHTML=`
                <p class="feature-note">
                    정량 성능검증 자료가 아직 연결되지 않았습니다.
                    확인되지 않은 정확도와 AUC는 표시하지 않습니다.
                </p>
            `;

            return;
        }

        const columns=[
            ...new Set(data.flatMap(r=>Object.keys(r)))
        ];

        root.innerHTML=researchTable(
            columns,
            data.map(r=>columns.map(c=>r[c]??"—"))
        );

    }catch(error){

        if($("researchMetrics")){

            $("researchMetrics").textContent=
                "정량 성능검증 자료 연결 필요. "+
                "확인되지 않은 성능값은 표시하지 않습니다.";
        }
    }
}


// =====================================================
// 5. 기존 메뉴 연결
// =====================================================

const previousResearchNavigate=navigate;

navigate=function(page){

    RESEARCH.charts.forEach(chart=>chart.destroy());
    RESEARCH.charts=[];

    previousResearchNavigate(page);

    if(["methodology","method","research"].includes(page))
        renderMethodology();

    if(["validation","verify","model"].includes(page))
        renderValidation();
};
