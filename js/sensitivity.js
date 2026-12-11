
"use strict";

const SENS = {
    timer:null,
    gradeChart:null,
    areaChart:null
};

const previousScenarioPage=renderScenarioPage;

renderScenarioPage=function(){

    previousScenarioPage();

    const config=POLICY.config;

    const box=document.createElement("article");

    box.className="panel feature-panel";

    box.innerHTML=`

        <div class="feature-panel-title">
            가중치 시나리오
        </div>

        <div class="feature-actions">

            <button class="secondary-button"
                data-preset="equal">균등 가중치</button>

            <button class="secondary-button"
                data-preset="crop">작기 확보 중시</button>

            <button class="secondary-button"
                data-preset="drain">배수환경 중시</button>

            <button class="secondary-button"
                data-preset="soil">토양환경 중시</button>

        </div>

        <p class="feature-note">
            탐색용 가중치 설정이며 검증된 신규 AHP 모델이 아닙니다.
        </p>

    `;

    document.querySelector(".scenario-layout")
        .before(box);

    const presets={
        equal:[20,20,20,20,20],
        crop:[60,20,10,5,5],
        drain:[25,50,10,8,7],
        soil:[30,25,30,8,7]
    };

    box.querySelectorAll("[data-preset]").forEach(button=>{

        button.disabled=!config.ready;

        button.onclick=()=>{

            presets[button.dataset.preset].forEach((w,i)=>{
                $("weight"+i).value=w;
            });

            updateScenarioWeights();
            runScenario();
        };
    });

    const result=document.createElement("div");

    result.innerHTML=`

        <article class="panel feature-panel">

            <div class="feature-panel-title">
                AHP 등급 변화 분석
            </div>

            <div id="sensKpis" class="farmer-result-kpis"></div>

            <div class="comparison-layout" style="margin-top:20px">

                <div>
                    <h3>기존·변경 등급 분포</h3>
                    <div style="height:310px;position:relative">
                        <canvas id="sensGradeChart"></canvas>
                    </div>
                </div>

                <div>
                    <h3>지역별 1·2등급 면적 변화</h3>
                    <div style="height:480px;position:relative">
                        <canvas id="sensAreaChart"></canvas>
                    </div>
                </div>

            </div>

        </article>

    `;

    $("scenarioMap").closest("article").before(result);

    const mapArticle=$("scenarioMap").closest("article");

    const select=document.createElement("select");

    select.id="sensMapMode";
    select.className="secondary-button";

    select.innerHTML=`
        <option value="grade">AHP 등급 변화</option>
        <option value="candidate">교차평가 후보 변화</option>
    `;

    mapArticle.querySelector(".feature-panel-title")
        .appendChild(select);

    select.onchange=renderScenarioMap;

    function autoRun(){

        clearTimeout(SENS.timer);

        SENS.timer=setTimeout(()=>{

            if(IMO.currentPage==="scenario" && config.ready)
                runScenario();

        },180);
    }

    for(let i=0;i<5;i++){

        $("weight"+i).addEventListener("input",autoRun);
    }

    $("scenarioDrain").addEventListener("change",autoRun);

    $("scenarioRegion").addEventListener("change",autoRun);

    if(config.ready)runScenario();

    else{

        $("sensKpis").textContent=
            "기존 평가 산식 재현 검증이 필요합니다.";
    }
};

function renderSensitivityResults(){

    if(!$("sensKpis"))return;

    const rows=POLICY.scenarioResults.filter(r=>
        hasNumber(r.기존_등급) &&
        hasNumber(r.시나리오_등급)
    );

    const high=rows.filter(r=>Number(r.시나리오_등급)<=2);

    const area=rs=>policySum(rs,"면적_m2")/10000;

    const oldHigh=rows.filter(r=>Number(r.기존_등급)<=2);

    const up=rows.filter(r=>
        Number(r.시나리오_등급)<Number(r.기존_등급));

    const down=rows.filter(r=>
        Number(r.시나리오_등급)>Number(r.기존_등급));

    const same=rows.length-up.length-down.length;

    const mean=rows.length
        ?policySum(rows,"시나리오_AHP")/rows.length:null;

    $("sensKpis").innerHTML=[

        policyKPI("1·2등급 필지",
            fNumber(high.length,0)+"개"),

        policyKPI("1·2등급 면적",
            fNumber(area(high),2)+" ha"),

        policyKPI("평균 종합점수",
            fNumber(mean,2)+"점"),

        policyKPI("등급 상승",
            fNumber(up.length,0)+"개"),

        policyKPI("등급 유지",
            fNumber(same,0)+"개"),

        policyKPI("등급 하락",
            fNumber(down.length,0)+"개"),

        policyKPI("기존 대비 면적 변화",
            fNumber(area(high)-area(oldHigh),2)+" ha"),

        policyKPI("비교 가능 필지",
            fNumber(rows.length,0)+"개")

    ].join("");

    if(SENS.gradeChart)SENS.gradeChart.destroy();
    if(SENS.areaChart)SENS.areaChart.destroy();

    if(!window.Chart)return;

    const grades=[1,2,3,4];

    SENS.gradeChart=new Chart($("sensGradeChart"),{

        type:"bar",

        data:{

            labels:grades.map(g=>g+"등급"),

            datasets:[
                {
                    label:"기존 AHP",
                    data:grades.map(g=>rows.filter(
                        r=>Number(r.기존_등급)===g).length),
                    backgroundColor:"#B3C3B7"
                },
                {
                    label:"변경 가중치",
                    data:grades.map(g=>rows.filter(
                        r=>Number(r.시나리오_등급)===g).length),
                    backgroundColor:"#258C65"
                }
            ]
        },

        options:{
            animation:false,
            maintainAspectRatio:false,
            scales:{y:{beginAtZero:true,ticks:{precision:0}}}
        }
    });

    const names=[...new Set(rows.map(r=>r.지역))];

    const addresses=names.map(name=>
        IMO.manifest.find(r=>r.name===name)?.full_name||name
    );

    SENS.areaChart=new Chart($("sensAreaChart"),{

        type:"bar",

        data:{

            labels:addresses,

            datasets:[
                {
                    label:"기존 면적(ha)",
                    data:names.map(n=>area(oldHigh.filter(r=>r.지역===n))),
                    backgroundColor:"#B3C3B7"
                },
                {
                    label:"변경 면적(ha)",
                    data:names.map(n=>area(high.filter(r=>r.지역===n))),
                    backgroundColor:"#258C65"
                }
            ]
        },

        options:{
            indexAxis:"y",
            animation:false,
            maintainAspectRatio:false,
            scales:{y:{ticks:{autoSkip:false}}}
        }
    });
}

const previousScenarioRun=runScenario;

runScenario=function(){

    if(!POLICY.config.ready)return;

    if(!updateScenarioWeights())return;

    previousScenarioRun();

    renderSensitivityResults();
};


// 등급 변화 지도
const previousScenarioMap=renderScenarioMap;

renderScenarioMap=async function(){

    await previousScenarioMap();

    if(IMO.currentPage!=="scenario" ||
       !POLICY.scenarioLayer ||
       !$("sensMapMode"))return;

    const gradeMode=$("sensMapMode").value==="grade";

    const legend=document.querySelector(".scenario-map-legend");

    if(!gradeMode){

        legend.innerHTML=`
            <span><i style="background:#169A76"></i>후보 유지</span>
            <span><i style="background:#70E3B0"></i>신규 후보</span>
            <span><i style="background:#D98B76"></i>후보 제외</span>
            <span><i style="background:#84968A"></i>기타</span>
            <span><i style="background:#65726B"></i>미평가·대상 아님</span>
        `;

        return;
    }

    const lookup=new Map(POLICY.scenarioResults.map(
        r=>[String(r.Parcel_Key),r]
    ));

    legend.innerHTML=`
        <span><i style="background:#32C88A"></i>등급 상승</span>
        <span><i style="background:#AABBAF"></i>등급 유지</span>
        <span><i style="background:#D97865"></i>등급 하락</span>
        <span><i style="background:#65726B"></i>미평가·대상 아님</span>
    `;

    POLICY.scenarioLayer.eachLayer(layer=>{

        const key=String(layer.feature.properties.Parcel_Key);
        const r=lookup.get(key);

        let color="#65726B";
        let label="미평가·대상 아님";

        if(r && hasNumber(r.기존_등급) &&
           hasNumber(r.시나리오_등급)){

            const diff=Number(r.기존_등급)-
                       Number(r.시나리오_등급);

            color=diff>0?"#32C88A":
                  diff<0?"#D97865":"#AABBAF";

            label=diff>0?"등급 상승":
                  diff<0?"등급 하락":"등급 유지";
        }

        layer.setStyle({
            fillColor:color,
            fillOpacity:label==="등급 유지"?.35:.8
        });

        const popup=document.createElement("div");

        popup.textContent=
            key+" · "+label+
            " / 기존 등급 "+fNumber(r?.기존_등급,0)+
            " / 변경 등급 "+fNumber(r?.시나리오_등급,0)+
            " / 기존 AHP "+fNumber(r?.기존_AHP,2)+
            " / 변경 AHP "+fNumber(r?.시나리오_AHP,2);

        layer.bindPopup(popup);
    });
};

const beforeSensitivityNavigate=navigate;

navigate=function(page){

    clearTimeout(SENS.timer);

    if(SENS.gradeChart){
        SENS.gradeChart.destroy();
        SENS.gradeChart=null;
    }

    if(SENS.areaChart){
        SENS.areaChart.destroy();
        SENS.areaChart=null;
    }

    beforeSensitivityNavigate(page);
};
