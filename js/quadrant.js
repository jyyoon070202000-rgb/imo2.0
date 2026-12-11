
"use strict";

const previousQuadrantMethod = renderMethodology;

renderMethodology = function(){

    previousQuadrantMethod();

    const matrix = document.querySelector(
        "#page-content .research-matrix"
    );

    if(!matrix) return;

    const count = Number(
        IMO.summary.priority
    ).toLocaleString("ko-KR");

    matrix.outerHTML = `

        <section class="imo-quadrant">

            <div class="quadrant-header">

                <small>
                    INTEGRATED DECISION FRAMEWORK
                </small>

                <h3>농학적 적합성과 환경 유사성</h3>

                <p>
                    두 평가 기준의 교차 충족 여부에 따른
                    의사결정 유형 분류
                </p>

            </div>

            <div class="quadrant-layout">

                <div class="quadrant-y-title">
                    PU 환경 유사성
                </div>

                <div class="quadrant-y-axis">

                    <span class="axis-high">높음 ↑</span>

                    <span class="axis-middle">
                        상위 20%
                    </span>

                    <span class="axis-low">낮음</span>

                </div>

                <div class="quadrant-grid">

                    <!-- 좌측 상단 -->

                    <article class="quadrant-cell q2">

                        <div class="quadrant-meta">
                            <span>QUADRANT 02</span>
                            <i data-lucide="clipboard-check"></i>
                        </div>

                        <small>LOW AHP · HIGH PU</small>

                        <h3>농학 제한요인 확인</h3>

                        <p>
                            환경 유사성은 높으나
                            농학적 평가조건 확인이 필요한 필지
                        </p>

                        <div class="quadrant-action">
                            작기 · 배수 · 토양환경 검토
                        </div>

                    </article>

                    <!-- 우측 상단 -->

                    <article class="quadrant-cell q1">

                        <div class="quadrant-meta">
                            <span>QUADRANT 01</span>
                            <i data-lucide="sprout"></i>
                        </div>

                        <small>HIGH AHP · HIGH PU</small>

                        <h3>최종 전환 검토 후보</h3>

                        <div class="quadrant-count">
                            ${count}<span>필지</span>
                        </div>

                        <div class="quadrant-action">
                            세부 제한요인 및 현장 검토
                        </div>

                    </article>

                    <!-- 좌측 하단 -->

                    <article class="quadrant-cell q3">

                        <div class="quadrant-meta">
                            <span>QUADRANT 03</span>
                            <i data-lucide="search"></i>
                        </div>

                        <small>LOW AHP · LOW PU</small>

                        <h3>낮은 우선순위</h3>

                        <p>
                            현재 두 평가의 우선 검토
                            기준을 모두 충족하지 않은 필지
                        </p>

                        <div class="quadrant-action">
                            추가 자료 확보 및 재평가
                        </div>

                    </article>

                    <!-- 우측 하단 -->

                    <article class="quadrant-cell q4">

                        <div class="quadrant-meta">
                            <span>QUADRANT 04</span>
                            <i data-lucide="leaf"></i>
                        </div>

                        <small>HIGH AHP · LOW PU</small>

                        <h3>잠재 전환 후보</h3>

                        <p>
                            농학적 기준은 충족하나
                            환경 유사성의 추가 검토가 필요한 필지
                        </p>

                        <div class="quadrant-action">
                            환경 특성 및 유사 사례 확인
                        </div>

                    </article>

                </div>

                <div class="quadrant-x-axis">

                    <span>낮음</span>
                    <strong>70점</strong>
                    <span>높음 →</span>

                </div>

                <div class="quadrant-x-title">
                    AHP 농학적 적합성
                </div>

            </div>

            <div class="quadrant-footer">

                <div>
                    <span>농학적 평가 기준</span>
                    <strong>AHP ≥ 70점</strong>
                </div>

                <div>
                    <span>환경 유사성 기준</span>
                    <strong>지역 내 PU 상위 20%</strong>
                </div>

                <div>
                    <span>평가 방식</span>
                    <strong>독립적 교차평가</strong>
                </div>

            </div>

            <p class="quadrant-note">
                본 매트릭스는 두 평가가 모두 가능한
                단작 추정 필지의 의사결정 구조를 나타냅니다.
                실제 필지별 산점도가 아닌 개념도입니다.
                평가 제외 및 자료 부족 필지는 별도로 관리합니다.
                PU 점수는 재배 성공 확률이 아닙니다.
            </p>

        </section>
    `;

    refreshIcons();
};
