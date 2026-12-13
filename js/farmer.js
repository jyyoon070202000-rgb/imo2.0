
"use strict";

const FARMER = {
    fields: {},
    data: [],
    comparison: new Map(),
    results: [],
    selected: null,
    compareChart: null,
    ready: false,
    pageRequest: 0
};

const F_WEIGHTS = [
    ["작기 확보", "crop_score", 41],
    ["배수성", "drain_score", 32.5],
    ["토양적성도", "soil_score", 11],
    ["정형성", "shape_score", 8],
    ["식생활력", "vigor_score", 7.5]
];


// =========================================================
// 01. Shared utilities
// =========================================================

function fValue(p, key) {

    const field = FARMER.fields[key];

    return field ? p?.[field] : null;
}

function fNumber(value, digits = 1) {

    return hasNumber(value)
        ? Number(value).toLocaleString("ko-KR", {
            maximumFractionDigits: digits
        })
        : "미평가";
}

function fText(value) {

    return value === null ||
           value === undefined ||
           value === ""
        ? "자료 미확인"
        : String(value);
}

function fEscape(value) {

    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function fRegion(p) {

    return IMO.manifest.find(
        r => r.name === p["지역"]
    );
}

function fAddress(p) {

    const r = fRegion(p);

    return r?.full_name || p["지역"];
}

function fFind(key) {

    return FARMER.data.find(
        p => String(p.Parcel_Key) === String(key)
    );
}

function fHeading(kicker, title, description) {

    return `
        <div class="feature-heading">
            <div class="section-kicker">
                ${fEscape(kicker)}
            </div>
            <h2>${fEscape(title)}</h2>
            <p>${fEscape(description)}</p>
        </div>
    `;
}

function fDownloadCSV(rows, filename) {

    if (!rows.length) {

        alert("내보낼 데이터가 없습니다.");

        return;
    }

    const keys = [...new Set(
        rows.flatMap(row => Object.keys(row))
    )];

    const quote = value => {

        let s = String(value ?? "");

        // CSV 수식 실행 방지
        if (/^[=+@\t\r]/.test(s) ||
            /^-[^\d]/.test(s)) {
            s = "'" + s;
        }

        return '"' +
            s.replaceAll('"', '""') + '"';
    };

    const csv = [

        keys.map(quote).join(","),

        ...rows.map(row =>
            keys.map(key =>
                quote(row[key])
            ).join(",")
        )

    ].join("\r\n");

    const blob = new Blob(
        ["\uFEFF" + csv],
        {type: "text/csv;charset=utf-8"}
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = filename;

    a.click();

    setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
}


// =========================================================
// 02. Actual parcel data loading
// =========================================================

async function fDetails(p) {

    const region = fRegion(p);

    if (!region) {
        throw new Error("연구지역을 찾을 수 없습니다.");
    }

    const [details, diagnosis] = await Promise.all([
        loadJSON(region.details),
        loadJSON(region.diagnosis)
    ]);

    const key = String(p.Parcel_Key);

    if (!details[key]) {
        throw new Error("상세 필지 자료가 없습니다.");
    }

    return {
        region,
        parcel: details[key],
        records: diagnosis[key] || [],
        allDetails: details
    };
}


// =========================================================
// 03. Move to selected parcel on GIS
// =========================================================

async function fShowOnMap(p) {

    const region = fRegion(p);

    if (!region) return;

    navigate("map");

    $("regionSelect").value = region.id;

    $("regionSelect").dispatchEvent(
        new Event("change")
    );

    // 지역 지도 로딩 완료 확인

    for (let i = 0; i < 150; i++) {

        if (
            GIS.currentRegion?.id === region.id &&
            GIS.parcelLayer
        ) {

            let selected = null;

            GIS.parcelLayer.eachLayer(layer => {

                if (
                    String(layer.feature?.properties
                        .Parcel_Key) ===
                    String(p.Parcel_Key)
                ) {
                    selected = layer;
                }
            });

            if (selected) {

                GIS.map.invalidateSize();

                GIS.map.fitBounds(
                    selected.getBounds(),
                    {
                        padding: [70,70],
                        maxZoom: 18
                    }
                );

                selectGISParcel(
                    selected.feature,
                    selected
                );

                return;
            }
        }

        await new Promise(
            resolve => setTimeout(resolve,100)
        );
    }

    showNotice(
        "필지 지도 위치를 불러오지 못했습니다.",
        true
    );
}


// =========================================================
// 04. Recommendation page
// =========================================================

function renderRecommendationPage() {

    const root = $("page-content");

    const options = IMO.manifest.map(r => `
        <option value="${fEscape(r.name)}">
            ${fEscape(r.full_name || r.name)}
        </option>
    `).join("");

    root.innerHTML = `

        ${fHeading(
            "FARMER SOLUTIONS / 01",
            "농업인 맞춤 필지 추천",
            "희망 지역과 농업환경 조건에 따라 이모작 전환 검토 필지를 탐색합니다."
        )}

        <article class="panel feature-panel">

            <div class="feature-panel-title">
                <i data-lucide="sliders-horizontal"></i>
                검색 조건
            </div>

            <div class="search-form-grid">

                <div class="form-field wide-field">
                    <label>연구 지역</label>

                    <select id="fRegion">
                        <option value="">
                            전체 연구지역
                        </option>
                        ${options}
                    </select>
                </div>

                <div class="form-field">
                    <label>필지 검색</label>
                    <input id="fQuery"
                        placeholder="필지 ID 또는 지역명">
                </div>

                <div class="form-field">
                    <label>검색 대상</label>

                    <select id="fScope">
                        <option value="candidate">
                            최종 전환 검토 후보
                        </option>

                        <option value="all">
                            전체 단작 추정 필지
                        </option>
                    </select>
                </div>

                <div class="form-field">
                    <label>최소 면적 (㎡)</label>
                    <input id="fArea" type="number"
                        min="0" placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최소 AHP 점수 (100점)</label>
                    <input id="fAHP" type="number"
                        min="0" max="100"
                        placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최소 PU 모델 점수 (0~1)</label>
                    <input id="fPU" type="number"
                        min="0" max="1" step=".01"
                        placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최소 배수점수 (0~1)</label>
                    <input id="fDrain" type="number"
                        min="0" max="1" step=".05"
                        placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최소 토양적성도 (0~1)</label>
                    <input id="fSoil" type="number"
                        min="0" max="1" step=".05"
                        placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최소 정형성 점수 (0~1)</label>
                    <input id="fShape" type="number"
                        min="0" max="1" step=".05"
                        placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최소 식생활력 (0~1)</label>
                    <input id="fVigor" type="number"
                        min="0" max="1" step=".05"
                        placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최소 작기 여유일수</label>
                    <input id="fMargin" type="number"
                        placeholder="제한 없음">
                </div>

                <div class="form-field">
                    <label>최종 검토 유형</label>

                    <select id="fReview">
                        <option value="">전체 유형</option>

                        ${[
                            ...new Set(
                                FARMER.data.map(
                                    p => p.review_final
                                ).filter(Boolean)
                            )
                        ].map(v => `
                            <option value="${fEscape(v)}">
                                ${fEscape(v)}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div class="form-field">
                    <label>정렬 기준</label>

                    <select id="fSort">
                        <option value="ahp">
                            AHP 점수 높은 순
                        </option>
                        <option value="pu">
                            PU 점수 높은 순
                        </option>
                        <option value="area">
                            면적 넓은 순
                        </option>
                        <option value="margin">
                            작기 여유일수 많은 순
                        </option>
                    </select>
                </div>

            </div>

            <div class="feature-actions">

                <button id="fSearch"
                    class="primary-button">
                    <i data-lucide="search"></i>
                    조건에 맞는 필지 검색
                </button>

                <button id="fReset"
                    class="secondary-button">
                    조건 초기화
                </button>

            </div>

        </article>

        <div class="farmer-result-kpis"
            id="farmerResultKpis"></div>

        <article class="panel feature-panel">

            <div class="feature-panel-title">

                <div>검색 결과</div>

                <button id="fExport"
                    class="secondary-button">
                    <i data-lucide="download"></i>
                    CSV 내보내기
                </button>

            </div>

            <p class="feature-note">
                검색 결과는 재배 성공을 보장하지 않습니다.
                AHP와 PU는 독립적인 평가정보입니다.
            </p>

            <div class="table-scroll"
                id="farmerResultTable"></div>

            <div id="farmerPagination"></div>

        </article>

        <article class="panel feature-panel"
            id="similarPanel" hidden>
        </article>
    `;

    if (IMO.currentRegion) {
        $("fRegion").value = IMO.currentRegion.name;
    }

    const filterFields = {
        fArea: "area",
        fAHP: "ahp",
        fPU: "pu",
        fDrain: "drain_score",
        fSoil: "soil_score",
        fShape: "shape_score",
        fVigor: "vigor_score",
        fMargin: "margin"
    };

    for (const [id,key] of Object.entries(filterFields)) {

        if (!FARMER.fields[key]) {

            $(id).disabled = true;
            $(id).placeholder = "자료 미확인";
        }
    }

    $("fSearch").onclick = runFarmerSearch;

    $("fReset").onclick = renderRecommendationPage;

    $("fExport").onclick = () =>
        fDownloadCSV(
            FARMER.results,
            "IMO_맞춤필지_검색결과.csv"
        );

    runFarmerSearch();

    refreshIcons();
}


// =========================================================
// 05. Recommendation filter
// =========================================================

function runFarmerSearch() {

    const region = $("fRegion").value;
    const scope = $("fScope").value;
    const review = $("fReview").value;
    const query = $("fQuery").value.trim().toLowerCase();

    const minimums = [

        ["fArea", "area"],
        ["fAHP", "ahp"],
        ["fPU", "pu"],
        ["fDrain", "drain_score"],
        ["fSoil", "soil_score"],
        ["fShape", "shape_score"],
        ["fVigor", "vigor_score"],
        ["fMargin", "margin"]
    ];

    for (const [id,key] of minimums) {

        if (!$(id).disabled &&
            !$(id).checkValidity()) {

            $(id).reportValidity();

            return;
        }
    }

    FARMER.results = FARMER.data.filter(p => {

        if (
            scope === "candidate" &&
            !isTrue(p.candidate_final)
        ) return false;

        if (region && p["지역"] !== region)
            return false;

        if (review && p.review_final !== review)
            return false;

        const searchable = [
            p.Parcel_Key,
            p.ID,
            fAddress(p)
        ].join(" ").toLowerCase();

        if (query && !searchable.includes(query))
            return false;

        for (const [id,key] of minimums) {

            const input = $(id);

            if (input.disabled || input.value === "")
                continue;

            const value = fValue(p,key);

            // 결측값을 0으로 처리하지 않음

            if (!hasNumber(value)) return false;

            if (Number(value) < Number(input.value))
                return false;
        }

        return true;
    });

    const sort = $("fSort").value;

    FARMER.results.sort((a,b) => {

        const av = fValue(a,sort);
        const bv = fValue(b,sort);

        return (
            (hasNumber(bv) ? Number(bv) : -Infinity) -
            (hasNumber(av) ? Number(av) : -Infinity)
        ) || String(a.Parcel_Key)
            .localeCompare(String(b.Parcel_Key));
    });

    const area = FARMER.results.reduce(
        (sum,p) => sum +
            (hasNumber(fValue(p,"area"))
                ? Number(fValue(p,"area"))
                : 0),
        0
    );

    const scored = FARMER.results.filter(
        p => hasNumber(fValue(p,"ahp"))
    );

    const mean = scored.length
        ? scored.reduce(
            (sum,p) => sum +
            Number(fValue(p,"ahp")), 0
        ) / scored.length
        : null;

    $("farmerResultKpis").innerHTML = `

        <div class="mini-kpi">
            <span>검색 결과</span>
            <strong>${fNumber(FARMER.results.length,0)}개</strong>
        </div>

        <div class="mini-kpi">
            <span>확인된 필지 면적</span>
            <strong>${fNumber(area/10000,2)} ha</strong>
        </div>

        <div class="mini-kpi">
            <span>평가 가능 필지 평균 AHP</span>
            <strong>${fNumber(mean,2)}</strong>
        </div>

        <div class="mini-kpi">
            <span>비교 목록</span>
            <strong>${FARMER.comparison.size}/3</strong>
        </div>
    `;

    renderFarmerTable(1);
}


// =========================================================
// 06. Result table and pagination
// =========================================================

function renderFarmerTable(page) {

    const perPage = 20;

    const rows = FARMER.results.slice(
        (page-1)*perPage,
        page*perPage
    );

    $("farmerResultTable").innerHTML = `

        <table class="data-table farmer-table">

            <thead>
                <tr>
                    <th>비교</th>
                    <th>행정구역 / 필지 ID</th>
                    <th>면적(㎡)</th>
                    <th>AHP</th>
                    <th>PU</th>
                    <th>검토 유형</th>
                    <th>필지 탐색</th>
                </tr>
            </thead>

            <tbody>

                ${rows.map(p => `

                    <tr>

                        <td>
                            <input type="checkbox"
                                class="compare-checkbox"
                                data-key="${fEscape(p.Parcel_Key)}"
                                ${
                                    FARMER.comparison.has(
                                        String(p.Parcel_Key)
                                    ) ? "checked" : ""
                                }>
                        </td>

                        <td>
                            <strong>
                                ${fEscape(fAddress(p))}
                            </strong>
                            <small>
                                ${fEscape(p.Parcel_Key)}
                            </small>
                        </td>

                        <td>
                            ${fNumber(fValue(p,"area"),0)}
                        </td>

                        <td>
                            ${fNumber(fValue(p,"ahp"),1)}
                        </td>

                        <td>
                            ${fNumber(fValue(p,"pu"),3)}
                        </td>

                        <td>
                            <span class="review-tag">
                                ${fEscape(p.review_final)}
                            </span>
                        </td>

                        <td>
                            <div class="table-actions">

                                <button
                                    class="small-action"
                                    data-action="map"
                                    data-key="${fEscape(p.Parcel_Key)}">
                                    지도
                                </button>

                                <button
                                    class="small-action"
                                    data-action="similar"
                                    data-key="${fEscape(p.Parcel_Key)}">
                                    유사 필지
                                </button>

                                <button
                                    class="small-action"
                                    data-action="report"
                                    data-key="${fEscape(p.Parcel_Key)}">
                                    진단
                                </button>

                            </div>
                        </td>

                    </tr>

                `).join("")}

            </tbody>

        </table>

        ${rows.length ? "" : `
            <div class="feature-empty">
                조건에 맞는 필지가 없습니다.
                검색 조건을 완화해 보세요.
            </div>
        `}
    `;

    document.querySelectorAll(
        ".compare-checkbox"
    ).forEach(input => {

        input.onchange = () => {

            const p = fFind(input.dataset.key);

            if (!p) return;

            if (input.checked) {

                if (FARMER.comparison.size >= 3) {

                    input.checked = false;

                    alert("최대 3개 필지를 비교할 수 있습니다.");

                    return;
                }

                FARMER.comparison.set(
                    String(p.Parcel_Key), p
                );

            } else {

                FARMER.comparison.delete(
                    String(p.Parcel_Key)
                );
            }

            const last = document.querySelector(
                "#farmerResultKpis .mini-kpi:last-child strong"
            );

            if (last) {
                last.textContent =
                    `${FARMER.comparison.size}/3`;
            }
        };
    });

    $("farmerResultTable").querySelectorAll(
        "button[data-action]"
    ).forEach(button => {

        button.onclick = async () => {

            const p = fFind(button.dataset.key);

            if (!p) return;

            if (button.dataset.action === "map")
                await fShowOnMap(p);

            if (button.dataset.action === "similar")
                await renderSimilarParcels(p);

            if (button.dataset.action === "report") {

                FARMER.selected = p;

                navigate("report");
            }
        };
    });

    const pages = Math.max(
        1,
        Math.ceil(FARMER.results.length/perPage)
    );

    $("farmerPagination").innerHTML = `

        <div class="pagination">

            <button id="fPrev"
                class="secondary-button"
                ${page <= 1 ? "disabled" : ""}>
                이전
            </button>

            <span>${page} / ${pages}</span>

            <button id="fNext"
                class="secondary-button"
                ${page >= pages ? "disabled" : ""}>
                다음
            </button>

            <button id="fCompareNow"
                class="primary-button">
                선택 필지 비교
            </button>

        </div>
    `;

    $("fPrev").onclick = () =>
        renderFarmerTable(page-1);

    $("fNext").onclick = () =>
        renderFarmerTable(page+1);

    $("fCompareNow").onclick = () =>
        navigate("compare");
}


// =========================================================
// 07. Similar observed double-crop parcels
// =========================================================

async function renderSimilarParcels(p) {

    const root = $("similarPanel");

    root.hidden = false;

    root.textContent = "유사 참조 필지를 분석하는 중입니다.";

    root.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    const request = ++FARMER.pageRequest;

    try {

        const result = await fDetails(p);

        if (request !== FARMER.pageRequest ||
            IMO.currentPage !== "recommend") return;

        const target = result.parcel;

        const source = Object.values(
            result.allDetails
        ).filter(q =>
            q["작부유형"] === "이모작 추정"
        );

        // 최종 PU 입력변수 4개를 모두 사용
        // 컬럼 또는 값이 없으면 임의 대체하지 않음

        const variables = [
            "area", "rect", "ndmi", "ndwi"
        ];

        function vector(q) {

            const values = variables.map(
                key => fValue(q,key)
            );

            if (!values.every(hasNumber))
                return null;

            if (Number(values[0]) <= 0)
                return null;

            return [
                Math.log(Number(values[0])),
                Number(values[1]),
                Number(values[2]),
                Number(values[3])
            ];
        }

        const tv = vector(target);

        const refs = source.map(q => ({
            parcel: q,
            vector: vector(q)
        })).filter(q => q.vector);

        if (!tv || refs.length < 2) {

            root.innerHTML = `
                <h3>유사 이모작 참조 필지</h3>
                <p class="feature-note">
                    동일 지역의 완전한 4변수 자료가
                    부족하여 유사 참조 필지를
                    계산하지 않았습니다.
                </p>
            `;

            return;
        }

        // 동일 지역 참조 집단으로 표준화

        const means = variables.map((_,i) =>
            refs.reduce(
                (sum,r) => sum+r.vector[i], 0
            ) / refs.length
        );

        const scales = variables.map((_,i) =>
            Math.sqrt(
                refs.reduce(
                    (sum,r) =>
                        sum +
                        (r.vector[i]-means[i])**2,
                    0
                ) / refs.length
            )
        );

        if (scales.some(v => v <= 1e-12)) {

            root.textContent =
                "일부 참조 변수가 일정하여 " +
                "안정적인 표준화 거리 계산이 어렵습니다.";

            return;
        }

        const ranked = refs.map(r => {

            const distance = Math.sqrt(
                r.vector.reduce(
                    (sum,v,i) =>
                        sum +
                        ((v-tv[i])/scales[i])**2,
                    0
                )
            );

            return {
                ...r,
                distance
            };

        }).sort((a,b) =>
            a.distance-b.distance
        ).slice(0,3);

        root.innerHTML = `

            <div class="feature-panel-title">
                <i data-lucide="network"></i>
                유사 이모작 참조 필지 TOP 3
            </div>

            <p class="feature-note">
                동일 연구지역의 NDVI 기반
                이모작 추정 필지 ${refs.length}개 중
                로그 면적·직사각형도·NDMI 잔차·NDWI 잔차의
                표준화 거리가 가까운 사례입니다.
                실제 재배 성공 사례 또는 성공 확률이 아닙니다.
            </p>

            <div class="similar-grid">

                ${ranked.map((r,i) => `

                    <div class="similar-card">

                        <span class="section-kicker">
                            REFERENCE 0${i+1}
                        </span>

                        <h3>
                            ${fEscape(r.parcel.ID ??
                                r.parcel.Parcel_Key)}
                        </h3>

                        <p>
                            ${fEscape(fAddress(r.parcel))}
                        </p>

                        <div class="similar-distance">
                            거리 ${r.distance.toFixed(3)}
                        </div>

                        <small>
                            표준화 거리 · 작을수록 유사
                        </small>

                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>특성</th>
                                    <th>선택 필지</th>
                                    <th>참조 필지</th>
                                </tr>
                            </thead>
                            <tbody>

                                ${[
                                    ["면적","area"],
                                    ["직사각형도","rect"],
                                    ["NDMI 잔차","ndmi"],
                                    ["NDWI 잔차","ndwi"],
                                    ["배수등급","drainage"]
                                ].map(([label,key])=>`
                                    <tr>
                                        <td>${label}</td>
                                        <td>
                                            ${fEscape(
                                                key==="drainage"
                                                ? fText(fValue(target,key))
                                                : fNumber(fValue(target,key),4)
                                            )}
                                        </td>
                                        <td>
                                            ${fEscape(
                                                key==="drainage"
                                                ? fText(fValue(r.parcel,key))
                                                : fNumber(fValue(r.parcel,key),4)
                                            )}
                                        </td>
                                    </tr>
                                `).join("")}

                            </tbody>
                        </table>

                        <button
                            class="secondary-button"
                            data-ref="${i}">
                            지도에서 참조 필지 보기
                        </button>

                    </div>
                `).join("")}

            </div>
        `;

        root.querySelectorAll(
            "button[data-ref]"
        ).forEach(button => {

            button.onclick = () =>
                fShowOnMap(
                    ranked[Number(button.dataset.ref)]
                        .parcel
                );
        });

        refreshIcons();

    } catch(error) {

        if (request !== FARMER.pageRequest) return;

        root.textContent =
            "유사 참조 자료 조회 오류: " +
            error.message;
    }
}


// =========================================================
// 08. Parcel comparison
// =========================================================

function renderComparisonPage() {

    const root = $("page-content");

    const parcels = [
        ...FARMER.comparison.values()
    ];

    root.innerHTML = `

        ${fHeading(
            "FARMER SOLUTIONS / 02",
            "필지 비교 분석",
            "최대 3개 필지의 농학적 평가와 환경 유사성을 비교합니다."
        )}

        <article class="panel feature-panel">

            <div class="feature-actions">

                <button id="compareAdd"
                    class="primary-button">
                    <i data-lucide="plus"></i>
                    필지 추가
                </button>

                <button id="compareClear"
                    class="secondary-button">
                    비교 목록 초기화
                </button>

                <button id="compareMapAdd"
                    class="secondary-button">
                    지도에서 선택한 필지 추가
                </button>

            </div>

            <p class="feature-note">
                ${parcels.length}/3개 필지 선택
            </p>

            <div class="comparison-cards">

                ${parcels.map(p => `

                    <div class="comparison-card">

                        <span class="section-kicker">
                            SELECTED PARCEL
                        </span>

                        <strong>
                            ${fEscape(p.Parcel_Key)}
                        </strong>

                        <p>
                            ${fEscape(fAddress(p))}
                        </p>

                        <span class="review-tag">
                            ${fEscape(p.review_final)}
                        </span>

                        <button class="small-action"
                            data-remove="${fEscape(p.Parcel_Key)}">
                            제거
                        </button>

                    </div>
                `).join("")}

            </div>

        </article>

        ${parcels.length ? `

            <div class="comparison-layout">

                <article class="panel feature-panel">

                    <div class="feature-panel-title">
                        AHP 세부 평가 비교
                    </div>

                    <div class="radar-chart">
                        <canvas id="parcelRadar"></canvas>
                    </div>

                </article>

                <article class="panel feature-panel">

                    <div class="feature-panel-title">
                        주요 농업환경 비교
                    </div>

                    <div class="table-scroll">

                        <table class="data-table">

                            <thead>
                                <tr>
                                    <th>평가 항목</th>
                                    ${parcels.map((p,i)=>`
                                        <th>필지 ${i+1}</th>
                                    `).join("")}
                                </tr>
                            </thead>

                            <tbody>

                                ${[
                                    ["면적(㎡)","area"],
                                    ["AHP 종합점수","ahp"],
                                    ["PU 환경 유사성","pu"],
                                    ["작기 여유일수","margin"],
                                    ["배수등급","drainage"],
                                    ["밭 적성등급","soil_grade"],
                                    ["직사각형도","rect"],
                                    ["수분 관측연수","years"],
                                    ["월동 저온 지표","winter"]
                                ].map(([label,key])=>`

                                    <tr>

                                        <th>${label}</th>

                                        ${parcels.map(p=>`
                                            <td>
                                                ${fEscape(
                                                    ["drainage","soil_grade"]
                                                        .includes(key)
                                                    ? fText(fValue(p,key))
                                                    : fNumber(fValue(p,key),3)
                                                )}
                                            </td>
                                        `).join("")}

                                    </tr>

                                `).join("")}

                            </tbody>

                        </table>

                    </div>

                </article>

            </div>

            <article id="compareMatrix"></article>
<article class="panel feature-panel"
                id="compareDiagnosis">
                제한요인 비교자료를 불러오는 중입니다.
            </article>

        ` : `

            <div class="panel feature-empty">
                맞춤 필지 추천 또는 지도에서
                비교할 필지를 추가해 주세요.
            </div>
        `}
    `;

    $("compareAdd").onclick = () =>
        navigate("recommend");

    $("compareClear").onclick = () => {

        FARMER.comparison.clear();

        renderComparisonPage();
    };

    $("compareMapAdd").onclick = () => {

        const p = IMO.selectedParcel;

        if (!p) {

            alert("지도에서 필지를 먼저 선택하세요.");

            return;
        }

        if (
            FARMER.comparison.size >= 3 &&
            !FARMER.comparison.has(String(p.Parcel_Key))
        ) {

            alert("최대 3개 필지까지 비교 가능합니다.");

            return;
        }

        FARMER.comparison.set(
            String(p.Parcel_Key),p
        );

        renderComparisonPage();
    };

    root.querySelectorAll(
        "button[data-remove]"
    ).forEach(button => {

        button.onclick = () => {

            FARMER.comparison.delete(
                button.dataset.remove
            );

            renderComparisonPage();
        };
    });

    if (FARMER.compareChart) {

        FARMER.compareChart.destroy();
        FARMER.compareChart = null;
    }

    if (parcels.length && window.Chart) {

        const colors = [
            "#169A76",
            "#C59E50",
            "#6486B4"
        ];

        FARMER.compareChart = new Chart(
            $("parcelRadar"),
            {
                type: "radar",

                data: {

                    labels: F_WEIGHTS.map(
                        item => item[0]
                    ),

                    datasets: parcels.map((p,i) => ({
                        label: `필지 ${i+1}`,

                        data: F_WEIGHTS.map(
                            ([label,key]) => {

                                const v = fValue(p,key);

                                return hasNumber(v)
                                    ? Number(v)*100
                                    : null;
                            }
                        ),

                        backgroundColor:
                            colors[i]+"24",

                        borderColor: colors[i],

                        pointBackgroundColor:
                            colors[i],

                        borderWidth: 2,

                        spanGaps: false
                    }))
                },

                options: {

                    maintainAspectRatio: false,

                    scales: {

                        r: {

                            min: 0,
                            max: 100,

                            ticks: {
                                stepSize: 25
                            }
                        }
                    },

                    plugins: {

                        legend: {
                            position: "bottom"
                        }
                    }
                }
            }
        );
    }

    if (parcels.length) {

        loadComparisonDiagnosis(parcels);
        renderCompareMatrix();
    }

    refreshIcons();
}


async function loadComparisonDiagnosis(parcels) {

    const request = ++FARMER.pageRequest;

    try {

        const results = await Promise.all(
            parcels.map(fDetails)
        );

        if (
            request !== FARMER.pageRequest ||
            IMO.currentPage !== "compare"
        ) return;

        $("compareDiagnosis").innerHTML = `

            <div class="feature-panel-title">
                주요 제한요인 및 대응방안 비교
            </div>

            <div class="comparison-cards">

                ${results.map((r,i)=>`

                    <div class="comparison-card">

                        <h3>필지 ${i+1}</h3>

                        <p class="feature-note">
                            ${fEscape(
                                getDecisionReason(r.parcel)
                            )}
                        </p>

                        <strong>등록된 농학적 진단</strong>

                        <ul>

                            ${r.records.filter(
                                item => item.type !== "자료 확인"
                            ).map(item=>`

                                <li>

                                    <strong>
                                        ${fEscape(item.category ??
                                            item.field)}
                                    </strong>

                                    <div>
                                        ${fEscape(item.criterion)}
                                    </div>

                                    <small>
                                        ${fEscape(item.action)}
                                    </small>

                                </li>

                            `).join("") ||
                            "<li>등록된 제한요인 없음</li>"}

                        </ul>

                        <button class="secondary-button"
                            data-report="${i}">
                            상세 보고서
                        </button>

                    </div>
                `).join("")}

            </div>
        `;

        $("compareDiagnosis").querySelectorAll(
            "button[data-report]"
        ).forEach(button => {

            button.onclick = () => {

                FARMER.selected =
                    results[Number(button.dataset.report)]
                        .parcel;

                navigate("report");
            };
        });

    } catch(error) {

        if (request !== FARMER.pageRequest) return;

        if ($("compareDiagnosis")) {

            $("compareDiagnosis").textContent =
                "비교 진단 조회 오류: " + error.message;
        }
    }
}


// =========================================================
// 09. Detailed parcel report
// =========================================================

async function renderReportPage() {

    const root = $("page-content");

    const selected =
        FARMER.selected || IMO.selectedParcel;

    const request = ++FARMER.pageRequest;

    root.innerHTML = fHeading(
        "FARMER SOLUTIONS / 03",
        "필지 상세 진단 보고서",
        "농학적 평가, 환경 유사성 및 현장 확인사항을 하나의 보고서로 제공합니다."
    );

    if (!selected) {

        root.innerHTML += `

            <article class="panel feature-empty">

                지도 또는 맞춤 추천 페이지에서
                필지를 먼저 선택해 주세요.

                <div class="feature-actions">
                    <button id="reportFind"
                        class="primary-button">
                        필지 검색
                    </button>
                </div>

            </article>
        `;

        $("reportFind").onclick = () =>
            navigate("recommend");

        return;
    }

    const loading = document.createElement("div");

    loading.className = "notice";
    loading.textContent = "보고서를 불러오는 중입니다.";

    root.appendChild(loading);

    try {

        const result = await fDetails(selected);

        if (request !== FARMER.pageRequest ||
            IMO.currentPage !== "report") return;

        const p = result.parcel;

        const soil = [
            ["pH", "pH", ""],
            ["OM", "유기물", "g/kg"],
            ["P2O5", "유효인산", "mg/kg"],
            ["K", "교환성 칼륨", "cmol(+)/kg"],
            ["Ca", "교환성 칼슘", "cmol(+)/kg"],
            ["Mg", "교환성 마그네슘", "cmol(+)/kg"],
            ["EC", "전기전도도", "dS/m"]
        ];

        loading.remove();

        root.innerHTML += `

            <div class="feature-actions report-tools">

                <button id="reportPrint"
                    class="primary-button">
                    <i data-lucide="printer"></i>
                    보고서 인쇄 / PDF 저장
                </button>

                <button id="reportCSV"
                    class="secondary-button">
                    진단 CSV
                </button>

                <button id="reportMap"
                    class="secondary-button">
                    지도에서 보기
                </button>

            </div>

            <article class="panel imo-report"
                id="printableReport">

                <div class="report-brand">
                    <strong>IMO.</strong>
                    <span>
                        AGRICULTURAL SPATIAL INTELLIGENCE
                    </span>
                </div>

                <h2>벼·보리 이모작 전환 필지 진단서</h2>

                <p>${fEscape(fAddress(p))}</p>
                <p>필지 ID: ${fEscape(p.Parcel_Key)}</p>

                <div class="report-summary">

                    <span>최종 검토 유형</span>

                    <h3>${fEscape(p.review_final)}</h3>

                    <p>
                        ${fEscape(getDecisionReason(p))}
                    </p>

                </div>

                <div class="farmer-result-kpis">

                    <div class="mini-kpi">
                        <span>AHP 종합점수</span>
                        <strong>
                            ${fNumber(fValue(p,"ahp"),2)}
                        </strong>
                    </div>

                    <div class="mini-kpi">
                        <span>PU 환경 유사성</span>
                        <strong>
                            ${fNumber(fValue(p,"pu"),3)}
                        </strong>
                    </div>

                    <div class="mini-kpi">
                        <span>필지 면적 (㎡)</span>
                        <strong>
                            ${fNumber(fValue(p,"area"),0)}
                        </strong>
                    </div>

                    <div class="mini-kpi">
                        <span>작기 여유일수</span>
                        <strong>
                            ${fNumber(fValue(p,"margin"),1)}
                        </strong>
                    </div>

                </div>

                <h3>01. 농학적 적합성 평가</h3>

                <div class="table-scroll">

                    <table class="data-table">

                        <thead>
                            <tr>
                                <th>항목</th>
                                <th>세부점수</th>
                                <th>가중치</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${F_WEIGHTS.map(
                                ([label,key,weight])=>`

                                    <tr>

                                        <td>${label}</td>

                                        <td>
                                            ${fNumber(
                                                fValue(p,key),3
                                            )}
                                        </td>

                                        <td>${weight}%</td>

                                    </tr>
                                `
                            ).join("")}

                        </tbody>

                    </table>

                </div>

                <h3>02. 토양화학성 및 공간보간 자료</h3>

                <div class="table-scroll">

                    <table class="data-table">

                        <thead>
                            <tr>
                                <th>항목</th>
                                <th>추정값</th>
                                <th>보간방법</th>
                                <th>검정지점 거리(m)</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${soil.map(([key,label,unit])=>`

                                <tr>

                                    <td>${label}</td>

                                    <td>
                                        ${fNumber(
                                            p[key+"_updated"],3
                                        )} ${unit}
                                    </td>

                                    <td>
                                        ${fEscape(fText(
                                            p[key+"_method"]
                                        ))}
                                    </td>

                                    <td>
                                        ${fNumber(
                                            p[key+"_nearest_m"],0
                                        )}
                                    </td>

                                </tr>
                            `).join("")}

                        </tbody>
                    </table>
                </div>

                <p class="feature-note">
                    토양화학성은 공간보간 추정값이며
                    현장 실측값과 다를 수 있습니다.
                </p>

                <h3>03. 제한요인 및 대응방안</h3>

                <div class="report-diagnosis">

                    ${result.records.filter(
                        r => r.type !== "자료 확인"
                    ).map(r=>`

                        <div class="report-diagnosis-item">

                            <span class="review-tag">
                                ${fEscape(r.type)}
                            </span>

                            <strong>
                                ${fEscape(r.category ??
                                    r.field)}
                            </strong>

                            <p>
                                ${fEscape(r.criterion)}
                            </p>

                            <p>
                                <b>대응 및 확인:</b>
                                ${fEscape(r.action)}
                            </p>

                        </div>

                    `).join("") ||
                    "<p>등록된 농학적 제한요인 없음</p>"}

                </div>

                <h3>04. 자료 신뢰도 및 확인사항</h3>

                <ul>

                    ${result.records.filter(
                        r => r.type === "자료 확인"
                    ).map(r=>`

                        <li>

                            ${fEscape(r.category ??
                                r.field)}:
                            ${fEscape(r.criterion)}
                            —
                            ${fEscape(r.action)}

                        </li>

                    `).join("") ||
                    "<li>별도 자료 확인 진단 없음</li>"}

                    <li>
                        NDVI 작부유형은 위성영상 기반
                        추정 결과입니다.
                    </li>

                    <li>
                        PU 점수는 재배 성공 확률이 아닙니다.
                    </li>

                    <li>
                        봄철 작기와 실제 배수관리 상태는
                        현장에서 확인해야 합니다.
                    </li>

                </ul>

                <h3>05. 연구 결과 활용 안내</h3>

                <p>
                    본 보고서는 사전 분석된 농업환경
                    데이터 기반의 연구용 진단 결과이며,
                    재배 성공과 수익성을 보장하지 않습니다.
                    실제 재배 결정 전 현장 및 전문가
                    검토가 필요합니다.
                </p>

                <div class="report-footer">

                    경북대학교 농업정보 및 인공지능
                    · 5조 이모와 조카들

                    <br>

                    IMO Research Edition 2026
                    · 운영 데이터 STEP 8-15

                </div>

            </article>
        `;

        $("reportPrint").onclick = () => {

            document.body.classList.add(
                "report-print-mode"
            );

            window.print();
        };

        $("reportCSV").onclick = () =>
            fDownloadCSV(
                result.records,
                `IMO_${p.Parcel_Key}_진단.csv`
            );

        $("reportMap").onclick = () =>
            fShowOnMap(p);

        refreshIcons();

    } catch(error) {

        if (request !== FARMER.pageRequest) return;

        loading.textContent =
            "보고서 조회 오류: "+error.message;
    }
}

window.addEventListener("afterprint", () => {

    document.body.classList.remove(
        "report-print-mode"
    );
});


// =========================================================
// 10. Navigation integration
// =========================================================

const previousFarmerNavigate = navigate;

navigate = function(page) {

    FARMER.pageRequest++;

    previousFarmerNavigate(page);

    if (
        page === "dashboard" ||
        page === "map"
    ) {

        if (GIS.map) {

            setTimeout(
                () => GIS.map.invalidateSize(),
                100
            );
        }

        return;
    }

    if (!FARMER.ready) return;

    if (page === "recommend")
        renderRecommendationPage();

    if (page === "compare")
        renderComparisonPage();

    if (page === "report")
        renderReportPage();
};


// =========================================================
// 11. Map diagnosis panel integration
// =========================================================

function initializeFarmerButtons() {

    for (const id of [
        "parcelReport",
        "exportReport"
    ]) {

        $(id).onclick = () => {

            if (!IMO.selectedParcel) return;

            FARMER.selected = IMO.selectedParcel;

            if (document.querySelector(".gis-fullscreen")) {
                toggleMapFullscreen();
            }

            navigate("report");
        };
    }
}

document.addEventListener(
    "imo:parcelselect",
    event => {

        FARMER.selected = event.detail.parcel;

        $("parcelReport").disabled = false;
        $("exportReport").disabled = false;

        // 진단 스크립트가 비활성화한 버튼을 복원
        // 선택 변경 시에는 다시 비활성화

        const key = String(
            event.detail.parcel.Parcel_Key
        );

        setTimeout(() => {

            if (String(GIS.selectedKey) === key) {

                $("parcelReport").disabled = false;
                $("exportReport").disabled = false;
            }
        }, 0);
    }
);

document.addEventListener(
    "imo:regionchange",
    () => {

        FARMER.selected = null;

        $("parcelReport").disabled = true;
        $("exportReport").disabled = true;
    }
);


// =========================================================
// 12. Initialization
// =========================================================

async function initializeFarmer() {

    [
        FARMER.fields,
        FARMER.data

    ] = await Promise.all([

        loadJSON("data/farmer_fields.json"),
        loadJSON("data/farmer_search.json")
    ]);

    FARMER.ready = true;

    initializeFarmerButtons();

    if ([
        "recommend",
        "compare",
        "report"
    ].includes(IMO.currentPage)) {

        navigate(IMO.currentPage);
    }

    console.log(
        "IMO FARMER SOLUTIONS ready",
        FARMER.data.length
    );
}

document.addEventListener(
    "DOMContentLoaded",
    () => initializeFarmer().catch(error => {

        console.error(error);

        showNotice(
            "농업인 지원 기능 연결 오류: " +
            error.message,
            true
        );
    })
);
