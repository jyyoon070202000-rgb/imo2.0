
"use strict";

(function(){

    const pages = [
        "recommend", "compare", "report",
        "policy", "budget", "scenario",
        "methodology", "validation"
    ];

    const metadata = {
        recommend: [
            "01 / FARMER INTELLIGENCE",
            "나에게 맞는 필지를 발견하다.",
            "농업환경과 재배조건을 고려한 맞춤형 필지 탐색",
            "sprout"
        ],
        compare: [
            "02 / COMPARATIVE ANALYSIS",
            "필지의 차이를 한눈에.",
            "농학적 특성과 환경 유사성의 비교 분석",
            "chart-no-axes-combined"
        ],
        report: [
            "03 / PARCEL DIAGNOSTICS",
            "한 필지에 대한 깊이 있는 분석.",
            "농업환경 데이터 기반 상세 진단 보고서",
            "clipboard-check"
        ],
        policy: [
            "04 / REGIONAL INTELLIGENCE",
            "지역의 가능성을 정책으로.",
            "전환 검토 면적 및 농업환경 제한요인 분석",
            "map-pinned"
        ],
        budget: [
            "05 / BUDGET SIMULATION",
            "전환 면적에서 정책 예산까지.",
            "2026년 동계 보리 지급단가 기반 시뮬레이션",
            "wallet"
        ],
        scenario: [
            "06 / SCENARIO LAB",
            "조건을 바꾸고 가능성을 탐색하다.",
            "실시간 가중치 민감도 및 공간 변화 분석",
            "sliders-horizontal"
        ],
        methodology: [
            "07 / RESEARCH FRAMEWORK",
            "관측에서 의사결정으로.",
            "농학적 평가와 머신러닝을 연결하는 연구 방법론",
            "network"
        ],
        validation: [
            "08 / SCIENTIFIC VALIDATION",
            "신뢰할 수 있는 분석의 조건.",
            "모델 성능과 연구 결과의 과학적 검토",
            "shield-check"
        ]
    };

    const previousNavigate = navigate;

    let observer = null;
    let scheduled = false;

    function makeHero(root,page){

        if(root.querySelector(".premium-hero"))return;

        const [kicker,title,desc,icon] = metadata[page];

        const hero = document.createElement("section");

        hero.className = "premium-hero";

        hero.innerHTML = `

            <div class="premium-hero-copy">

                <div class="premium-kicker">
                    ${kicker}
                </div>

                <h2>${title}</h2>

                <p>${desc}</p>

                <div class="premium-hero-footer">
                    IMO.
                    <span>AGRICULTURAL SPATIAL INTELLIGENCE</span>
                </div>

            </div>

            <div class="premium-hero-art">

                <svg viewBox="0 0 300 200"
                     aria-hidden="true">

                    ${Array.from({length:11},(_,i)=>`
                        <path
                            d="M-30 ${i*15+40}
                               Q80 ${i*15-50}
                               150 ${i*15+25}
                               T340 ${i*15-20}"
                            stroke="#B4DBA0"
                            stroke-opacity=".28"
                            fill="none"/>
                    `).join("")}

                    <circle cx="160" cy="100" r="85"
                        fill="none"
                        stroke="#A6CEAD"
                        stroke-opacity=".24"/>

                    <circle cx="160" cy="100" r="65"
                        fill="none"
                        stroke="#A6CEAD"
                        stroke-dasharray="3 8"
                        stroke-opacity=".5"/>

                </svg>

                <div class="premium-hero-icon">
                    <i data-lucide="${icon}"></i>
                </div>

            </div>

        `;

        const oldHero = root.querySelector(".policy-hero");

        if(oldHero){

            oldHero.replaceWith(hero);

        }else{

            const heading = root.querySelector(".feature-heading");

            if(heading)heading.after(hero);
        }

        refreshIcons();
    }


    // -------------------------------------------------
    // 1. 맞춤 필지 추천 : 좌측 필터 / 우측 결과
    // -------------------------------------------------

    function layoutRecommendation(root){

        if(root.querySelector(".premium-search-layout"))
            return;

        const search = root.querySelector("#fSearch")
            ?.closest("article");

        const table = root.querySelector("#farmerResultTable")
            ?.closest("article");

        const kpis = root.querySelector("#farmerResultKpis");

        const similar = root.querySelector("#similarPanel");

        if(!search || !table || !kpis)return;

        const layout = document.createElement("div");
        layout.className = "premium-search-layout";

        const left = document.createElement("aside");
        left.className = "premium-filter";

        const right = document.createElement("div");
        right.className = "premium-search-results";

        search.before(layout);

        left.appendChild(search);
        right.append(kpis,table);

        if(similar)right.appendChild(similar);

        layout.append(left,right);
    }


    // -------------------------------------------------
    // 2. 연구 방법론 : 비대칭 Bento Grid
    // -------------------------------------------------

    function layoutMethodology(root){

        if(root.querySelector(".premium-method-grid"))
            return;

        const panels = [...root.querySelectorAll(
            ":scope > article.feature-panel"
        )];

        if(!panels.length)return;

        const grid = document.createElement("div");

        grid.className = "premium-method-grid";

        panels[0].before(grid);

        panels.forEach(panel=>{

            const title = panel.querySelector(
                ".feature-panel-title"
            )?.textContent || "";

            panel.classList.add("premium-method-card");

            if(
                title.includes("전체 연구 수행") ||
                title.includes("데이터 기반 전환") ||
                title.includes("AHP 농학적") ||
                title.includes("PU Learning") ||
                title.includes("최종 교차평가") ||
                title.includes("평가기준")
            ){

                panel.classList.add("premium-wide");
            }

            if(title.includes("연구 목적"))
                panel.classList.add("premium-featured");

            if(title.includes("NDVI"))
                panel.classList.add("premium-jade");

            if(title.includes("토양화학성"))
                panel.classList.add("premium-olive");

            if(title.includes("최종 연구 결과 활용"))
                panel.classList.add("premium-wide");

            grid.appendChild(panel);
        });

        // 차트가 이동한 컨테이너 크기에 대응
        if(typeof RESEARCH !== "undefined"){

            requestAnimationFrame(()=>{

                RESEARCH.charts.forEach(chart=>{
                    chart.resize();
                });
            });
        }
    }


    // -------------------------------------------------
    // 3. 모델 검증 : 핵심 성능 중심
    // -------------------------------------------------

    function layoutValidation(root){

        const advanced = root.querySelector(
            "#advancedValidation"
        );

        if(!advanced || !advanced.children.length)
            return;

        if(advanced.dataset.premium === "true")
            return;

        const cards = [...advanced.querySelectorAll(
            ":scope > article"
        )];

        const performance = cards[0];

        if(!performance)return;

        advanced.dataset.premium = "true";

        performance.classList.add(
            "premium-performance"
        );

        const metrics = performance.querySelector(
            ".farmer-result-kpis"
        );

        if(metrics){

            metrics.classList.add(
                "premium-performance-kpis"
            );

            const first = metrics.querySelector(
                ".mini-kpi"
            );

            if(first){

                const label = document.createElement("div");

                label.className = "premium-model-label";

                label.textContent = "FINAL PU MODEL";

                first.prepend(label);
            }
        }

        // 주요 모델 결과를 페이지 상단으로 이동
        const hero = root.querySelector(".premium-hero");

        if(hero)hero.after(advanced);

        // 상세 설명은 별도 분석 카드로 구분
        cards.slice(1).forEach((card,i)=>{

            card.classList.add(
                i%2===0
                    ?"premium-validation-jade"
                    :"premium-validation-olive"
            );
        });

        if(typeof RESEARCH !== "undefined"){

            requestAnimationFrame(()=>{

                RESEARCH.charts.forEach(chart=>{
                    chart.resize();
                });
            });
        }
    }


    // -------------------------------------------------
    // 4. 모든 페이지의 KPI 및 섹션 계층
    // -------------------------------------------------

    function enhanceCards(root,page){

        const kpiGroups = root.querySelectorAll(
            ".farmer-result-kpis, .scenario-kpis"
        );

        kpiGroups.forEach(group=>{

            group.classList.add("premium-kpi-grid");

            const cards = [...group.querySelectorAll(
                ":scope > .mini-kpi"
            )];

            cards.forEach(card=>{

                const label = card.querySelector("span")
                    ?.textContent || "";

                card.classList.remove(
                    "premium-kpi-primary",
                    "premium-kpi-lime",
                    "premium-kpi-jade"
                );

                if(
                    label.includes("필요 직불금") ||
                    label.includes("전환 검토 후보") ||
                    label.includes("평균 ROC-AUC") ||
                    label.includes("변경 후보")
                ){

                    card.classList.add(
                        "premium-kpi-primary"
                    );

                }else if(
                    label.includes("면적") ||
                    label.includes("유효") ||
                    label.includes("상승")
                ){

                    card.classList.add(
                        "premium-kpi-lime"
                    );

                }else if(
                    label.includes("PU") ||
                    label.includes("AHP") ||
                    label.includes("평균")
                ){

                    card.classList.add(
                        "premium-kpi-jade"
                    );
                }
            });
        });

        root.querySelectorAll(
            ".feature-panel-title"
        ).forEach(title=>{

            title.classList.add("premium-panel-heading");
        });
    }


    function enhancePage(page){

        if(!pages.includes(page))return;

        const root = $("page-content");

        if(!root || !root.querySelector(".feature-heading"))
            return;

        root.classList.add("premium-page");

        root.dataset.premiumPage = page;

        makeHero(root,page);

        if(page==="recommend")
            layoutRecommendation(root);

        if(page==="methodology")
            layoutMethodology(root);

        if(page==="validation")
            layoutValidation(root);

        enhanceCards(root,page);
    }


    function watchPage(page){

        if(observer)observer.disconnect();

        const root = $("page-content");

        if(!root)return;

        // 지도와 대시보드에서는 추가 스타일 해제
        root.classList.remove("premium-page");
        delete root.dataset.premiumPage;

        if(!pages.includes(page))return;

        enhancePage(page);

        observer = new MutationObserver(()=>{

            if(scheduled)return;

            scheduled=true;

            requestAnimationFrame(()=>{

                scheduled=false;

                if(IMO.currentPage===page)
                    enhancePage(page);
            });
        });

        observer.observe(root,{
            childList:true,
            subtree:true
        });
    }


    navigate = function(page){

        if(observer)observer.disconnect();

        previousNavigate(page);

        watchPage(page);
    };

    document.addEventListener(
        "DOMContentLoaded",
        ()=>watchPage(IMO.currentPage)
    );

})();
