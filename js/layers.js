
"use strict";

const ENV_LAYERS = {

    registry: {},
    details: null,
    regionId: null,
    requestId: 0
};


// 연속형 수치: 낮은 값 → 높은 값
// 적합성 등급과는 별도의 색상 체계

const ENV_PALETTE = [
    "#463B86",
    "#397BA5",
    "#54B4AC",
    "#A9D77E",
    "#F2DE75"
];

const ENV_CATEGORY_COLORS = [
    "#78DDB2",
    "#E6BA6B",
    "#78A8D6",
    "#D58FBA",
    "#C8D981",
    "#B49ADD",
    "#D98C70",
    "#75C9C8",
    "#C2A684",
    "#93A7B4",
    "#E5A6A0",
    "#9FBF86"
];

const ENV_MISSING = "#777F7C";


function isMissingValue(value) {

    return (
        value === null ||
        value === undefined ||
        value === "" ||
        String(value).toLowerCase() === "nan"
    );
}


function envFormat(value) {

    if (!Number.isFinite(Number(value))) {
        return "자료 없음";
    }

    return Number(value).toLocaleString(
        "ko-KR",
        {maximumFractionDigits: 4}
    );
}


function envPalette(size) {

    if (size <= 1) {
        return [ENV_PALETTE[2]];
    }

    return Array.from(
        {length: size},
        (_,i) => ENV_PALETTE[
            Math.round(
                i * (ENV_PALETTE.length - 1)
                / (size - 1)
            )
        ]
    );
}


// ---------------------------------------------------------
// 실제 상세정보에서 선택 변수 값 가져오기
// ---------------------------------------------------------

function getEnvironmentalValue(properties, spec) {

    const key = String(properties.Parcel_Key);

    const detail =
        ENV_LAYERS.regionId === GIS.currentRegion?.id
            ? ENV_LAYERS.details?.[key]
            : null;

    if (
        detail &&
        Object.prototype.hasOwnProperty.call(
            detail, spec.field
        )
    ) {
        return detail[spec.field];
    }

    return properties[spec.field];
}


// ---------------------------------------------------------
// 변수별 필지 색상
// ---------------------------------------------------------

function environmentalColor(properties, spec) {

    const value = getEnvironmentalValue(
        properties,
        spec
    );

    if (isMissingValue(value)) {
        return ENV_MISSING;
    }

    if (spec.kind === "boolean") {

        return isTrue(value)
            ? "#76EDB5"
            : "#899D94";
    }

    if (spec.kind === "category") {

        const index = spec.categories.indexOf(
            String(value)
        );

        return index < 0
            ? ENV_MISSING
            : ENV_CATEGORY_COLORS[
                index % ENV_CATEGORY_COLORS.length
            ];
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return ENV_MISSING;
    }

    let index = spec.edges.findIndex(
        edge => number < edge
    );

    if (index === -1) {
        index = spec.edges.length;
    }

    return envPalette(
        spec.edges.length + 1
    )[index];
}


// 기존 지도 색상 기능 보존

const originalFeatureColor = featureColor;

featureColor = function(properties) {

    const spec =
        ENV_LAYERS.registry[GIS.layerMode];

    if (!spec) {
        return originalFeatureColor(properties);
    }

    return environmentalColor(properties, spec);
};


// ---------------------------------------------------------
// 동적 범례
// ---------------------------------------------------------

const originalMapLegend = renderMapLegend;

renderMapLegend = function() {

    const spec =
        ENV_LAYERS.registry[GIS.layerMode];

    if (!spec || !GIS.currentRegion) {

        originalMapLegend();

        return;
    }

    const root = $("mapLegend");

    root.replaceChildren();

    const title = document.createElement("div");

    title.className = "legend-title";
    title.textContent = spec.label;

    root.appendChild(title);

    function addLegend(color, label) {

        const row = document.createElement("div");

        const swatch =
            document.createElement("span");

        swatch.style.background = color;

        row.append(
            swatch,
            document.createTextNode(label)
        );

        root.appendChild(row);
    }

    if (spec.kind === "boolean") {

        addLegend("#76EDB5", "해당");
        addLegend("#899D94", "해당 없음");

    } else if (spec.kind === "category") {

        spec.categories.forEach((value,index) => {

            addLegend(
                ENV_CATEGORY_COLORS[
                    index % ENV_CATEGORY_COLORS.length
                ],
                value
            );
        });

    } else {

        const edges = spec.edges;

        const colors = envPalette(
            edges.length + 1
        );

        colors.forEach((color,i) => {

            let label;

            if (!edges.length) {

                label = "전체 유효값";

            } else if (i === 0) {

                label = `${envFormat(edges[0])} 미만`;

            } else if (i === edges.length) {

                label =
                    `${envFormat(edges[i-1])} 이상`;

            } else {

                label =
                    `${envFormat(edges[i-1])} 이상 ` +
                    `${envFormat(edges[i])} 미만`;
            }

            if (spec.unit) {
                label += ` ${spec.unit}`;
            }

            addLegend(color, label);
        });
    }

    addLegend(ENV_MISSING, "미평가·자료 없음");

    const note = document.createElement("p");

    note.className = "environment-legend-note";

    if (spec.group === "토양화학성") {

        note.textContent =
            "공간보간 추정값 · 높고 낮음은 적합성 등급과 다릅니다.";

    } else if (spec.kind === "numeric") {

        note.textContent =
            "전체 연구지역 공통 수치 구간 · 적합성 등급 아님";

    } else {

        note.textContent =
            "전체 연구지역 공통 범례";
    }

    root.appendChild(note);
};


// ---------------------------------------------------------
// 지역별 상세자료 지연 로딩
// ---------------------------------------------------------

async function refreshEnvironmentalLayer() {

    const requestId = ++ENV_LAYERS.requestId;

    const region = GIS.currentRegion;

    const spec =
        ENV_LAYERS.registry[GIS.layerMode];

    if (!region || !spec) return;

    const mode = GIS.layerMode;

    try {

        if (
            ENV_LAYERS.regionId !== region.id ||
            !ENV_LAYERS.details
        ) {

            showNotice(
                `${region.full_name} 환경자료를 불러오는 중입니다.`
            );

            const detail = await loadJSON(
                region.details
            );

            if (
                requestId !== ENV_LAYERS.requestId ||
                GIS.currentRegion?.id !== region.id ||
                GIS.layerMode !== mode
            ) {
                return;
            }

            ENV_LAYERS.details = detail;

            ENV_LAYERS.regionId = region.id;
        }

        if (GIS.parcelLayer) {

            GIS.parcelLayer.setStyle(parcelStyle);

            // 선택 레이어의 실제 값을 툴팁에 표시

            GIS.parcelLayer.eachLayer(layer => {

                const p = layer.feature?.properties;

                if (!p) return;

                const value = getEnvironmentalValue(
                    p,
                    spec
                );

                const tooltip =
                    document.createElement("div");

                const heading =
                    document.createElement("strong");

                heading.textContent =
                    `필지 ${p.ID ?? p.Parcel_Key}`;

                let text = "자료 없음";

                if (!isMissingValue(value)) {

                    if (spec.kind === "boolean") {

                        text = isTrue(value)
                            ? "해당"
                            : "해당 없음";

                    } else if (spec.kind === "category") {

                        text = String(value);

                    } else {

                        text = envFormat(value);

                        if (spec.unit) {
                            text += ` ${spec.unit}`;
                        }
                    }
                }

                tooltip.append(
                    heading,
                    document.createElement("br"),
                    document.createTextNode(
                        `${spec.label}: ${text}`
                    )
                );

                layer.setTooltipContent(tooltip);
            });
        }

        renderMapLegend();

        $("loadingMessage").hidden = true;

    } catch (error) {

        if (requestId !== ENV_LAYERS.requestId) {
            return;
        }

        showNotice(
            "환경자료 연결 오류: " + error.message,
            true
        );
    }
}


// 지역 변경 후 상세 레이어 갱신

const originalShowGISRegion = showGISRegion;

showGISRegion = async function(region) {

    ENV_LAYERS.requestId++;

    await originalShowGISRegion(region);

    await refreshEnvironmentalLayer();
};


// ---------------------------------------------------------
// 기본 레이어 툴팁 복원
// ---------------------------------------------------------

function restoreBaseTooltips() {

    if (!GIS.parcelLayer) return;

    GIS.parcelLayer.eachLayer(layer => {

        const p = layer.feature?.properties;

        if (!p) return;

        const tooltip =
            document.createElement("div");

        const heading =
            document.createElement("strong");

        heading.textContent =
            `필지 ${p.ID ?? p.Parcel_Key}`;

        tooltip.append(
            heading,
            document.createElement("br"),
            document.createTextNode(
                p.review_final || "평가 정보 없음"
            )
        );

        layer.setTooltipContent(tooltip);
    });
}


// ---------------------------------------------------------
// 레이어 메뉴 그룹 구성
// ---------------------------------------------------------

async function initializeEnvironmentalLayers() {

    const registry = await loadJSON(
        "data/layer_registry.json"
    );

    ENV_LAYERS.registry = Object.fromEntries(

        registry.map(item => [
            item.id,
            item
        ])
    );

    const select = $("layerSelect");

    select.replaceChildren();

    const base = document.createElement("optgroup");

    base.label = "핵심 분석";

    [
        ["recommend", "최종 검토 유형"],
        ["crop", "NDVI 작부유형"],
        ["ahp", "AHP 적합성 등급"],
        ["pu", "PU 환경 유사성 점수"],
        ["cross", "AHP × PU 교차평가"]
    ].forEach(([value,label]) => {

        const option =
            document.createElement("option");

        option.value = value;
        option.textContent = label;

        base.appendChild(option);
    });

    select.appendChild(base);

    const groups = {};

    registry.forEach(spec => {

        if (!groups[spec.group]) {

            const group =
                document.createElement("optgroup");

            group.label = spec.group;

            groups[spec.group] = group;

            select.appendChild(group);
        }

        const option =
            document.createElement("option");

        option.value = spec.id;
        option.textContent = spec.label;

        groups[spec.group].appendChild(option);
    });

    select.value = GIS.layerMode;

    select.addEventListener("change", () => {

        ENV_LAYERS.requestId++;

        if (ENV_LAYERS.registry[select.value]) {

            refreshEnvironmentalLayer();

        } else {

            restoreBaseTooltips();

            $("loadingMessage").hidden = true;
        }
    });

    console.log(
        "IMO environmental layers:",
        registry.length + 5
    );
}


document.addEventListener(
    "DOMContentLoaded",
    async () => {

        for (let i = 0; i < 150; i++) {

            if (GIS.initialized) break;

            await new Promise(
                resolve => setTimeout(resolve,100)
            );
        }

        if (!GIS.initialized) return;

        try {

            await initializeEnvironmentalLayers();

        } catch (error) {

            console.error(error);

            showNotice(
                "추가 레이어 연결 오류: " +
                error.message,
                true
            );
        }
    }
);
