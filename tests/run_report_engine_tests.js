const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

const {
  generateFullReport,
  CASE_ORDER,
  CASE_RULE_ENGINE,
  makeDefaultRateVersion
} = require('../server');

const FIXTURE_DIR = path.join(__dirname, 'fixtures');
const SNAPSHOT_DIR = path.join(__dirname, 'snapshots');
const SNAPSHOT_FILE = path.join(SNAPSHOT_DIR, 'master_report_normal.txt');

function loadFixture(name) {
  const filePath = path.join(FIXTURE_DIR, `${name}.json`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function buildFixedRateVersion() {
  const base = makeDefaultRateVersion();
  return {
    ...base,
    id: 'rate-test-fixed',
    name: '테스트 금리',
    effectiveDate: '2026-02-19',
    specialNote: '테스트 특이사항',
    createdAt: '2026-02-19T00:00:00.000Z',
    updatedAt: '2026-02-19T00:00:00.000Z'
  };
}

function assertCaseShape(report) {
  assert.equal(report.cases.length, 8, '8개 케이스가 생성되어야 합니다.');
  assert.deepEqual(
    report.cases.map((item) => item.productId),
    CASE_ORDER,
    '케이스 순서가 CASE_ORDER와 일치해야 합니다.'
  );

  report.cases.forEach((item, idx) => {
    assert.equal(item.caseNo, idx + 1, '케이스 번호가 순차 증가해야 합니다.');
    assert.ok(item.caseTitle && item.caseTitle.includes('[케이스'), 'caseTitle이 필요합니다.');
    assert.ok(CASE_RULE_ENGINE[item.productId], `알 수 없는 productId: ${item.productId}`);
  });
}

function assertTemplate(report) {
  const text = String(report.reportText || '');
  assert.ok(text.startsWith('────────────────────────'), '리포트가 구분선으로 시작해야 합니다.');
  assert.ok(text.includes('🏢 담백스퀘어(주) 대출비서 리포트'), '리포트 헤더가 필요합니다.');
  assert.ok(text.includes('📍 1. 기본 정보 및 지역 분류'), '섹션 1이 필요합니다.');
  assert.ok(text.includes('💳 2. 기대출 및 자산 평가'), '섹션 2가 필요합니다.');
  assert.ok(text.includes('📉 3. 현시점 예상 금리 안내'), '섹션 3이 필요합니다.');
  assert.ok(text.includes('📊 4. 주요 시나리오별 한도 분석'), '섹션 4가 필요합니다.');
  assert.ok(text.includes('[케이스1]'), '케이스1 제목이 필요합니다.');
  assert.ok(text.includes('[케이스8]'), '케이스8 제목이 필요합니다.');
}

function assertHighDebt(report) {
  const blockedCount = report.cases.filter((item) => item.limitWon <= 0).length;
  assert.ok(blockedCount >= 3, '고부채 케이스에서 최소 3개 이상 한도 없음이어야 합니다.');
}

function assertSnapshot(reportText) {
  const actual = `${String(reportText || '').trim()}\n`;
  if (!fs.existsSync(SNAPSHOT_FILE)) {
    throw new Error(`스냅샷 파일이 없습니다: ${SNAPSHOT_FILE}`);
  }
  const expected = fs.readFileSync(SNAPSHOT_FILE, 'utf8');
  assert.equal(actual, expected, '리포트 텍스트 스냅샷이 변경되었습니다.');
}

function run() {
  const rateVersion = buildFixedRateVersion();

  const normalInput = loadFixture('normal_case');
  const normalReport = generateFullReport(normalInput, rateVersion);
  assertCaseShape(normalReport);
  assertTemplate(normalReport);
  assertSnapshot(normalReport.reportText);

  const highDebtInput = loadFixture('high_debt_case');
  const highDebtReport = generateFullReport(highDebtInput, rateVersion);
  assertCaseShape(highDebtReport);
  assertTemplate(highDebtReport);
  assertHighDebt(highDebtReport);

  console.log('OK: report engine tests passed (normal_case, high_debt_case)');
}

run();
