
"use strict";

const LEGEND_STATE = {
    activeColor: null,
    activeLabel: null
};


// =========================================================
// 01. 판정 이유
// =========================================================

function getDecisionReason(p) {

    const crop = p["작부유형"];
    const review = p.review_final;

    const candidate = isTrue(p.candidate_final);

    // 작부유형에 따른 대상 제외 이유

    if (crop === "이모작 추정") {

        return (
            "NDVI 시계열 분석에서 이모작을 시행하는 " +
            "필지로 추정되었습니다. 기존 단작 필지의 " +
            "신규 전환 후보를 찾는 연구이므로 " +
            "추천 대상에서는 제외합니다. " +
            "농학적으로 부적합하다는 의미는 아닙니다."
        );
    }

    if (crop === "불확실") {

        return (
            "위성영상 기반 작부유형을 확정하지 못한 " +
            "필지입니다. 현재 단작 여부에 대한 추가 " +
            "확인이 필요하여 전환 대상 선정에서 보류했습니다."
        );
    }


    // 최종 후보 유형별 판단 이유

    if (candidate) {

        const base =
            "AHP 70점 이상 및 지역 내 PU 상위 20% " +
            "교차평가 기준을 충족한 검토 후보입니다. ";

        switch (review) {

            case "우선 현장검토(봄 작기 미확인)":

                return base +
                    "우선적으로 현장 검토할 수 있으나, " +
                    "봄철 보리 수확 및 벼 이앙 일정은 " +
                    "아직 확인되지 않았습니다.";

            case "품종·작기 조건부 검토":

                return base +
                    "지역별 기후, 품종 및 작기 조건을 " +
                    "추가 검토해야 합니다.";

            case "실제 배수관리 상태 확인":

                return base +
                    "토양 배수 관련 제한요인이 확인되어 " +
                    "실제 배수시설과 배수관리 상태에 대한 " +
                    "현장 확인이 필요합니다.";

            case "복합 제한요인 확인":

                return base +
                    "여러 농업환경 제한요인이 함께 나타나 " +
                    "세부 진단과 현장 확인이 필요합니다.";

            default:

                return base +
                    "실제 전환 전 세부 재배조건을 확인해야 합니다.";
        }
    }


    // 나머지 단작 필지

    switch (review) {

        case "AHP 제외·자료 확인":

            return (
                "농학적 평가의 제외조건 또는 필수자료 " +
                "확인 문제로 최종 AHP 평가를 완료하지 " +
                "못했습니다. 세부 진단에서 구체적인 " +
                "제외조건을 확인하세요."
            );

        case "ML 자료 확인":

            return (
                "환경 유사성 평가에 필요한 입력자료 또는 " +
                "지역 내 상대순위가 확보되지 않았습니다. " +
                "자료 확인 후 재평가가 필요합니다."
            );

        case "잠재 전환 후보":

            return (
                "농학적 적합성을 바탕으로 추가 검토할 " +
                "수 있는 필지이지만, 최종 AHP·PU " +
                "교차평가 후보에는 포함되지 않았습니다."
            );

        case "농학 제한요인 확인":

            return (
                "환경 유사성 점수와 별개로 농학적 " +
                "평가조건을 확인해야 합니다. " +
                "작기, 배수성, 토양 및 기타 제한요인을 " +
                "검토하세요."
            );

        case "낮은 우선순위":

            return (
                "현재 적용한 AHP·PU 교차평가에서 " +
                "우선 검토 기준을 충족하지 않았습니다. " +
                "이모작이 불가능하다는 의미는 아닙니다."
            );

        default:

            return (
                "평가 상태와 세부 농업환경 자료를 " +
                "추가 확인해야 합니다."
            );
    }
}


// =========================================================
// 02. 필지별 실제 판정 결과 표시
// =========================================================

function renderDecisionReason(p) {

    const root = $("decisionReason");

    root.hidden = false;

    setText(
        "decisionReasonText",
        getDecisionReason(p)
    );

    const candidate = isTrue(p.candidate_final);

    root.classList.toggle(
        "candidate-reason",
        candidate
    );

    root.classList.toggle(
        "noncandidate-reason",
        !candidate
    );
}


document.addEventListener(
    "imo:parcelselect",
    event => {

        renderDecisionReason(
            event.detail.parcel
        );
    }
);


document.addEventListener(
    "imo:regionchange",
    () => {

        $("decisionReason").hidden = true;
    }
);


// =========================================================
// 03. CSS 색상 비교용 표준화
// =========================================================

function normalizeLegendColor(color) {

    if (!color) return "";

    const element = document.createElement("span");

    element.style.color = color;

    return element.style.color
        .replace(/\s/g, "")
        .toLowerCase();
}


// =========================================================
// 04. 범례 클릭 시 필지 강조
// =========================================================

function applyLegendHighlight() {

    if (!GIS.parcelLayer) return;

    const target =
        LEGEND_STATE.activeColor;

    GIS.parcelLayer.eachLayer(layer => {

        const feature = layer.feature;

        if (!feature) return;

        const original = parcelStyle(feature);

        // 전체 표시 복원

        if (!target) {

            layer.setStyle(original);

            return;
        }

        const p = feature.properties;

        const currentColor =
            normalizeLegendColor(
                featureColor(p)
            );

        const selected =
            p.Parcel_Key === GIS.selectedKey;

        const match =
            currentColor === target;

        // 강조 대상 필지

        if (match || selected) {

            layer.setStyle({

                ...original,

                fillOpacity: match ? .94 : .85,

                opacity: 1,

                color: selected
                    ? "#FFFFFF"
                    : "#D9FFE3",

                weight: selected
                    ? 3
                    : 1.8
            });

        } else {

            // 다른 필지는 흐리게 표시

            layer.setStyle({

                ...original,

                fillOpacity: .055,

                opacity: .13,

                weight: .4
            });
        }
    });

    // 현재 선택한 필지의 경계를 가장 위에 표시

    if (GIS.selectedLayer?.bringToFront) {

        GIS.selectedLayer.bringToFront();
    }
}


// =========================================================
// 05. 강조 대상 개수 계산
// =========================================================

function countHighlightedParcels() {

    if (!LEGEND_STATE.activeColor) {

        return GIS.features.length;
    }

    return GIS.features.filter(feature => {

        return normalizeLegendColor(
            featureColor(feature.properties)
        ) === LEGEND_STATE.activeColor;

    }).length;
}


// =========================================================
// 06. 범례 인터페이스 갱신
// =========================================================

function updateLegendStatus() {

    const legend = $("mapLegend");

    const state = $("legendHighlightStatus");

    if (!state) return;

    legend.querySelectorAll(
        ".interactive-legend-row"
    ).forEach(row => {

        const selected =
            row.dataset.color ===
            LEGEND_STATE.activeColor;

        row.classList.toggle(
            "legend-row-active",
            selected
        );

        row.classList.toggle(
            "legend-row-muted",
            Boolean(LEGEND_STATE.activeColor) &&
            !selected
        );

        row.setAttribute(
            "aria-pressed",
            String(selected)
        );
    });

    const count = countHighlightedParcels();

    state.textContent = LEGEND_STATE.activeColor

        ? `${LEGEND_STATE.activeLabel} · ` +
          `${formatNumber(count)}필지 강조`

        : `전체 ${formatNumber(count)}필지 표시`;
}


// =========================================================
// 07. 범례 강조 초기화
// =========================================================

function clearLegendHighlight() {

    LEGEND_STATE.activeColor = null;
    LEGEND_STATE.activeLabel = null;

    applyLegendHighlight();
    updateLegendStatus();
}


// =========================================================
// 08. 기존 범례에 버튼 기능 부여
// =========================================================

function makeLegendInteractive() {

    const root = $("mapLegend");

    if (!GIS.currentRegion || !GIS.parcelLayer) {

        return;
    }

    // 이미 생성한 컨트롤 제거

    root.querySelectorAll(
        ".legend-interaction-tools"
    ).forEach(element => element.remove());


    const rows = Array.from(
        root.children
    ).filter(row => {

        return (
            row.tagName === "DIV" &&
            row.querySelector("span") &&
            !row.classList.contains("legend-title")
        );
    });


    // 동일 색상에 여러 범례 항목이 연결되면
    // 실제 항목별 필터가 불가능하므로 해당 그룹은
    // 클릭 기능을 비활성화한다.

    const colors = rows.map(row => {

        const swatch = row.querySelector("span");

        return normalizeLegendColor(
            swatch.style.backgroundColor
        );
    });

    const duplicatedColors = new Set(

        colors.filter(
            (color, index) =>
                colors.indexOf(color) !== index
        )
    );


    rows.forEach((row, index) => {

        const color = colors[index];

        const label = row.textContent.trim();

        if (!color || duplicatedColors.has(color)) {

            row.title =
                "동일 색상으로 표시되는 항목은 " +
                "개별 강조를 지원하지 않습니다.";

            return;
        }

        row.classList.add(
            "interactive-legend-row"
        );

        row.dataset.color = color;

        row.dataset.label = label;

        row.setAttribute("role", "button");
        row.setAttribute("tabindex", "0");


        function toggle() {

            if (
                LEGEND_STATE.activeColor === color
            ) {

                clearLegendHighlight();

                return;
            }

            LEGEND_STATE.activeColor = color;
            LEGEND_STATE.activeLabel = label;

            applyLegendHighlight();
            updateLegendStatus();
        }


        row.onclick = toggle;

        row.onkeydown = event => {

            if (
                event.key === "Enter" ||
                event.key === " "
            ) {

                event.preventDefault();

                toggle();
            }
        };

        row.title =
            "클릭하여 이 범례에 해당하는 필지만 강조";
    });


    // 범례 하단 조작 버튼

    const tools = document.createElement("section");

    tools.className = "legend-interaction-tools";

    const reset = document.createElement("button");

    reset.type = "button";
    reset.className = "legend-reset-button";
    reset.textContent = "전체 표시";

    reset.addEventListener(
        "click",
        clearLegendHighlight
    );

    const status = document.createElement("div");

    status.id = "legendHighlightStatus";

    status.className = "legend-highlight-status";

    status.setAttribute("aria-live", "polite");

    tools.append(reset, status);

    root.appendChild(tools);

    updateLegendStatus();
}


// =========================================================
// 09. 기존 지도 범례 함수 확장
// =========================================================

const baseInteractiveLegend = renderMapLegend;

renderMapLegend = function() {

    baseInteractiveLegend();

    makeLegendInteractive();

    if (LEGEND_STATE.activeColor) {

        applyLegendHighlight();

        updateLegendStatus();
    }
};


// =========================================================
// 10. 마우스 조작 후 강조 유지
// =========================================================

function bindHighlightPersistence() {

    if (!GIS.parcelLayer) return;

    GIS.parcelLayer.eachLayer(layer => {

        if (layer._imoHighlightBound) return;

        layer._imoHighlightBound = true;

        function preserveHighlight() {

            if (!LEGEND_STATE.activeColor) {

                return;
            }

            requestAnimationFrame(
                applyLegendHighlight
            );
        }

        layer.on(
            "mouseover mouseout click",
            preserveHighlight
        );
    });
}


// =========================================================
// 11. 지도 지역 및 분석 레이어 변경
// =========================================================

document.addEventListener(
    "imo:regionchange",
    () => {

        LEGEND_STATE.activeColor = null;
        LEGEND_STATE.activeLabel = null;
    }
);

const baseInteractiveRegion = showGISRegion;

showGISRegion = async function(region) {

    LEGEND_STATE.activeColor = null;
    LEGEND_STATE.activeLabel = null;

    await baseInteractiveRegion(region);

    if (
        region &&
        GIS.currentRegion?.id === region.id
    ) {

        bindHighlightPersistence();

        makeLegendInteractive();
    }
};


$("layerSelect").addEventListener(
    "change",
    clearLegendHighlight,
    true
);


// =========================================================
// 12. 선택한 필지 팝업에 판정 이유 추가
// =========================================================

const baseInteractiveParcel = selectGISParcel;

selectGISParcel = function(feature, layer) {

    baseInteractiveParcel(feature, layer);

    const popup = layer.getPopup();

    const content = popup?.getContent();

    if (content instanceof HTMLElement) {

        const old = content.querySelector(
            ".popup-decision-reason"
        );

        if (old) old.remove();

        const reason = document.createElement("div");

        reason.className = "popup-decision-reason";

        const title = document.createElement("strong");

        title.textContent = "판정 이유";

        const description =
            document.createElement("div");

        description.textContent =
            getDecisionReason(feature.properties);

        reason.append(title,description);

        content.appendChild(reason);

        popup.update();
    }

    if (LEGEND_STATE.activeColor) {

        applyLegendHighlight();
    }
};
