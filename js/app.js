
"use strict";

/* =========================================================
   01. GLOBAL STATE
   ========================================================= */

const IMO = {
    config: null,
    summary: null,
    manifest: [],
    regionSummary: [],
    currentRegion: null,
    selectedParcel: null,
    currentPage: "dashboard",
    charts: {},
    cache: new Map()
};

const $ = id => document.getElementById(id);

const COLORS = {
    forest: "#123E31",
    green: "#169A76",
    mint: "#8FE0B6",
    lime: "#B4CD85",
    sage: "#C9D8CE",
    amber: "#E9B65B",
    coral: "#D48B78",
    muted: "#74877C",
    border: "#DDE7DF"
};


/* =========================================================
   02. DATA LOADING
   ========================================================= */

async function loadJSON(path) {

    if (IMO.cache.has(path)) {
        return IMO.cache.get(path);
    }

    const response = await fetch(path);

    if (!response.ok) {
        throw new Error(
            `${path}: HTTP ${response.status}`
        );
    }

    const data = await response.json();

    IMO.cache.set(path, data);

    return data;
}


function formatNumber(value, digits = 0) {

    if (
        value === null ||
        value === undefined ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return "미평가";
    }

    return Number(value).toLocaleString("ko-KR", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
    });
}


function setText(id, value) {

    const element = $(id);

    if (element) {
        element.textContent = value;
    }
}


function refreshIcons() {

    if (window.lucide) {
        lucide.createIcons();
    }
}


function showNotice(message, error = false) {

    const notice = $("loadingMessage");

    notice.hidden = false;
    notice.textContent = message;

    notice.style.background = error
        ? "#FCECE7"
        : "#E7F2E8";

    notice.style.color = error
        ? "#A14B39"
        : "#39664D";
}


/* =========================================================
   03. SIDEBAR NAVIGATION
   ========================================================= */

function renderNavigation() {

    const navigation = $("navigation");

    navigation.replaceChildren();

    IMO.config.navigation.forEach(group => {

        const wrapper = document.createElement("div");
        wrapper.className = "nav-group";

        const title = document.createElement("div");

        title.className = "nav-group-label";
        title.textContent = group.group;

        wrapper.appendChild(title);

        group.items.forEach(item => {

            const [key, label, icon] = item;

            const button = document.createElement("button");

            button.className = "nav-item";
            button.dataset.page = key;

            const iconElement = document.createElement("i");

            iconElement.dataset.lucide = icon;

            const text = document.createElement("span");

            text.textContent = label;

            button.append(iconElement, text);

            button.addEventListener("click", () => {
                navigate(key);
            });

            wrapper.appendChild(button);
        });

        navigation.appendChild(wrapper);
    });

    refreshIcons();
}


function navigate(page) {

    IMO.currentPage = page;

    document.querySelectorAll(".nav-item").forEach(button => {

        const active = button.dataset.page === page;

        button.classList.toggle("active", active);

        if (active) {
            button.setAttribute("aria-current", "page");
        } else {
            button.removeAttribute("aria-current");
        }
    });

    const dashboard = $("page-dashboard");
    const content = $("page-content");

    // 대시보드와 공간분석은 공통 지도 사용
    if (page === "dashboard" || page === "map") {

        dashboard.hidden = false;
        content.hidden = true;

        if (page === "map") {

            document.querySelector(".map-panel")
                .scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

        } else {

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }

    } else {

        dashboard.hidden = true;
        content.hidden = false;

        const items = IMO.config.navigation
            .flatMap(group => group.items);

        const selected = items.find(
            item => item[0] === page
        );

        content.replaceChildren();

        const panel = document.createElement("article");
        panel.className = "panel";

        const inner = document.createElement("div");
        inner.style.padding = "50px";
        inner.style.minHeight = "320px";

        const label = document.createElement("div");
        label.className = "section-kicker";
        label.textContent = "IMO / RESEARCH PLATFORM";

        const heading = document.createElement("h2");
        heading.textContent = selected
            ? selected[1]
            : "연구 정보";

        const description = document.createElement("p");

        description.style.marginTop = "16px";
        description.style.color = COLORS.muted;

        description.textContent =
            "아직 구현되지 않은 페이지입니다.";

        inner.append(label, heading, description);
        panel.appendChild(inner);
        content.appendChild(panel);

        window.scrollTo({top: 0});
    }

    $("sidebar").classList.remove("open");

    refreshIcons();
}


/* =========================================================
   04. REGION SELECTOR
   ========================================================= */

function renderRegionSelector() {

    const select = $("regionSelect");

    select.replaceChildren();

    const initial = document.createElement("option");

    initial.value = "";
    initial.textContent = "전체 연구지역";

    select.appendChild(initial);

    IMO.manifest.sort((a, b) =>
        (a.full_name || a.name).localeCompare(
            b.full_name || b.name,
            "ko"
        )
    );

    IMO.manifest.forEach(region => {

        const option = document.createElement("option");

        option.value = region.id;

        option.textContent =
            region.full_name || region.name;

        select.appendChild(option);
    });

    select.addEventListener("change", () => {

        IMO.currentRegion = IMO.manifest.find(
            region => region.id === select.value
        ) || null;

        if (IMO.currentRegion) {

            setText(
                "regionInfo",
                `${formatNumber(
                    IMO.currentRegion.statistics.total
                )}개 분석 필지`
            );

        } else {

            setText(
                "regionInfo",
                `${IMO.manifest.length}개 연구지역`
            );
        }

        document.dispatchEvent(
            new CustomEvent("imo:regionchange", {
                detail: IMO.currentRegion
            })
        );
    });

    setText(
        "regionInfo",
        `${IMO.manifest.length}개 연구지역`
    );
}


/* =========================================================
   05. DASHBOARD KPIs
   ========================================================= */

function renderKPIs() {

    const s = IMO.summary;

    setText("kpiTotal", formatNumber(s.total));
    setText("kpiRegions", formatNumber(s.region_count));
    setText("kpiSingle", formatNumber(s.single));
    setText("kpiPriority", formatNumber(s.priority));

    setText(
        "kpiTotalArea",
        `전체 분석 면적 ${formatNumber(
            s.total_area_ha, 2
        )} ha`
    );

    setText(
        "kpiPriorityArea",
        `검토 후보 면적 ${formatNumber(
            s.priority_area_ha, 2
        )} ha`
    );
}


/* =========================================================
   06. CHART DESIGN SYSTEM
   ========================================================= */

function configureCharts() {

    Chart.defaults.font.family =
        '"Pretendard", "Manrope", sans-serif';

    Chart.defaults.font.size = 11;
    Chart.defaults.color = COLORS.muted;
    Chart.defaults.borderColor = COLORS.border;
}


function makeChart(id, options) {

    if (IMO.charts[id]) {
        IMO.charts[id].destroy();
    }

    IMO.charts[id] = new Chart(
        $(id),
        options
    );

    return IMO.charts[id];
}


/* Donut center label */

const donutCenter = {

    id: "donutCenter",

    afterDraw(chart) {

        if (chart.config.type !== "doughnut") {
            return;
        }

        const {ctx, chartArea} = chart;

        if (!chartArea) return;

        const values =
            chart.data.datasets[0].data;

        const total = values.reduce(
            (a, b) => a + Number(b), 0
        );

        const x =
            (chartArea.left + chartArea.right) / 2;

        const y =
            (chartArea.top + chartArea.bottom) / 2;

        ctx.save();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        ctx.font = '800 26px "Manrope", sans-serif';
        ctx.fillStyle = COLORS.forest;

        ctx.fillText(
            formatNumber(total),
            x, y - 5
        );

        ctx.font = '500 10px "Pretendard", sans-serif';
        ctx.fillStyle = COLORS.muted;

        ctx.fillText(
            "전체 필지",
            x, y + 19
        );

        ctx.restore();
    }
};


/* =========================================================
   07. CROP PATTERN DONUT
   ========================================================= */

function renderCropChart() {

    const s = IMO.summary;

    makeChart("cropChart", {

        type: "doughnut",

        data: {

            labels: [
                "단작 추정",
                "이모작 추정",
                "불확실"
            ],

            datasets: [{
                data: [
                    s.single,
                    s.double,
                    s.uncertain
                ],

                backgroundColor: [
                    COLORS.green,
                    COLORS.lime,
                    COLORS.sage
                ],

                borderWidth: 3,
                borderColor: "#FFFFFF",
                hoverOffset: 5,
                borderRadius: 4
            }]
        },

        options: {

            responsive: true,
            maintainAspectRatio: false,
            cutout: "73%",

            plugins: {

                legend: {

                    position: "bottom",

                    labels: {
                        usePointStyle: true,
                        pointStyle: "circle",
                        padding: 15,
                        boxWidth: 7,
                        boxHeight: 7
                    }
                },

                tooltip: {

                    callbacks: {

                        label(context) {

                            const value = context.raw;

                            const pct =
                                value / s.total * 100;

                            return (
                                `${context.label}: ` +
                                `${formatNumber(value)}개 ` +
                                `(${pct.toFixed(1)}%)`
                            );
                        }
                    }
                }
            }
        },

        plugins: [donutCenter]
    });
}


/* =========================================================
   08. CANDIDATE REVIEW CHART
   ========================================================= */

function renderReviewChart() {

    const distribution =
        IMO.summary.review_distribution;

    const items = [
        [
            "우선 현장검토",
            "우선 현장검토(봄 작기 미확인)",
            COLORS.green
        ],
        [
            "품종·작기 조건부",
            "품종·작기 조건부 검토",
            COLORS.lime
        ],
        [
            "배수 상태 확인",
            "실제 배수관리 상태 확인",
            COLORS.amber
        ],
        [
            "복합 제한요인",
            "복합 제한요인 확인",
            COLORS.coral
        ]
    ];

    makeChart("reviewChart", {

        type: "bar",

        data: {

            labels: items.map(item => item[0]),

            datasets: [{
                data: items.map(
                    item => distribution[item[1]] ?? 0
                ),

                backgroundColor: items.map(
                    item => item[2]
                ),

                borderRadius: 5,
                borderSkipped: false,
                barThickness: 19
            }]
        },

        options: {

            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,

            plugins: {

                legend: {display: false},

                tooltip: {

                    callbacks: {

                        label(context) {

                            const pct =
                                context.raw /
                                IMO.summary.priority * 100;

                            return (
                                `${formatNumber(context.raw)}필지 ` +
                                `(${pct.toFixed(1)}%)`
                            );
                        }
                    }
                }
            },

            scales: {

                x: {
                    beginAtZero: true,
                    ticks: {precision: 0},
                    grid: {color: "#E9EFE9"}
                },

                y: {
                    grid: {display: false},
                    border: {display: false}
                }
            }
        }
    });
}


/* =========================================================
   09. AHP WEIGHT CHART
   ========================================================= */

function renderWeightChart() {

    makeChart("weightChart", {

        type: "bar",

        data: {

            labels: [
                "작기 확보",
                "배수성",
                "토양적성도",
                "정형성",
                "식생활력"
            ],

            datasets: [{

                data: [41, 32.5, 11, 8, 7.5],

                backgroundColor: [
                    "#145D43",
                    "#258C65",
                    "#55AD85",
                    "#89C6A2",
                    "#B2D5BA"
                ],

                borderRadius: 5,
                borderSkipped: false,
                barThickness: 17
            }]
        },

        options: {

            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,

            plugins: {

                legend: {display: false},

                tooltip: {
                    callbacks: {
                        label: context =>
                            `가중치 ${context.raw}%`
                    }
                }
            },

            scales: {

                x: {

                    beginAtZero: true,
                    max: 50,

                    ticks: {
                        callback: value => `${value}%`
                    },

                    grid: {color: "#E9EFE9"}
                },

                y: {
                    grid: {display: false},
                    border: {display: false}
                }
            }
        }
    });
}


/* =========================================================
   10. UI EVENT HANDLERS
   ========================================================= */

function bindUI() {

    $("mobileMenu").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
    });

    document.querySelector(".brand").addEventListener(
        "click",
        event => {
            event.preventDefault();
            navigate("dashboard");
        }
    );

    // 실제 지도 연결 전에는 버튼 비활성화
    $("expandMap").disabled = true;
    $("layerSelect").disabled = true;
    $("basemapSelect").disabled = true;

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            $("sidebar").classList.remove("open");
        }
    });
}


/* =========================================================
   11. INITIALIZATION
   ========================================================= */

async function initializeIMO() {

    try {

        [
            IMO.config,
            IMO.summary,
            IMO.manifest,
            IMO.regionSummary
        ] = await Promise.all([

            loadJSON("data/site_config.json"),
            loadJSON("data/summary.json"),
            loadJSON("data/manifest.json"),
            loadJSON("data/region_summary.json")
        ]);

        renderNavigation();
        renderRegionSelector();
        renderKPIs();
        bindUI();

        navigate("dashboard");

        if (window.Chart) {

            configureCharts();
            renderCropChart();
            renderReviewChart();
            renderWeightChart();

        } else {

            showNotice(
                "차트 라이브러리를 불러오지 못했습니다.",
                true
            );

            refreshIcons();
            return;
        }

        refreshIcons();

        $("loadingMessage").hidden = true;

        console.log(
            "IMO initialized successfully",
            IMO
        );

    } catch (error) {

        console.error(error);

        showNotice(
            "연구 데이터 연결 오류: " +
            error.message,
            true
        );
    }
}


document.addEventListener(
    "DOMContentLoaded",
    initializeIMO
);


// STEP 7-1B FULL REGION NAME

document.addEventListener("imo:regionchange", event => {

    const region = event.detail;

    if (!region) {

        setText("regionInfo", "전체 19개 연구지역");

        return;
    }

    const root = document.getElementById("regionInfo");

    root.replaceChildren();

    const name = document.createElement("strong");

    name.textContent = region.full_name || region.name;

    name.style.display = "block";
    name.style.marginBottom = "5px";

    root.append(
        name,
        document.createTextNode(
            `${formatNumber(region.statistics.total)}개 분석 필지`
        ),
        document.createElement("br"),
        document.createTextNode(
            `전환 검토 후보 ${formatNumber(region.statistics.priority)}개`
        )
    );

});
