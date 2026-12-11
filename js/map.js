
"use strict";

/* =========================================================
   01. GIS GLOBAL STATE
   ========================================================= */

const GIS = {
    map: null,
    basemaps: {},
    activeBasemap: null,
    parcelLayer: null,
    overviewLayer: null,
    currentRegion: null,
    selectedLayer: null,
    selectedKey: null,
    features: [],
    layerMode: "recommend",
    requestId: 0,
    initialized: false
};


/* =========================================================
   02. COLOR SYSTEM
   ========================================================= */

const MAP_COLORS = {
    priority: "#76EDB5",
    conditional: "#D4D98C",
    drainage: "#E9B65B",
    complex: "#D48B78",
    single: "#869C91",
    double: "#527AAB",
    uncertain: "#B7BFBE",
    missing: "#66716E",
    selected: "#FFFFFF"
};


const REVIEW_COLORS = {
    "우선 현장검토(봄 작기 미확인)": MAP_COLORS.priority,
    "품종·작기 조건부 검토": MAP_COLORS.conditional,
    "실제 배수관리 상태 확인": MAP_COLORS.drainage,
    "복합 제한요인 확인": MAP_COLORS.complex
};


function hasNumber(value) {

    return (
        value !== null &&
        value !== undefined &&
        value !== "" &&
        Number.isFinite(Number(value))
    );
}


function isTrue(value) {

    return (
        value === true ||
        value === 1 ||
        value === "1" ||
        String(value).toLowerCase() === "true"
    );
}


function cropColor(p) {

    if (p["작부유형"] === "단작 추정") {
        return "#E7BC65";
    }

    if (p["작부유형"] === "이모작 추정") {
        return "#64D9A0";
    }

    return MAP_COLORS.uncertain;
}


function recommendationColor(p) {

    if (REVIEW_COLORS[p.review_final]) {
        return REVIEW_COLORS[p.review_final];
    }

    if (p["작부유형"] === "이모작 추정") {
        return MAP_COLORS.double;
    }

    if (p["작부유형"] === "불확실") {
        return MAP_COLORS.uncertain;
    }

    if (
        !isTrue(p.AHP_available) ||
        !isTrue(p.ML_available)
    ) {
        return MAP_COLORS.missing;
    }

    return MAP_COLORS.single;
}


function ahpColor(p) {

    if (!hasNumber(p.grade_final)) {
        return MAP_COLORS.missing;
    }

    const grade = Number(p.grade_final);

    return ({
        1: "#70E1A8",
        2: "#B7D67D",
        3: "#E9B65B",
        4: "#CF8878"
    })[grade] || MAP_COLORS.missing;
}


function puColor(p) {

    if (!hasNumber(p.flex3_core10_PU)) {
        return MAP_COLORS.missing;
    }

    const score = Number(p.flex3_core10_PU);

    if (score >= .8) return "#54DE9B";
    if (score >= .6) return "#A6D47D";
    if (score >= .4) return "#E0D58A";
    if (score >= .2) return "#D8AE79";

    return "#A88983";
}


function crossColor(p) {

    if (p["작부유형"] !== "단작 추정") {
        return "#A4AEAA";
    }

    if (
        !hasNumber(p.AHP_final) ||
        !hasNumber(p.flex3_core10_pct)
    ) {
        return MAP_COLORS.missing;
    }

    if (isTrue(p.candidate_final)) {
        return "#76EDB5";
    }

    const highAHP = Number(p.AHP_final) >= 70;

    // 운영 데이터의 판정 유형을 우선 사용
    if (p.review_final === "잠재 전환 후보") {
        return "#C5D882";
    }

    if (p.review_final === "농학 제한요인 확인") {
        return "#E9B65B";
    }

    return highAHP ? "#C5D882" : "#82958C";
}


function featureColor(p) {

    switch (GIS.layerMode) {

        case "crop":
            return cropColor(p);

        case "ahp":
            return ahpColor(p);

        case "pu":
            return puColor(p);

        case "cross":
            return crossColor(p);

        default:
            return recommendationColor(p);
    }
}


function parcelStyle(feature) {

    const p = feature.properties;

    const selected =
        p.Parcel_Key === GIS.selectedKey;

    const candidate =
        isTrue(p.candidate_final);

    return {
        color: selected
            ? "#FFFFFF"
            : candidate
                ? "#D6FFE2"
                : "#D2E5D9",

        weight: selected
            ? 3
            : candidate
                ? 1.3
                : .65,

        opacity: selected ? 1 : .8,

        fillColor: featureColor(p),

        fillOpacity: selected
            ? .9
            : candidate
                ? .78
                : .58
    };
}


/* =========================================================
   03. DYNAMIC MAP LEGEND
   ========================================================= */

function renderMapLegend() {

    const legends = {

        recommend: [
            ["#76EDB5", "우선 현장검토"],
            ["#D4D98C", "품종·작기 조건부"],
            ["#E9B65B", "배수관리 상태 확인"],
            ["#D48B78", "복합 제한요인"],
            ["#869C91", "기타 단작 필지"],
            ["#527AAB", "이모작 추정"],
            ["#B7BFBE", "불확실"],
            ["#66716E", "평가 제외·자료 부족"]
        ],

        crop: [
            ["#E7BC65", "단작 추정"],
            ["#64D9A0", "이모작 추정"],
            ["#B7BFBE", "불확실"]
        ],

        ahp: [
            ["#70E1A8", "1등급 · 80점 이상"],
            ["#B7D67D", "2등급 · 70점 이상"],
            ["#E9B65B", "3등급 · 55점 이상"],
            ["#CF8878", "4등급 · 55점 미만"],
            ["#66716E", "미평가·제외"]
        ],

        pu: [
            ["#54DE9B", "0.80 이상"],
            ["#A6D47D", "0.60–0.80 미만"],
            ["#E0D58A", "0.40–0.60 미만"],
            ["#D8AE79", "0.20–0.40 미만"],
            ["#A88983", "0.20 미만"],
            ["#66716E", "미평가"]
        ],

        cross: [
            ["#76EDB5", "교차평가 검토 후보"],
            ["#C5D882", "잠재 전환 후보"],
            ["#E9B65B", "농학 제한요인 확인"],
            ["#82958C", "낮은 우선순위"],
            ["#A4AEAA", "전환 대상 아님"],
            ["#66716E", "미평가·자료 부족"]
        ]
    };

    const root = $("mapLegend");

    root.replaceChildren();

    const title = document.createElement("div");

    title.className = "legend-title";

    title.textContent = GIS.currentRegion
        ? "분석 범례"
        : "연구지역 · 전환 검토 후보";

    root.appendChild(title);

    if (!GIS.currentRegion) {

        const line = document.createElement("div");
        line.textContent =
            "지역 마커를 클릭하여 필지를 확인하세요.";
        root.appendChild(line);

        return;
    }

    for (const [color, label] of legends[GIS.layerMode]) {

        const row = document.createElement("div");

        const swatch = document.createElement("span");
        swatch.style.backgroundColor = color;

        row.append(
            swatch,
            document.createTextNode(label)
        );

        root.appendChild(row);
    }

    if (GIS.layerMode === "pu") {

        const note = document.createElement("div");
        note.className = "legend-note";
        note.textContent = "재배 성공 확률이 아닌 모델 점수";

        root.appendChild(note);
    }
}


/* =========================================================
   04. INITIALIZE LEAFLET
   ========================================================= */

function initializeGIS() {

    if (GIS.initialized) return;

    if (!window.L) {
        throw new Error(
            "Leaflet 지도 라이브러리를 불러오지 못했습니다."
        );
    }

    $("map").replaceChildren();

    GIS.map = L.map("map", {

        zoomControl: false,
        attributionControl: true,
        preferCanvas: true,
        minZoom: 6,
        maxZoom: 19

    }).setView([36.25, 127.55], 7);


    // 일반지도

    GIS.basemaps.street = L.tileLayer(

        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

        {
            maxZoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
    );


    // 위성지도: Esri World Imagery

    GIS.basemaps.satellite = L.tileLayer(

        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",

        {
            maxZoom: 19,
            attribution:
                "Tiles &copy; Esri — World Imagery and contributors"
        }
    );

    GIS.activeBasemap = GIS.basemaps.satellite;

    GIS.activeBasemap.addTo(GIS.map);


    // 지도 조작 도구

    L.control.zoom({
        position: "topright"
    }).addTo(GIS.map);

    L.control.scale({
        position: "bottomright",
        imperial: false,
        metric: true
    }).addTo(GIS.map);

    GIS.overviewLayer = L.layerGroup();

    GIS.initialized = true;

    $("expandMap").disabled = false;
    $("layerSelect").disabled = false;
    $("basemapSelect").disabled = false;


    // 배경지도 변경

    $("basemapSelect").addEventListener(
        "change",
        event => {

            const next =
                GIS.basemaps[event.target.value];

            if (!next) return;

            GIS.map.removeLayer(GIS.activeBasemap);

            GIS.activeBasemap = next;

            next.addTo(GIS.map);
        }
    );


    // 분석 레이어 변경

    $("layerSelect").addEventListener(
        "change",
        event => {

            GIS.layerMode = event.target.value;

            if (GIS.parcelLayer) {
                GIS.parcelLayer.setStyle(parcelStyle);
            }

            renderMapLegend();
        }
    );


    // 지도 확대

    $("expandMap").addEventListener(
        "click",
        toggleMapFullscreen
    );


    // 지역 변경

    document.addEventListener(
        "imo:regionchange",
        event => showGISRegion(event.detail)
    );


    // 화면 크기 변경에 대응

    const observer = new ResizeObserver(() => {

        if (GIS.map) {
            GIS.map.invalidateSize();
        }
    });

    observer.observe($("map"));

    renderMapOverview();

    console.log("IMO GIS initialized");
}


/* =========================================================
   05. MAP FULLSCREEN
   ========================================================= */

function toggleMapFullscreen() {

    const panel =
        document.querySelector(".map-panel");

    const expanded =
        panel.classList.toggle("gis-fullscreen");

    document.body.classList.toggle(
        "gis-expanded",
        expanded
    );

    $("expandMap").textContent = expanded
        ? "지도 닫기"
        : "지도 확대";

    setTimeout(() => {
        GIS.map.invalidateSize();
    }, 100);
}


document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        document.querySelector(".gis-fullscreen")
    ) {
        toggleMapFullscreen();
    }
});


/* =========================================================
   06. RESET PARCEL INFORMATION
   ========================================================= */

function resetParcelPanel() {

    GIS.selectedKey = null;
    GIS.selectedLayer = null;
    IMO.selectedParcel = null;

    setText("parcelId", "선택된 필지 없음");

    setText(
        "parcelLocation",
        "지도에서 필지를 선택하세요."
    );

    setText("parcelReview", "분석 대기");

    setText("ahpScore", "—");
    setText("puScore", "—");

    $("ahpBar").style.width = "0%";
    $("puBar").style.width = "0%";

    setText("parcelRisks", "필지 선택 후 표시");
    setText("parcelActions", "필지 선택 후 표시");

    $("parcelReport").disabled = true;
    $("exportReport").disabled = true;
}


/* =========================================================
   07. REGIONAL OVERVIEW
   ========================================================= */

function renderMapOverview() {

    GIS.currentRegion = null;
    GIS.features = [];

    resetParcelPanel();

    if (GIS.parcelLayer) {

        GIS.map.removeLayer(GIS.parcelLayer);

        GIS.parcelLayer = null;
    }

    GIS.overviewLayer.clearLayers();

    const bounds = L.latLngBounds();

    for (const region of IMO.manifest) {

        const count =
            Number(region.statistics.priority || 0);

        const marker = L.marker(region.center, {

            icon: L.divIcon({

                className: "imo-region-marker",

                html: `
                    <div class="region-marker-bubble
                        ${count === 0 ? "zero-candidate" : ""}">
                        ${count}
                    </div>
                `,

                iconSize: [42, 42],
                iconAnchor: [21, 21]
            })
        });

        const tooltip = document.createElement("div");

        const strong = document.createElement("strong");

        strong.textContent = region.full_name;

        tooltip.append(
            strong,
            document.createElement("br"),
            document.createTextNode(
                `전체 ${formatNumber(
                    region.statistics.total
                )}필지`
            ),
            document.createElement("br"),
            document.createTextNode(
                `전환 검토 후보 ${count}필지`
            )
        );

        marker.bindTooltip(tooltip, {
            direction: "top",
            opacity: .95
        });

        marker.on("click", () => {

            $("regionSelect").value = region.id;

            $("regionSelect").dispatchEvent(
                new Event("change")
            );
        });

        GIS.overviewLayer.addLayer(marker);

        bounds.extend(region.bounds);
    }

    GIS.overviewLayer.addTo(GIS.map);

    if (bounds.isValid()) {
        GIS.map.fitBounds(bounds, {
            padding: [40, 40]
        });
    }

    renderMapLegend();
}


/* =========================================================
   08. LOAD REGION GEOJSON
   ========================================================= */

async function showGISRegion(region) {

    const requestId = ++GIS.requestId;

    resetParcelPanel();

    if (!region) {

        renderMapOverview();

        return;
    }

    showNotice(
        `${region.full_name} 공간정보를 불러오는 중입니다.`
    );

    try {

        const geojson = await loadJSON(
            region.geojson
        );

        // 빠르게 지역을 변경할 때
        // 이전 요청 결과가 뒤늦게 표시되는 문제 방지

        if (requestId !== GIS.requestId) {
            return;
        }

        if (GIS.parcelLayer) {
            GIS.map.removeLayer(GIS.parcelLayer);
        }

        GIS.map.removeLayer(GIS.overviewLayer);

        GIS.currentRegion = region;

        GIS.features = geojson.features;

        GIS.parcelLayer = L.geoJSON(

            geojson,

            {
                style: parcelStyle,

                onEachFeature(feature, layer) {

                    const p = feature.properties;

                    const tooltip =
                        document.createElement("div");

                    const title =
                        document.createElement("strong");

                    title.textContent =
                        `필지 ${p.ID ?? p.Parcel_Key}`;

                    tooltip.append(
                        title,
                        document.createElement("br"),
                        document.createTextNode(
                            p.review_final || "평가 정보 없음"
                        )
                    );

                    layer.bindTooltip(tooltip, {
                        sticky: true,
                        direction: "top"
                    });

                    layer.on({

                        mouseover() {

                            if (
                                GIS.selectedLayer !== layer
                            ) {
                                layer.setStyle({
                                    weight: 2,
                                    fillOpacity: .88
                                });
                            }
                        },

                        mouseout() {

                            layer.setStyle(
                                parcelStyle(feature)
                            );
                        },

                        click() {

                            selectGISParcel(
                                feature,
                                layer
                            );
                        }
                    });
                }
            }

        ).addTo(GIS.map);


        const bounds =
            GIS.parcelLayer.getBounds();

        if (bounds.isValid()) {

            GIS.map.fitBounds(bounds, {

                padding: [25, 25],
                maxZoom: 15

            });
        }

        renderMapLegend();

        $("loadingMessage").hidden = true;

        console.log(
            region.full_name,
            GIS.features.length,
            "features loaded"
        );

        if (IMO.currentPage !== "dashboard" &&
            IMO.currentPage !== "map") {
            navigate("map");
        }

        setTimeout(() => {
            GIS.map.invalidateSize();
        }, 100);

    } catch (error) {

        if (requestId !== GIS.requestId) return;

        console.error(error);

        showNotice(
            "공간정보 연결 오류: " + error.message,
            true
        );
    }
}


/* =========================================================
   09. PARCEL SELECTION
   Basic actual scores
   ========================================================= */

function selectGISParcel(feature, layer) {

    const previousLayer = GIS.selectedLayer;

    GIS.selectedKey =
        feature.properties.Parcel_Key;

    GIS.selectedLayer = layer;

    if (previousLayer) {

        previousLayer.setStyle(
            parcelStyle(previousLayer.feature)
        );
    }

    layer.setStyle(parcelStyle(feature));

    if (layer.bringToFront) {
        layer.bringToFront();
    }

    const p = feature.properties;

    IMO.selectedParcel = p;


    // 실제 필지 정보

    setText(
        "parcelId",
        p.Parcel_Key
    );

    setText(
        "parcelLocation",
        `${GIS.currentRegion.full_name} · ` +
        `${formatNumber(p["통합면적_m2"], 0)}㎡ · ` +
        `${p["작부유형"] || "미확인"}`
    );

    setText(
        "parcelReview",
        p.review_final || "미평가"
    );


    // AHP 실제 운영 점수

    const ahp = hasNumber(p.AHP_final)
        ? Number(p.AHP_final)
        : null;

    setText(
        "ahpScore",
        ahp === null
            ? "미평가"
            : ahp.toFixed(1)
    );

    $("ahpBar").style.width =
        ahp === null
            ? "0%"
            : `${Math.max(0, Math.min(100, ahp))}%`;


    // PU 실제 모델 점수

    const pu = hasNumber(p.flex3_core10_PU)
        ? Number(p.flex3_core10_PU)
        : null;

    setText(
        "puScore",
        pu === null
            ? "미평가"
            : pu.toFixed(3)
    );

    $("puBar").style.width =
        pu === null
            ? "0%"
            : `${Math.max(0, Math.min(100, pu * 100))}%`;


    // 세부 진단은 다음 단계에서 실제 자료 연결

    setText(
        "parcelRisks",
        hasNumber(p.diagnostic_count_final)
            ? `진단 항목 ${p.diagnostic_count_final}건 · 세부 연결 준비 중`
            : "세부 진단 연결 준비 중"
    );

    setText(
        "parcelActions",
        "다음 단계에서 실제 대응방안을 연결합니다."
    );


    // 실제 데이터 기반 팝업

    const popup = document.createElement("div");

    popup.className = "imo-parcel-popup";

    const heading = document.createElement("strong");

    heading.textContent =
        GIS.currentRegion.full_name;

    popup.appendChild(heading);

    const lines = [

        `필지 ID: ${p.ID ?? p.Parcel_Key}`,

        `면적: ${formatNumber(
            p["통합면적_m2"]
        )}㎡`,

        `작부유형: ${p["작부유형"]}`,

        `AHP: ${
            ahp === null ? "미평가" : ahp.toFixed(1)
        }`,

        `PU: ${
            pu === null ? "미평가" : pu.toFixed(3)
        }`,

        `검토 유형: ${p.review_final || "미평가"}`
    ];

    for (const text of lines) {

        const div = document.createElement("div");

        div.textContent = text;

        popup.appendChild(div);
    }

    layer.bindPopup(popup, {

        maxWidth: 320

    }).openPopup();


    // 다음 단계 상세 진단 연동용 이벤트

    document.dispatchEvent(
        new CustomEvent("imo:parcelselect", {
            detail: {
                region: GIS.currentRegion,
                parcel: p
            }
        })
    );
}


/* =========================================================
   10. WAIT FOR MAIN APPLICATION
   ========================================================= */

async function startGIS() {

    // app.js의 데이터 초기화 완료 후 지도 실행

    for (let i = 0; i < 150; i++) {

        if (
            IMO.config &&
            IMO.manifest.length > 0
        ) {

            initializeGIS();

            return;
        }

        await new Promise(
            resolve => setTimeout(resolve, 100)
        );
    }

    showNotice(
        "지도 초기화 실패: 연구 데이터 연결 상태를 확인하세요.",
        true
    );
}

document.addEventListener(
    "DOMContentLoaded",
    () => startGIS().catch(error => {

        console.error(error);

        showNotice(
            "지도 실행 오류: " + error.message,
            true
        );
    })
);
