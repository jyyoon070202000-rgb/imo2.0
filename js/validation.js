
"use strict";

const previousValidationRender = renderValidation;

renderValidation = function(){

    previousValidationRender();

    const section = document.createElement("div");

    section.id = "advancedValidation";

    $("researchMetrics").closest("article").after(section);

    renderAdvancedValidation(section);
};

async function renderAdvancedValidation(root){

    try{

        const a = await loadJSON("data/research_audit.json");

        if(!root.isConnected)return;

        root.innerHTML = `

        <article class="panel feature-panel">

            <div class="section-kicker">
                FINAL MODEL PERFORMANCE
            </div>

            <h2>최종 PU 모델 선정 근거</h2>

            <div class="farmer-result-kpis"
                 style="margin:20px 0">

                ${policyKPI("평균 ROC-AUC","0.8112")}
                ${policyKPI("최저 지역 AUC","0.6273")}
                ${policyKPI("평균 AP","0.8264")}
                ${policyKPI("검증 필지","6,420개")}

            </div>

            <p class="feature-note">
                핵심 10지역, 8개 시군 분리 검증.
                관측 작부유형 판별 성능이며
                실제 이모작 성공 예측 정확도가 아닙니다.
            </p>

            <div class="comparison-layout">

                <div>
                    <h3>수분환경 입력변수 비교</h3>

                    <div style="height:280px;position:relative">
                        <canvas id="waterValidationChart"></canvas>
                    </div>
                </div>

                <div>
                    <h3>토양변수 추가 실험</h3>

                    <div style="height:280px;position:relative">
                        <canvas id="soilMLChart"></canvas>
                    </div>
                </div>

            </div>

            <p class="feature-note">
                좌측은 T4 공통 표본 실험,
                우측은 최종 Flex3 운영모델 변수 비교입니다.
                서로 다른 실험의 성능을 직접 비교하지 않습니다.
            </p>

            <div class="research-definition">

                유기물과 칼륨을 추가했을 때
                평균 AUC는 0.8112에서 0.8170으로 향상되었으나,
                최저 지역 AUC는 하락했습니다.

                개선량의 95% 부트스트랩 신뢰구간은
                -0.0046 ~ 0.0204이며 0을 포함합니다.

                토양자료의 측정시점과 인과관계 문제를
                고려하여 최종 PU 모델은 기존 4변수를 유지합니다.

            </div>

        </article>

        <article class="panel feature-panel"
                 style="margin-top:20px">

            <div class="feature-panel-title">
                토양화학성 공간보간 검증
            </div>

            <div class="farmer-result-kpis">

                ${policyKPI("지역·성분 조합","133개")}
                ${policyKPI("보간방법 변경","36개")}
                ${policyKPI("기존 자료 유지","97개")}
                ${policyKPI("검증 공간 블록","500m·1km")}

            </div>

            <div class="comparison-layout"
                 style="margin-top:20px">

                <div style="height:260px;position:relative">
                    <canvas id="soilMethodChart"></canvas>
                </div>

                <div>

                    <h3>보간방법 선정 원칙</h3>

                    <p class="research-paragraph">
                        두 공간 블록 크기에서 모두
                        기존 TIN 및 지역 평균 기준모델보다
                        RMSE가 낮은 조합만 변경했습니다.
                    </p>

                    <p class="research-paragraph">
                        기존 보간을 유지한 97개 조합은
                        기존 방법이 최적임을 의미하지 않습니다.
                    </p>

                </div>

            </div>

        </article>

        <article class="panel feature-panel"
                 style="margin-top:20px">

            <div class="feature-panel-title">
                공간적 자기상관 및 강건성 검증
            </div>

            ${researchTable(
                ["공간 블록","평균 AUC 차이","95% CI"],
                a.spatial_bootstrap.map(r=>[
                    r.block_m+"m",
                    r.delta.toFixed(4),
                    r.lower.toFixed(4)+" ~ "+r.upper.toFixed(4)
                ])
            )}

            <p class="feature-note">
                STEP6의 5지역 과거 전환 검증에서
                형상 기준모델 대비 수분 잔차 추가 모델의
                AUC 차이를 공간 블록 부트스트랩으로 검토했습니다.
                최종 운영 PU 모델의 직접적인 신뢰구간은 아닙니다.
            </p>

        </article>

        <article class="panel feature-panel"
                 style="margin-top:20px">

            <div class="feature-panel-title">
                연구 결과 출처 및 재현성
            </div>

            <ul style="padding-left:20px;line-height:2">
                ${a.sources.map(s=>`
                    <li>${fEscape(s)}</li>
                `).join("")}
            </ul>

            <p class="feature-note">
                독립 외부지역 실증, 실제 재배 수량,
                경제성 및 봄 작기 현장검증은 미완료 상태입니다.
            </p>

            <button class="secondary-button"
                    id="downloadResearchMetrics">

                모델 검증 결과 CSV

            </button>

        </article>

        `;

        $("downloadResearchMetrics").onclick=async()=>{

            fDownloadCSV(
                await loadJSON("data/research_metrics.json"),
                "IMO_모델검증결과.csv"
            );
        };

        if(!window.Chart)return;

        function bar(id,labels,values){

            RESEARCH.charts.push(new Chart($(id),{

                type:"bar",

                data:{
                    labels,
                    datasets:[{
                        data:values,
                        backgroundColor:[
                            "#A8C2B0",
                            "#6AAB8C",
                            "#169A76"
                        ],
                        borderRadius:5
                    }]
                },

                options:{
                    animation:false,
                    indexAxis:"y",
                    maintainAspectRatio:false,
                    plugins:{legend:{display:false}},
                    scales:{
                        x:{min:0,max:1}
                    }
                }
            }));
        }

        bar(
            "waterValidationChart",
            ["형상 변수","원본 수분지수 포함","잔차 포함"],
            [.695762,.659581,.832627]
        );

        bar(
            "soilMLChart",
            ["기존 4변수","OM·K 추가"],
            [.811158,.817044]
        );

        RESEARCH.charts.push(new Chart(
            $("soilMethodChart"),{

                type:"doughnut",

                data:{
                    labels:[
                        "기존 유지",
                        "Kriging",
                        "조정 IDW",
                        "고정 IDW"
                    ],
                    datasets:[{
                        data:[97,14,13,9],
                        backgroundColor:[
                            "#C1D1C4",
                            "#169A76",
                            "#7BB899",
                            "#B4CD85"
                        ]
                    }]
                },

                options:{
                    maintainAspectRatio:false,
                    animation:false,
                    cutout:"65%",
                    plugins:{legend:{position:"bottom"}}
                }
            }
        ));

        refreshIcons();

    }catch(error){

        if(root.isConnected)
            root.textContent =
                "상세 검증 자료 연결 오류: "+error.message;
    }
}
