const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_ROOT = path.resolve(process.env.DATA_ROOT || path.join(__dirname, 'data'));
const DATA_DIR = DATA_ROOT;
const DATA_FILE = path.join(DATA_DIR, 'consultations.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';
const PYTHON_PARSER = path.join(__dirname, 'python', 'parse_registry_pdf.py');

const loanProducts = [
  {
    id: 'first-home',
    group: 'purchase',
    name: '생애최초 주택 구입',
    ltvMin: 0.7,
    ltvMax: 0.8,
    dtiMax: 0.5,
    maxYears: 40,
    rateBase: 0.039,
    condition: '무주택자'
  },
  {
    id: 'non-first-home',
    group: 'purchase',
    name: '비생애최초 (무주택)',
    ltvMin: 0.4,
    ltvMax: 0.7,
    dtiMax: 0.45,
    maxYears: 35,
    rateBase: 0.043,
    condition: '무주택 1주택 매수자'
  },
  {
    id: 'transfer-bridge',
    group: 'purchase',
    name: '갈아타기 (1->1주택)',
    ltvMin: 0.4,
    ltvMax: 0.7,
    dtiMax: 0.45,
    maxYears: 30,
    rateBase: 0.045,
    condition: '기존 주택 처분 조건'
  },
  {
    id: 'multi-home-purchase',
    group: 'purchase',
    name: '다주택 매수자',
    ltvMin: 0,
    ltvMax: 0.6,
    dtiMax: 0.4,
    maxYears: 30,
    rateBase: 0.049,
    condition: '2주택 이상'
  },
  {
    id: 'living-fund-one-home',
    group: 'secured',
    name: '생활안정자금 (1주택자)',
    ltvMin: 0.4,
    ltvMax: 0.7,
    dtiMax: 0.5,
    maxYears: 20,
    rateBase: 0.047,
    condition: '1주택 보유',
    maxLoanAmount: 100000000
  },
  {
    id: 'living-fund-multi-home',
    group: 'secured',
    name: '생활안정자금 (다주택자)',
    ltvMin: 0,
    ltvMax: 0.6,
    dtiMax: 0.45,
    maxYears: 20,
    rateBase: 0.051,
    condition: '다주택 보유'
  },
  {
    id: 'business-max',
    group: 'secured',
    name: '최대한도 대출 (사업자대출 활용)',
    ltvMin: 0.8,
    ltvMax: 0.9,
    dtiMax: 0.65,
    maxYears: 25,
    rateBase: 0.056,
    condition: '사업자 등록 기준'
  },
  {
    id: 'jeonse-transfer',
    group: 'secured',
    name: '전세퇴거자금대출',
    ltvMin: 0,
    ltvMax: 0.55,
    dtiMax: 0.5,
    maxYears: 25,
    rateBase: 0.05,
    condition: '25년 6월 27일 이전 전세계약 조건부'
  }
];

const CASE_ORDER = [
  'first-home',
  'non-first-home',
  'transfer-bridge',
  'multi-home-purchase',
  'living-fund-one-home',
  'living-fund-multi-home',
  'business-max',
  'jeonse-transfer'
];

const CASE_RULE_ENGINE = {
  'first-home': {
    title: '[케이스1] 생애최초 매매',
    mode: 'tiered-purchase',
    regionRules: {
      A: { ltv: 0.7, tierCap: true, fixedCapWon: null, blocked: false },
      B: { ltv: 0.7, tierCap: true, fixedCapWon: null, blocked: false },
      C: { ltv: 0.8, tierCap: false, fixedCapWon: 600000000, blocked: false }
    }
  },
  'non-first-home': {
    title: '[케이스2] 비생애최초 매매 0->1',
    mode: 'tiered-purchase',
    regionRules: {
      A: { ltv: 0.4, tierCap: true, fixedCapWon: null, blocked: false },
      B: { ltv: 0.7, tierCap: true, fixedCapWon: null, blocked: false },
      C: { ltv: 0.7, tierCap: false, fixedCapWon: null, blocked: false }
    }
  },
  'transfer-bridge': {
    title: '[케이스3] 1->1 갈아타기',
    mode: 'tiered-purchase',
    regionRules: {
      A: { ltv: 0.4, tierCap: true, fixedCapWon: null, blocked: false },
      B: { ltv: 0.7, tierCap: true, fixedCapWon: null, blocked: false },
      C: { ltv: 0.7, tierCap: false, fixedCapWon: null, blocked: false }
    }
  },
  'multi-home-purchase': {
    title: '[케이스4] 다주택 추가매수',
    mode: 'multi-purchase',
    regionRules: {
      A: { ltv: 0, tierCap: false, fixedCapWon: null, blocked: true },
      B: { ltv: 0, tierCap: false, fixedCapWon: null, blocked: true },
      C: { ltv: 0.6, tierCap: false, fixedCapWon: null, blocked: false }
    }
  },
  'living-fund-one-home': {
    title: '[케이스5] 생활안정자금(1주택)',
    mode: 'living-fund',
    regionRules: {
      A: { ltv: 0.4, tierCap: false, fixedCapWon: 100000000, blocked: false },
      B: { ltv: 0.7, tierCap: false, fixedCapWon: 100000000, blocked: false },
      C: { ltv: 0.7, tierCap: false, fixedCapWon: null, blocked: false }
    }
  },
  'living-fund-multi-home': {
    title: '[케이스6] 생활안정자금(다주택)',
    mode: 'living-fund',
    regionRules: {
      A: { ltv: 0, tierCap: false, fixedCapWon: null, blocked: true },
      B: { ltv: 0, tierCap: false, fixedCapWon: null, blocked: true },
      C: { ltv: 0.6, tierCap: false, fixedCapWon: null, blocked: false }
    }
  },
  'business-max': {
    title: '[케이스7] 사업자/후순위 활용',
    mode: 'business'
  },
  'jeonse-transfer': {
    title: '[케이스8] 전세퇴거자금(종전규정)',
    mode: 'jeonse'
  }
};

const REGION_LABELS = {
  A: '[A] 투기과열지구',
  B: '[B] 수도권 비규제',
  C: '[C] 수도권 외 비규제'
};
const INQUIRY_LOAN_TYPE_LABELS = {
  'purchase:first-home': '생애최초 주택 구입',
  'purchase:non-first-home': '비생애최초 (무주택 0->1주택)',
  'purchase:transfer-bridge': '갈아타기 (1->1주택)',
  'purchase:multi-home-purchase': '다주택 매수자',
  'secured-living-one': '생활안정자금 (1주택자)',
  'secured-living-multi': '생활안정자금 (다주택자)',
  'secured-jeonse-one': '전세퇴거자금대출 (1주택자)',
  'secured-jeonse-multi': '전세퇴거자금대출 (다주택자)',
  'secured-jeonse-business': '전세퇴거자금대출 (사업자대출 활용)',
  'secured-business-sub': '후순위 추가대출 (사업자대출)',
  'secured-business-refi': '선순위로 통대환 최대한도 (사업자대출)',
  'first-home': '생애최초 주택 구입',
  'non-first-home': '비생애최초 (무주택 0->1주택)',
  'transfer-bridge': '갈아타기 (1->1주택)',
  'multi-home-purchase': '다주택 매수자',
  'living-fund-one-home': '생활안정자금 (1주택자)',
  'living-fund-multi-home': '생활안정자금 (다주택자)',
  'jeonse-transfer': '전세퇴거자금대출',
  'business-max': '최대한도 대출 (사업자대출 활용)'
};

const TEXT_SEPARATOR = '────────────────────────';

function makeDefaultRateVersion() {
  return {
    id: 'rate-default',
    name: '기본 금리',
    effectiveDate: '2026-01-01',
    specialNote: '',
    specialNote1: '',
    specialNote2: '',
    recommendations: {
      bank1: '',
      bank2: '',
      mutual: '',
      savings: ''
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    rates: {
      bank1: { label: '1금융권', ratePercent: 4.3, dsrPercent: 40 },
      bank2: { label: '2금융권', ratePercent: 4.0, dsrPercent: 50 },
      mutual: { label: '상호금융(사업자)', ratePercent: 4.9 },
      savings: { label: '저축은행', ratePercent: 8.5 },
      capital: { label: '캐피탈', ratePercent: 8.5 }
    }
  };
}

function ensureDbShape(raw) {
  const db = raw && typeof raw === 'object' ? raw : {};
  if (!Array.isArray(db.customers)) db.customers = [];
  if (!Array.isArray(db.consultations)) db.consultations = [];
  if (!Array.isArray(db.inquiries)) db.inquiries = [];
  if (!Array.isArray(db.rateVersions)) db.rateVersions = [];
  if (!Array.isArray(db.uploads)) db.uploads = [];

  if (!db.rateVersions.length) {
    const def = makeDefaultRateVersion();
    db.rateVersions = [def];
    db.activeRateVersionId = def.id;
  }

  if (!db.activeRateVersionId || !db.rateVersions.some((item) => item.id === db.activeRateVersionId)) {
    db.activeRateVersionId = db.rateVersions[0].id;
  }
  return db;
}

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    const initial = ensureDbShape({
      customers: [
        { id: 'c-1001', name: '정우진', region: '서울 마포구', stage: '신규', score: 372 },
        { id: 'c-1002', name: '박민준', region: '성남 분당', stage: '분석중', score: 184 },
        { id: 'c-1003', name: '강우철', region: '서울 강남', stage: '분석중', score: 372 }
      ],
      consultations: []
    });
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return;
  }

  const rawText = fs.readFileSync(DATA_FILE, 'utf8');
  const raw = JSON.parse(rawText);
  const normalized = ensureDbShape(JSON.parse(rawText));
  if (JSON.stringify(raw) !== JSON.stringify(normalized)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(normalized, null, 2), 'utf8');
  }
}

function readJson() {
  ensureDataFile();
  const db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  return ensureDbShape(db);
}

function writeJson(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function sendJson(res, code, data) {
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(data));
}

function sendText(res, code, text) {
  res.writeHead(code, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(text);
}

function sanitizeFileName(name) {
  const raw = String(name || '').trim() || 'registry.pdf';
  const cleaned = raw.replace(/[^\w.\-()\u3131-\u318E\uAC00-\uD7A3]/g, '_');
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

function isSafeStoredFileName(name) {
  return /^[A-Za-z0-9_.-]+$/.test(String(name || ''));
}

function decodeBase64Payload(raw) {
  const text = String(raw || '').trim();
  if (!text) throw new Error('fileDataBase64 is required');
  const base64 = text.startsWith('data:') ? text.split(',')[1] || '' : text;
  if (!base64) throw new Error('invalid fileDataBase64');
  return Buffer.from(base64, 'base64');
}

function saveUploadedPdfFile(payload) {
  const originalFileName = sanitizeFileName(payload?.fileName || 'registry.pdf');
  const binary = decodeBase64Payload(payload?.fileDataBase64);

  if (!binary.length) throw new Error('empty file');
  if (binary.length > 25 * 1024 * 1024) throw new Error('PDF 파일은 최대 25MB까지 가능합니다.');

  const header = binary.slice(0, 5).toString('utf8');
  if (header !== '%PDF-') {
    throw new Error('PDF 파일 형식이 아닙니다.');
  }

  const stamp = Date.now();
  const random = crypto.randomBytes(4).toString('hex');
  const storedFileName = `registry_${stamp}_${random}.pdf`;
  const filePath = path.join(UPLOADS_DIR, storedFileName);
  fs.writeFileSync(filePath, binary);

  return {
    id: `u-${stamp}-${random}`,
    originalFileName,
    storedFileName,
    sizeBytes: binary.length,
    uploadedAt: new Date().toISOString(),
    viewUrl: `/api/uploads/${storedFileName}`,
    downloadUrl: `/api/uploads/${storedFileName}?download=1`
  };
}

function parseBody(req, maxBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk.toString();
      if (body.length > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function runPythonParser(payload) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(PYTHON_PARSER)) {
      reject(new Error('Python parser script not found'));
      return;
    }

    const child = spawn(PYTHON_BIN, [PYTHON_PARSER], {
      cwd: __dirname,
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';

    const killTimer = setTimeout(() => {
      child.kill('SIGKILL');
    }, 20000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => {
      clearTimeout(killTimer);
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(killTimer);
      if (code !== 0) {
        reject(new Error(stderr || `Python parser exited with code ${code}`));
        return;
      }

      try {
        resolve(JSON.parse(stdout || '{}'));
      } catch (err) {
        reject(new Error(`Python parser returned invalid JSON: ${err.message}`));
      }
    });

    child.stdin.write(JSON.stringify(payload || {}));
    child.stdin.end();
  });
}

function monthlyPayment(principal, yearlyRate, years) {
  const n = years * 12;
  const r = yearlyRate / 12;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

function rateAdjustmentByRegion(regionClass) {
  if (regionClass === 'A') return 0.007;
  if (regionClass === 'B') return 0.0025;
  return 0;
}

function getProduct(productId) {
  return loanProducts.find((p) => p.id === productId);
}

function toNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function summarizeDebts(debtRows) {
  const rows = Array.isArray(debtRows) ? debtRows : [];
  return rows.reduce(
    (acc, row) => {
      const bondWon = Math.max(0, Math.floor(toNumber(row?.bond_won)));
      const principalWon = Math.max(0, Math.floor(toNumber(row?.principal_won)));
      return {
        totalBondWon: acc.totalBondWon + bondWon,
        totalPrincipalWon: acc.totalPrincipalWon + principalWon
      };
    },
    { totalBondWon: 0, totalPrincipalWon: 0 }
  );
}

function getTierCapByKb(kbValueWon) {
  if (kbValueWon <= 1500000000) return 600000000;
  if (kbValueWon < 2500000000) return 400000000;
  return 200000000;
}

function classifyLegacyJeonseZone(address) {
  const text = String(address || '').replace(/\s+/g, '');
  if (!text) return 'GENERAL';
  const isSeoul = /(서울특별시|서울시|서울)/.test(text);
  const isCoreDistrict = /(강남구|서초구|송파구|용산구)/.test(text);
  return isSeoul && isCoreDistrict ? 'A4' : 'GENERAL';
}

function getRoomDeductionWon(address, regionClass) {
  const text = String(address || '').replace(/\s+/g, '');
  if (/(서울특별시|서울시|서울)/.test(text)) return 55000000;
  if (/(수원시|인천광역시|인천시|인천|세종특별자치시|세종시|세종|용인시|화성시|김포시)/.test(text)) {
    return 48000000;
  }
  if (/(안산시|광주시|파주시|이천시|평택시)/.test(text)) return 28000000;
  if (/광역시/.test(text) && !/군/.test(text)) return 28000000;
  return 25000000;
}

function computeScenario(product, input, debtSummary) {
  const regionClass = input.regionClass || 'A';
  const kbValueWon = Math.max(0, Math.floor(toNumber(input.kbValue) || toNumber(input.appraisalValue)));
  const address = input.address || '';
  const ownedHomes = toNumber(input.ownedHomes);
  const tierCap = getTierCapByKb(kbValueWon);
  const caseRule = CASE_RULE_ENGINE[product.id] || null;
  const regionRule = caseRule?.regionRules?.[regionClass] || null;

  const result = {
    scenarioLimitWon: 0,
    rawScenarioLimitWon: 0,
    ltvLimitWon: 0,
    scenarioLtv: 0,
    dtiRequired: true,
    interestOnly: false,
    appliedRate: 0.043,
    notes: []
  };

  switch (caseRule?.mode) {
    case 'tiered-purchase': {
      if (regionRule?.blocked) {
        result.scenarioLtv = 0;
        result.ltvLimitWon = 0;
        result.scenarioLimitWon = 0;
        result.notes.push('해당 지역 규정상 대출 불가');
        break;
      }
      result.scenarioLtv = toNumber(regionRule?.ltv);
      const rawLtvLimit = kbValueWon * result.scenarioLtv;
      let scenarioLimitWon = rawLtvLimit;
      if (regionRule?.tierCap) {
        scenarioLimitWon = Math.min(scenarioLimitWon, tierCap);
      }
      if (toNumber(regionRule?.fixedCapWon) > 0) {
        scenarioLimitWon = Math.min(scenarioLimitWon, toNumber(regionRule.fixedCapWon));
      }
      result.ltvLimitWon = rawLtvLimit;
      result.scenarioLimitWon = scenarioLimitWon;
      if (product.id === 'first-home') {
        result.notes.push(
          regionClass === 'C'
            ? '지방(C): LTV 80%, 최대 6억'
            : '수도권(A/B): LTV 70% + 구간상한(6/4/2억)'
        );
      }
      if (product.id === 'transfer-bridge') {
        result.notes.push('1->1 갈아타기: 기존 주담대 DSR 포함, 6개월 내 처분/전입 조건');
      }
      break;
    }
    case 'multi-purchase': {
      if (regionRule?.blocked) {
        result.scenarioLtv = 0;
        result.ltvLimitWon = 0;
        result.scenarioLimitWon = 0;
        result.notes.push('수도권 A/B 다주택 매수: LTV 0%');
        break;
      }
      result.scenarioLtv = toNumber(regionRule?.ltv);
      result.ltvLimitWon = kbValueWon * result.scenarioLtv;
      result.scenarioLimitWon = result.ltvLimitWon;
      break;
    }
    case 'living-fund': {
      if (regionRule?.blocked) {
        result.scenarioLtv = 0;
        result.ltvLimitWon = 0;
        result.scenarioLimitWon = 0;
        result.notes.push('해당 지역 규정상 생활안정자금 불가');
        break;
      }
      result.scenarioLtv = toNumber(regionRule?.ltv);
      result.ltvLimitWon = kbValueWon * result.scenarioLtv;
      result.scenarioLimitWon = result.ltvLimitWon - debtSummary.totalBondWon;
      if (toNumber(regionRule?.fixedCapWon) > 0) {
        result.scenarioLimitWon = Math.min(result.scenarioLimitWon, toNumber(regionRule.fixedCapWon));
      }
      result.notes.push('생활안정자금: (KB*LTV)-총채권최고액');
      break;
    }
    case 'jeonse': {
      const jeonseZone = classifyLegacyJeonseZone(address);
      const oneHomeLtv = jeonseZone === 'A4' ? 0.5 : 0.7;
      const multiHomeLtv = jeonseZone === 'A4' ? 0.4 : 0.6;
      const selectedLtv = ownedHomes >= 2 ? multiHomeLtv : oneHomeLtv;
      result.scenarioLtv = selectedLtv;
      result.ltvLimitWon = kbValueWon * selectedLtv;
      result.scenarioLimitWon = result.ltvLimitWon - debtSummary.totalBondWon;
      result.notes.push(
        `${
          jeonseZone === 'A4'
            ? '[종전 규제지역(강남,서초,송파,용산)]'
            : '[종전 비규제지역(강남,서초,송파,용산 외)]'
        } 기준 전세퇴거자금`,
        '2025-06-27 이전 요건 충족 시 적용'
      );
      result.jeonseZone = jeonseZone;
      break;
    }
    case 'business': {
      const roomDeductionWon = getRoomDeductionWon(address, regionClass);
      const mutualBaseWon = kbValueWon * 0.8 - roomDeductionWon;
      const mutualAvailableWon = mutualBaseWon - debtSummary.totalBondWon;
      const capitalBaseWon = kbValueWon * 0.9;
      const capitalAvailableWon = capitalBaseWon - debtSummary.totalBondWon;

      const chooseMutual = mutualAvailableWon >= capitalAvailableWon;
      result.scenarioLtv = chooseMutual ? 0.8 : 0.9;
      result.ltvLimitWon = chooseMutual ? mutualBaseWon : capitalBaseWon;
      result.scenarioLimitWon = chooseMutual ? mutualAvailableWon : capitalAvailableWon;
      result.dtiRequired = false;
      result.interestOnly = true;
      result.appliedRate = chooseMutual ? 0.049 : 0.085;
      result.notes.push('사업자 후순위: 상호금융(80%-방공제) vs 저축/캐피탈(90%)');
      result.business = {
        roomDeductionWon,
        mutualBaseWon,
        mutualAvailableWon,
        capitalBaseWon,
        capitalAvailableWon,
        mutualRefinanceWon: mutualBaseWon - debtSummary.totalPrincipalWon,
        capitalRefinanceWon: capitalBaseWon - debtSummary.totalPrincipalWon
      };
      break;
    }
    default: {
      result.scenarioLtv = product.ltvMax || 0;
      result.ltvLimitWon = kbValueWon * result.scenarioLtv;
      result.scenarioLimitWon = result.ltvLimitWon;
      result.appliedRate = product.rateBase || 0.043;
      break;
    }
  }

  result.rawScenarioLimitWon = Math.floor(toNumber(result.scenarioLimitWon || 0));
  result.scenarioLimitWon = Math.max(0, result.rawScenarioLimitWon);
  result.ltvLimitWon = Math.max(0, Math.floor(result.ltvLimitWon || 0));
  return result;
}

function getActiveRateVersion(db) {
  const found = db.rateVersions.find((item) => item.id === db.activeRateVersionId);
  return found || db.rateVersions[0] || makeDefaultRateVersion();
}

function toRateDecimal(ratePercent) {
  return toNumber(ratePercent) / 100;
}

function clampYears(value, maxYears) {
  return Math.min(Math.max(toNumber(value) || 30, 10), maxYears || 30);
}

function roundOne(value) {
  return Math.round(toNumber(value) * 10) / 10;
}

function requiredIncomeManwon(limitWon, channelKey) {
  if (!limitWon || limitWon <= 0) return 0;
  const limitManwon = limitWon / 10000;
  const divisor = channelKey === 'bank2' ? 7.2 : 6.2;
  return roundOne(limitManwon / divisor);
}

function buildRetailChannelOffer(baseLimitWon, years, incomeAnnual, existingDebtAnnual, channel, dsrRequired) {
  const ratePercent = toNumber(channel?.ratePercent);
  const dsrPercent = toNumber(channel?.dsrPercent);
  const rateDecimal = toRateDecimal(ratePercent);
  const base = Math.max(0, Math.floor(toNumber(baseLimitWon)));

  let possibleWon = base;
  let dtiLimitWon = Infinity;
  if (dsrRequired) {
    const dsrDecimal = dsrPercent > 0 ? dsrPercent / 100 : 0;
    const monthlyCapacity = ((toNumber(incomeAnnual) * dsrDecimal) - toNumber(existingDebtAnnual)) / 12;
    const unitPayment = monthlyPayment(1, rateDecimal, years);
    dtiLimitWon = monthlyCapacity > 0 ? monthlyCapacity / unitPayment : 0;
    possibleWon = Math.min(base, dtiLimitWon);
  }

  possibleWon = Math.max(0, Math.floor(possibleWon));
  const monthlyPaymentWon =
    possibleWon > 0 ? Math.round(monthlyPayment(possibleWon, rateDecimal, years)) : 0;

  return {
    ratePercent,
    dsrPercent,
    dtiLimitWon: Number.isFinite(dtiLimitWon) ? Math.floor(dtiLimitWon) : null,
    limitWon: possibleWon,
    monthlyPaymentWon,
    requiredIncomeManwon: 0
  };
}

function buildInterestOnlyOffer(baseLimitWon, ratePercent) {
  const limitWon = Math.max(0, Math.floor(toNumber(baseLimitWon)));
  const rateDecimal = toRateDecimal(ratePercent);
  const monthlyInterestWon = limitWon > 0 ? Math.round((limitWon * rateDecimal) / 12) : 0;
  return {
    ratePercent: toNumber(ratePercent),
    limitWon,
    monthlyPaymentWon: monthlyInterestWon,
    yearlyPaymentWon: monthlyInterestWon * 12
  };
}

function normalizeOwnerName(value) {
  return String(value || '').trim();
}

function normalizePhoneNumber(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function resolveInquiryLoanTypeLabel(loanTypeKey, selectedProductId, selectedProductOptionKey, inputLabel) {
  const directLabel = String(inputLabel || '').trim();
  if (directLabel) return directLabel;

  const candidates = [
    String(loanTypeKey || '').trim(),
    String(selectedProductOptionKey || '').trim(),
    String(selectedProductId || '').trim()
  ].filter(Boolean);

  for (const key of candidates) {
    if (INQUIRY_LOAN_TYPE_LABELS[key]) return INQUIRY_LOAN_TYPE_LABELS[key];
    if (key.startsWith('purchase:')) {
      const productId = key.slice('purchase:'.length).trim();
      if (INQUIRY_LOAN_TYPE_LABELS[productId]) return INQUIRY_LOAN_TYPE_LABELS[productId];
      const product = getProduct(productId);
      if (product?.name) return product.name;
    }
  }

  const fallbackProduct = getProduct(String(selectedProductId || '').trim());
  if (fallbackProduct?.name) return fallbackProduct.name;
  return '-';
}

function findLatestOwnerNameByCustomer(db, customerName) {
  const targetName = String(customerName || '').trim();
  if (!targetName) return '';
  const list = Array.isArray(db?.consultations) ? db.consultations : [];
  for (const item of list) {
    const input = item?.input || {};
    if (String(input.customerName || '').trim() !== targetName) continue;
    const ownerName = normalizeOwnerName(input.ownerName || input.owner_name || input.owner || input.ownerNameInput);
    if (ownerName) return ownerName;
  }
  return '';
}

function findLatestConsultationByCustomer(db, customerName) {
  const targetName = String(customerName || '').trim();
  if (!targetName) return null;
  const list = Array.isArray(db?.consultations) ? db.consultations : [];
  for (const item of list) {
    if (item?.type !== 'full-report') continue;
    const input = item?.input || {};
    if (String(input.customerName || '').trim() !== targetName) continue;
    return {
      id: String(item.id || ''),
      createdAt: String(item.createdAt || '')
    };
  }
  return null;
}

function hydrateCustomerOwnerNames(db) {
  if (!db || !Array.isArray(db.customers)) return;
  db.customers = db.customers.map((customer) => {
    const ownerName = normalizeOwnerName(customer.ownerName);
    if (ownerName) return customer;
    const fallbackOwner = findLatestOwnerNameByCustomer(db, customer.name);
    if (!fallbackOwner) return customer;
    return { ...customer, ownerName: fallbackOwner };
  });
}

function hydrateCustomerConsultationRefs(db) {
  if (!db || !Array.isArray(db.customers)) return;
  db.customers = db.customers.map((customer) => {
    const consultationId = String(customer.consultationId || '').trim();
    if (consultationId) return customer;
    const latest = findLatestConsultationByCustomer(db, customer.name);
    if (!latest?.id) return customer;
    return {
      ...customer,
      consultationId: latest.id,
      consultationCreatedAt: latest.createdAt || customer.consultationCreatedAt || ''
    };
  });
}

function upsertRecentCustomer(db, input, report, consultation) {
  const customerName = String(input.customerName || '').trim();
  if (!customerName) return null;
  const ownerNameFromInput = normalizeOwnerName(
    input.ownerName || input.owner_name || input.owner || input.ownerNameInput
  );

  const address = String(input.address || '').trim();
  const region = address ? address.split(/\s+/).slice(0, 2).join(' ') : '미입력';
  const bestLimitWon = toNumber(report?.summary?.bestLimitWon);
  const score = Math.max(0, Math.round(bestLimitWon / 1000000));
  const now = new Date().toISOString();

  const ownerNameFromExisting = '';
  const ownerNameFromHistory = findLatestOwnerNameByCustomer(db, customerName);
  const ownerName = ownerNameFromInput || ownerNameFromExisting || ownerNameFromHistory;
  const consultationId = String(consultation?.id || '').trim();
  const customerId = consultationId ? `c-${consultationId}` : `c-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const payload = {
    id: customerId,
    name: customerName,
    ownerName: ownerName || '',
    region: region || '미입력',
    consultationId: consultationId,
    consultationCreatedAt: consultation?.createdAt || new Date().toISOString(),
    stage: '분석완료',
    score,
    updatedAt: now
  };
  db.customers.unshift(payload);
  db.customers = db.customers.slice(0, 100);
  return payload;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('ko-KR');
}

function wonToManwonFloor(won) {
  return Math.trunc(toNumber(won) / 10000);
}

function formatWonAsManwon(won) {
  return `${formatNumber(wonToManwonFloor(won))}만원`;
}

function formatWonRaw(won) {
  return `${formatNumber(Math.floor(toNumber(won)))}원`;
}

function formatLimitAsText(won) {
  return toNumber(won) > 0 ? formatWonAsManwon(won) : '한도 없음 (대출 불가)';
}

function formatMonthlyAsText(won) {
  return toNumber(won) > 0 ? `약 ${formatNumber(Math.round(toNumber(won) / 10000))}만원` : '0원';
}

function formatIncomeAsText(manwon) {
  return `${formatNumber(Math.round(toNumber(manwon)))}만원`;
}

function formatLtvRatio(totalPrincipalWon, kbValueWon) {
  if (!kbValueWon || kbValueWon <= 0) return '0.0';
  return ((toNumber(totalPrincipalWon) / toNumber(kbValueWon)) * 100).toFixed(1);
}

function getRegionDetailText(address, regionClass) {
  const text = String(address || '').trim();
  if (!text) return REGION_LABELS[regionClass] || '-';
  const tokens = text.split(/\s+/).slice(0, 3);
  return `${REGION_LABELS[regionClass] || regionClass} (${tokens.join(' ')})`;
}

function getCaseRuleLine(caseItem, report) {
  const region = report.regionClass;
  if (caseItem.productId === 'first-home') {
    if (region === 'C') return '[C] 지역: LTV 80%, 최대 6억';
    return `[${region}] 지역: LTV 70%, 구간상한(15억 이하 6억 / 15~25억 4억 / 25억 이상 2억)`;
  }
  if (caseItem.productId === 'non-first-home') {
    if (region === 'A') return '[A] 지역: LTV 40%, 구간상한 적용';
    if (region === 'B') return '[B] 지역: LTV 70%, 구간상한 적용';
    return '[C] 지역: LTV 70%, DSR 충족 시 한도 확대';
  }
  if (caseItem.productId === 'transfer-bridge') {
    if (region === 'A') return '[A] 지역: LTV 40%, 구간상한 적용';
    if (region === 'B') return '[B] 지역: LTV 70%, 구간상한 적용';
    return '[C] 지역: LTV 70%, 기존 주담대 DSR 포함';
  }
  if (caseItem.productId === 'multi-home-purchase') {
    if (region === 'C') return '[C] 지역: LTV 60%, DSR 충족 시 진행';
    return `[${region}] 지역: LTV 0% (대출 불가)`;
  }
  if (caseItem.productId === 'living-fund-one-home') {
    if (region === 'A') return '[A] 지역: (KB×40%) - 총채권최고액, 최대 1억';
    if (region === 'B') return '[B] 지역: (KB×70%) - 총채권최고액, 최대 1억';
    return '[C] 지역: (KB×70%) - 총채권최고액';
  }
  if (caseItem.productId === 'living-fund-multi-home') {
    if (region === 'C') return '[C] 지역: (KB×60%) - 총채권최고액';
    return `[${region}] 지역: 생활안정자금(다주택) 불가`;
  }
  if (caseItem.productId === 'jeonse-transfer') {
    return `구역 판정: ${
      caseItem.scenario?.jeonseZone === 'A4'
        ? '[종전 규제지역(강남,서초,송파,용산)]'
        : '[종전 비규제지역(강남,서초,송파,용산 외)]'
    }`;
  }
  if (caseItem.productId === 'business-max') {
    return '상호금융(80%-방공제) / 저축·캐피탈(90%) 비교';
  }
  return '';
}

function getCaseFormulaLine(caseItem, report) {
  const kbManwon = wonToManwonFloor(report.kbValueWon);
  const bondManwon = wonToManwonFloor(report.debtSummary.totalBondWon);
  const ltvPercent = caseItem.ltvPercent || 0;
  const ltvCalcManwon = wonToManwonFloor(caseItem.scenario?.ltvLimitWon);
  const availableManwon = wonToManwonFloor(caseItem.baseLimitWon);
  const rawAvailableManwon = wonToManwonFloor(caseItem.scenario?.rawScenarioLimitWon);

  if (caseItem.productId === 'business-max') {
    const roomManwon = wonToManwonFloor(caseItem.scenario?.business?.roomDeductionWon);
    const mutualBase = wonToManwonFloor(caseItem.scenario?.business?.mutualBaseWon);
    const mutualAvail = wonToManwonFloor(caseItem.scenario?.business?.mutualAvailableWon);
    const capitalBase = wonToManwonFloor(caseItem.scenario?.business?.capitalBaseWon);
    const capitalAvail = wonToManwonFloor(caseItem.scenario?.business?.capitalAvailableWon);
    return [
      `상호금융: (${kbManwon}만원 × 80%) - ${roomManwon}만원 - ${bondManwon}만원 = ${formatNumber(mutualAvail)}만원 (최대한도 ${formatNumber(mutualBase)}만원)`,
      `저축/캐피탈: (${kbManwon}만원 × 90%) - ${bondManwon}만원 = ${formatNumber(capitalAvail)}만원 (최대한도 ${formatNumber(capitalBase)}만원)`
    ].join(' / ');
  }

  if (['living-fund-one-home', 'living-fund-multi-home', 'jeonse-transfer'].includes(caseItem.productId)) {
    return `(${kbManwon}만원 × ${ltvPercent}%) - ${bondManwon}만원 = ${formatNumber(rawAvailableManwon)}만원`;
  }

  if (caseItem.productId === 'multi-home-purchase' && caseItem.limitWon <= 0) {
    return `(${kbManwon}만원 × 0%) = 0만원`;
  }

  return `${kbManwon}만원 × ${ltvPercent}% = ${formatNumber(ltvCalcManwon)}만원`;
}

function getCaseTitle(productId, caseNo, fallbackName) {
  return CASE_RULE_ENGINE[productId]?.title || `[케이스${caseNo}] ${fallbackName || '-'}`;
}

function pushSeparator(lines) {
  if (lines.length && lines[lines.length - 1] !== '') lines.push('');
  lines.push(TEXT_SEPARATOR);
  lines.push('');
}

function renderMasterReportText(report, input) {
  const brokerName = String(input.brokerName || '').trim() || '-';
  const officeName = String(input.officeName || '').trim() || '-';
  const customerName = String(input.customerName || '').trim() || '-';
  const ownerName = String(input.ownerName || input.customerName || '').trim() || '-';
  const areaValue = toNumber(input.exclusiveArea) > 0 ? Number(input.exclusiveArea).toFixed(2) : '-';
  const debtRows = (Array.isArray(input.debtRows) ? input.debtRows : [])
    .map((row) => ({
      rank: toNumber(row.rank),
      bank: String(row.bank || '은행'),
      principalWon: toNumber(row.principal_won),
      bondWon: toNumber(row.bond_won),
      ratioPercent: toNumber(row.ratio_percent)
    }))
    .filter((item) => item.rank > 0 && item.rank <= 5 && (item.bank || item.bondWon > 0 || item.principalWon > 0))
    .sort((a, b) => a.rank - b.rank);

  const lines = [];
  pushSeparator(lines);
  lines.push('🏢 담백스퀘어(주) 대출비서 리포트');
  pushSeparator(lines);
  lines.push('대출비서 분석 리포트');
  lines.push(`${brokerName} 중개사가 분석한`);
  lines.push(`${officeName} 사무소의`);
  lines.push(`${customerName} 고객님 대출 리포트`);
  pushSeparator(lines);

  lines.push('📍 1. 기본 정보 및 지역 분류');
  lines.push(`의뢰자: ${customerName} 님 대출리포트`);
  lines.push(`소유자: ${ownerName} 님`);
  lines.push(`주소지: ${input.address || '-'}`);
  lines.push(`지역 분류: ${getRegionDetailText(input.address, report.regionClass)}`);
  lines.push(`전용면적: ${areaValue}㎡`);
  lines.push(`KB시세: ${formatWonAsManwon(report.kbValueWon)}`);
  pushSeparator(lines);

  lines.push('💳 2. 기대출 및 자산 평가');
  lines.push('순위 / 은행·기관 / 채권최고액(원) / 채권비율% / 대출원금');
  if (!debtRows.length) {
    lines.push('기대출 내역 없음');
  } else {
    debtRows.forEach((row) => {
      const ratioText = row.ratioPercent > 0 ? `${row.ratioPercent}%` : '-';
      lines.push(
        `${row.rank}순위 ${row.bank} / ${formatWonRaw(row.bondWon)} / ${ratioText} / ${formatWonRaw(row.principalWon)}`
      );
    });
  }
  lines.push(`총 대출원금합계: ${formatWonAsManwon(report.debtSummary.totalPrincipalWon)}`);
  lines.push(`총 채권최고액 합계: ${formatWonAsManwon(report.debtSummary.totalBondWon)}`);
  lines.push(`순자산: ${formatWonAsManwon(report.kbValueWon - report.debtSummary.totalPrincipalWon)} (KB시세 - 총원금)`);
  lines.push(
    `대출비율(LTV): ${formatLtvRatio(report.debtSummary.totalPrincipalWon, report.kbValueWon)}% (현재 KB시세 대비 총 대출원금 비율)`
  );
  pushSeparator(lines);

  lines.push('📉 3. 현시점 예상 금리 안내');
  lines.push(`ㅁ1금융권: ${toNumber(report.rateVersion?.rates?.bank1?.ratePercent).toFixed(1)}%`);
  lines.push(`1금융권 금융사 추천:${String(report.rateVersion?.recommendations?.bank1 || '').trim() || '-'}`);
  lines.push(`ㅁ2금융권: ${toNumber(report.rateVersion?.rates?.bank2?.ratePercent).toFixed(1)}%`);
  lines.push(`2금융권 금융사 추천:${String(report.rateVersion?.recommendations?.bank2 || '').trim() || '-'}`);
  lines.push(`ㅁ상호금융(새마을,신협,농협,수협)-사업자대출: ${toNumber(report.rateVersion?.rates?.mutual?.ratePercent).toFixed(1)}%`);
  lines.push(`상호금융(새마을,신협,농협,수협)-사업자대출 금융사 추천:${String(report.rateVersion?.recommendations?.mutual || '').trim() || '-'}`);
  lines.push(`ㅁ저축은행 & 캐피탈: ${toNumber(report.rateVersion?.rates?.savings?.ratePercent).toFixed(1)}%`);
  lines.push(`저축은행 & 캐피탈 금융사 추천:${String(report.rateVersion?.recommendations?.savings || '').trim() || '-'}`);
  lines.push('');
  lines.push(`특이사항1:${String(report.rateVersion?.specialNote1 || report.rateVersion?.specialNote || '').trim() || '-'}`);
  lines.push(`특이사항2:${String(report.rateVersion?.specialNote2 || '').trim() || '-'}`);
  pushSeparator(lines);

  lines.push('📊 4. 주요 시나리오별 한도 분석');
  report.cases.forEach((item, idx) => {
    lines.push(getCaseTitle(item.productId, item.caseNo, item.productName));
    lines.push(getCaseRuleLine(item, report));
    lines.push(`한도: ${formatLimitAsText(item.limitWon)} (LTV ${item.ltvPercent || 0}% 적용)`);
    lines.push(`계산식: ${getCaseFormulaLine(item, report)}`);
    lines.push(
      `1금융: ${formatLimitAsText(item.bank1?.limitWon)} / ${toNumber(item.bank1?.ratePercent).toFixed(
        1
      )}% / 월 원리금 ${formatMonthlyAsText(item.bank1?.monthlyPaymentWon)} / 필요소득 약 ${formatIncomeAsText(
        item.bank1?.requiredIncomeManwon
      )}`
    );
    lines.push(
      `2금융: ${formatLimitAsText(item.bank2?.limitWon)} / ${toNumber(item.bank2?.ratePercent).toFixed(
        1
      )}% / 월 원리금 ${formatMonthlyAsText(item.bank2?.monthlyPaymentWon)} / 필요소득 약 ${formatIncomeAsText(
        item.bank2?.requiredIncomeManwon
      )}`
    );

    if (item.productId === 'business-max') {
      lines.push(
        `상호금융 월 예상 이자: ${formatMonthlyAsText(item.mutual?.monthlyPaymentWon)} / 년 예상 이자: ${formatMonthlyAsText(
          item.mutual?.yearlyPaymentWon
        )}`
      );
      lines.push(
        `저축·캐피탈 월 예상 이자: ${formatMonthlyAsText(
          Math.max(toNumber(item.savings?.monthlyPaymentWon), toNumber(item.capital?.monthlyPaymentWon))
        )}`
      );
    }

    (item.consultingPoints || []).slice(0, 4).forEach((point) => {
      lines.push(`▶ ${point}`);
    });

    if (idx < report.cases.length - 1) {
      pushSeparator(lines);
    }
  });

  pushSeparator(lines);
  lines.push('⚠️ 안내사항');
  lines.push('본 리포트는 입력 정보와 KB시세 기준 예상치입니다.');
  lines.push('차주의 신용/소득/심사정책에 따라 실제 한도 및 금리는 달라질 수 있습니다.');
  lines.push('정확한 심사를 위해 담당자 상담을 권장합니다.');
  lines.push('📞 상담문의: 박순호 대표 (010-3950-6886)');
  lines.push('담백스퀘어(주) 대출비서');
  pushSeparator(lines);

  return lines.join('\n').trim();
}

function generateFullReport(input, rateVersion) {
  const customerName = String(input.customerName || '').trim();
  if (!customerName) throw new Error('고객명은 필수입니다.');

  const kbValue = Math.max(0, Math.floor(toNumber(input.kbValue)));
  const appraisalValue = Math.max(0, Math.floor(toNumber(input.appraisalValue)));
  if (!kbValue || !appraisalValue) throw new Error('KB 시세/감정가를 입력하세요.');

  const incomeAnnual = Math.max(0, Math.floor(toNumber(input.incomeAnnual)));
  if (!incomeAnnual) throw new Error('연소득을 입력하세요.');

  const regionClass = input.regionClass || 'A';
  const debtSummary = summarizeDebts(input.debtRows);
  const selectedProducts = CASE_ORDER.map((id) => getProduct(id)).filter(Boolean);
  const rates = rateVersion?.rates || makeDefaultRateVersion().rates;

  const cases = selectedProducts.map((product, idx) => {
    const years = clampYears(input.desiredYears, product.maxYears);
    const scenario = computeScenario(product, input, debtSummary);
    const baseLimitWon = Math.max(0, Math.floor(scenario.scenarioLimitWon));
    const consultingPoints = [...(scenario.notes || [])];

    const bank1 = buildRetailChannelOffer(
      baseLimitWon,
      years,
      incomeAnnual,
      input.existingDebtAnnual,
      rates.bank1,
      scenario.dtiRequired
    );
    const bank2 = buildRetailChannelOffer(
      baseLimitWon,
      years,
      incomeAnnual,
      input.existingDebtAnnual,
      rates.bank2,
      scenario.dtiRequired
    );
    bank1.requiredIncomeManwon = requiredIncomeManwon(bank1.limitWon, 'bank1');
    bank2.requiredIncomeManwon = requiredIncomeManwon(bank2.limitWon, 'bank2');

    let limitWon = Math.max(bank1.limitWon, bank2.limitWon);
    let primaryChannel = bank1.limitWon >= bank2.limitWon ? 'bank1' : 'bank2';
    let primaryMonthlyWon = primaryChannel === 'bank1' ? bank1.monthlyPaymentWon : bank2.monthlyPaymentWon;
    let primaryRatePercent =
      primaryChannel === 'bank1' ? toNumber(rates.bank1?.ratePercent) : toNumber(rates.bank2?.ratePercent);

    const extraChannels = {};
    if (product.id === 'business-max') {
      const mutual = buildInterestOnlyOffer(scenario.business?.mutualAvailableWon, rates.mutual?.ratePercent);
      const savings = buildInterestOnlyOffer(scenario.business?.capitalAvailableWon, rates.savings?.ratePercent);
      const capital = buildInterestOnlyOffer(scenario.business?.capitalAvailableWon, rates.capital?.ratePercent);
      extraChannels.mutual = mutual;
      extraChannels.savings = savings;
      extraChannels.capital = capital;

      const top = [
        { key: 'mutual', offer: mutual },
        { key: 'savings', offer: savings },
        { key: 'capital', offer: capital }
      ].sort((a, b) => b.offer.limitWon - a.offer.limitWon || a.offer.ratePercent - b.offer.ratePercent)[0];

      limitWon = top?.offer?.limitWon || 0;
      primaryChannel = top?.key || 'mutual';
      primaryMonthlyWon = top?.offer?.monthlyPaymentWon || 0;
      primaryRatePercent = top?.offer?.ratePercent || 0;
      consultingPoints.push('사업자/후순위는 거치(이자만 납부) 방식 기준');
    }

    if (limitWon <= 0) {
      consultingPoints.push('한도 없음 (대출 불가)');
    }

    return {
      caseNo: idx + 1,
      caseTitle: getCaseTitle(product.id, idx + 1, product.name),
      productId: product.id,
      productName: product.name,
      group: product.group,
      years,
      regionClass,
      ltvPercent: Math.round((scenario.scenarioLtv || 0) * 100),
      baseLimitWon,
      limitWon,
      primaryChannel,
      primaryRatePercent,
      primaryMonthlyWon,
      bank1,
      bank2,
      ...extraChannels,
      scenario,
      consultingPoints
    };
  });

  const bestCase = cases.reduce((acc, item) => (item.limitWon > acc.limitWon ? item : acc), {
    limitWon: 0,
    productName: '없음',
    caseNo: 0
  });
  const report = {
    customerName,
    address: input.address || '',
    regionClass,
    kbValueWon: kbValue,
    appraisalValueWon: appraisalValue,
    debtSummary,
    rateVersion: {
      id: rateVersion.id,
      name: rateVersion.name,
      effectiveDate: rateVersion.effectiveDate,
      specialNote: rateVersion.specialNote || '',
      specialNote1: rateVersion.specialNote1 || '',
      specialNote2: rateVersion.specialNote2 || '',
      recommendations: rateVersion.recommendations || { bank1: '', bank2: '', mutual: '', savings: '' },
      rates: rateVersion.rates
    },
    summary: {
      passCount: cases.filter((item) => item.limitWon > 0).length,
      bestCaseNo: bestCase.caseNo,
      bestProductName: bestCase.productName,
      bestLimitWon: bestCase.limitWon
    },
    cases,
    generatedAt: new Date().toISOString()
  };

  report.reportText = renderMasterReportText(report, input);
  return report;
}

function normalizeRateVersionInput(body) {
  const payload = body && typeof body === 'object' ? body : {};
  const rates = payload.rates && typeof payload.rates === 'object' ? payload.rates : {};
  const recommendations = payload.recommendations && typeof payload.recommendations === 'object' ? payload.recommendations : {};
  const now = new Date().toISOString();
  const dateText = String(payload.effectiveDate || '').trim();
  const effectiveDate = /^\d{4}-\d{2}-\d{2}$/.test(dateText) ? dateText : now.slice(0, 10);
  const specialNote1 = String(payload.specialNote1 || payload.specialNote || '').trim();
  const specialNote2 = String(payload.specialNote2 || '').trim();

  return {
    id: `rate-${Date.now()}`,
    name: String(payload.name || '').trim() || `${effectiveDate} 금리`,
    effectiveDate,
    specialNote: specialNote1 || specialNote2 || '',
    specialNote1,
    specialNote2,
    recommendations: {
      bank1: String(recommendations.bank1 || '').trim(),
      bank2: String(recommendations.bank2 || '').trim(),
      mutual: String(recommendations.mutual || '').trim(),
      savings: String(recommendations.savings || '').trim()
    },
    createdAt: now,
    updatedAt: now,
    rates: {
      bank1: {
        label: '1금융권',
        ratePercent: toNumber(rates.bank1?.ratePercent) || 4.3,
        dsrPercent: toNumber(rates.bank1?.dsrPercent) || 40
      },
      bank2: {
        label: '2금융권',
        ratePercent: toNumber(rates.bank2?.ratePercent) || 4.0,
        dsrPercent: toNumber(rates.bank2?.dsrPercent) || 50
      },
      mutual: {
        label: '상호금융(사업자)',
        ratePercent: toNumber(rates.mutual?.ratePercent) || 4.9
      },
      savings: {
        label: '저축은행',
        ratePercent: toNumber(rates.savings?.ratePercent) || 8.5
      },
      capital: {
        label: '캐피탈',
        ratePercent: toNumber(rates.capital?.ratePercent) || 8.5
      }
    }
  };
}

function analyzeLoan(input) {
  const {
    customerName,
    address,
    appraisalValue,
    kbValue,
    incomeAnnual,
    existingDebtAnnual,
    ownedHomes,
    regionClass,
    productId,
    desiredYears,
    debtRows
  } = input;

  if (!customerName) throw new Error('고객명은 필수입니다.');
  if (!appraisalValue || appraisalValue <= 0) throw new Error('감정가를 입력하세요.');
  if (!kbValue || kbValue <= 0) throw new Error('KB 시세를 입력하세요.');
  if (!incomeAnnual || incomeAnnual <= 0) throw new Error('연소득을 입력하세요.');

  const product = getProduct(productId);
  if (!product) throw new Error('대출 상품이 유효하지 않습니다.');

  const debtSummary = summarizeDebts(debtRows);
  const scenario = computeScenario(product, input, debtSummary);
  const adjustedRate = scenario.appliedRate || product.rateBase + rateAdjustmentByRegion(regionClass);
  const years = Math.min(Math.max(desiredYears || 30, 10), product.maxYears);
  const baseDti = product.dtiMax || 0.4;
  const dtiMonthlyCapacity = ((incomeAnnual * baseDti) - existingDebtAnnual) / 12;
  const paymentForOneWon = monthlyPayment(1, adjustedRate, years);
  const dtiLimit = dtiMonthlyCapacity > 0 ? dtiMonthlyCapacity / paymentForOneWon : 0;

  let homeRuleLimit = Infinity;
  if (ownedHomes >= 2 && ['first-home', 'non-first-home'].includes(product.id)) {
    homeRuleLimit = 0;
  }
  if (ownedHomes === 0 && product.id === 'living-fund-multi-home') {
    homeRuleLimit = 0;
  }

  const productCapLimit = product.maxLoanAmount || Infinity;
  const dtiAppliedLimit = scenario.dtiRequired ? dtiLimit : Infinity;
  const possibleAmount = Math.max(
    0,
    Math.floor(Math.min(scenario.scenarioLimitWon, dtiAppliedLimit, homeRuleLimit, productCapLimit))
  );
  const monthly =
    possibleAmount > 0
      ? scenario.interestOnly
        ? Math.round((possibleAmount * adjustedRate) / 12)
        : Math.round(monthlyPayment(possibleAmount, adjustedRate, years))
      : 0;
  const pass = possibleAmount > 0;

  const reasons = [];
  if (!pass) {
    if (homeRuleLimit === 0) reasons.push('보유주택 조건 미충족');
    if (scenario.dtiRequired && dtiLimit <= 0) reasons.push('DTI 한도 부족');
    if (scenario.scenarioLimitWon <= 0) reasons.push('규제 한도 없음 (대출 불가)');
  }
  if (scenario.notes.length) {
    reasons.push(...scenario.notes);
  }

  return {
    customerName,
    address: address || '',
    product: {
      id: product.id,
      name: product.name,
      condition: product.condition,
      ltvRange: scenario.scenarioLtv
        ? `${Math.round(scenario.scenarioLtv * 100)}%`
        : `${Math.round(product.ltvMin * 100)}~${Math.round(product.ltvMax * 100)}%`
    },
    summary: {
      pass,
      possibleAmount,
      monthlyPayment: monthly,
      appliedRate: Number((adjustedRate * 100).toFixed(2)),
      years,
      ltvLimit: Math.floor(scenario.ltvLimitWon),
      dtiLimit: Number.isFinite(dtiLimit) ? Math.floor(dtiLimit) : 0
    },
    debtSummary: {
      totalPrincipalWon: debtSummary.totalPrincipalWon,
      totalBondWon: debtSummary.totalBondWon
    },
    scenario,
    reasons,
    analyzedAt: new Date().toISOString()
  };
}

function normalizePathname(urlValue) {
  const raw = (urlValue || '/').split('?')[0];
  const withoutTrailing = raw.replace(/\/+$/, '');
  return withoutTrailing || '/';
}

function serveStatic(pathname, res) {
  const reqPath = pathname === '/' ? '/index.html' : pathname;
  const safePath = path.normalize(reqPath).replace(/^\.+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      sendText(res, 404, 'Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentTypes = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.json': 'application/json; charset=utf-8'
    };

    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'application/octet-stream' });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = normalizePathname(urlObj.pathname);
  const query = urlObj.searchParams;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  try {
    if (pathname === '/api/health' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, now: new Date().toISOString() });
      return;
    }

    if (pathname === '/api/products' && req.method === 'GET') {
      sendJson(res, 200, { items: loanProducts });
      return;
    }

    if (pathname === '/api/upload-pdf' && req.method === 'POST') {
      const body = await parseBody(req, 40 * 1024 * 1024);
      const fileMeta = saveUploadedPdfFile(body);
      const db = readJson();
      db.uploads.unshift(fileMeta);
      db.uploads = db.uploads.slice(0, 500);
      writeJson(db);
      sendJson(res, 201, { file: fileMeta });
      return;
    }

    if (pathname === '/api/uploads' && req.method === 'GET') {
      const db = readJson();
      sendJson(res, 200, { items: db.uploads.slice(0, 200) });
      return;
    }

    if (pathname.startsWith('/api/uploads/') && req.method === 'GET') {
      const storedFileName = decodeURIComponent(pathname.replace('/api/uploads/', '').trim());
      if (!storedFileName || !isSafeStoredFileName(storedFileName)) {
        sendText(res, 400, 'Invalid file name');
        return;
      }

      const filePath = path.join(UPLOADS_DIR, storedFileName);
      if (!filePath.startsWith(UPLOADS_DIR) || !fs.existsSync(filePath)) {
        sendText(res, 404, 'Not found');
        return;
      }

      const forceDownload = query.get('download') === '1';
      const filename = sanitizeFileName(query.get('filename') || storedFileName);
      const disposition = forceDownload ? 'attachment' : 'inline';

      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${disposition}; filename="${filename}"`
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    if (pathname === '/api/customers' && req.method === 'GET') {
      const db = readJson();
      hydrateCustomerOwnerNames(db);
      hydrateCustomerConsultationRefs(db);
      sendJson(res, 200, { items: db.customers.slice(0, 30) });
      return;
    }

    if (pathname === '/api/customers' && req.method === 'POST') {
      const body = await parseBody(req);
      if (!body.name) throw new Error('name is required');

      const db = readJson();
      const customer = {
        id: `c-${Date.now()}`,
        name: body.name,
        ownerName: normalizeOwnerName(body.ownerName || body.owner_name || body.owner || body.ownerNameInput),
        region: body.region || '미입력',
        stage: '신규',
        score: body.score || 0
      };
      db.customers.unshift(customer);
      writeJson(db);
      sendJson(res, 201, customer);
      return;
    }

    if (pathname === '/api/analyze' && req.method === 'POST') {
      const body = await parseBody(req);
      const result = analyzeLoan(body);
      const db = readJson();
      db.consultations.unshift({
        id: `a-${Date.now()}`,
        type: 'single-case',
        input: body,
        result,
        createdAt: new Date().toISOString()
      });
      writeJson(db);
      sendJson(res, 200, result);
      return;
    }

    if (
      ['/api/reports/generate', '/api/report/generate', '/api/generate-report'].includes(pathname) &&
      req.method === 'POST'
    ) {
      const body = await parseBody(req);
      body.ownerName = normalizeOwnerName(body.ownerName || body.owner_name || body.owner || body.ownerNameInput);
      const db = readJson();
      const activeRateVersion = getActiveRateVersion(db);
      const report = generateFullReport(body, activeRateVersion);

      const consultation = {
        id: `r-${Date.now()}`,
        type: 'full-report',
        customerName: body.customerName || '',
        input: body,
        uploadedPdf: body.uploadedPdf || null,
        report,
        rateVersionId: activeRateVersion.id,
        createdAt: new Date().toISOString()
      };
      db.consultations.unshift(consultation);
      const customer = upsertRecentCustomer(db, body, report, consultation);
      hydrateCustomerOwnerNames(db);
      hydrateCustomerConsultationRefs(db);
      writeJson(db);

      sendJson(res, 200, {
        consultationId: consultation.id,
        report,
        customer,
        customers: db.customers.slice(0, 30),
        rateVersion: {
          id: activeRateVersion.id,
          name: activeRateVersion.name,
          effectiveDate: activeRateVersion.effectiveDate
        }
      });
      return;
    }

    const consultationMatch = pathname.match(/^\/api\/consultations\/([^/]+)$/);
    if (consultationMatch && req.method === 'GET') {
      const consultationId = decodeURIComponent(consultationMatch[1]);
      const db = readJson();
      const item = db.consultations.find((entry) => entry.id === consultationId);
      if (!item) {
        sendJson(res, 404, { error: 'Consultation not found' });
        return;
      }
      sendJson(res, 200, { item });
      return;
    }

    const renderedReportMatch = pathname.match(/^\/api\/consultations\/([^/]+)\/rendered-report$/);
    if (renderedReportMatch && req.method === 'POST') {
      const consultationId = decodeURIComponent(renderedReportMatch[1]);
      const body = await parseBody(req, 2 * 1024 * 1024);
      const renderedReportText = String(body.renderedReportText || '').trim();
      if (!renderedReportText) throw new Error('renderedReportText is required');

      const db = readJson();
      const target = db.consultations.find((item) => item.id === consultationId);
      if (!target) {
        sendJson(res, 404, { error: 'Consultation not found' });
        return;
      }

      target.renderedReportText = renderedReportText;
      target.selectedProductId = String(body.selectedProductId || target.selectedProductId || '');
      target.selectedProductOptionKey = String(body.selectedProductOptionKey || target.selectedProductOptionKey || '');
      target.updatedAt = new Date().toISOString();
      writeJson(db);
      sendJson(res, 200, { ok: true, consultationId });
      return;
    }

    if (pathname === '/api/settings/rates' && req.method === 'GET') {
      const db = readJson();
      const active = getActiveRateVersion(db);
      sendJson(res, 200, {
        activeRateVersionId: db.activeRateVersionId,
        active,
        items: db.rateVersions
      });
      return;
    }

    if (pathname === '/api/settings/rates/active' && req.method === 'GET') {
      const db = readJson();
      sendJson(res, 200, { item: getActiveRateVersion(db) });
      return;
    }

    if (pathname === '/api/settings/rates' && req.method === 'POST') {
      const body = await parseBody(req);
      const db = readJson();
      const item = normalizeRateVersionInput(body);
      db.rateVersions.unshift(item);
      db.activeRateVersionId = item.id;
      writeJson(db);
      sendJson(res, 201, {
        item,
        activeRateVersionId: db.activeRateVersionId
      });
      return;
    }

    if (pathname === '/api/parse-pdf' && req.method === 'POST') {
      const body = await parseBody(req, 25 * 1024 * 1024);
      const pdfText = body.pdfText || body.pdf_text || '';
      if (!pdfText || typeof pdfText !== 'string') {
        throw new Error('pdfText is required');
      }

      const parsed = await runPythonParser({
        pdf_text: pdfText,
        file_name: body.fileName || ''
      });

      if (!parsed || parsed.ok === false) {
        sendJson(res, 422, {
          error: parsed?.error || 'PDF parsing failed',
          parsed: parsed || null
        });
        return;
      }

      sendJson(res, 200, { parsed });
      return;
    }

    if (pathname === '/api/consultations' && req.method === 'GET') {
      const db = readJson();
      sendJson(res, 200, { items: db.consultations.slice(0, 200) });
      return;
    }

    if (pathname === '/api/inquiries' && req.method === 'GET') {
      const db = readJson();
      sendJson(res, 200, { items: (db.inquiries || []).slice(0, 400) });
      return;
    }

    if (pathname === '/api/inquiries' && req.method === 'POST') {
      const body = await parseBody(req, 512 * 1024);
      const inquirerName = String(body.inquirerName || '').trim();
      const contactPhone = normalizePhoneNumber(body.contactPhone || '');
      const loanTypeKey = String(body.loanTypeKey || body.selectedProductOptionKey || body.selectedProductId || '').trim();
      const loanTypeLabel = resolveInquiryLoanTypeLabel(
        loanTypeKey,
        body.selectedProductId,
        body.selectedProductOptionKey,
        body.loanTypeLabel
      );
      const inquiryMessage = String(body.inquiryMessage || '')
        .trim()
        .slice(0, 1200);
      if (!inquirerName) throw new Error('inquirerName is required');
      if (!/^01[0-9]-\d{3,4}-\d{4}$/.test(contactPhone)) {
        throw new Error('연락처 형식이 올바르지 않습니다.');
      }
      if (!inquiryMessage) {
        throw new Error('문의사항을 입력해 주세요.');
      }

      const context = body.context && typeof body.context === 'object' ? body.context : {};
      const item = {
        id: `q-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        createdAt: new Date().toISOString(),
        inquirerName,
        contactPhone,
        consultationId: String(body.consultationId || '').trim(),
        selectedProductId: String(body.selectedProductId || '').trim(),
        selectedProductOptionKey: String(body.selectedProductOptionKey || '').trim(),
        loanTypeKey,
        loanTypeLabel,
        inquiryMessage,
        context: {
          brokerName: String(context.brokerName || '').trim(),
          officeName: String(context.officeName || '').trim(),
          customerName: String(context.customerName || '').trim(),
          ownerName: normalizeOwnerName(context.ownerName || ''),
          address: String(context.address || '').trim(),
          regionClass: String(context.regionClass || '').trim(),
          kbManwon: Math.max(0, Math.floor(toNumber(context.kbManwon))),
          roomDeductionManwon: Math.max(0, Math.floor(toNumber(context.roomDeductionManwon)))
        }
      };

      const db = readJson();
      db.inquiries.unshift(item);
      db.inquiries = db.inquiries.slice(0, 1000);
      writeJson(db);
      sendJson(res, 201, { item });
      return;
    }

    serveStatic(pathname, res);
  } catch (err) {
    sendJson(res, 400, { error: err.message || 'unexpected error' });
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    ensureDataFile();
    console.log(`Loan assistant server running on http://localhost:${PORT}`);
  });
}

module.exports = {
  analyzeLoan,
  generateFullReport,
  renderMasterReportText,
  CASE_ORDER,
  CASE_RULE_ENGINE,
  makeDefaultRateVersion,
  loanProducts,
  monthlyPayment
};
