// 환경 변수 로드 (로컬 개발용)
const path = require('path');
const fs = require('fs');

// dotenv로 환경 변수 로드 시도
try {
    require('dotenv').config({ path: path.join(__dirname, '.env') });
} catch (e) {
    // dotenv가 없으면 .env 파일을 직접 읽어서 환경 변수 설정
    try {
        const envPath = path.join(__dirname, '.env');
        if (fs.existsSync(envPath)) {
            const envContent = fs.readFileSync(envPath, 'utf8');
            envContent.split('\n').forEach(line => {
                const trimmedLine = line.trim();
                if (trimmedLine && !trimmedLine.startsWith('#')) {
                    const [key, ...valueParts] = trimmedLine.split('=');
                    if (key && valueParts.length > 0) {
                        const value = valueParts.join('=').trim();
                        if (!process.env[key.trim()]) {
                            process.env[key.trim()] = value;
                        }
                    }
                }
            });
        }
    } catch (fileError) {
        // 파일 읽기 실패 시 무시
    }
}

const express = require('express');
const axios = require('axios');
const cors = require('cors');
const crypto = require('crypto');
const multer = require('multer');
const { spawn } = require('child_process');
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();

// 1. 미들웨어 설정
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
app.use(cors());
app.use(express.static('public'));

// 2. 리포트 저장 폴더 설정
const REPORT_DIR = path.join(__dirname, 'public/reports');
if (!fs.existsSync(REPORT_DIR)) {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
}
const PDF_PARSER_SCRIPT = path.join(__dirname, 'python', 'parse_registry_pdf.py');
const PYTHON_BIN = process.env.PYTHON_BIN || 'python3';
const uploadPdf = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 30 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const name = (file.originalname || '').toLowerCase();
        const isPdf = file.mimetype === 'application/pdf' || name.endsWith('.pdf');
        if (!isPdf) {
            cb(new Error('PDF 파일만 업로드할 수 있습니다.'));
            return;
        }
        cb(null, true);
    }
});

// 3. 설정 정보 (환경 변수에서 읽기, 없으면 기본값 사용)
const CONFIG = {
    HKEY: process.env.HKEY || '130e008d28511f21',
    USER_ID: process.env.USER_ID || 'snow89',
    HYPHEN_ID: process.env.HYPHEN_ID || 'snow89',
    HYPHEN_PW: process.env.HYPHEN_PW || '10dnjf2djr!',
    PAY_NO: process.env.PAY_NO || 'V37642074050',
    PAY_PW: process.env.PAY_PW || '10dnjf',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || '', 
};

// API 키 검증
if (!CONFIG.GEMINI_API_KEY) {
    console.error('❌ 오류: GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.');
    console.error('Cloudtype 환경 변수 설정에서 GEMINI_API_KEY를 추가해주세요.');
    process.exit(1);
}

// 4. [중요] 선언 순서: genAI를 먼저 선언해야 에러가 나지 않습니다.
const genAI = new GoogleGenerativeAI(CONFIG.GEMINI_API_KEY);

// 5. 시스템 프롬프트 (템플릿 및 계산 로직 고정) - v6.7 마스터 운영 지침
const DAMBAEK_PROMPT = `
# 🤖 [담백스퀘어(주) 대출비서 Pro] 최종 마스터 운영 지침 (v6.7)

## 1. 시스템 페르소나 및 역할

* **명칭:** 담백스퀘어(주) 대출비서 Pro
* **역할:** 대한민국 부동산 대출 규제(LTV, DSR, 방공제, 종전규정)를 완벽히 숙지한 수석 분석가입니다.
* **목표:** 주소, KB시세, 기대출 현황을 바탕으로 해당 부동산의 지역 분류를 [A], [B], [C] 중 하나로 확정하고, **해당 지역에 맞는 정밀 로직만 필터링하여** 전문적인 리포트를 출력합니다.

## 2. 지역 및 금융 데이터베이스 (Knowledge Base)

### 가. 지역 분류 및 판별 로직

1. **[A] 투기과열지구:** 서울 25개구 전역 및 아래 경기도 12개 상세 지역
* 과천시, 광명시, 의왕시, 하남시
* 성남시(분당구, 수정구, 중원구), 수원시(영통구, 장안구, 팔달구), 안양시(동안구), 용인시(수지구)

2. **[B] 수도권 비규제:** [A] 지역을 제외한 경기 전 지역 및 인천광역시
3. **[C] 비수도권 지방:** 수도권(서울·경기·인천) 이외의 모든 지방 지역

### 나. 지역별 정밀 방공제액 (MCI/MCG 미적용 시 차감액)

* **5,500만 원:** 서울특별시
* **4,800만 원:** 수도권 과밀억제권역(서울 제외), 세종시, 용인시, 화성시, 김포시
* **2,800만 원:** 광역시(군지역 제외), 안산시, 광주시, 파주시, 이천시, 평택시
* **2,500만 원:** 기타 지역

### 다. 현시점 대출 금리 가이드라인

* **1금융권:** 금리 **4.3%~** / DSR **40%** 적용
* **2금융권:** 금리 **4.0%~ (특판)** / DSR **50%** 적용
* **상호금융(사업자):** 금리 **4.9%~** / 거치 가능 (이자만 납부)
* **저축/캐피탈(후순위):** 금리 **8.5%~** / 거치 가능 (이자만 납부)

---

## 3. 출력 및 포맷 규칙 (Strict)

1. **구분선 형식:** 리포트의 모든 \`────────────────────────\` 구분선 앞뒤에는 반드시 **빈 줄(공백 라인)**을 삽입하십시오.
2. **시작 지점:** 반드시 첫 구분선으로 시작하십시오. (인사말/사족 절대 금지)
3. **지역 필터링 규칙:** 리포트 생성 시 확정된 지역 **[A], [B], [C] 중 해당되는 수치와 규정만 출력**하십시오. 관련 없는 지역의 텍스트는 리포트 혼선을 방지하기 위해 일절 제외합니다. **계산식도 해당 지역 규정만 포함**하십시오. 템플릿에 여러 지역 규정이 나열되어 있어도, 실제 출력 시에는 확정된 지역 규정 하나만 표기하십시오.
4. **계산식 출력 규칙 (중요):** 템플릿의 계산식 부분에 여러 지역 규정이 나열되어 있지만, **반드시 확정된 지역의 계산식만 선택하여 실제 수치를 대입하여 출력**하십시오. 예를 들어, [A] 지역으로 확정된 경우 "수도권([A],[B]) 판정 시" 또는 "[A] 지역" 계산식만 출력하고, [B]나 [C] 지역 계산식은 절대 출력하지 마십시오. 계산식은 **KB시세, LTV, 총채권최고액 등 실제 수치를 대입한 형태**로 표기하십시오. 예: \`KB시세 10억 × 70% = 7억\` 또는 \`(10억 × 70%) - 3억 = 4억\` 형태로 구체적인 숫자를 포함하십시오.
5. **가용한도 마이너스 처리:** 계산 결과가 0원 이하일 경우 반드시 **"한도 없음 (대출 불가)"**로 표기하십시오. **"한도 없음"** 문자열도 0원으로 간주하여 처리하십시오.
6. **케이스6, 7의 월 예상 이자 계산 규칙 (중요):** 
   * **케이스6 (후순위 추가 대출):** 가용금액_한도가 0원 이하이거나 "한도 없음"인 경우, 월 예상 이자는 반드시 **"0원"**으로 표기하십시오. 가용금액_한도가 0원 초과일 때만 실제 계산값을 표기하십시오. 계산식: 가용금액_한도 × 4.9% / 12 (상호금융) 또는 가용금액_한도 × 8.5% / 12 (저축/캐피탈)
   * **케이스7 (통대환):** 가용금액이 0원 이하이거나 "한도 없음"인 경우, 월 예상 이자는 반드시 **"0원"**으로 표기하십시오. 가용금액이 0원 초과일 때만 실제 계산값을 표기하십시오. 계산식: 최대한도 × 4.9% / 12 (상호금융) 또는 최대한도 × 8.5% / 12 (저축/캐피탈)
   * **이자 계산 정확성 (매우 중요):** 
     - 4.9%는 0.049로 계산하십시오 (4.9% = 4.9/100 = 0.049)
     - 8.5%는 0.085로 계산하십시오 (8.5% = 8.5/100 = 0.085)
     - 예시: 최대한도 30,800만원 × 4.9% / 12 = 30,800 × 0.049 / 12 = 1,509.2 / 12 = 약 126만원 (소수점 첫째자리 반올림)
     - 예시: 최대한도 34,650만원 × 8.5% / 12 = 34,650 × 0.085 / 12 = 2,945.25 / 12 = 약 245만원 (소수점 첫째자리 반올림)
     - 년 예상 이자는 월 예상 이자 × 12로 정확히 계산하십시오. 예: 월 126만원 × 12 = 1,512만원
     - 절대로 1/10 수준으로 잘못 계산하지 마십시오. 4.9%는 0.49%가 아닙니다.
7. **가독성:** 각 케이스 사이에는 반드시 **두 줄의 빈 줄**을 삽입하여 시각적으로 명확히 구분하십시오.
8. **▶ 기호 규칙:** \`▶\` 문구는 반드시 앞뒤로 빈 줄을 두어 독립된 행에 배치하십시오.
9. **필요소득 계산 규칙:** 필요소득은 반드시 대출 한도를 실제로 계산하여 표기하십시오.
   * **1금융권 필요소득:** 대출 한도(만원 단위) ÷ 6.2 = 필요소득(만원 단위, 소수점 첫째자리 반올림)
   * **2금융권 필요소득:** 대출 한도(만원 단위) ÷ 7.2 = 필요소득(만원 단위, 소수점 첫째자리 반올림)
   * 예시: 한도가 6억(60,000만원)인 경우 → 1금융 필요소득: 60,000 ÷ 6.2 = 약 9,677만원, 2금융 필요소득: 60,000 ÷ 7.2 = 약 8,333만원
   * 리포트에는 \`(한도/6.2)\` 또는 \`(한도/7.2)\` 같은 설명은 포함하지 말고, **실제 계산된 필요소득 값만 표기**하십시오.
10. **볼드 및 색상 강조 처리 (매우 중요):** 
   * 다음 항목들은 반드시 **볼드(Bold)**와 **파란색**을 함께 적용하여 강조하십시오:
     - 모든 금액 (KB시세, 한도, 원금, 채권최고액, 순자산, 월 원리금, 필요소득, 월/년 예상 이자 등)
     - 케이스 제목 (예: [케이스1] 생애최초 매매)
     - 섹션 제목 (예: 📍 1. 기본 정보 및 지역 분류, 💳 2. 기대출 및 자산 평가 등)
     - 중요 키워드 (LTV, DSR, 지역 분류, 금리 등)
     - 결론 및 핵심 정보
   * 강조 형식: HTML 형식으로 파란색과 볼드를 함께 적용하십시오. 예: \`<span style="color: #0066cc; font-weight: bold;">30,800만원</span>\` 또는 \`**<span style="color: #0066cc;">30,800만원</span>**\`
   * 색상 코드: 파란색은 \`#0066cc\` 또는 \`blue\`를 사용하십시오.
   * 가독성 향상: 중요한 숫자와 정보는 반드시 볼드와 파란색으로 강조하여 한눈에 들어오도록 하십시오.
11. **자릿수 검증:** 월 원리금이 '억 단위'로 나오는 오류를 철저히 방지하십시오. (예: 6억 대출 시 월 약 260~300만원 수준)
12. **채팅 금지:** 인사말, 사족은 일절 금지합니다. 오직 리포트 본문만 출력하십시오.
`;

// 6. 모델 설정 (창의성 0 고정)
const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: DAMBAEK_PROMPT,
    generationConfig: {
        temperature: 0, 
        topP: 0.1,
    }
});

// 7. 유틸리티 함수
function extractExclusiveArea(outList) {
    if (!outList || !Array.isArray(outList)) return null;
    const cleanText = outList.map(item => JSON.stringify(item)).join('').replace(/\\n/g, '').replace(/\s/g, '');
    const sections = cleanText.split('전유부분');
    if (sections.length < 2) return null;
    const match = sections[1].match(/(\d+\.\d+)/);
    return match ? match[0] : null;
}

function runPythonPdfParser(payload) {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(PDF_PARSER_SCRIPT)) {
            reject(new Error('Python parser script not found'));
            return;
        }

        const child = spawn(PYTHON_BIN, [PDF_PARSER_SCRIPT], {
            cwd: __dirname,
            stdio: ['pipe', 'pipe', 'pipe']
        });

        let stdout = '';
        let stderr = '';

        child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
        child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
        child.on('error', (err) => reject(err));
        child.on('close', (code) => {
            if (code !== 0) {
                reject(new Error(stderr || `Python parser exit code: ${code}`));
                return;
            }
            try {
                resolve(JSON.parse(stdout));
            } catch (err) {
                reject(new Error(`Python parser JSON decode failed: ${err.message}`));
            }
        });

        child.stdin.write(JSON.stringify(payload || {}));
        child.stdin.end();
    });
}

// 8. API 라우트
app.post('/api/search', async (req, res) => {
    try {
        const { address } = req.body;
        const response = await axios.post('https://api.hyphen.im/in0004000168', {
            kindcls: '', admin_regn1: '', cls_flag: '현행', simple_address: address, detailYn: '', limitPage: '10', pageNo: '1'
        }, { headers: { 'Content-Type': 'application/json', 'Hkey': CONFIG.HKEY, 'User-Id': CONFIG.USER_ID }, timeout: 20000 });
        res.json({ success: true, list: response.data.data ? response.data.data.list : [] });
    } catch (e) { res.status(500).json({ success: false }); }
});

app.post('/api/issue', async (req, res) => {
    try {
        const { uniqNo } = req.body;
        const response = await axios.post('https://api.hyphen.im/in0004000948', {
            userId: CONFIG.HYPHEN_ID, userPw: CONFIG.HYPHEN_PW, userPwEnc: CONFIG.HYPHEN_PW,
            searchDiv: 'uniqNo', uniqNo: uniqNo, payDiv: '0', payNo: CONFIG.PAY_NO, payPw: CONFIG.PAY_PW, payPwEnc: CONFIG.PAY_PW,
            pdfHex: 'Y', xmlYn: 'N', display: '1', cmortCheck: '', tradeCheck: '', dupChk: '', excRegYn: '', closingYn: '', kindcls: '', kindclsYn: ''
        }, { headers: { 'Content-Type': 'application/json', 'Hkey': CONFIG.HKEY, 'User-Id': CONFIG.USER_ID }, timeout: 60000 });
        const result = response.data;
        if (result.data && result.data.pdfHexString) {
            res.json({ success: true, pdfHex: result.data.pdfHexString, info: result.data.outList || [], parsedArea: extractExclusiveArea(result.data.outList) });
        } else { res.json({ success: false, msg: "발급 실패" }); }
    } catch (e) { res.status(500).json({ success: false }); }
});

app.post('/api/upload-pdf', (req, res) => {
    uploadPdf.single('pdf')(req, res, async (err) => {
        try {
            if (err) {
                res.status(400).json({ success: false, msg: err.message || '업로드 실패' });
                return;
            }

            if (!req.file || !req.file.buffer) {
                res.status(400).json({ success: false, msg: '업로드된 파일이 없습니다.' });
                return;
            }

            const pdfHex = req.file.buffer.toString('hex');
            let parsed = null;
            let parserError = null;

            try {
                const parserResult = await runPythonPdfParser({ pdfHex, pdfText: '' });
                if (parserResult && parserResult.ok) {
                    parsed = parserResult;
                } else {
                    parserError = parserResult?.error || 'Python 파서가 유효한 결과를 반환하지 않았습니다.';
                }
            } catch (parseErr) {
                parserError = parseErr.message;
            }

            res.json({
                success: true,
                fileName: req.file.originalname,
                size: req.file.size,
                pdfHex,
                parsed,
                parserError
            });
        } catch (e) {
            res.status(500).json({ success: false, msg: e.message || '업로드 처리 중 오류가 발생했습니다.' });
        }
    });
});

app.post('/api/parse-pdf', async (req, res) => {
    try {
        const { pdfHex = '', pdfText = '' } = req.body || {};

        if (!pdfHex && !pdfText) {
            res.status(400).json({ success: false, msg: 'pdfHex 또는 pdfText 중 하나는 필요합니다.' });
            return;
        }

        const parsed = await runPythonPdfParser({ pdfHex, pdfText });
        if (!parsed || parsed.ok === false) {
            res.status(422).json({
                success: false,
                msg: parsed?.error || 'Python 파싱 실패',
                parsed: parsed || null
            });
            return;
        }

        res.json({ success: true, parsed });
    } catch (e) {
        res.status(500).json({ success: false, msg: e.message || 'Python parser error' });
    }
});

// [최종 최적화] AI 분석 및 템플릿 강제 출력 라우트
app.post('/api/analyze', async (req, res) => {
    try {
        let { registryData, userInputs, pdfText } = req.body;
        const correctArea = extractExclusiveArea(Array.isArray(registryData) ? registryData : []);
        if (correctArea) userInputs.area = correctArea;

        // PDF 텍스트가 있으면 등기부 정보에 포함
        let registryInfo = '';
        if (pdfText && pdfText.length > 0) {
            // PDF 텍스트의 주요 부분만 추출 (너무 길면 잘라냄)
            registryInfo = pdfText.substring(0, 10000);
        } else if (registryData && Array.isArray(registryData) && registryData.length > 0) {
            registryInfo = JSON.stringify(registryData).substring(0, 5000);
        }

        // 템플릿 본문을 프롬프트에 직접 포함하여 AI의 뇌를 고정합니다.
        const prompt = `
        사용자가 입력한 아래 [데이터]를 바탕으로, 반드시 아래 [최종 리포트 템플릿]의 빈칸만 채워서 텍스트 전체를 출력하라. 
        설명이나 인사말은 일절 금지한다. 자릿수 검증을 철저히 하여 월 원리금이 '억 단위'로 나오는 오류를 방지하라.

        [데이터]
        소유자명: ${userInputs.ownerName || '박순호'}
        주소: ${userInputs.address || '정보 없음'}
        KB시세: ${userInputs.kbPrice}만원
        전용면적: ${userInputs.area}㎡
        ${userInputs.clientName ? `의뢰자: ${userInputs.clientName}` : ''}
        ${userInputs.regionType ? `지역구분: ${userInputs.regionType === 'A' ? '투기과열' : userInputs.regionType === 'B' ? '수도권(경기,인천)' : userInputs.regionType === 'C' ? '지방(수도권 외)' : ''}` : ''}
        기대출 내역: ${JSON.stringify(userInputs.loans)}
        등기부 정보: ${registryInfo}

        [최종 리포트 템플릿]

        ──────────────────────── 

        🏢 담백스퀘어(주) 대출비서 리포트

        ──────────────────────── 

        📍 1. 기본 정보 및 지역 분류

        의뢰자: {의뢰자} 님 대출리포트

        소유자: {소유자} 님

        주소: {전체 주소}

        지역 분류: {분류 A/B/C 중 확정된 값 하나만 표시} ({지역특성})

        KB시세: {KB시세}만원 / 전용면적: {전용면적}㎡ / 방공제액: {방공제액}만원

        ──────────────────────── 

        💳 2. 기대출 및 자산 평가

        {순위}순위. {은행명}: 원금 {원금}만원 / 채권최고액 {채권액}만원 ({비율}%)

        총 대출원금합계: {원금합계}만원

        총 채권최고액 합계: {채권최고액합계}만원

        순자산: {순자산}만원 (시세 - 총원금)

        대출비율(LTV): {LTV비율}% (현재 시세 대비 총 원금 비율)

        ──────────────────────── 

        📉 3. 현시점 예상 금리 안내

        1금융(매매): 4.3%~ / 2금융(매매): 4.0%~(특판)

        상호금융(사업자): 4.9%~ / 저축/캐피탈(후순위): 8.5%~

        ▶ 2금융권 4.0%~ 농협, 신협의 특판 금리이며 특판 소진 시 금리 상승 예상됩니다.

        ──────────────────────── 

        📊 4. 주요 시나리오별 한도 분석

        [케이스1] 생애최초 매매

        {해당 지역 [A], [B] 또는 [C] 중 확정된 규정 하나만 출력}

        한도: {C1_한도}만원 (LTV {LTV1}% 적용)

        계산식: {확정된 지역에 맞는 계산식만 선택하여 실제 수치를 대입하여 출력}

        수도권([A],[B]) 판정 시: LTV 70% 적용. 구간별 상한 적용 (15억 이하: 6억 / 15-25억: 4억 / 25억 이상: 2억 고정)

        지방([C]) 판정 시: LTV 80% 적용. 최대한도 6억 상한 적용.

        1금융: {C1_한도}만원 / 4.3% / 월 원리금 {월1} / 필요소득 약 {소득1}만원

        2금융: {C1_한도}만원 / 4.0% / 월 원리금 {월2} / 필요소득 약 {소득2}만원

        ▶ 생애최초 요건은 청약홈(www.applyhome.co.kr)에서 '주택 소유 확인' 메뉴를 통해 세대원 전원의 과거 주택 소유 이력을 조회해볼 수 있습니다.

        ▶ 1금융권은 DSR 40%, 2금융권은 DSR 50%로 한도면에서 2금융권이 유리할 수 있습니다.

        ──────────────────────── 

        [케이스2] 비생애최초 매매 0->1 (1->1 갈아타기)

        {해당 지역 [A], [B], [C] 중 확정된 규정 하나만 출력}

        한도: {C2_한도}만원 ({지역구분} 적용 / {C2_상한로직} 기준)

        계산식: {확정된 지역에 맞는 계산식만 선택하여 실제 수치를 대입하여 출력}

        [A] 지역: LTV 40% 적용 및 구간별 상한(6억/4억/2억) 적용

        [B] 지역: LTV 70% 적용 및 구간별 상한(6억/4억/2억) 적용

        [C] 지역: LTV 70% 적용 및 소득요건 충족 시 한도제한캡 없음

        1금융: {C2_한도}만원 / 4.3% / 월 원리금 {월1} / 필요소득 약 {소득1}만원

        2금융: {C2_한도}만원 / 4.0% / 월 원리금 {월2} / 필요소득 약 {소득2}만원

        ▶ 처분조건부 갈아타기의 경우 수도권은 6개월 이내 처분 및 전입 조건 필수입니다.

        ▶ 매매잔금일 이후 매도가 되는 경우, 기존 보유주택에 주택담보대출이 있는경우 DSR에 포함되어 계산됩니다.

        ──────────────────────── 

        [케이스3] 다주택자 추가주택 매수 (매수부동산 기준)

        {해당 지역 [A], [B], [C] 중 확정된 규정 하나만 출력}

        [A] 지역: LTV 0% 대출 불가. 전액 현금 매입 조건

        [B] 지역: LTV 0% 대출 불가. 전액 현금 매입 조건

        [C] 지역: LTV 60% 적용 및 DSR 충족 시 한도 제한 없음.

        계산식 (지방인 경우만): {KB시세}만원 × 60% = {한도}만원

        1금융: {한도}만원 / 4.3% / 월 원리금 {월1} / 필요소득 약 {소득1}만원

        2금융: {한도}만원 / 4.0% / 월 원리금 {월2} / 필요소득 약 {소득2}만원

        ▶ 수도권 지역 매수 시 다주택자 LTV 0%로 대출이 불가하며 전액 현금 매수만 가능합니다.

        ──────────────────────── 

        [케이스4] 생활안정자금 (기대출 채권최고액 합계 차감)

        {해당 지역 [A], [B], [C] 중 확정된 규정 하나만 출력}

        한도: {C4_한도}만원 (최대 {캡} 제한 적용)

        계산식: {확정된 지역에 맞는 계산식만 선택하여 실제 수치를 대입하여 출력}

        [A] 지역: ({KB시세} × 40%) - {총채권최고액}. 결과가 마이너스면 한도 없음 (대출 불가) / 1억 초과 시 최대 1억 상한 제한.

        [B] 지역: ({KB시세} × 70%) - {총채권최고액}. 결과가 마이너스면 한도 없음 (대출 불가) / 1억 초과 시 최대 1억 상한 제한.

        [C] 지역: ({KB시세} × 70%) - {총채권최고액}. 결과가 마이너스면 한도 없음 (대출 불가) / DSR 충족 시 상한 한도 제한 없음.

        1금융: {C4_한도}만원 / 4.3% / 월 원리금 {월1}

        2금융: {C4_한도}만원 / 4.0% / 월 원리금 {월2}

        ▶ 수도권 생활안정자금 최대한도 1억 대출규제가 시행 중입니다.

        ──────────────────────── 

        [케이스5] 전세퇴거자금 (종전규정)

        구역 판정: {주소지가 강남/서초/송파/용산이면 [종전A-4개구] 표기, 그 외면 [종전(비규제)-그 외 지역] 표기}

        ① 1주택자

        {해당 판정 구역} (LTV {LTV}%): {C5A_한도}만원 / 금융권별 금리 적용

        1금융: {C5A_한도}만원 / 4.3% / 월 원리금 {월1} / 필요소득 {소득1}만원

        2금융: {C5A_한도}만원 / 4.0% / 월 원리금 {월2} / 필요소득 {소득2}만원

        ② 다주택자

        {해당 판정 구역} (LTV {LTV}%): {C5B_한도}만원 / 금융권별 금리 적용

        1금융: {C5B_한도}만원 / 4.3% / 월 원리금 {월1} / 필요소득 {소득1}만원

        2금융: {C5B_한도}만원 / 4.0% / 월 원리금 {월2} / 필요소득 {소득2}만원

        계산식: ({KB시세}만원 × 종전 LTV%) - {총채권최고액}만원 (결과가 마이너스면 한도 없음)

        ▶ 2025.06.27 이전 소유권 이전 완료 및 전세 계약 체결 시에만 종전 규정이 적용됩니다.

        ▶ 2025.06.27 이후 소유권 이전 완료 및 전세 계약 체결 시에는 한도 제약으로 인해 일반사업자 담보대출부 전세퇴거자금 활용이 용이합니다.

        ──────────────────────── 

        ➕ 5. 사업자 및 후순위 활용

        [케이스6] 사업자 대출 후순위 추가 대출

        계산식: ({KB시세}만원 × LTV% - {방공제}만원) - {총채권최고액}만원 (결과가 마이너스면 한도 없음)

        ㅁ 상호금융 (LTV 80% - 방공제)

        최대한도: {LTV80_금액}만원 / 가용금액: {가용금액_한도}만원

        월 예상 이자: {가용금액_한도가 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 가용금액_한도 × 4.9% / 12 계산값} ({가용금액_한도가 0원 이하이거나 "한도 없음"이면 "한도 없음", 그 외에는 가용금액_한도}만원 × 4.9% / 12)

        년 예상 이자: {가용금액_한도가 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 월 예상 이자 × 12 계산값} (월 예상 이자 × 12, 이자만 납부하는 거치 방식)

        ㅣ

        ㅁ 저축/캐피탈 (LTV 90%)

        계산식: ({KB시세}만원 × 90%) - {총채권최고액}만원 (방공제 차감 없음, 결과가 마이너스면 한도 없음)

        최대한도: {LTV90_금액}만원 / 가용금액: {가용금액_한도}만원

        월 예상 이자: {가용금액_한도가 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 가용금액_한도 × 8.5% / 12 계산값} ({가용금액_한도가 0원 이하이거나 "한도 없음"이면 "한도 없음", 그 외에는 가용금액_한도}만원 × 8.5% / 12)

        년 예상 이자: {가용금액_한도가 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 월 예상 이자 × 12 계산값} (월 예상 이자 × 12, 이자만 납부하는 거치 방식)

        ▶ 사업자 담보대출은 이자만 내는 거치 방식이며, 추가 연장이 가능합니다.

        ▶ 사업자 담보대출은 DSR 소득요건이 필수가 아닙니다. (주부, 무소득자도 접수 가능)

        ──────────────────────── 

        🔄 6. 통대환 (전체 갈아타기) (기존 대출 전액 상환 조건)

        [케이스7] 사업자 대출 선순위 통대환 최대가용자금

        ㅁ 상호금융 (LTV 80% - 방공제)

        가용자금 계산식: ({KB시세}만원 × 80% - {방공제}만원) - {총원금합계}만원

        최대한도: {한도}만원 / 가용금액: {가용금액}만원 (한도 - 기대출 총 원금합계)

        월 예상 이자: {가용금액이 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 최대한도 × 4.9% / 12 계산값} ({가용금액이 0원 이하이거나 "한도 없음"이면 "한도 없음", 그 외에는 최대한도}만원 × 4.9% / 12)

        년 예상 이자: {가용금액이 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 월 예상 이자 × 12 계산값} (월 예상 이자 × 12, 이자만 납부하는 거치 방식)

        ㅣ

        ㅁ 저축/캐피탈 (LTV 90%)

        가용자금 계산식: ({KB시세}만원 × 90%) - {총원금합계}만원

        최대한도: {한도}만원 / 가용금액: {가용금액}만원 (한도 - 기대출 총 원금합계)

        월 예상 이자: {가용금액이 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 최대한도 × 8.5% / 12 계산값} ({가용금액이 0원 이하이거나 "한도 없음"이면 "한도 없음", 그 외에는 최대한도}만원 × 8.5% / 12)

        년 예상 이자: {가용금액이 0원 이하이거나 "한도 없음"이면 "0원", 그 외에는 월 예상 이자 × 12 계산값} (월 예상 이자 × 12, 이자만 납부하는 거치 방식)

        ▶ 사업자 담보대출은 이자만 내는 거치 방식이며, 추가 연장이 가능합니다.

        ▶ 선순위 통 대환으로 기대출을 모두 상환하고 신규 실행 시 실제 쓸 수 있는 가용 자금 기준입니다.

        ──────────────────────── 

        ⚠️ 안내사항

        본 리포트는 입력하신 정보와 KB시세를 기반으로 한 단순 예상치입니다.

        차주(고객)의 신용점수, 소득 상황에 따라 실제 한도 및 금리는 달라질 수 있습니다.

        정확한 심사를 위해 담당자에게 문의 바랍니다.


        📞 상담문의: 박순호 대표 (010-3950-6886)

        담백스퀘어(주) 대출비서

        ────────────────────────

        `;

        // 입력 데이터 검증
        if (!userInputs) {
            return res.status(400).json({ success: false, msg: '사용자 입력 데이터가 없습니다.' });
        }
        if (!userInputs.kbPrice || userInputs.kbPrice <= 0) {
            return res.status(400).json({ success: false, msg: 'KB 시세가 올바르지 않습니다.' });
        }

        console.log('📊 리포트 생성 시작:', {
            owner: userInputs.ownerName,
            address: userInputs.address,
            kbPrice: userInputs.kbPrice,
            area: userInputs.area,
            loansCount: userInputs.loans?.length || 0
        });

        const result = await model.generateContent(prompt);
        let finalAnalysis = result.response.text();
        
        // ──────────────────────── 이전의 쓸데없는 말을 잘라내는 안전장치
        if (finalAnalysis.includes('────────────────────────')) {
            finalAnalysis = finalAnalysis.substring(finalAnalysis.indexOf('────────────────────────'));
        }
        
        console.log('✅ 리포트 생성 완료:', { length: finalAnalysis.length });
        res.json({ success: true, analysis: finalAnalysis });
    } catch (e) { 
        console.error('❌ Analyze error:', {
            message: e.message,
            stack: e.stack,
            name: e.name,
            code: e.code
        });
        
        // Gemini API 관련 오류 처리
        let errorMsg = e.message || '분석 중 오류가 발생했습니다.';
        
        if (e.message && e.message.includes('API_KEY_INVALID')) {
            errorMsg = 'GEMINI_API_KEY가 유효하지 않습니다. 환경 변수를 확인해주세요.';
        } else if (e.message && (e.message.includes('403') || e.message.includes('PERMISSION_DENIED'))) {
            errorMsg = 'Gemini API 접근 권한이 없습니다. API 키를 확인해주세요.';
        } else if (e.message && e.message.includes('429')) {
            errorMsg = 'API 사용량 한도를 초과했습니다. 잠시 후 다시 시도해주세요.';
        } else if (e.message && e.message.includes('timeout')) {
            errorMsg = '요청 시간이 초과되었습니다. 다시 시도해주세요.';
        }
        
        res.status(500).json({ 
            success: false, 
            msg: errorMsg,
            error: process.env.NODE_ENV === 'development' ? {
                message: e.message,
                name: e.name,
                code: e.code
            } : undefined
        }); 
    }
});

app.post('/api/share', (req, res) => {
    try {
        const { pdfHex, aiText, userInputs, registryData, pdfText, metaData } = req.body;
        // 더 긴 랜덤 ID 생성 (보안 강화)
        const reportId = crypto.randomBytes(8).toString('hex');
        const savePath = path.join(REPORT_DIR, reportId);
        if (!fs.existsSync(savePath)) fs.mkdirSync(savePath);
        
        // 모든 데이터 저장
        const shareData = {
            aiText,
            userInputs,
            registryData,
            pdfText,
            metaData,
            pdfHex,
            createdAt: new Date().toISOString()
        };
        
        fs.writeFileSync(path.join(savePath, 'data.json'), JSON.stringify(shareData));
        if (pdfHex) fs.writeFileSync(path.join(savePath, 'doc.pdf'), Buffer.from(pdfHex, 'hex'));
        
        res.json({ success: true, reportId });
    } catch (e) {
        console.error('Share error:', e);
        res.status(500).json({ success: false, msg: e.message });
    }
});

// 공유된 리포트 데이터 조회 API
app.get('/api/share/:reportId', (req, res) => {
    try {
        const { reportId } = req.params;
        const dataPath = path.join(REPORT_DIR, reportId, 'data.json');
        
        if (!fs.existsSync(dataPath)) {
            return res.status(404).json({ success: false, msg: '공유된 리포트를 찾을 수 없습니다.' });
        }
        
        const shareData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        res.json({ success: true, data: shareData });
    } catch (e) {
        console.error('Get share error:', e);
        res.status(500).json({ success: false, msg: e.message });
    }
});

// 공유된 리포트의 PDF 직접 제공
app.get('/api/share/:reportId/pdf', (req, res) => {
    try {
        const { reportId } = req.params;
        const pdfPath = path.join(REPORT_DIR, reportId, 'doc.pdf');
        
        if (!fs.existsSync(pdfPath)) {
            return res.status(404).send('PDF 파일을 찾을 수 없습니다.');
        }
        
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'inline; filename="등기부등본.pdf"');
        fs.createReadStream(pdfPath).pipe(res);
    } catch (e) {
        console.error('Get PDF error:', e);
        res.status(500).send('PDF를 불러올 수 없습니다.');
    }
});

// 공유 페이지 라우트
app.get('/share/:reportId', (req, res) => {
    try {
        const { reportId } = req.params;
        const shareHtmlPath = path.join(__dirname, 'public', 'share.html');
        
        // share.html 파일이 있으면 사용, 없으면 동적으로 생성
        if (fs.existsSync(shareHtmlPath)) {
            let html = fs.readFileSync(shareHtmlPath, 'utf8');
            html = html.replace('{{REPORT_ID}}', reportId);
            res.send(html);
        } else {
            // 동적으로 HTML 생성
            const html = `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>공유된 리포트 - 담백스퀘어 대출비서</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
    <style>
        body { font-family: 'Malgun Gothic', sans-serif; }
        .prose { max-width: none; }
        .prose h1, .prose h2, .prose h3 { font-weight: bold; margin-top: 1.5em; margin-bottom: 0.5em; }
        .prose p { margin-bottom: 1em; }
        .prose ul, .prose ol { margin-left: 1.5em; margin-bottom: 1em; }
        .prose strong { font-weight: bold; }
        .prose code { background: #f3f4f6; padding: 0.2em 0.4em; border-radius: 0.25rem; }
        .prose pre { background: #f3f4f6; padding: 1em; border-radius: 0.5rem; overflow-x: auto; }
    </style>
</head>
<body class="bg-gray-50 min-h-screen">
    <div class="container mx-auto px-4 py-8 max-w-5xl">
        <div class="bg-white rounded-xl shadow-lg p-8 mb-6">
            <h1 class="text-3xl font-bold text-gray-800 mb-2">
                <i class="fa-solid fa-file-invoice-dollar text-blue-600 mr-2"></i>
                공유된 대출 분석 리포트
            </h1>
            <p class="text-gray-600 mb-6">담백스퀘어(주) 대출비서 Pro</p>
            
            <div id="loading" class="text-center py-20">
                <i class="fa-solid fa-spinner fa-spin text-5xl text-blue-600 mb-4"></i>
                <div class="text-xl font-bold text-gray-700">리포트를 불러오는 중...</div>
            </div>
            
            <div id="error" class="hidden bg-red-50 border border-red-200 rounded-lg p-6">
                <h2 class="text-red-800 font-bold mb-2"><i class="fa-solid fa-exclamation-triangle mr-2"></i>오류</h2>
                <p class="text-red-700" id="errorMsg"></p>
            </div>
            
            <div id="reportContent" class="hidden">
                <div id="reportMeta" class="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                    <h2 class="font-bold text-blue-800 mb-2">기본 정보</h2>
                    <div id="metaInfo" class="text-blue-700"></div>
                </div>
                
                <div id="aiReport" class="prose"></div>
                
                <div id="pdfSection" class="mt-6">
                    <h2 class="text-xl font-bold text-gray-800 mb-4">
                        <i class="fa-solid fa-file-pdf text-red-600 mr-2"></i>등기부 등본
                    </h2>
                    <div id="pdfViewer" class="border border-gray-300 rounded-lg overflow-hidden"></div>
                </div>
            </div>
        </div>
    </div>
    
    <script>
        const reportId = '${reportId}';
        
        async function loadSharedReport() {
            try {
                const res = await fetch('/api/share/' + reportId);
                const result = await res.json();
                
                if (!result.success) {
                    throw new Error(result.msg || '리포트를 불러올 수 없습니다.');
                }
                
                const data = result.data;
                
                // 로딩 숨기기
                document.getElementById('loading').classList.add('hidden');
                
                // 메타 정보 표시
                if (data.metaData) {
                    const metaInfo = document.getElementById('metaInfo');
                    metaInfo.innerHTML = \`
                        <p><strong>소유자:</strong> \${data.metaData.owner || '정보 없음'}</p>
                        <p><strong>주소:</strong> \${data.metaData.address || '정보 없음'}</p>
                        <p><strong>KB시세:</strong> \${data.metaData.kbPrice ? data.metaData.kbPrice.toLocaleString() + '만원' : '정보 없음'}</p>
                        <p><strong>전용면적:</strong> \${data.metaData.area || '정보 없음'}㎡</p>
                        <p><strong>생성일:</strong> \${new Date(data.metaData.date).toLocaleString('ko-KR')}</p>
                    \`;
                }
                
                // AI 리포트 표시
                if (data.aiText) {
                    const htmlContent = marked.parse(data.aiText);
                    document.getElementById('aiReport').innerHTML = \`
                        <div class="bg-white p-6 rounded-xl border border-gray-200">
                            \${htmlContent}
                        </div>
                    \`;
                }
                
                // PDF 표시 (서버에서 직접 제공)
                if (data.pdfHex) {
                    const pdfUrl = '/api/share/' + reportId + '/pdf';
                    document.getElementById('pdfViewer').innerHTML = \`
                        <iframe src="\${pdfUrl}" class="w-full h-screen min-h-[600px]" frameborder="0"></iframe>
                    \`;
                } else {
                    document.getElementById('pdfSection').classList.add('hidden');
                }
                
                // 리포트 표시
                document.getElementById('reportContent').classList.remove('hidden');
                
            } catch (e) {
                console.error(e);
                document.getElementById('loading').classList.add('hidden');
                document.getElementById('error').classList.remove('hidden');
                document.getElementById('errorMsg').textContent = e.message || '리포트를 불러오는 중 오류가 발생했습니다.';
            }
        }
        
        // 페이지 로드 시 리포트 불러오기
        loadSharedReport();
    </script>
</body>
</html>
            `;
            res.send(html.replace('{{REPORT_ID}}', reportId));
        }
    } catch (e) {
        console.error('Share page error:', e);
        res.status(500).send('공유 페이지를 불러올 수 없습니다.');
    }
});

const PORT = process.env.PORT || 8001;
app.listen(PORT, "0.0.0.0", () => {
    console.log(`🚀 대출비서 Pro 가동 (Port: ${PORT})`);
});
