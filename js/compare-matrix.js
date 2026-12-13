
"use strict";

// IMO 2.0 - 실시간 필지 교차평가 매트릭스
const CMP_MATRIX = {
    ahp: 70,
    pu: 20,
    preset: "original"
};

const CMP_PRESETS = {
    original: [41, 32.5, 11, 8, 7.5],
    equal: [20, 20, 20, 20, 20],
    crop: [60, 20, 10, 5, 5],
    drain: [25, 50, 10, 8, 7],
    soil: [30, 25, 30, 8, 7]
};

const CMP_COLORS = ["#32C88A", "#E4B45B", "#81A9E8"];

function cmpNumber(v) {
    if (v === null || v === undefined ||
        String(v).trim() === "") return null;

    const n = Number(v);
    return Number.isFinite(n) ? n : null;
}

function cmpRank(p) {
    const n = cmpNumber(p.flex3_core10_pct);
    return n !== null && n >= 0 && n <= 1
        ? n * 100 : null;
}

// 기존 점수 산식 및 상한 유지
function cmpWeightedScore(p, weights) {
    const values = [
        p.지역작기점수,
        p.D0,
        p.S_final_updated,
        p.정형새,
        p.활력새
    ].map(cmpNumber);

    if (values.some(v => v === null || v < 0 || v > 1))
        return null;

    let score = values.reduce(
        (sum, value, i) => sum + value * weights[i], 0
    );

    if (values[1] < 0.65)
        score = Math.min(score, 79.9);

    return score;
}

function cmpScore(p) {
    const original = cmpNumber(fValue(p, "ahp"));

    if (original === null) return null;

    if (CMP_MATRIX.preset === "original")
        return original;

    // 기존 산식을 재현할 수 있는 필지만 가중치 변경
    const check = cmpWeightedScore(p, CMP_PRESETS.original);

    if (check === null || Math.abs(check - original) > 0.11)
        return null;

    return cmpWeightedScore(
        p, CMP_PRESETS[CMP_MATRIX.preset]
    );
}

function cmpClass(a, rank) {
    if (a === null || rank === null)
        return "평가 제외·자료 부족";

    if (a >= CMP_MATRIX.ahp && rank <= CMP_MATRIX.pu)
        return "전환 검토 후보";

    if (a < CMP_MATRIX.ahp && rank <= CMP_MATRIX.pu)
        return "농학 제한요인 확인";

    if (a >= CMP_MATRIX.ahp)
        return "잠재 전환 후보";

    return "낮은 우선순위";
}

function renderCompareMatrix() {
    const host = document.getElementById("compareMatrix");

    if (!host) return;

    host.innerHTML = `
        <div class="cmp-heading">
            <small>INTEGRATED DECISION FRAMEWORK</small>
            <h2>AHP · PU 실시간 교차평가</h2>
            <p>선택 필지의 농학적 적합성과 관측 환경
            유사성을 비교합니다.</p>
        </div>

        <div class="cmp-controls">
            <label>
                AHP 최소 기준
                <strong id="cmpAhpText"></strong>
                <input id="cmpAhp" type="range"
                    min="50" max="95" step="1"
                    value="${CMP_MATRIX.ahp}">
            </label>

            <label>
                PU 지역 내 상위 기준
                <strong id="cmpPuText"></strong>
                <input id="cmpPu" type="range"
                    min="5" max="50" step="1"
                    value="${CMP_MATRIX.pu}">
            </label>

            <label>
                AHP 가중치 시나리오
                <select id="cmpPreset">
                    <option value="original">기존 연구 가중치</option>
                    <option value="equal">균등 가중치</option>
                    <option value="crop">작기 확보 중시</option>
                    <option value="drain">배수환경 중시</option>
                    <option value="soil">토양환경 중시</option>
                </select>
            </label>
        </div>

        <div class="cmp-actions">
            <span id="cmpWeights"></span>
            <button id="cmpReset" class="secondary-button">
                연구 기준 초기화
            </button>
        </div>

        <div id="cmpPlot"></div>
        <div id="cmpResults"></div>

        <p class="cmp-note">
            PU는 지역 내 상대순위이며 재배 성공 확률이 아닙니다.
            가중치 및 기준 변경은 탐색용 시뮬레이션이며
            기존 공식 연구 결과를 변경하지 않습니다.
            단작 추정 필지 중 두 평가가 가능한 필지만 비교합니다.
        </p>
    `;

    const ahpInput = document.getElementById("cmpAhp");
    const puInput = document.getElementById("cmpPu");
    const preset = document.getElementById("cmpPreset");

    preset.value = CMP_MATRIX.preset;

    ahpInput.oninput = () => {
        CMP_MATRIX.ahp = Number(ahpInput.value);
        updateCompareMatrix();
    };

    puInput.oninput = () => {
        CMP_MATRIX.pu = Number(puInput.value);
        updateCompareMatrix();
    };

    preset.onchange = () => {
        CMP_MATRIX.preset = preset.value;
        updateCompareMatrix();
    };

    document.getElementById("cmpReset").onclick = () => {
        CMP_MATRIX.ahp = 70;
        CMP_MATRIX.pu = 20;
        CMP_MATRIX.preset = "original";
        renderCompareMatrix();
    };

    updateCompareMatrix();
}

function updateCompareMatrix() {

    const parcels = [...FARMER.comparison.values()];

    const rows = parcels.map((p, i) => {
        const single = String(p.작부유형 || "").trim()
            === "단작 추정";

        return {
            key: String(p.Parcel_Key),
            index: i + 1,
            original: cmpNumber(fValue(p, "ahp")),
            score: cmpScore(p),
            rank: cmpRank(p),
            color: CMP_COLORS[i],
            review: p.review_final,
            single: single
        };
    });

    const a = CMP_MATRIX.ahp;
    const u = CMP_MATRIX.pu;

    document.getElementById("cmpAhpText").textContent = a + "점";
    document.getElementById("cmpPuText").textContent = u + "%";

    const w = CMP_PRESETS[CMP_MATRIX.preset];

    document.getElementById("cmpWeights").textContent =
        `작기 ${w[0]}% · 배수 ${w[1]}% · 토양 ${w[2]}% · ` +
        `정형 ${w[3]}% · 활력 ${w[4]}%`;

    // 축: AHP 0~100 / PU 지역 내 상위 순위 0~100
    const L = 80, T = 30, W = 700, H = 350;
    const X = v => L + W * v / 100;
    const Y = v => T + H * v / 100;

    const bx = X(a);
    const by = Y(u);

    const rect = (x,y,width,height,color) =>
        `<rect x="${x}" y="${y}" width="${width}"
        height="${height}" fill="${color}"
        fill-opacity="0.13"/>`;

    const label = (x,y,t) =>
        `<text x="${x}" y="${y}" text-anchor="middle"
            font-size="13" fill="#D5E5DC">${t}</text>`;

    let svg = `
        <svg viewBox="0 0 850 445"
            role="img"
            aria-label="선택 필지 AHP PU 교차평가 산점도">

        ${rect(L,T,bx-L,by-T,"#E4B45B")}
        ${rect(bx,T,L+W-bx,by-T,"#32C88A")}
        ${rect(L,by,bx-L,T+H-by,"#84968A")}
        ${rect(bx,by,L+W-bx,T+H-by,"#81A9E8")}
    `;

    for (let v = 0; v <= 100; v += 20) {
        svg += `
            <line x1="${X(v)}" y1="${T}"
                x2="${X(v)}" y2="${T+H}"
                stroke="#FFFFFF" opacity=".08"/>
            <line x1="${L}" y1="${Y(v)}"
                x2="${L+W}" y2="${Y(v)}"
                stroke="#FFFFFF" opacity=".08"/>

            ${label(X(v), T+H+20, v)}
            ${label(L-25, Y(v)+5, v+"%")}
        `;
    }

    svg += `
        <rect x="${L}" y="${T}" width="${W}"
            height="${H}" fill="none" stroke="#75988A"/>

        <line x1="${bx}" y1="${T}" x2="${bx}" y2="${T+H}"
            stroke="#E7F4EC" stroke-dasharray="6 5"/>

        <line x1="${L}" y1="${by}" x2="${L+W}" y2="${by}"
            stroke="#E7F4EC" stroke-dasharray="6 5"/>

        ${label((L+bx)/2, T+17, "농학 제한 확인")}
        ${label((bx+L+W)/2, T+17, "전환 검토 후보")}

        ${label((L+bx)/2, T+H-15, "낮은 우선순위")}
        ${label((bx+L+W)/2, T+H-15, "잠재 전환 후보")}

        ${label(L+W/2, 430, "AHP 농학적 적합성 점수 →")}

        <text transform="translate(18,205) rotate(-90)"
            text-anchor="middle" fill="#D5E5DC"
            font-size="13">PU 지역 내 상위 순위</text>
    `;

    rows.forEach(r => {

        if (r.score === null || r.rank === null) return;
        if (r.score < 0 || r.score > 100) return;

        const x = X(r.score);
        const y = Y(r.rank);

        svg += `
            <circle cx="${x}" cy="${y}" r="10"
                fill="${r.color}" stroke="#FFFFFF"
                stroke-width="2">

                <title>${fEscape(r.key)}
                AHP ${r.score.toFixed(1)}점 /
                PU 상위 ${r.rank.toFixed(1)}%</title>
            </circle>

            <text x="${x}" y="${y+4}"
                text-anchor="middle" font-weight="bold"
                font-size="11" fill="#102A20">
                ${r.index}
            </text>
        `;
    });

    svg += "</svg>";

    document.getElementById("cmpPlot").innerHTML = svg;

    const fmt = v => v === null ? "미평가" : v.toFixed(1);

    const candidateCount = rows.filter(r =>
        r.score !== null && r.rank !== null &&
        r.single && r.score >= a && r.rank <= u
    ).length;

    document.getElementById("cmpResults").innerHTML = `
        <div class="cmp-summary">
            선택 ${rows.length}필지 중
            <strong>${candidateCount}필지</strong>
            교차평가 기준 충족
        </div>

        <div class="table-scroll">
        <table class="data-table">
            <thead>
                <tr>
                    <th>비교 필지</th>
                    <th>기존 AHP</th>
                    <th>현재 AHP</th>
                    <th>PU 상대순위</th>
                    <th>현재 교차평가</th>
                    <th>기존 세부 진단</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map(r => `
                    <tr>
                        <td>
                            <span class="cmp-dot"
                                style="background:${r.color}">
                            </span>
                            필지 ${r.index}<br>
                            <small>${fEscape(r.key)}</small>
                        </td>

                        <td>${fmt(r.original)}</td>
                        <td>${fmt(r.score)}</td>

                        <td>${r.rank === null
                            ? "미평가"
                            : "상위 "+fmt(r.rank)+"%"}</td>

                        <td>${r.single ? cmpClass(r.score,r.rank) : "전환 평가 대상 아님"}</td>
                        <td>${fEscape(r.review || "-")}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
        </div>

        ${rows.some(r => r.single && r.score === null &&
            r.original !== null) ? `
            <p class="cmp-note">
                일부 필지는 기존 산식을 재현할 수 없어
                변경 가중치 점수를 표시하지 않습니다.
            </p>` : ""}
    `;
}
