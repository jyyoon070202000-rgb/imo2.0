
"use strict";

const METRIC = {
    parcel: null,
    request: 0
};

const METRIC_GROUPS = [

    ["토양 화학적 특성", [
        ["토양 산도", "pH_updated", ""],
        ["유기물", "OM_updated", "g/kg"],
        ["유효인산", "P2O5_updated", "mg/kg"],
        ["교환성 칼륨", "K_updated", "cmol(+)/kg"],
        ["교환성 칼슘", "Ca_updated", "cmol(+)/kg"],
        ["교환성 마그네슘", "Mg_updated", "cmol(+)/kg"],
        ["전기전도도", "EC_updated", "dS/m"]
    ]],

    ["토양 물리적 특성", [
        ["배수등급", "배수등급", ""],
        ["유효토심", "유효토심", ""],
        ["표토토성", "표토토성", ""],
        ["밭 적성등급", "밭적성등급", ""],
        ["논 적성등급", "논적성등급", ""],
        ["분포지형", "분포지형", ""],
        ["밭 저해요인", "밭저해요인", ""]
    ]],

    ["작기 및 생육환경", [
        ["작기 여유일수", "margin_regional", "일"],
        ["월동기 저온 지표", "worst_jan_mean_min", "℃"],
        ["식생활력 상대지표", "mean", ""],
        ["식생활력 변동성", "std", ""],
        ["수확일 관측연수", "harvest_n", "년"]
    ]],

    ["필지 공간 특성", [
        ["필지 면적", "통합면적_m2", "㎡"],
        ["필지 둘레", "통합둘레_m", "m"],
        ["직사각형도", "rect", ""],
        ["원형도", "shape_idx_circle", ""],
        ["조밀도", "compactness", ""]
    ]],

    ["AHP 농학적 평가", [
        ["종합점수", "AHP_final", "점"],
        ["적합성 등급", "grade_final", "등급"],
        ["작기 확보 점수", "지역작기점수", ""],
        ["배수성 점수", "D0", ""],
        ["토양적성도 점수", "S_final_updated", ""],
        ["정형성 점수", "정형새", ""],
        ["식생활력 점수", "활력새", ""]
    ]],

    ["PU 환경 유사성", [
        ["PU 모델 점수", "flex3_core10_PU", ""],
        ["가을 NDMI 잔차", "flex3_ndmi_res", ""],
        ["가을 NDWI 잔차", "flex3_ndwi_res", ""],
        ["수분 유효 관측연수", "flex3_n", "년"]
    ]]
];


// 수치 및 결측값 표시

function metricFormat(value, unit="") {

    if (
        value === null ||
        value === undefined ||
        value === "" ||
        ["nan","none","null"].includes(
            String(value).toLowerCase()
        )
    ) {
        return "자료 미확인";
    }

    if(typeof value === "boolean") {
        return value ? "해당" : "해당 없음";
    }

    if(Number.isFinite(Number(value))) {

        const text = Number(value).toLocaleString(
            "ko-KR",
            {maximumFractionDigits: 4}
        );

        return text + (unit ? " " + unit : "");
    }

    return String(value);
}


// 현재 지도 항목 확인

function metricCurrentSpec(){

    const mode = $("layerSelect").value;

    const base = {
        recommend: ["최종 검토 유형","review_final",""],
        crop: ["NDVI 작부유형","작부유형",""],
        ahp: ["AHP 적합성 등급","grade_final","등급"],
        pu: ["PU 환경 유사성","flex3_core10_PU",""],
        cross: ["AHP·PU 교차평가","review_final",""]
    };

    if(base[mode]) return base[mode];

    if(typeof ENV_LAYERS !== "undefined"){

        const spec = ENV_LAYERS.registry[mode];

        if(spec){

            return [
                spec.label,
                spec.field,
                spec.unit || ""
            ];
        }
    }

    return ["현재 분석 항목","",""];
}


// 상세 패널 자동 생성

function ensureMetricPanel(){

    if($("imoMetricPanel")) return;

    const anchor = $("parcelExtra");

    if(!anchor) return;

    const panel = document.createElement("section");

    panel.id = "imoMetricPanel";
    panel.hidden = true;

    panel.innerHTML = `

        <div class="metric-section-kicker">
            PARCEL DATA EXPLORER
        </div>

        <h3>필지별 농업환경 수치</h3>

        <div class="metric-current">

            <small>현재 지도 시각화 항목</small>

            <span id="imoMetricLabel">—</span>

            <strong id="imoMetricValue">—</strong>

        </div>

        <div id="imoMetricGroups"></div>

        <p class="metric-note">
            토양화학성은 공간보간 추정값입니다.
            PU 점수는 재배 성공 확률이 아닙니다.
        </p>

    `;

    anchor.before(panel);
}


// 선택된 분석 항목 강조

function renderCurrentMetric(){

    if(!METRIC.parcel || !$("imoMetricPanel")) return;

    const [label,field,unit] = metricCurrentSpec();

    let value = METRIC.parcel[field];

    if(
        field === "candidate_final" ||
        field.endsWith("_available")
    ){

        if(value !== null && value !== undefined){
            value = isTrue(value)
                ? "해당"
                : "해당 없음";
        }
    }

    if(field === "flex3_core10_pct"){

        if(hasNumber(value)){

            value = "상위 " +
                (Number(value)*100).toFixed(2) + "%";
        }
    }

    setText("imoMetricLabel",label);

    setText(
        "imoMetricValue",
        metricFormat(value,unit)
    );

    document.querySelectorAll(
        "#imoMetricPanel .metric-data-row"
    ).forEach(row=>{

        row.classList.toggle(
            "metric-active",
            row.dataset.field === field
        );
    });
}


// 실제 데이터 표시

function renderMetricGroups(){

    ensureMetricPanel();

    const p = METRIC.parcel;
    const root = $("imoMetricGroups");

    if(!root || !p) return;

    root.replaceChildren();

    METRIC_GROUPS.forEach(([title,fields],i)=>{

        const section = document.createElement("details");

        section.className = "metric-data-group";
        section.open = i < 2;

        const heading = document.createElement("summary");

        heading.textContent = title;

        section.appendChild(heading);

        for(const [label,field,unit] of fields){

            const row = document.createElement("div");

            row.className = "metric-data-row";
            row.dataset.field = field;

            const name = document.createElement("span");
            name.textContent = label;

            const value = document.createElement("strong");

            value.textContent = metricFormat(
                p[field],unit
            );

            row.append(name,value);

            section.appendChild(row);
        }

        root.appendChild(section);
    });

    $("imoMetricPanel").hidden = false;

    renderCurrentMetric();
}


// 필지 클릭 시 실제 지역 상세자료 연동

document.addEventListener(
    "imo:parcelselect",
    async event=>{

        const request = ++METRIC.request;

        const {region,parcel} = event.detail;

        METRIC.parcel = parcel;

        renderMetricGroups();

        try{

            const details = await loadJSON(
                region.details
            );

            if(request !== METRIC.request) return;

            if(
                String(GIS.selectedKey) !==
                String(parcel.Parcel_Key)
            ) return;

            const detail = details[
                String(parcel.Parcel_Key)
            ];

            if(!detail) return;

            METRIC.parcel = Object.assign(
                {},parcel,detail
            );

            renderMetricGroups();

        }catch(error){

            console.error(
                "Metric data loading:",error
            );
        }
    }
);


// 지도 항목 변경

document.addEventListener(
    "change",
    event=>{

        if(event.target.id === "layerSelect"){

            renderCurrentMetric();
        }
    }
);


// 지역 변경 시 이전 필지 정보 초기화

document.addEventListener(
    "imo:regionchange",
    ()=>{

        METRIC.request++;
        METRIC.parcel = null;

        if($("imoMetricPanel")){

            $("imoMetricPanel").hidden = true;
        }
    }
);
