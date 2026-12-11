
"use strict";

const DIAG = {
    requestId: 0,
    parcel: null,
    records: [],
    region: null
};


/* =========================================================
   Formatting
   ========================================================= */

function diagValue(value, digits = 2, suffix = "") {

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
    }) + suffix;
}


function diagText(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "자료 미확인";
    }

    return String(value);
}


/* =========================================================
   Human-readable labels
   ========================================================= */

const DIAG_FIELDS = {

    margin_regional: "작기 여유일수",
    harvest_n: "수확일 관측연수",
    annual_pass7: "연도별 작기 안정성",
    spring_status: "봄철 작기",
    sowing_zone_status: "지역별 파종 기준",

    worst_jan_mean_min: "월동기 저온환경",

    D0: "배수성",
    유효토심: "유효토심",
    표토토성: "표토토성",
    밭급_적용: "밭 적성등급",
    밭저해요인: "토양 저해요인",

    pH_TIN: "토양 산도(pH)",
    OM_TIN: "유기물(OM)",
    P2O5_TIN: "유효인산(P₂O₅)",
    K_TIN: "교환성 칼륨(K)",
    Ca_TIN: "교환성 칼슘(Ca)",
    Mg_TIN: "교환성 마그네슘(Mg)",
    EC_TIN: "전기전도도(EC)",

    rect: "필지 정형성",
    mean: "식생활력",
    std: "식생활력 변동성",

    v2_label_3yr: "작부유형 판정"

};


const DIAG_TYPE_COLORS = {

    "구조적 제한": "#E9B65B",
    "관리 개선": "#8FE0B6",
    "작부체계 조정": "#D2E9A7",
    "자료 확인": "#A8CADF"

};


const DIAG_TYPE_ORDER = [

    "구조적 제한",
    "작부체계 조정",
    "관리 개선",
    "자료 확인"

];


function diagLabel(record) {

    return DIAG_FIELDS[record.field]
        || record.category
        || record.field;
}


/* =========================================================
   Detailed agricultural environment
   ========================================================= */

function renderParcelEnvironment(p) {

    setText(
        "detailMargin",
        diagValue(p.margin_regional, 1, "일")
    );

    setText(
        "detailDrainage",
        diagText(p["배수등급"])
    );

    setText(
        "detailSoilGrade",
        diagText(p["밭적성등급"])
    );

    setText(
        "detailFlexYears",
        diagValue(p.flex3_n, 0, "년")
    );

    setText(
        "detailWinter",
        diagValue(p.worst_jan_mean_min, 1, "℃")
    );

    // PU 백분위는 단작 평가 가능 필지에 한해 제공

    const pct = p.flex3_core10_pct;

    if (hasNumber(pct)) {

        setText(
            "detailPURank",
            diagValue(
                Number(pct) * 100,
                1,
                "% 이내"
            )
        );

    } else {

        setText("detailPURank", "미평가");
    }
}


/* =========================================================
   AHP component scores
   ========================================================= */

function renderAHPComponents(p) {

    const root = $("ahpComponents");

    root.replaceChildren();

    const components = [

        ["작기 확보", "지역작기점수", 41],
        ["배수성", "D0", 32.5],
        ["토양적성도", "S_final_updated", 11],
        ["정형성", "정형새", 8],
        ["식생활력", "활력새", 7.5]

    ];

    for (const [label, field, weight] of components) {

        const value = p[field];

        const valid = hasNumber(value);

        const score = valid
            ? Number(value) * 100
            : null;

        const row = document.createElement("div");

        row.className = "ahp-component";

        const top = document.createElement("div");

        top.className = "ahp-component-top";

        const name = document.createElement("span");

        name.textContent = label;

        const result = document.createElement("strong");

        result.textContent = valid
            ? `${score.toFixed(1)}점`
            : "미평가";

        top.append(name, result);

        const track = document.createElement("div");

        track.className = "ahp-component-track";

        const fill = document.createElement("div");

        fill.style.width = valid
            ? `${Math.max(0, Math.min(100,score))}%`
            : "0%";

        track.appendChild(fill);

        const note = document.createElement("small");

        note.textContent = `가중치 ${weight}%`;

        row.append(top, track, note);

        root.appendChild(row);
    }

    const note = document.createElement("p");

    note.className = "parcel-footnote";

    note.textContent =
        "세부점수는 0~1 척도를 100점으로 환산한 값입니다. " +
        "최종 AHP는 기존 평가 제한조건을 반영한 운영 점수입니다.";

    root.appendChild(note);
}


/* =========================================================
   Soil chemistry
   ========================================================= */

function renderSoilComponents(p) {

    const root = $("soilComponents");

    root.replaceChildren();

    const soil = [

        ["토양 산도", "pH", "", 5.5, 6.5],

        ["유기물", "OM", "g/kg", 20, 30],

        ["유효인산", "P2O5", "mg/kg", 80, 120],

        ["교환성 칼륨", "K", "cmol(+)/kg", .2, .3],

        ["교환성 칼슘", "Ca", "cmol(+)/kg", 5, 6],

        ["교환성 마그네슘", "Mg", "cmol(+)/kg", 1.5, 2],

        ["전기전도도", "EC", "dS/m", null, 2]

    ];

    for (const [label, key, unit, low, high] of soil) {

        const value = p[`${key}_updated`];

        const row = document.createElement("div");

        row.className = "soil-component";

        const header = document.createElement("div");

        header.className = "soil-component-head";

        const name = document.createElement("span");

        name.textContent = label;

        const result = document.createElement("strong");

        result.textContent = diagValue(
            value, 2, unit ? ` ${unit}` : ""
        );

        header.append(name,result);

        const reference = document.createElement("small");

        reference.textContent = low === null
            ? `일반 논 참고범위: ${high} 이하`
            : `일반 논 참고범위: ${low}–${high}`;

        const method = document.createElement("small");

        method.textContent =
            `보간방법: ${diagText(p[`${key}_method`])}`;

        const distance = document.createElement("small");

        distance.textContent =
            "최근접 검정지점: " +
            diagValue(p[`${key}_nearest_m`], 0, "m");

        row.append(header, reference, method, distance);

        root.appendChild(row);
    }
}


/* =========================================================
   Diagnostic lists
   ========================================================= */

function renderRiskList(records) {

    const root = $("parcelRisks");

    root.replaceChildren();

    // 자료 확인 항목은 제한요인과 분리
    const risk = records.filter(
        r => r.type !== "자료 확인"
    );

    if (!risk.length) {

        root.textContent =
            "등록된 농학적 제한요인이 없습니다. " +
            "현장 확인이 여전히 필요합니다.";

        return;
    }

    for (const type of DIAG_TYPE_ORDER) {

        if (type === "자료 확인") continue;

        const rows = risk.filter(r => r.type === type);

        if (!rows.length) continue;

        const group = document.createElement("div");

        group.className = "diagnosis-group";

        const heading = document.createElement("div");

        heading.className = "diagnosis-type";

        heading.style.color =
            DIAG_TYPE_COLORS[type] || "#D0E6D8";

        heading.textContent =
            `${type} · ${rows.length}건`;

        group.appendChild(heading);

        for (const item of rows) {

            const line = document.createElement("div");

            line.className = "diagnosis-entry";

            const name = document.createElement("strong");

            name.textContent = diagLabel(item);

            const description = document.createElement("span");

            description.textContent = item.criterion;

            line.append(name,description);

            group.appendChild(line);
        }

        root.appendChild(group);
    }
}


/* =========================================================
   Improvement actions
   ========================================================= */

function renderActionList(records) {

    const root = $("parcelActions");

    root.replaceChildren();

    // 동일 대응방안 중복 방지
    const actions = [...new Set(
        records
            .filter(r => r.type !== "자료 확인")
            .map(r => r.action)
            .filter(Boolean)
    )];

    if (!actions.length) {

        root.textContent =
            "실제 작기 및 농업환경을 현장에서 확인하세요.";

        return;
    }

    actions.forEach((action,index) => {

        const row = document.createElement("div");

        row.className = "action-entry";

        const number = document.createElement("span");

        number.className = "action-index";

        number.textContent = index + 1;

        const text = document.createElement("div");

        text.textContent = action;

        row.append(number,text);

        root.appendChild(row);
    });
}


/* =========================================================
   Data uncertainty
   ========================================================= */

function renderUncertainty(p, records) {

    const root = $("parcelUncertainty");

    root.replaceChildren();

    const checks = records.filter(
        r => r.type === "자료 확인"
    );

    const messages = [];

    if (!isTrue(p.soil_series_known)) {

        messages.push(
            "토양통 미확인: 토양 적정범위 평가의 한계가 있습니다."
        );
    }

    if (isTrue(p.T_default)) {

        messages.push(
            "표토토성 점수에 대체 기준이 적용되었습니다."
        );
    }

    if (isTrue(p.geometry_CRS_assumed)) {

        messages.push(
            "원본 공간자료의 좌표계 가정이 포함된 필지입니다."
        );
    }

    if (isTrue(p.soil_all_missing)) {

        messages.push(
            "영양분 평가에 필요한 토양자료가 부족합니다."
        );
    }

    if (
        p["작부유형"] === "단작 추정" &&
        !isTrue(p.spring_field_verified)
    ) {

        messages.push(
            "봄철 보리 수확 및 벼 이앙 일정은 현장 확인이 필요합니다."
        );
    }

    checks.forEach(item => {

        messages.push(
            `${diagLabel(item)}: ${item.criterion} — ${item.action}`
        );
    });

    if (!messages.length) {

        messages.push(
            "별도 자료 확인 항목이 등록되지 않았습니다."
        );
    }

    const list = document.createElement("ul");

    list.className = "uncertainty-list";

    for (const message of [...new Set(messages)]) {

        const item = document.createElement("li");

        item.textContent = message;

        list.appendChild(item);
    }

    root.appendChild(list);
}


/* =========================================================
   Load actual parcel diagnosis
   ========================================================= */

async function loadParcelDiagnosis(region, parcel) {

    const requestId = ++DIAG.requestId;

    DIAG.parcel = null;
    DIAG.records = [];
    DIAG.region = null;

    $("parcelExtra").hidden = true;

    $("parcelReport").disabled = true;
    $("exportReport").disabled = true;

    setText("parcelRisks", "제한요인 불러오는 중...");
    setText("parcelActions", "대응방안 불러오는 중...");

    try {

        const [details, diagnoses] = await Promise.all([

            loadJSON(region.details),
            loadJSON(region.diagnosis)

        ]);

        // 다른 필지 선택 시 이전 응답 무시
        if (
            requestId !== DIAG.requestId ||
            GIS.selectedKey !== parcel.Parcel_Key ||
            GIS.currentRegion?.id !== region.id
        ) {
            return;
        }

        const key = String(parcel.Parcel_Key);

        const detail = details[key];

        if (!detail) {

            throw new Error(
                "필지 상세정보가 존재하지 않습니다."
            );
        }

        const records = diagnoses[key] || [];

        DIAG.parcel = detail;
        DIAG.records = records;
        DIAG.region = region;

        IMO.selectedParcel = detail;

        renderParcelEnvironment(detail);

        renderAHPComponents(detail);

        renderSoilComponents(detail);

        renderRiskList(records);

        renderActionList(records);

        renderUncertainty(detail,records);

        $("parcelExtra").hidden = false;

        refreshIcons();

        console.log(
            "Parcel diagnosis loaded:",
            key,
            records.length,
            "records"
        );

    } catch (error) {

        if (requestId !== DIAG.requestId) return;

        console.error(error);

        setText(
            "parcelRisks",
            "상세 진단 데이터를 불러오지 못했습니다."
        );

        setText(
            "parcelActions",
            error.message
        );
    }
}


/* =========================================================
   Event handling
   ========================================================= */

document.addEventListener(
    "imo:parcelselect",
    event => {

        const {region,parcel} = event.detail;

        loadParcelDiagnosis(region,parcel);
    }
);


document.addEventListener(
    "imo:regionchange",
    () => {

        DIAG.requestId++;

        DIAG.parcel = null;
        DIAG.records = [];
        DIAG.region = null;

        $("parcelExtra").hidden = true;
    }
);
