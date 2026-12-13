
"use strict";

const SIMPLE_BUDGET = {
    regions: [],
    ready: false,
    chart: null
};

function renderSimpleBudget() {
    /* IMO_POLICY_WORKBENCH_ENTRY */
    return renderPolicyWorkbench();


    const root = $("page-content");

    root.innerHTML = `

    ${fHeading(
        "STRATEGIC CROP BUDGET",
        "전략작물직불금 예산 시뮬레이터",
        "연구 후보 면적과 2026년 공식 지급단가를 활용한 정책 검토용 시뮬레이션"
    )}

    <div class="scenario-layout"
         style="grid-template-columns:minmax(250px,1fr) minmax(0,2.5fr)">

        <div>

            <article class="panel feature-panel">

                <h3>정책 시나리오 설정</h3>

                <div class="form-field" style="margin-top:18px">
                    <label>분석 지역</label>

                    <select id="sbRegion">

                        <option value="">
                            전체 연구지역
                        </option>

                        ${[...new Set(
                            SIMPLE_BUDGET.regions.map(
                                r=>r.full_name.split(" ").slice(0,1).join(" ")
                            )
                        )].sort((a,b)=>a.localeCompare(b,"ko")).map(v=>`
                            <option value="province:${fEscape(v)}">
                                ${fEscape(v)} 전체
                            </option>
                        `).join("")}

                        ${[...new Set(
                            SIMPLE_BUDGET.regions.map(
                                r=>r.full_name.split(" ").slice(0,2).join(" ")
                            )
                        )].sort((a,b)=>a.localeCompare(b,"ko")).map(v=>`
                            <option value="county:${fEscape(v)}">
                                ${fEscape(v)} 전체
                            </option>
                        `).join("")}

                        ${SIMPLE_BUDGET.regions.map(r=>`
                            <option value="${fEscape(r.id)}">
                                ${fEscape(r.full_name)}
                            </option>
                        `).join("")}

                    </select>
                </div>

                <div class="form-field" style="margin-top:18px">

                    <label>정책 검토 대상</label>

                    <select id="sbType">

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

                <div class="form-field" style="margin-top:18px">

                    <label>가정 참여면적 비율</label>

                    <input id="sbRate" type="range"
                        min="0" max="100" value="60">

                    <strong id="sbRateText">60%</strong>

                </div>

                <div class="form-field" style="margin-top:18px">

                    <label>가정 가용 예산 (만원)</label>

                    <input id="sbBudget" type="number"
                        min="0" value="3000">

                </div>

                <div class="form-field" style="margin-top:18px">

                    <label>지급단가 (만원/ha)</label>

                    <input id="sbUnit" type="number"
                        min="0" value="50">

                    <small>2026년 동계 보리 공식 단가: 50만원/ha</small>

                </div>

                <button id="sbReset"
                    class="primary-button"
                    style="width:100%;margin-top:20px">

                    기본 설정 복원

                </button>

            </article>

            <article class="panel feature-panel"
                style="margin-top:16px">

                <h3>공식 정책 기준</h3>

                <p class="feature-note">
                    2026년 전략작물직불제<br>
                    동계 보리: 50만원/ha<br>
                    일반 벼·보리 추가 이모작 인센티브: 미적용
                </p>

                <p class="feature-note">
                    농림축산식품부 공고 제2026-127호
                </p>

                <a class="secondary-button"
                   target="_blank"
                   rel="noopener noreferrer"
                   href="https://www.mafra.go.kr/bbs/home/791/595036/download.do">

                    공식 등록신청 공고

                </a>

                <a class="secondary-button"
                   style="margin-top:8px"
                   target="_blank"
                   rel="noopener noreferrer"
                   href="https://www.mafra.go.kr/bbs/home/792/595086/download.do">

                    2026년 시행 안내

                </a>

            </article>

        </div>

        <div>

            <article class="panel feature-panel">

                <div class="feature-panel-title">
                    예산 시뮬레이션 결과
                </div>

                <div id="sbResults"
                    class="scenario-kpis"></div>

                <h3 style="margin:24px 0 10px">
                    필요 예산 충족률
                </h3>

                <div style="height:14px;background:#E1E9DF;
                    border-radius:8px;overflow:hidden">

                    <div id="sbProgress"
                        style="height:100%;background:#169A76;
                        width:0%;transition:width .2s">

                    </div>

                </div>

                <p id="sbCoverage"
                    class="feature-note"></p>

                <div id="sbMessage" class="notice"></div>

            </article>

            <article class="panel feature-panel"
                style="margin-top:16px">

                <div class="feature-panel-title">
                    지역별 필요 직불금 규모
                    <button id="sbExport"
                        class="secondary-button">
                        CSV 내보내기
                    </button>
                </div>

                <p class="feature-note">
                    선택 지역에 동일한 참여율과 단가를 적용합니다.
                </p>

                <div style="position:relative;height:480px">

                    <canvas id="sbChart"></canvas>

                </div>

                <div id="sbTable" class="table-scroll"></div>

            </article>

        </div>

    </div>

    <p class="feature-note">
        본 분석은 연구 대상 필지에 한정된 이론적 예산 검토입니다.
        실제 신청, 지급 자격, 재배 이행 및 예산 확보 여부는
        별도로 확인해야 합니다.
        공식 지급단가는 2026년 기준이며 자동 갱신되지 않습니다.
    </p>

    `;

    if(IMO.currentRegion){
        $("sbRegion").value=IMO.currentRegion.id;
    }

    ["sbRegion","sbType","sbRate","sbBudget","sbUnit"]
        .forEach(id=>{
            $(id).oninput=calculateSimpleBudget;
        });

    $("sbReset").onclick=()=>{

        $("sbRegion").value="";
        $("sbType").value="";
        $("sbRate").value=60;
        $("sbBudget").value=3000;
        $("sbUnit").value=50;

        calculateSimpleBudget();
    };

    calculateSimpleBudget();
    refreshIcons();
}

function calculateSimpleBudget(){

    const region=$("sbRegion").value;
    const type=$("sbType").value;

    const rate=Number($("sbRate").value)/100;
    const budget=Number($("sbBudget").value);
    const unit=Number($("sbUnit").value);

    setText("sbRateText",Math.round(rate*100)+"%");

    if(["sbBudget","sbUnit"].some(id=>
        $(id).value==="" ||
        !$(id).checkValidity() ||
        !Number.isFinite(Number($(id).value))
    )){

        $("sbResults").textContent="유효한 예산과 단가를 입력하세요.";
        $("sbExport").disabled=true;
        $("sbTable").replaceChildren();
        $("sbProgress").style.width="0%";
        setText("sbCoverage","계산 불가");
        setText("sbMessage","입력값을 확인하세요.");

        if(SIMPLE_BUDGET.chart){
            SIMPLE_BUDGET.chart.destroy();
            SIMPLE_BUDGET.chart=null;
        }

        return;
    }

    const rows=SIMPLE_BUDGET.regions.filter(r=>{

        if(!region)return true;

        if(region.startsWith("province:"))
            return r.full_name.split(" ")[0]===region.slice(9);

        if(region.startsWith("county:"))
            return r.full_name.split(" ").slice(0,2).join(" ")
                ===region.slice(7);

        return r.id===region;
    }).map(r=>{

        const area=Number(type
            ? r.reviews[type]?.area_ha||0
            : r.candidate_area_ha);

        return {
            지역:r.full_name,
            후보면적_ha:area,
            가정참여율:rate*100,
            신청면적_ha:area*rate,
            단가_만원ha:unit,
            필요직불금_만원:area*rate*unit,
            적용기준:unit===50
                ?"2026년 동계 보리 공식 단가"
                :"사용자 가정 단가"
        };
    });

    const area=policySum(rows,"후보면적_ha");
    const applied=area*rate;
    const need=applied*unit;

    const supported=unit>0
        ?Math.min(applied,budget/unit):null;

    const coverage=need>0?budget/need*100:null;

    $("sbResults").innerHTML=[

        policyKPI("검토 대상 면적",
            fNumber(area,2)+" ha"),

        policyKPI("가정 신청 면적",
            fNumber(applied,2)+" ha"),

        policyKPI("필요 직불금",
            fNumber(need,2)+"만원"),

        policyKPI("이론적 지원 가능 면적",
            supported===null?"산정 불가":
            fNumber(supported,2)+" ha"),

        policyKPI("추가 필요 예산",
            fNumber(Math.max(0,need-budget),2)+"만원"),

        policyKPI("가정 잔여 예산",
            fNumber(Math.max(0,budget-need),2)+"만원")

    ].join("");

    $("sbProgress").style.width=
        (coverage===null?0:Math.min(100,coverage))+"%";

    setText("sbCoverage",coverage===null
        ?"필요 예산 없음"
        :fNumber(coverage,1)+"% 충족");

    setText("sbMessage",
        (unit===50
            ?"2026년 동계 보리 공식 단가 적용."
            :"사용자 가정 단가 적용.")+
        (need>budget
            ?" 가정 예산이 필요 직불금보다 부족합니다."
            :" 입력한 가정 예산 범위 내입니다.")
    );

    const sorted=[...rows].sort((a,b)=>
        b.필요직불금_만원-a.필요직불금_만원);

    if(SIMPLE_BUDGET.chart)
        SIMPLE_BUDGET.chart.destroy();

    if(window.Chart){

        SIMPLE_BUDGET.chart=new Chart($("sbChart"),{

            type:"bar",

            data:{
                labels:sorted.map(r=>r.지역),
                datasets:[{
                    label:"필요 직불금 (만원)",
                    data:sorted.map(r=>r.필요직불금_만원),
                    backgroundColor:"#258C65",
                    borderRadius:4
                }]
            },

            options:{
                indexAxis:"y",
                maintainAspectRatio:false,
                animation:false,
                plugins:{legend:{display:false}},
                scales:{y:{ticks:{autoSkip:false}}}
            }
        });
    }

    $("sbTable").innerHTML=`

        <table class="data-table">

            <thead><tr>
                <th>지역</th>
                <th>후보 면적(ha)</th>
                <th>신청 면적(ha)</th>
                <th>필요 직불금(만원)</th>
            </tr></thead>

            <tbody>

                ${sorted.map(r=>`
                    <tr>
                        <td>${fEscape(r.지역)}</td>
                        <td>${fNumber(r.후보면적_ha,2)}</td>
                        <td>${fNumber(r.신청면적_ha,2)}</td>
                        <td>${fNumber(r.필요직불금_만원,2)}</td>
                    </tr>
                `).join("")}

            </tbody>

        </table>
    `;

    $("sbExport").disabled=false;

    $("sbExport").onclick=()=>
        fDownloadCSV(rows,"IMO_직불금_예산시나리오.csv");
}

const priorSimpleBudgetNavigate=navigate;

navigate=function(page){

    if(SIMPLE_BUDGET.chart){
        SIMPLE_BUDGET.chart.destroy();
        SIMPLE_BUDGET.chart=null;
    }

    priorSimpleBudgetNavigate(page);

    if(page==="budget" && SIMPLE_BUDGET.ready)
        renderSimpleBudget();
};

document.addEventListener("DOMContentLoaded",async()=>{

    try{

        SIMPLE_BUDGET.regions=await loadJSON(
            "data/policy_regions.json"
        );

        SIMPLE_BUDGET.regions.sort((a,b)=>
            a.full_name.localeCompare(b.full_name,"ko"));

        SIMPLE_BUDGET.ready=true;

        if(IMO.currentPage==="budget")
            renderSimpleBudget();

    }catch(error){
        showNotice("직불금 데이터 오류: "+error.message,true);
    }
});
