let customers = [];
let products = [];
let selectedProductId = null;
let selectedProductOptionKey = null;
let latestGeneratedReport = null;
let latestReportText = '';
let latestUploadedPdfUrl = '';
let latestUploadedPdfName = '';
let latestUploadedPdfMeta = null;
let latestActiveConsultationId = '';
let isPdfProcessing = false;
let scenarioRuleTable = null;

const el = {
  customerList: document.getElementById('customerList'),
  customerCount: document.getElementById('customerCount'),
  searchInput: document.getElementById('searchInput'),
  kakaoInquiryTopBtn: document.getElementById('kakaoInquiryTopBtn'),
  analyzeBtn: document.getElementById('analyzeBtn'),
  generateReportWideBtn: document.getElementById('generateReportWideBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  ruleSettingsBtn: document.getElementById('ruleSettingsBtn'),
  autofillBtn: document.getElementById('autofillBtn'),
  kbCheckBtn: document.getElementById('kbCheckBtn'),
  openUploadedPdfBtn: document.getElementById('openUploadedPdfBtn'),
  openIrosBtn: document.getElementById('openIrosBtn'),
  kbDisplayText: document.getElementById('kbDisplayText'),
  roomDeductionDisplay: document.getElementById('roomDeductionDisplay'),
  roomDeductionMenu: document.getElementById('roomDeductionMenu'),
  roomDeductionMenuItems: document.querySelectorAll('.room-deduction-menu-item'),
  addDebtRowBtn: document.getElementById('addDebtRowBtn'),
  purchaseProducts: document.getElementById('purchaseProducts'),
  securedProducts: document.getElementById('securedProducts'),
  reportEmpty: document.getElementById('reportEmpty'),
  reportResult: document.getElementById('reportResult'),
  reportVisualPane: document.getElementById('reportVisualPane'),
  reportCopyBtn: document.getElementById('reportCopyBtn'),
  reportImageDownloadBtn: document.getElementById('reportImageDownloadBtn'),
  reportInquiryBtn: document.getElementById('reportInquiryBtn'),
  inquiryModal: document.getElementById('inquiryModal'),
  inquiryCloseBtn: document.getElementById('inquiryCloseBtn'),
  inquiryNameInput: document.getElementById('inquiryNameInput'),
  inquiryPhoneInput: document.getElementById('inquiryPhoneInput'),
  inquiryLoanTypeSelect: document.getElementById('inquiryLoanTypeSelect'),
  inquiryMessageInput: document.getElementById('inquiryMessageInput'),
  inquirySubmitBtn: document.getElementById('inquirySubmitBtn'),
  regionClass: document.getElementById('regionClass'),
  regionStatus: document.getElementById('regionStatus'),
  regionButtons: document.querySelectorAll('.region-btn'),
  debtTableBody: document.getElementById('debtTableBody'),
  uploadDropZone: document.getElementById('uploadDropZone'),
  pdfUploadInput: document.getElementById('pdfUploadInput'),
  uploadStatus: document.getElementById('uploadStatus'),
  pdfProcessingOverlay: document.getElementById('pdfProcessingOverlay'),
  parseAlert: document.getElementById('parseAlert'),
  ownerNameInput: document.getElementById('ownerNameInput'),
  settingsModal: document.getElementById('settingsModal'),
  settingsCloseBtn: document.getElementById('settingsCloseBtn'),
  settingsSaveBtn: document.getElementById('settingsSaveBtn'),
  ruleSettingsModal: document.getElementById('ruleSettingsModal'),
  ruleSettingsCloseBtn: document.getElementById('ruleSettingsCloseBtn'),
  ruleSettingsTableBody: document.getElementById('ruleSettingsTableBody'),
  ruleExtraSettingsTableBody: document.getElementById('ruleExtraSettingsTableBody'),
  ruleSettingsSaveBtn: document.getElementById('ruleSettingsSaveBtn'),
  ruleSettingsResetBtn: document.getElementById('ruleSettingsResetBtn'),
  rateVersionName: document.getElementById('rateVersionName'),
  rateEffectiveDate: document.getElementById('rateEffectiveDate'),
  rateBank1: document.getElementById('rateBank1'),
  rateBank1Recommendation: document.getElementById('rateBank1Recommendation'),
  dsrBank1: document.getElementById('dsrBank1'),
  rateBank2: document.getElementById('rateBank2'),
  rateBank2Recommendation: document.getElementById('rateBank2Recommendation'),
  dsrBank2: document.getElementById('dsrBank2'),
  rateMutual: document.getElementById('rateMutual'),
  rateMutualRecommendation: document.getElementById('rateMutualRecommendation'),
  rateSavingsCapital: document.getElementById('rateSavingsCapital'),
  rateSavingsRecommendation: document.getElementById('rateSavingsRecommendation'),
  rateSpecialNote1: document.getElementById('rateSpecialNote1'),
  rateSpecialNote2: document.getElementById('rateSpecialNote2')
};

const urlParams = new URLSearchParams(window.location.search);
const isAdminUiEnabled = urlParams.get('admin') === '1';
const adminOpenTarget = isAdminUiEnabled ? (urlParams.get('open') || '').toLowerCase() : '';
const directConsultationId = String(urlParams.get('consultationId') || '').trim();
const KAKAO_INQUIRY_URL = 'http://pf.kakao.com/_spdAX/chat';

const RATIO_PRESET_VALUES = [120, 110, 125, 115, 130, 140, 150];
const ROOM_DEDUCTION_PRESET_VALUES = [5500, 4800, 2800, 2500];
const DEFAULT_DEBT_ROW_COUNT = 5;
const RULE_STORAGE_KEY = 'loanBiseoScenarioRulesV1';
const RULE_PRODUCT_IDS = [
  'first-home',
  'non-first-home',
  'transfer-bridge',
  'multi-home-purchase',
  'living-fund-one-home',
  'living-fund-multi-home'
];
const RULE_EXTRA_CASE_IDS = ['jeonseOne', 'jeonseMulti', 'jeonseBusiness', 'businessSub', 'businessRefi'];
const RULE_EXTRA_CASE_META = {
  jeonseOne: { label: '전세퇴거(1주택자)', type: 'jeonse' },
  jeonseMulti: { label: '전세퇴거(다주택자)', type: 'jeonse' },
  jeonseBusiness: { label: '전세퇴거(사업자활용)', type: 'business' },
  businessSub: { label: '후순위 추가대출(사업자)', type: 'business' },
  businessRefi: { label: '선순위 통대환(사업자)', type: 'business' }
};
const DSR_NOT_REQUIRED_TEXT = 'DSR소득요건: 필수 아님 (소득이 낮아도 대출 가능할 수 있습니다.)';
const MANUAL_ONLY_PRODUCT_IDS = ['business-max', 'jeonse-transfer'];
const RULE_PRODUCT_TITLES = {
  'first-home': '생애최초 주택 구입 분석',
  'non-first-home': '비생애최초 (무주택 0->1주택) 분석',
  'transfer-bridge': '갈아타기(1->1) 분석',
  'multi-home-purchase': '다주택 매수 분석',
  'living-fund-one-home': '생활안정자금(1주택) 분석',
  'living-fund-multi-home': '생활안정자금(다주택) 분석'
};
const SECURED_OPTION_LAYOUT = [
  {
    split: true,
    items: [
      {
        key: 'secured-living-one',
        productId: 'living-fund-one-home',
        label: '생활안정자금 (1주택자)',
        ownedHomes: 1,
        desc: '1주택 보유',
        chipText: 'LTV40~70%, 최대1억'
      },
      {
        key: 'secured-living-multi',
        productId: 'living-fund-multi-home',
        label: '생활안정자금 (다주택자)',
        ownedHomes: 2,
        desc: '다주택 보유',
        chipText: 'LTV0~60%'
      }
    ]
  },
  {
    split: true,
    items: [
      {
        key: 'secured-jeonse-one',
        productId: 'jeonse-transfer',
        label: '전세퇴거자금대출 (1주택자)',
        ownedHomes: 1,
        desc: '종전규정 규제지역(강남,서초,송파,용산)',
        chipText: '25년 6월 27일 이전 전세계약 조건부'
      },
      {
        key: 'secured-jeonse-multi',
        productId: 'jeonse-transfer',
        label: '전세퇴거자금대출 (다주택자)',
        ownedHomes: 2,
        desc: '종전규정 규제지역(강남,서초,송파,용산)',
        chipText: '25년 6월 27일 이전 전세계약 조건부'
      }
    ]
  },
  {
    split: false,
    items: [
      {
        key: 'secured-jeonse-business',
        productId: 'jeonse-transfer',
        label: '전세퇴거자금대출 (사업자대출 활용)',
        ownedHomes: 1,
        desc: '사업자대출 활용 검토',
        chipText: '신규사업자도 발급하면서 동시진행 가능'
      }
    ]
  },
  {
    split: true,
    items: [
      {
        key: 'secured-business-sub',
        productId: 'business-max',
        label: '후순위 추가대출 (사업자대출)',
        desc: '후순위 자금 확보',
        chipText: 'LTV 80~90%'
      },
      {
        key: 'secured-business-refi',
        productId: 'business-max',
        label: '선순위로 통대환 최대한도 (사업자대출)',
        desc: '선순위 통대환 최대 가용자금 검토',
        chipText: 'LTV 80~90%'
      }
    ]
  }
];
const INQUIRY_LOAN_TYPE_FALLBACK_OPTIONS = [
  { key: 'purchase:first-home', label: '생애최초 주택 구입' },
  { key: 'purchase:non-first-home', label: '비생애최초 (무주택 0->1주택)' },
  { key: 'purchase:transfer-bridge', label: '갈아타기 (1->1주택)' },
  { key: 'purchase:multi-home-purchase', label: '다주택 매수자' },
  { key: 'secured-living-one', label: '생활안정자금 (1주택자)' },
  { key: 'secured-living-multi', label: '생활안정자금 (다주택자)' },
  { key: 'secured-jeonse-one', label: '전세퇴거자금대출 (1주택자)' },
  { key: 'secured-jeonse-multi', label: '전세퇴거자금대출 (다주택자)' },
  { key: 'secured-jeonse-business', label: '전세퇴거자금대출 (사업자대출 활용)' },
  { key: 'secured-business-sub', label: '후순위 추가대출 (사업자대출)' },
  { key: 'secured-business-refi', label: '선순위로 통대환 최대한도 (사업자대출)' }
];

function getRuleProductCanonicalTitle(productId) {
  return RULE_PRODUCT_TITLES[productId] || `${getProductDisplayName(productId)} 분석`;
}

function getDefaultExtraCaseRules() {
  return {
    jeonseOne: {
      regulatedLtvPercent: 50,
      nonRegulatedLtvPercent: 70,
      dsrDivBank1: 6.2,
      dsrDivBank2: 7.2
    },
    jeonseMulti: {
      regulatedLtvPercent: 40,
      nonRegulatedLtvPercent: 60,
      dsrDivBank1: 6.2,
      dsrDivBank2: 7.2
    },
    jeonseBusiness: {
      mutualLtvPercent: 80,
      savingsLtvPercent: 85,
      subtractBy: 'bond',
      interestBase: 'limit'
    },
    businessSub: {
      mutualLtvPercent: 80,
      savingsLtvPercent: 85,
      subtractBy: 'bond',
      interestBase: 'limit'
    },
    businessRefi: {
      mutualLtvPercent: 80,
      savingsLtvPercent: 85,
      subtractBy: 'principal',
      interestBase: 'limit_plus_principal'
    }
  };
}

function getDefaultScenarioRuleTable() {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    products: {
      'first-home': {
        title: getRuleProductCanonicalTitle('first-home'),
        regions: {
          A: {
            mode: 'tiered_caps',
            ltvPercent: 70,
            tiers: [
              { maxKbManwon: 150000, capManwon: 60000 },
              { maxKbManwon: 250000, capManwon: 40000 },
              { maxKbManwon: null, capManwon: 20000 }
            ],
            dsrDivBank1: 6.2,
            dsrDivBank2: 7.2
          },
          B: {
            mode: 'tiered_caps',
            ltvPercent: 70,
            tiers: [
              { maxKbManwon: 150000, capManwon: 60000 },
              { maxKbManwon: 250000, capManwon: 40000 },
              { maxKbManwon: null, capManwon: 20000 }
            ],
            dsrDivBank1: 6.2,
            dsrDivBank2: 7.2
          },
          C: {
            mode: 'flat_threshold_cap',
            ltvPercent: 80,
            thresholdKbManwon: 75000,
            capManwon: 60000,
            dsrDivBank1: 6.2,
            dsrDivBank2: 7.2
          }
        }
      },
      'non-first-home': {
        title: getRuleProductCanonicalTitle('non-first-home'),
        regions: {
          A: {
            mode: 'tiered_caps',
            ltvPercent: 40,
            tiers: [
              { maxKbManwon: 150000, capManwon: 60000 },
              { maxKbManwon: 250000, capManwon: 40000 },
              { maxKbManwon: null, capManwon: 20000 }
            ],
            dsrDivBank1: 6.2,
            dsrDivBank2: 7.2
          },
          B: {
            mode: 'tiered_caps',
            ltvPercent: 70,
            tiers: [
              { maxKbManwon: 150000, capManwon: 60000 },
              { maxKbManwon: 250000, capManwon: 40000 },
              { maxKbManwon: null, capManwon: 20000 }
            ],
            dsrDivBank1: 6.2,
            dsrDivBank2: 7.2
          },
          C: {
            mode: 'flat',
            ltvPercent: 70,
            dsrDivBank1: 6.2,
            dsrDivBank2: 7.2
          }
        }
      },
      'transfer-bridge': {
        title: getRuleProductCanonicalTitle('transfer-bridge'),
        regions: {
          A: { mode: 'tiered_caps', ltvPercent: 40, tiers: [{ maxKbManwon: 150000, capManwon: 60000 }, { maxKbManwon: 250000, capManwon: 40000 }, { maxKbManwon: null, capManwon: 20000 }] },
          B: { mode: 'tiered_caps', ltvPercent: 70, tiers: [{ maxKbManwon: 150000, capManwon: 60000 }, { maxKbManwon: 250000, capManwon: 40000 }, { maxKbManwon: null, capManwon: 20000 }] },
          C: { mode: 'flat', ltvPercent: 70 }
        }
      },
      'multi-home-purchase': {
        title: getRuleProductCanonicalTitle('multi-home-purchase'),
        regions: {
          A: { mode: 'blocked', ltvPercent: 0 },
          B: { mode: 'blocked', ltvPercent: 0 },
          C: { mode: 'flat', ltvPercent: 60 }
        }
      },
      'living-fund-one-home': {
        title: getRuleProductCanonicalTitle('living-fund-one-home'),
        regions: {
          A: { mode: 'flat_cap', ltvPercent: 40, capManwon: 10000 },
          B: { mode: 'flat_cap', ltvPercent: 70, capManwon: 10000 },
          C: { mode: 'flat', ltvPercent: 70 }
        }
      },
      'living-fund-multi-home': {
        title: getRuleProductCanonicalTitle('living-fund-multi-home'),
        regions: {
          A: { mode: 'blocked', ltvPercent: 0 },
          B: { mode: 'blocked', ltvPercent: 0 },
          C: { mode: 'flat', ltvPercent: 60 }
        }
      }
    },
    extraCases: getDefaultExtraCaseRules()
  };
}

if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

function numberFormat(value) {
  return Number(value || 0).toLocaleString('ko-KR');
}

function formatWon(value) {
  return `${numberFormat(value)}원`;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function onlyDigits(value) {
  return String(value || '').replace(/[^\d]/g, '');
}

function parseNumberText(value) {
  const digits = onlyDigits(value);
  return digits ? Number(digits) : 0;
}

function calculatePrincipal(bondWon, ratioPercent) {
  if (!bondWon || !ratioPercent) return 0;
  return Math.floor((bondWon * 100) / ratioPercent);
}

function extractDongLotAddress(address) {
  const text = String(address || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';

  const dongMatch = text.match(/([가-힣A-Za-z0-9]+동\s*\d+(?:-\d+)?)/);
  if (dongMatch) return dongMatch[1].replace(/\s+/g, ' ').trim();

  return '';
}

async function copyTextToClipboard(text) {
  const value = String(text || '').trim();
  if (!value) return false;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch (error) {
    // fallback below
  }

  try {
    const temp = document.createElement('textarea');
    temp.value = value;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(temp);
    return ok;
  } catch (error) {
    return false;
  }
}

function setUploadStatus(text) {
  if (el.uploadStatus) {
    el.uploadStatus.textContent = text;
  }
}

function setGenerateReportCtaAttention(active) {
  if (!el.generateReportWideBtn) return;
  el.generateReportWideBtn.classList.toggle('cta-attention', !!active);
}

function setInquiryCtaAttention(active) {
  if (!el.reportInquiryBtn) return;
  el.reportInquiryBtn.classList.toggle('cta-attention', !!active);
}

function normalizeInquiryPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function closeInquiryModal() {
  if (!el.inquiryModal) return;
  el.inquiryModal.classList.add('hidden');
  el.inquiryModal.setAttribute('aria-hidden', 'true');
}

function openInquiryModal() {
  if (!el.inquiryModal) return;
  if (el.inquiryNameInput) {
    const brokerName = valueOf('brokerName').trim();
    if (brokerName) {
      el.inquiryNameInput.value = brokerName;
    }
  }
  if (el.inquiryPhoneInput) {
    el.inquiryPhoneInput.value = normalizeInquiryPhone(el.inquiryPhoneInput.value);
  }
  renderInquiryLoanTypeOptions();
  if (el.inquiryMessageInput) {
    el.inquiryMessageInput.value = '';
  }
  el.inquiryModal.classList.remove('hidden');
  el.inquiryModal.setAttribute('aria-hidden', 'false');
  if (el.inquiryNameInput) {
    window.setTimeout(() => el.inquiryNameInput.focus(), 30);
  }
}

async function submitInquiryLead() {
  const inquirerName = String(el.inquiryNameInput?.value || '').trim();
  const contact = normalizeInquiryPhone(el.inquiryPhoneInput?.value || '');
  const loanTypeKey = String(el.inquiryLoanTypeSelect?.value || '').trim();
  const loanTypeLabel = getInquiryLoanTypeLabelByKey(loanTypeKey);
  const inquiryMessage = String(el.inquiryMessageInput?.value || '').trim();
  if (el.inquiryPhoneInput) {
    el.inquiryPhoneInput.value = contact;
  }

  if (!inquirerName) {
    alert('문의자 성함을 입력해 주세요.');
    el.inquiryNameInput?.focus();
    return;
  }
  if (!/^01[0-9]-\d{3,4}-\d{4}$/.test(contact)) {
    alert('연락처 형식을 확인해 주세요. (예: 010-1234-5678)');
    el.inquiryPhoneInput?.focus();
    return;
  }
  if (!loanTypeKey) {
    alert('대출유형을 선택해 주세요.');
    el.inquiryLoanTypeSelect?.focus();
    return;
  }
  if (!inquiryMessage) {
    alert('문의사항을 입력해 주세요.');
    el.inquiryMessageInput?.focus();
    return;
  }

  const selectedLoanType = resolveProductSelectionFromLoanTypeKey(loanTypeKey);

  const payload = {
    inquirerName,
    contactPhone: contact,
    consultationId: latestActiveConsultationId || '',
    selectedProductId: selectedLoanType.productId,
    selectedProductOptionKey: selectedLoanType.optionKey,
    loanTypeKey,
    loanTypeLabel,
    inquiryMessage,
    context: {
      brokerName: valueOf('brokerName').trim(),
      officeName: valueOf('officeName').trim(),
      customerName: valueOf('customerName').trim(),
      ownerName: valueOf('ownerNameInput').trim(),
      address: valueOf('addressInput').trim(),
      regionClass: valueOf('regionClass').trim(),
      kbManwon: numberOf('kbValue') || 0,
      roomDeductionManwon: getRoomDeductionManwon(valueOf('addressInput').trim())
    }
  };

  const prevText = el.inquirySubmitBtn?.textContent || '';
  if (el.inquirySubmitBtn) {
    el.inquirySubmitBtn.disabled = true;
    el.inquirySubmitBtn.textContent = '문의 접수 중...';
  }
  try {
    await fetchJson('/api/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    closeInquiryModal();
    setInquiryCtaAttention(false);
    alert('문의가 접수되었습니다. 담당자가 확인 후 연락드립니다.');
  } catch (error) {
    alert(error.message);
  } finally {
    if (el.inquirySubmitBtn) {
      el.inquirySubmitBtn.disabled = false;
      el.inquirySubmitBtn.textContent = prevText || '대출비서 대출전문가 문의하기';
    }
  }
}

function applyAdminOnlyControlsVisibility() {
  [el.settingsBtn, el.ruleSettingsBtn].forEach((button) => {
    if (!button) return;
    button.classList.toggle('hidden', !isAdminUiEnabled);
  });
}

function setPdfProcessingState(active) {
  isPdfProcessing = !!active;

  if (el.uploadStatus) {
    el.uploadStatus.classList.toggle('processing', isPdfProcessing);
  }

  if (el.uploadDropZone) {
    el.uploadDropZone.classList.toggle('processing', isPdfProcessing);
    el.uploadDropZone.setAttribute('aria-busy', isPdfProcessing ? 'true' : 'false');
  }

  if (el.pdfProcessingOverlay) {
    el.pdfProcessingOverlay.classList.toggle('hidden', !isPdfProcessing);
  }
}

function setLatestUploadedPdf(file) {
  if (latestUploadedPdfUrl) {
    URL.revokeObjectURL(latestUploadedPdfUrl);
  }
  latestUploadedPdfUrl = URL.createObjectURL(file);
  latestUploadedPdfName = file?.name || '업로드 파일';
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('파일 인코딩에 실패했습니다.'));
    reader.readAsDataURL(file);
  });
}

async function uploadPdfToServer(file) {
  const fileDataBase64 = await fileToDataUrl(file);
  const response = await fetchJson('/api/upload-pdf', {
    method: 'POST',
    body: JSON.stringify({
      fileName: file.name,
      fileDataBase64
    })
  });
  return response?.file || null;
}

function setParseAlert(text) {
  if (!el.parseAlert) return;
  if (!text) {
    el.parseAlert.textContent = '';
    el.parseAlert.classList.add('hidden');
    return;
  }
  el.parseAlert.textContent = text;
  el.parseAlert.classList.remove('hidden');
}

function formatManwonToKorean(manwon) {
  const value = Math.max(0, Math.floor(Number(manwon) || 0));
  if (!value) return '-';
  const eok = Math.floor(value / 10000);
  const remain = value % 10000;
  if (eok > 0 && remain > 0) return `${eok}억 ${remain}만원`;
  if (eok > 0) return `${eok}억`;
  return `${remain}만원`;
}

function updateKbDisplay() {
  if (!el.kbDisplayText) return;
  const manwon = numberOf('kbValue');
  el.kbDisplayText.textContent = `입력값: ${formatManwonToKorean(manwon)}`;
}

function calculateRoomDeductionManwon(address) {
  const text = String(address || '').replace(/\s+/g, '');
  if (!text) return 0;

  if (/(서울특별시|서울시|서울)/.test(text)) return 5500;
  if (/(수원시|인천광역시|인천시|인천|세종특별자치시|세종시|세종|용인시|화성시|김포시)/.test(text)) {
    return 4800;
  }
  if (/(안산시|광주시|파주시|이천시|평택시)/.test(text)) return 2800;
  if (/광역시/.test(text)) return 2800;
  return 2500;
}

function updateRoomDeductionOptionState(selectedManwon) {
  if (!el.roomDeductionMenuItems || !el.roomDeductionMenuItems.length) return;
  const selected = Math.floor(Number(selectedManwon) || 0);
  el.roomDeductionMenuItems.forEach((button) => {
    const value = Math.floor(Number(button.dataset.manwon) || 0);
    button.classList.toggle('active', value === selected);
  });
}

function setRoomDeductionManwon(manwon) {
  if (!el.roomDeductionDisplay) return;
  const normalized = Math.max(0, Math.floor(Number(manwon) || 0));
  el.roomDeductionDisplay.value = normalized > 0 ? `${numberFormat(normalized)}만원` : '';
  updateRoomDeductionOptionState(normalized);
}

function getRoomDeductionManwon(addressFallback = '') {
  const inputValue = el.roomDeductionDisplay ? parseNumberText(el.roomDeductionDisplay.value) : 0;
  if (inputValue > 0) return inputValue;
  return calculateRoomDeductionManwon(addressFallback);
}

function updateRoomDeductionDisplay() {
  if (!el.roomDeductionDisplay) return;
  const address = valueOf('addressInput').trim();
  const manwon = calculateRoomDeductionManwon(address);
  setRoomDeductionManwon(manwon);
}

function openRoomDeductionMenu() {
  if (!el.roomDeductionMenu) return;
  el.roomDeductionMenu.classList.remove('hidden');
}

function closeRoomDeductionMenu() {
  if (!el.roomDeductionMenu) return;
  el.roomDeductionMenu.classList.add('hidden');
}

function initRoomDeductionOptions() {
  if (el.roomDeductionDisplay) {
    el.roomDeductionDisplay.addEventListener('click', (event) => {
      event.stopPropagation();
      openRoomDeductionMenu();
    });
  }

  if (!el.roomDeductionMenuItems || !el.roomDeductionMenuItems.length) return;
  el.roomDeductionMenuItems.forEach((button) => {
    button.addEventListener('click', () => {
      const manwon = Math.floor(Number(button.dataset.manwon) || 0);
      if (!ROOM_DEDUCTION_PRESET_VALUES.includes(manwon)) return;
      setRoomDeductionManwon(manwon);
      closeRoomDeductionMenu();
    });
  });

  if (el.roomDeductionMenu) {
    el.roomDeductionMenu.addEventListener('click', (event) => {
      event.stopPropagation();
    });
  }

  document.addEventListener('click', () => {
    closeRoomDeductionMenu();
  });
}

function getProductDisplayName(productId) {
  const found = Array.isArray(products) ? products.find((item) => item.id === productId) : null;
  if (found?.name) return found.name;
  const fallback = {
    'first-home': '생애최초 주택 구입',
    'non-first-home': '비생애최초 (무주택 0->1주택)',
    'transfer-bridge': '갈아타기 (1->1주택)',
    'multi-home-purchase': '다주택 매수자',
    'living-fund-one-home': '생활안정자금 (1주택자)',
    'living-fund-multi-home': '생활안정자금 (다주택자)',
    'business-max': '최대한도 대출 (사업자대출 활용)',
    'jeonse-transfer': '전세퇴거자금대출'
  };
  return fallback[productId] || productId;
}

function isValidScenarioRuleTable(table) {
  if (!table || typeof table !== 'object') return false;
  if (!table.products || typeof table.products !== 'object') return false;

  return RULE_PRODUCT_IDS.every((productId) => {
    const product = table.products[productId];
    if (!product || typeof product !== 'object') return false;
    if (!product.regions || typeof product.regions !== 'object') return false;
    return ['A', 'B', 'C'].every((region) => {
      const cell = product.regions[region];
      return !!cell && typeof cell === 'object' && typeof cell.mode === 'string';
    });
  });
}

function normalizeScenarioExtraCaseRules(input) {
  const defaults = getDefaultExtraCaseRules();
  const source = input && typeof input === 'object' ? input : {};
  const normalized = {};

  RULE_EXTRA_CASE_IDS.forEach((caseId) => {
    const base = defaults[caseId] || {};
    const raw = source[caseId] && typeof source[caseId] === 'object' ? source[caseId] : {};
    normalized[caseId] = {
      ...base,
      ...raw
    };
  });

  return normalized;
}

function normalizeScenarioRuleTable(table) {
  const fallback = getDefaultScenarioRuleTable();
  if (!isValidScenarioRuleTable(table)) return fallback;
  const normalized = { ...table, products: { ...table.products } };
  RULE_PRODUCT_IDS.forEach((productId) => {
    const product = normalized.products[productId] || {};
    normalized.products[productId] = {
      ...product,
      title: getRuleProductCanonicalTitle(productId),
      regions: product.regions || { A: { mode: 'flat', ltvPercent: 0 }, B: { mode: 'flat', ltvPercent: 0 }, C: { mode: 'flat', ltvPercent: 0 } }
    };
  });
  normalized.extraCases = normalizeScenarioExtraCaseRules(table.extraCases);
  return normalized;
}

function getScenarioExtraCaseRule(caseId) {
  const table = scenarioRuleTable || getDefaultScenarioRuleTable();
  return table?.extraCases?.[caseId] || getDefaultExtraCaseRules()[caseId] || {};
}

function modeOptionsHtml(selectedMode) {
  const modes = ['flat', 'tiered_caps', 'flat_cap', 'flat_threshold_cap', 'blocked'];
  return modes
    .map((mode) => `<option value="${mode}" ${mode === selectedMode ? 'selected' : ''}>${mode}</option>`)
    .join('');
}

function readRuleRowNumber(row, className) {
  const input = row.querySelector(className);
  if (!input) return null;
  const raw = String(input.value || '').trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function setRuleRowInputDisabled(row, selector, disabled) {
  const input = row.querySelector(selector);
  if (!input) return;
  input.disabled = !!disabled;
}

function updateRuleRowInputState(row) {
  const mode = row.querySelector('.rule-mode')?.value || 'flat';
  const isTiered = mode === 'tiered_caps';
  const isThresholdCap = mode === 'flat_threshold_cap';
  const isFlatCap = mode === 'flat_cap';
  const isFlat = mode === 'flat';
  const isBlocked = mode === 'blocked';

  setRuleRowInputDisabled(row, '.rule-cap1', !isTiered);
  setRuleRowInputDisabled(row, '.rule-cap2', !isTiered);
  setRuleRowInputDisabled(row, '.rule-cap3', !isTiered);
  setRuleRowInputDisabled(row, '.rule-threshold', !isThresholdCap);
  setRuleRowInputDisabled(row, '.rule-cap', !(isThresholdCap || isFlatCap));
  setRuleRowInputDisabled(row, '.rule-ltv', isBlocked ? false : !(isTiered || isThresholdCap || isFlatCap || isFlat));
}

function renderRuleSettingsTable() {
  if (!el.ruleSettingsTableBody) return;
  const table = scenarioRuleTable || getDefaultScenarioRuleTable();
  const rows = [];

  RULE_PRODUCT_IDS.forEach((productId) => {
    const product = table.products?.[productId] || {};
    const title = product.title || getProductDisplayName(productId);
    ['A', 'B', 'C'].forEach((region) => {
      const rule = product.regions?.[region] || { mode: 'flat', ltvPercent: 0 };
      const tiers = Array.isArray(rule.tiers) ? rule.tiers : [];
      const cap1 = Number(tiers[0]?.capManwon) || '';
      const cap2 = Number(tiers[1]?.capManwon) || '';
      const cap3 = Number(tiers[2]?.capManwon) || '';
      const specialNote1 = String(rule.specialNote1 || '');
      const specialNote2 = String(rule.specialNote2 || '');
      const specialNote3 = String(rule.specialNote3 || '');
      const specialNote4 = String(rule.specialNote4 || '');
      rows.push(`
        <tr data-product-id="${productId}" data-region="${region}">
          <td>${escapeHtml(title)}</td>
          <td>${region}</td>
          <td><select class="rule-mode">${modeOptionsHtml(rule.mode || 'flat')}</select></td>
          <td><input class="rule-ltv" type="number" step="0.01" value="${Number(rule.ltvPercent ?? 0)}" /></td>
          <td><input class="rule-cap" type="number" step="1" value="${Number(rule.capManwon ?? '') || ''}" /></td>
          <td><input class="rule-threshold" type="number" step="1" value="${Number(rule.thresholdKbManwon ?? '') || ''}" /></td>
          <td><input class="rule-cap1" type="number" step="1" value="${cap1}" /></td>
          <td><input class="rule-cap2" type="number" step="1" value="${cap2}" /></td>
          <td><input class="rule-cap3" type="number" step="1" value="${cap3}" /></td>
          <td><input class="rule-dsr1" type="number" step="0.1" value="${Number(rule.dsrDivBank1 ?? '') || ''}" /></td>
          <td><input class="rule-dsr2" type="number" step="0.1" value="${Number(rule.dsrDivBank2 ?? '') || ''}" /></td>
          <td><input class="rule-note1" type="text" value="${escapeHtml(specialNote1)}" /></td>
          <td><input class="rule-note2" type="text" value="${escapeHtml(specialNote2)}" /></td>
          <td><input class="rule-note3" type="text" value="${escapeHtml(specialNote3)}" /></td>
          <td><input class="rule-note4" type="text" value="${escapeHtml(specialNote4)}" /></td>
        </tr>
      `);
    });
  });

  el.ruleSettingsTableBody.innerHTML = rows.join('');
  el.ruleSettingsTableBody.querySelectorAll('tr').forEach((row) => {
    const modeSelect = row.querySelector('.rule-mode');
    if (modeSelect) {
      modeSelect.addEventListener('change', () => updateRuleRowInputState(row));
    }
    updateRuleRowInputState(row);
  });

  renderRuleExtraSettingsTable();
}

function subtractByOptionsHtml(selectedValue) {
  const options = [
    { value: 'bond', label: '총채권최고액' },
    { value: 'principal', label: '총대출원금' }
  ];
  return options
    .map((item) => `<option value="${item.value}" ${item.value === selectedValue ? 'selected' : ''}>${item.label}</option>`)
    .join('');
}

function interestBaseOptionsHtml(selectedValue) {
  const options = [
    { value: 'limit', label: '대출액' },
    { value: 'limit_plus_principal', label: '대출액+총대출원금' }
  ];
  return options
    .map((item) => `<option value="${item.value}" ${item.value === selectedValue ? 'selected' : ''}>${item.label}</option>`)
    .join('');
}

function setExtraRowInputDisabled(row, selector, disabled) {
  const input = row.querySelector(selector);
  if (!input) return;
  input.disabled = !!disabled;
}

function updateExtraRuleRowInputState(row) {
  const type = String(row.dataset.type || '').trim();
  const isJeonse = type === 'jeonse';
  const isBusiness = type === 'business';

  setExtraRowInputDisabled(row, '.extra-regulated-ltv', !isJeonse);
  setExtraRowInputDisabled(row, '.extra-nonregulated-ltv', !isJeonse);
  setExtraRowInputDisabled(row, '.extra-dsr1', !isJeonse);
  setExtraRowInputDisabled(row, '.extra-dsr2', !isJeonse);

  setExtraRowInputDisabled(row, '.extra-mutual-ltv', !isBusiness);
  setExtraRowInputDisabled(row, '.extra-savings-ltv', !isBusiness);
  setExtraRowInputDisabled(row, '.extra-subtract-by', !isBusiness);
  setExtraRowInputDisabled(row, '.extra-interest-base', !isBusiness);
}

function renderRuleExtraSettingsTable() {
  if (!el.ruleExtraSettingsTableBody) return;
  const table = scenarioRuleTable || getDefaultScenarioRuleTable();
  const extraRules = normalizeScenarioExtraCaseRules(table.extraCases);
  const rows = [];

  RULE_EXTRA_CASE_IDS.forEach((caseId) => {
    const meta = RULE_EXTRA_CASE_META[caseId] || { label: caseId, type: 'business' };
    const rule = extraRules[caseId] || {};
    rows.push(`
      <tr data-case-id="${caseId}" data-type="${meta.type}">
        <td>${escapeHtml(meta.label)}</td>
        <td><input class="extra-regulated-ltv" type="number" step="0.01" value="${Number(rule.regulatedLtvPercent ?? '') || ''}" /></td>
        <td><input class="extra-nonregulated-ltv" type="number" step="0.01" value="${Number(rule.nonRegulatedLtvPercent ?? '') || ''}" /></td>
        <td><input class="extra-mutual-ltv" type="number" step="0.01" value="${Number(rule.mutualLtvPercent ?? '') || ''}" /></td>
        <td><input class="extra-savings-ltv" type="number" step="0.01" value="${Number(rule.savingsLtvPercent ?? '') || ''}" /></td>
        <td><select class="extra-subtract-by">${subtractByOptionsHtml(String(rule.subtractBy || 'bond'))}</select></td>
        <td><select class="extra-interest-base">${interestBaseOptionsHtml(String(rule.interestBase || 'limit'))}</select></td>
        <td><input class="extra-dsr1" type="number" step="0.1" value="${Number(rule.dsrDivBank1 ?? '') || ''}" /></td>
        <td><input class="extra-dsr2" type="number" step="0.1" value="${Number(rule.dsrDivBank2 ?? '') || ''}" /></td>
        <td><input class="extra-note1" type="text" value="${escapeHtml(String(rule.specialNote1 || ''))}" /></td>
        <td><input class="extra-note2" type="text" value="${escapeHtml(String(rule.specialNote2 || ''))}" /></td>
        <td><input class="extra-note3" type="text" value="${escapeHtml(String(rule.specialNote3 || ''))}" /></td>
        <td><input class="extra-note4" type="text" value="${escapeHtml(String(rule.specialNote4 || ''))}" /></td>
      </tr>
    `);
  });

  el.ruleExtraSettingsTableBody.innerHTML = rows.join('');
  el.ruleExtraSettingsTableBody.querySelectorAll('tr').forEach((row) => {
    updateExtraRuleRowInputState(row);
  });
}

function buildRuleFromRow(row) {
  const mode = row.querySelector('.rule-mode')?.value || 'flat';
  const ltvPercent = readRuleRowNumber(row, '.rule-ltv');
  const dsrDivBank1 = readRuleRowNumber(row, '.rule-dsr1');
  const dsrDivBank2 = readRuleRowNumber(row, '.rule-dsr2');

  const rule = {
    mode,
    ltvPercent: ltvPercent == null ? 0 : ltvPercent
  };
  const specialNote1 = (row.querySelector('.rule-note1')?.value || '').trim();
  const specialNote2 = (row.querySelector('.rule-note2')?.value || '').trim();
  const specialNote3 = (row.querySelector('.rule-note3')?.value || '').trim();
  const specialNote4 = (row.querySelector('.rule-note4')?.value || '').trim();
  if (specialNote1) rule.specialNote1 = specialNote1;
  if (specialNote2) rule.specialNote2 = specialNote2;
  if (specialNote3) rule.specialNote3 = specialNote3;
  if (specialNote4) rule.specialNote4 = specialNote4;
  if (dsrDivBank1 != null) rule.dsrDivBank1 = dsrDivBank1;
  if (dsrDivBank2 != null) rule.dsrDivBank2 = dsrDivBank2;

  if (mode === 'tiered_caps') {
    const cap1 = readRuleRowNumber(row, '.rule-cap1') ?? 0;
    const cap2 = readRuleRowNumber(row, '.rule-cap2') ?? 0;
    const cap3 = readRuleRowNumber(row, '.rule-cap3') ?? 0;
    rule.tiers = [
      { maxKbManwon: 150000, capManwon: cap1 },
      { maxKbManwon: 250000, capManwon: cap2 },
      { maxKbManwon: null, capManwon: cap3 }
    ];
  } else if (mode === 'flat_threshold_cap') {
    rule.thresholdKbManwon = readRuleRowNumber(row, '.rule-threshold') ?? 0;
    rule.capManwon = readRuleRowNumber(row, '.rule-cap') ?? 0;
  } else if (mode === 'flat_cap') {
    rule.capManwon = readRuleRowNumber(row, '.rule-cap') ?? 0;
  }

  return rule;
}

function collectRuleTableFromInputs() {
  const base = scenarioRuleTable || getDefaultScenarioRuleTable();
  const next = {
    version: base.version || 1,
    updatedAt: new Date().toISOString(),
    products: {},
    extraCases: normalizeScenarioExtraCaseRules(base.extraCases)
  };

  RULE_PRODUCT_IDS.forEach((productId) => {
    const baseProduct = base.products?.[productId] || {};
    next.products[productId] = {
      title: getRuleProductCanonicalTitle(productId),
      regions: { A: { mode: 'flat', ltvPercent: 0 }, B: { mode: 'flat', ltvPercent: 0 }, C: { mode: 'flat', ltvPercent: 0 } }
    };
  });

  const rows = el.ruleSettingsTableBody ? Array.from(el.ruleSettingsTableBody.querySelectorAll('tr')) : [];
  rows.forEach((row) => {
    const productId = row.dataset.productId;
    const region = row.dataset.region;
    if (!productId || !region || !next.products[productId]) return;
    next.products[productId].regions[region] = buildRuleFromRow(row);
  });

  const extraRows = el.ruleExtraSettingsTableBody ? Array.from(el.ruleExtraSettingsTableBody.querySelectorAll('tr')) : [];
  extraRows.forEach((row) => {
    const caseId = String(row.dataset.caseId || '').trim();
    const type = String(row.dataset.type || '').trim();
    if (!caseId || !RULE_EXTRA_CASE_IDS.includes(caseId)) return;
    const rule = {};
    const note1 = (row.querySelector('.extra-note1')?.value || '').trim();
    const note2 = (row.querySelector('.extra-note2')?.value || '').trim();
    const note3 = (row.querySelector('.extra-note3')?.value || '').trim();
    const note4 = (row.querySelector('.extra-note4')?.value || '').trim();
    if (type === 'jeonse') {
      rule.regulatedLtvPercent = readRuleRowNumber(row, '.extra-regulated-ltv') ?? 0;
      rule.nonRegulatedLtvPercent = readRuleRowNumber(row, '.extra-nonregulated-ltv') ?? 0;
      rule.dsrDivBank1 = readRuleRowNumber(row, '.extra-dsr1') ?? 6.2;
      rule.dsrDivBank2 = readRuleRowNumber(row, '.extra-dsr2') ?? 7.2;
    } else if (type === 'business') {
      rule.mutualLtvPercent = readRuleRowNumber(row, '.extra-mutual-ltv') ?? 80;
      rule.savingsLtvPercent = readRuleRowNumber(row, '.extra-savings-ltv') ?? 85;
      rule.subtractBy = String(row.querySelector('.extra-subtract-by')?.value || 'bond');
      rule.interestBase = String(row.querySelector('.extra-interest-base')?.value || 'limit');
    }
    if (note1) rule.specialNote1 = note1;
    if (note2) rule.specialNote2 = note2;
    if (note3) rule.specialNote3 = note3;
    if (note4) rule.specialNote4 = note4;
    next.extraCases[caseId] = {
      ...(next.extraCases[caseId] || {}),
      ...rule
    };
  });

  return next;
}

function loadScenarioRuleTable() {
  try {
    const raw = localStorage.getItem(RULE_STORAGE_KEY);
    if (!raw) {
      scenarioRuleTable = getDefaultScenarioRuleTable();
      return;
    }
    scenarioRuleTable = normalizeScenarioRuleTable(JSON.parse(raw));
  } catch (error) {
    scenarioRuleTable = getDefaultScenarioRuleTable();
  }
}

function saveScenarioRuleTableToStorage(table) {
  scenarioRuleTable = normalizeScenarioRuleTable(table);
  try {
    localStorage.setItem(RULE_STORAGE_KEY, JSON.stringify(scenarioRuleTable));
  } catch (error) {
    // ignore storage failure
  }
}

function openRuleSettingsModal() {
  if (!el.ruleSettingsModal || !el.ruleSettingsTableBody) return;
  if (!scenarioRuleTable) loadScenarioRuleTable();
  renderRuleSettingsTable();
  el.ruleSettingsModal.classList.remove('hidden');
  el.ruleSettingsModal.setAttribute('aria-hidden', 'false');
}

function closeRuleSettingsModal() {
  if (!el.ruleSettingsModal) return;
  el.ruleSettingsModal.classList.add('hidden');
  el.ruleSettingsModal.setAttribute('aria-hidden', 'true');
}

function resetRuleSettingsTable() {
  scenarioRuleTable = getDefaultScenarioRuleTable();
  renderRuleSettingsTable();
}

function saveRuleSettingsTable() {
  if (!el.ruleSettingsTableBody) return;
  const parsed = collectRuleTableFromInputs();
  if (!isValidScenarioRuleTable(parsed)) {
    alert('규칙표 구조가 올바르지 않습니다. 기본 6개 대출유형(A/B/C) 및 추가 케이스 구조를 확인하세요.');
    return;
  }
  saveScenarioRuleTableToStorage(parsed);
  closeRuleSettingsModal();
  alert('규칙표가 저장되었습니다.');
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });

  const raw = await res.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch (err) {
    if (!res.ok) {
      const hint = raw ? raw.slice(0, 140) : 'empty response';
      throw new Error(`요청 실패 (${res.status}): ${hint}`);
    }
    const hint = raw ? raw.slice(0, 140) : 'empty response';
    throw new Error(`서버 응답 JSON 파싱 실패 (${res.status}): ${hint}`);
  }

  if (!res.ok) throw new Error(data.error || data.msg || `요청 실패 (${res.status})`);
  return data;
}

async function loadConsultationSnapshotById(consultationId) {
  const id = String(consultationId || '').trim();
  if (!id) return;
  const res = await fetchJson(`/api/consultations/${encodeURIComponent(id)}`);
  restoreConsultationSnapshot(res.item || null);
}

function renderCustomers(list) {
  el.customerCount.textContent = String(list.length);
  el.customerList.innerHTML = list
    .map(
      (customer) => `
        <li class="customer-item" data-id="${customer.id}" data-consultation-id="${escapeHtml(customer.consultationId || '')}">
          <div class="customer-main">
            <strong>${customer.name || '-'} / ${customer.ownerName || '-'}</strong>
            <span>${customer.region || '미입력'}</span>
          </div>
        </li>
      `
    )
    .join('');

  document.querySelectorAll('.customer-item').forEach((item) => {
    item.addEventListener('click', async () => {
      const customer = customers.find((c) => c.id === item.dataset.id);
      if (!customer) return;

      const consultationId = String(item.dataset.consultationId || customer.consultationId || '').trim();
      if (consultationId) {
        try {
          const res = await fetchJson(`/api/consultations/${encodeURIComponent(consultationId)}`);
          restoreConsultationSnapshot(res.item || null);
          return;
        } catch (error) {
          alert(`저장된 상담 데이터를 불러오지 못했습니다: ${error.message}`);
        }
      }

      document.getElementById('customerName').value = customer.name || '';
      if (el.ownerNameInput) {
        el.ownerNameInput.value = customer.ownerName || '';
      }
      document.getElementById('addressInput').value = customer.region || '';
      autoClassifyRegionByAddress();
    });
  });
}

function mergeOwnerNameIntoCustomers(list, customerName, ownerName) {
  const name = String(customerName || '').trim();
  const owner = String(ownerName || '').trim();
  if (!Array.isArray(list)) return [];
  if (!name || !owner) return list;
  return list.map((item) => {
    if (String(item?.name || '').trim() !== name) return item;
    if (String(item?.ownerName || '').trim()) return item;
    return { ...item, ownerName: owner };
  });
}

function productCardTemplate(product, optionKey = `purchase:${product.id}`) {
  const isActive = selectedProductOptionKey === optionKey;
  const chipText = productChipText(product);
  const chipClass = chipText.length > 18 ? 'loan-chip long' : 'loan-chip';
  const displayName = product.id === 'non-first-home' ? '비생애최초 (무주택 0->1주택)' : product.name;
  return `
    <article class="loan-option ${isActive ? 'active' : ''}" data-id="${product.id}" data-key="${optionKey}">
      <div class="loan-head">
        <span class="loan-dot"></span>
        <span class="loan-name">${displayName}</span>
      </div>
      <div class="loan-desc">${product.condition || '조건 확인 필요'}</div>
      <div class="${chipClass}">${chipText}</div>
    </article>
  `;
}

function productChipText(product) {
  if (!product || !product.id) return '';
  if (product.id === 'living-fund-one-home') return 'LTV40~70%, 최대1억';
  if (product.id === 'living-fund-multi-home') return 'LTV0~60%';
  if (product.id === 'jeonse-transfer') return '25년 6월 27일 이전 전세계약 조건부';
  return `LTV ${Math.round(product.ltvMin * 100)}~${Math.round(product.ltvMax * 100)}%`;
}

function getAllSecuredOptions() {
  return SECURED_OPTION_LAYOUT.flatMap((slot) => slot.items || []);
}

function getInquiryLoanTypeOptions() {
  const options = [];
  const seen = new Set();

  const addOption = (key, label) => {
    const optionKey = String(key || '').trim();
    const optionLabel = String(label || '').trim();
    if (!optionKey || !optionLabel || seen.has(optionKey)) return;
    seen.add(optionKey);
    options.push({ key: optionKey, label: optionLabel });
  };

  const purchaseProducts = Array.isArray(products) ? products.filter((item) => item.group === 'purchase') : [];
  purchaseProducts.forEach((product) => {
    const label = product.id === 'non-first-home' ? '비생애최초 (무주택 0->1주택)' : product.name;
    addOption(`purchase:${product.id}`, label || getProductDisplayName(product.id));
  });

  getAllSecuredOptions().forEach((option) => {
    addOption(option.key, option.label || getProductDisplayName(option.productId));
  });

  if (!options.length) {
    INQUIRY_LOAN_TYPE_FALLBACK_OPTIONS.forEach((item) => addOption(item.key, item.label));
  }

  return options;
}

function getCurrentLoanTypeKey() {
  const key = String(selectedProductOptionKey || '').trim();
  if (key) return key;
  const productId = String(selectedProductId || '').trim();
  if (!productId) return '';
  return getDefaultOptionKeyForProduct(productId);
}

function getInquiryLoanTypeLabelByKey(loanTypeKey) {
  const key = String(loanTypeKey || '').trim();
  if (!key) return '';
  const hit = getInquiryLoanTypeOptions().find((item) => item.key === key);
  if (hit?.label) return hit.label;
  if (key.startsWith('purchase:')) return getProductDisplayName(key.slice('purchase:'.length));
  const securedOption = getSecuredOptionByKey(key);
  if (securedOption?.label) return securedOption.label;
  return key;
}

function resolveProductSelectionFromLoanTypeKey(loanTypeKey) {
  const key = String(loanTypeKey || '').trim();
  if (!key) return { productId: String(selectedProductId || '').trim(), optionKey: String(selectedProductOptionKey || '').trim() };
  if (key.startsWith('purchase:')) {
    const productId = key.slice('purchase:'.length).trim();
    return { productId, optionKey: key };
  }
  const securedOption = getSecuredOptionByKey(key);
  if (securedOption) return { productId: securedOption.productId, optionKey: key };
  const productId = String(selectedProductId || '').trim();
  return { productId, optionKey: key };
}

function renderInquiryLoanTypeOptions() {
  if (!el.inquiryLoanTypeSelect) return;
  const options = getInquiryLoanTypeOptions();
  const selectedKey = getCurrentLoanTypeKey();
  el.inquiryLoanTypeSelect.innerHTML = '';
  options.forEach((item) => {
    const optionEl = document.createElement('option');
    optionEl.value = item.key;
    optionEl.textContent = item.label;
    el.inquiryLoanTypeSelect.appendChild(optionEl);
  });
  if (options.some((item) => item.key === selectedKey)) {
    el.inquiryLoanTypeSelect.value = selectedKey;
  } else if (options[0]) {
    el.inquiryLoanTypeSelect.value = options[0].key;
  }
}

function getSecuredOptionByKey(key) {
  const target = String(key || '').trim();
  if (!target) return null;
  return getAllSecuredOptions().find((item) => item.key === target) || null;
}

function getDefaultOptionKeyForProduct(productId) {
  const pid = String(productId || '').trim();
  if (!pid) return '';
  const purchaseHit = products.find((item) => item.group === 'purchase' && item.id === pid);
  if (purchaseHit) return `purchase:${pid}`;
  const securedHit = getAllSecuredOptions().find((item) => item.productId === pid);
  return securedHit ? securedHit.key : `purchase:${pid}`;
}

function securedOptionCardTemplate(option) {
  const product = products.find((item) => item.id === option.productId) || null;
  const isActive = selectedProductOptionKey === option.key;
  const chipText = option.chipText || productChipText(product);
  const chipClass = chipText.length > 18 ? 'loan-chip long' : 'loan-chip';
  const desc = option.desc || product?.condition || '조건 확인 필요';
  const ownedHomesAttr =
    Number.isFinite(Number(option.ownedHomes)) && Number(option.ownedHomes) > 0 ? ` data-owned-homes="${Number(option.ownedHomes)}"` : '';

  return `
    <article class="loan-option secured-option ${isActive ? 'active' : ''}" data-id="${option.productId}" data-key="${option.key}"${ownedHomesAttr}>
      <div class="loan-head">
        <span class="loan-dot"></span>
        <span class="loan-name">${option.label}</span>
      </div>
      <div class="loan-desc">${desc}</div>
      <div class="${chipClass}">${chipText}</div>
    </article>
  `;
}

function renderSecuredOptions() {
  if (!el.securedProducts) return;
  const html = SECURED_OPTION_LAYOUT.map((slot) => {
    const slotClass = slot.split ? 'secured-slot split' : 'secured-slot single';
    return `<div class="${slotClass}">${(slot.items || []).map(securedOptionCardTemplate).join('')}</div>`;
  }).join('');
  el.securedProducts.innerHTML = `<div class="secured-layout">${html}</div>`;
}

function renderProducts() {
  const purchase = products.filter((item) => item.group === 'purchase');
  el.purchaseProducts.innerHTML = purchase.map((item) => productCardTemplate(item, `purchase:${item.id}`)).join('');
  renderSecuredOptions();

  document.querySelectorAll('.loan-option').forEach((card) => {
    card.addEventListener('click', () => {
      selectedProductId = card.dataset.id;
      selectedProductOptionKey = String(card.dataset.key || '').trim() || getDefaultOptionKeyForProduct(selectedProductId);
      const ownedHomesValue = String(card.dataset.ownedHomes || '').trim();
      if (ownedHomesValue) {
        document.getElementById('ownedHomes').value = String(Number(ownedHomesValue) || 1);
      }
      renderProducts();
      if (latestGeneratedReport) {
        renderFullReport({ report: latestGeneratedReport });
      }
    });
  });
}

function valueOf(id) {
  return document.getElementById(id).value;
}

function numberOf(id) {
  return Number(valueOf(id) || 0);
}

function resolveRatePercent(reportRate, inputId, fallback = 0) {
  const input = document.getElementById(inputId);
  const raw = String(input?.value ?? '').trim();
  if (raw !== '') {
    const inputValue = Number(raw);
    if (Number.isFinite(inputValue)) return inputValue;
  }
  const reportValue = Number(reportRate);
  if (Number.isFinite(reportValue)) return reportValue;
  return fallback;
}

function resolveRateRecommendation(reportRecommendation, inputId) {
  const input = document.getElementById(inputId);
  const inputValue = String(input?.value || '').trim();
  const reportValue = String(reportRecommendation || '').trim();
  return inputValue || reportValue || '-';
}

function resolveRateSpecialNote(reportSpecialNote, inputId) {
  const input = document.getElementById(inputId);
  const inputValue = String(input?.value || '').trim();
  const reportValue = String(reportSpecialNote || '').trim();
  return inputValue || reportValue || '-';
}

function formatWonToManwonNumber(won) {
  return numberFormat(Math.floor((Number(won) || 0) / 10000));
}

function escapeHtmlForPre(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function regionClassLabel(value) {
  if (value === 'A') return '[A] 투기과열 지구';
  if (value === 'B') return '[B] 수도권 비규제';
  if (value === 'C') return '[C] 수도권 외 비규제';
  return String(value || '-');
}

function formatEokManwonFromWon(won) {
  const raw = Math.floor(Number(won) || 0);
  const sign = raw < 0 ? '-' : '';
  const manwon = Math.floor(Math.abs(raw) / 10000);
  const eok = Math.floor(manwon / 10000);
  const remain = manwon % 10000;

  if (eok > 0 && remain > 0) return `${sign}${numberFormat(eok)}억 ${numberFormat(remain)}만원`;
  if (eok > 0) return `${sign}${numberFormat(eok)}억`;
  return `${sign}${numberFormat(remain)}만원`;
}

function formatIncomeManwonWithEok(manwonValue) {
  const value = Math.max(0, Math.round(Number(manwonValue) || 0));
  const eok = Math.floor(value / 10000);
  const remain = value % 10000;
  if (eok > 0 && remain > 0) return `${numberFormat(eok)}억 ${numberFormat(remain)}만원`;
  if (eok > 0) return `${numberFormat(eok)}억 원`;
  return `${numberFormat(value)}만원`;
}

function ltvRatioText(totalPrincipalWon, kbValueWon) {
  const kb = Number(kbValueWon) || 0;
  const principal = Number(totalPrincipalWon) || 0;
  if (kb <= 0) return '0.0';
  return ((principal / kb) * 100).toFixed(1);
}

function monthlyPaymentWon(principalWon, annualRatePercent, years) {
  const principal = Math.max(0, Number(principalWon) || 0);
  const n = Math.max(1, (Number(years) || 30) * 12);
  const r = (Number(annualRatePercent) || 0) / 100 / 12;
  if (principal <= 0) return 0;
  if (r === 0) return Math.round(principal / n);
  return Math.round((principal * r) / (1 - Math.pow(1 + r, -n)));
}

function formatMonthlyManwonText(won) {
  const value = Math.round((Number(won) || 0) / 10000);
  return value > 0 ? `약 ${numberFormat(value)}만원` : '0원';
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(value, maxLen = 42) {
  const text = String(value || '').trim();
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(0, maxLen - 1))}…`;
}

function formatDateDot(dateValue) {
  const date = dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(date.getTime())) return '-';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

function getScenarioRule(productId, regionClass) {
  const region = ['A', 'B', 'C'].includes(regionClass) ? regionClass : 'A';
  const table = scenarioRuleTable || getDefaultScenarioRuleTable();
  return table?.products?.[productId]?.regions?.[region] || null;
}

function getScenarioRuleProductTitle(productId) {
  return getRuleProductCanonicalTitle(productId);
}

function getLegacyJeonseOptionType(optionKey = selectedProductOptionKey) {
  const key = String(optionKey || '').trim();
  if (key === 'secured-jeonse-one') return 'one';
  if (key === 'secured-jeonse-multi') return 'multi';
  if (key === 'secured-jeonse-business') return 'business';
  return null;
}

function isLegacyJeonseAutoCase(productId = selectedProductId, optionKey = selectedProductOptionKey) {
  return productId === 'jeonse-transfer' && !!getLegacyJeonseOptionType(optionKey);
}

function isLegacyJeonseBusinessCase(productId = selectedProductId, optionKey = selectedProductOptionKey) {
  return productId === 'jeonse-transfer' && getLegacyJeonseOptionType(optionKey) === 'business';
}

function getBusinessOptionType(optionKey = selectedProductOptionKey) {
  const key = String(optionKey || '').trim();
  if (key === 'secured-business-sub') return 'sub';
  if (key === 'secured-business-refi') return 'refi';
  return null;
}

function isBusinessAutoCase(productId = selectedProductId, optionKey = selectedProductOptionKey) {
  return productId === 'business-max' && !!getBusinessOptionType(optionKey);
}

function classifyLegacyJeonseZoneForDisplay(address) {
  const text = String(address || '').replace(/\s+/g, '');
  const isSeoul = /(서울특별시|서울시|서울)/.test(text);
  const isCoreDistrict = /(강남구|서초구|송파구|용산구)/.test(text);
  const isRegulated = isSeoul && isCoreDistrict;
  return {
    isRegulated,
    label: isRegulated
      ? '[종전 규제지역(강남,서초,송파,용산)]'
      : '[종전 비규제지역(강남,서초,송파,용산 외)]'
  };
}

function calculateLegacyJeonseLimit(kbValueWon, totalBondWon, address, optionType = getLegacyJeonseOptionType()) {
  const kbWon = Math.max(0, Math.floor(Number(kbValueWon) || 0));
  const bondWon = Math.max(0, Math.floor(Number(totalBondWon) || 0));
  const zone = classifyLegacyJeonseZoneForDisplay(address);
  const caseId = optionType === 'multi' ? 'jeonseMulti' : 'jeonseOne';
  const caseRule = getScenarioExtraCaseRule(caseId);
  const ltvPercent = zone.isRegulated
    ? Number(caseRule.regulatedLtvPercent ?? 0)
    : Number(caseRule.nonRegulatedLtvPercent ?? 0);
  const ltvBaseWon = Math.floor((kbWon * ltvPercent) / 100);
  const availableBeforeClampWon = ltvBaseWon - bondWon;
  const limitWon = Math.max(0, availableBeforeClampWon);
  return {
    ...zone,
    optionType: optionType === 'multi' ? 'multi' : 'one',
    caseRule,
    ltvPercent,
    kbWon,
    bondWon,
    ltvBaseWon,
    availableBeforeClampWon,
    limitWon
  };
}

function monthlyInterestWon(principalWon, annualRatePercent) {
  const principal = Math.max(0, Number(principalWon) || 0);
  const rate = (Number(annualRatePercent) || 0) / 100;
  return Math.round((principal * rate) / 12);
}

function calculateLegacyJeonseBusinessLimits(kbValueWon, totalBondWon, roomDeductionManwon) {
  const kbWon = Math.max(0, Math.floor(Number(kbValueWon) || 0));
  const bondWon = Math.max(0, Math.floor(Number(totalBondWon) || 0));
  const roomDeductionWon = Math.max(0, Math.floor(Number(roomDeductionManwon) || 0) * 10000);
  const caseRule = getScenarioExtraCaseRule('jeonseBusiness');
  const mutualLtvPercent = Number(caseRule.mutualLtvPercent ?? 80);
  const savingsLtvPercent = Number(caseRule.savingsLtvPercent ?? 85);
  const subtractBy = String(caseRule.subtractBy || 'bond');
  const subtractBaseWon = subtractBy === 'principal' ? 0 : bondWon;

  const mutualBaseWon = Math.floor((kbWon * mutualLtvPercent) / 100) - roomDeductionWon;
  const mutualAvailableBeforeClampWon = mutualBaseWon - subtractBaseWon;
  const mutualLimitWon = Math.max(0, mutualAvailableBeforeClampWon);

  const savingsBaseWon = Math.floor((kbWon * savingsLtvPercent) / 100);
  const savingsAvailableBeforeClampWon = savingsBaseWon - subtractBaseWon;
  const savingsLimitWon = Math.max(0, savingsAvailableBeforeClampWon);

  return {
    caseRule,
    mutualLtvPercent,
    savingsLtvPercent,
    kbWon,
    bondWon,
    roomDeductionWon,
    mutualBaseWon,
    mutualAvailableBeforeClampWon,
    mutualLimitWon,
    savingsBaseWon,
    savingsAvailableBeforeClampWon,
    savingsLimitWon,
    bestLimitWon: Math.max(mutualLimitWon, savingsLimitWon)
  };
}

function calculateBusinessOptionLimits(
  kbValueWon,
  totalBondWon,
  totalPrincipalWon,
  roomDeductionManwon,
  optionType = getBusinessOptionType()
) {
  const kbWon = Math.max(0, Math.floor(Number(kbValueWon) || 0));
  const bondWon = Math.max(0, Math.floor(Number(totalBondWon) || 0));
  const principalWon = Math.max(0, Math.floor(Number(totalPrincipalWon) || 0));
  const roomDeductionWon = Math.max(0, Math.floor(Number(roomDeductionManwon) || 0) * 10000);
  const isRefi = optionType === 'refi';
  const caseId = isRefi ? 'businessRefi' : 'businessSub';
  const caseRule = getScenarioExtraCaseRule(caseId);
  const mutualLtvPercent = Number(caseRule.mutualLtvPercent ?? 80);
  const savingsLtvPercent = Number(caseRule.savingsLtvPercent ?? 85);
  const subtractBy = String(caseRule.subtractBy || (isRefi ? 'principal' : 'bond'));
  const interestBase = String(caseRule.interestBase || (isRefi ? 'limit_plus_principal' : 'limit'));

  const mutualBaseWon = Math.floor((kbWon * mutualLtvPercent) / 100) - roomDeductionWon;
  const savingsBaseWon = Math.floor((kbWon * savingsLtvPercent) / 100);

  const subtractBaseWon = subtractBy === 'principal' ? principalWon : bondWon;
  const mutualAvailableBeforeClampWon = mutualBaseWon - subtractBaseWon;
  const savingsAvailableBeforeClampWon = savingsBaseWon - subtractBaseWon;
  const mutualLimitWon = Math.max(0, mutualAvailableBeforeClampWon);
  const savingsLimitWon = Math.max(0, savingsAvailableBeforeClampWon);

  const includePrincipalForInterest = interestBase === 'limit_plus_principal';
  const mutualInterestPrincipalWon =
    includePrincipalForInterest && mutualLimitWon > 0 ? mutualLimitWon + principalWon : mutualLimitWon;
  const savingsInterestPrincipalWon =
    includePrincipalForInterest && savingsLimitWon > 0 ? savingsLimitWon + principalWon : savingsLimitWon;

  return {
    caseRule,
    mutualLtvPercent,
    savingsLtvPercent,
    subtractBy,
    interestBase,
    optionType: isRefi ? 'refi' : 'sub',
    kbWon,
    bondWon,
    principalWon,
    roomDeductionWon,
    mutualBaseWon,
    savingsBaseWon,
    mutualAvailableBeforeClampWon,
    savingsAvailableBeforeClampWon,
    mutualLimitWon,
    savingsLimitWon,
    mutualInterestPrincipalWon,
    savingsInterestPrincipalWon,
    bestLimitWon: Math.max(mutualLimitWon, savingsLimitWon)
  };
}

function calculateLimitByScenarioRule(rule, kbValueWon, defaultLtvPercent = 0) {
  const kbWon = Math.max(0, Math.floor(Number(kbValueWon) || 0));
  const ltvPercent = Number(rule?.ltvPercent ?? defaultLtvPercent) || 0;
  const baseLimitWon = Math.floor((kbWon * ltvPercent) / 100);

  if (!rule || !rule.mode) {
    return { baseLimitWon, limitWon: baseLimitWon, ltvPercent };
  }

  if (rule.mode === 'blocked') {
    return { baseLimitWon, limitWon: 0, ltvPercent };
  }

  if (rule.mode === 'flat') {
    return { baseLimitWon, limitWon: baseLimitWon, ltvPercent };
  }

  if (rule.mode === 'flat_cap') {
    const capWon = Math.max(0, Math.floor((Number(rule.capManwon) || 0) * 10000));
    const limitWon = capWon > 0 ? Math.min(baseLimitWon, capWon) : baseLimitWon;
    return { baseLimitWon, limitWon, ltvPercent };
  }

  if (rule.mode === 'flat_threshold_cap') {
    const thresholdWon = Math.max(0, Math.floor((Number(rule.thresholdKbManwon) || 0) * 10000));
    const capWon = Math.max(0, Math.floor((Number(rule.capManwon) || 0) * 10000));
    const limitWon = thresholdWon > 0 && kbWon > thresholdWon && capWon > 0 ? Math.min(baseLimitWon, capWon) : baseLimitWon;
    return { baseLimitWon, limitWon, ltvPercent };
  }

  if (rule.mode === 'tiered_caps') {
    const kbManwon = Math.floor(kbWon / 10000);
    const tiers = Array.isArray(rule.tiers) ? rule.tiers : [];
    let capManwon = 0;
    for (const tier of tiers) {
      const maxKbManwon = tier?.maxKbManwon;
      if (maxKbManwon == null || kbManwon <= Number(maxKbManwon)) {
        capManwon = Number(tier?.capManwon) || 0;
        break;
      }
    }
    const capWon = Math.max(0, Math.floor(capManwon * 10000));
    const limitWon = capWon > 0 ? Math.min(baseLimitWon, capWon) : baseLimitWon;
    return { baseLimitWon, limitWon, ltvPercent };
  }

  return { baseLimitWon, limitWon: baseLimitWon, ltvPercent };
}

function buildRuleModeDescriptionLines(rule, calc) {
  const lines = [];
  const ltvText = `${numberFormat(calc.ltvPercent)}%`;
  const capText = (manwon) => `${numberFormat(Math.floor(Number(manwon) || 0))}만원`;
  const thresholdText = (manwon) => `${numberFormat(Math.floor(Number(manwon) || 0))}만원`;
  const capAsEokText = (manwon) => {
    const value = Math.max(0, Math.floor(Number(manwon) || 0));
    const eok = Math.floor(value / 10000);
    const remain = value % 10000;
    if (eok > 0 && remain === 0) return `${numberFormat(eok)}억 원`;
    if (eok > 0 && remain > 0) return `${numberFormat(eok)}억 ${numberFormat(remain)}만원`;
    return `${numberFormat(value)}만원`;
  };

  switch (rule?.mode) {
    case 'blocked':
      lines.push('한도: 해당 지역 규정상 대출 불가');
      break;
    case 'tiered_caps': {
      lines.push(`한도: KB시세 × LTV ${ltvText} 비례 계산 + 구간 상한 적용`);
      const tiers = Array.isArray(rule?.tiers) ? rule.tiers : [];
      const firstMax = Number(tiers[0]?.maxKbManwon || 0);
      const secondMax = Number(tiers[1]?.maxKbManwon || 0);
      if (tiers[0]) {
        lines.push(
          `구간1: KB시세 ${thresholdText(firstMax)} 이하 => 최대 ${capAsEokText(tiers[0].capManwon)}`
        );
      }
      if (tiers[1]) {
        lines.push(
          `구간2: KB시세 ${thresholdText(firstMax)}~${thresholdText(secondMax)} 이하 => 최대 ${capAsEokText(
            tiers[1].capManwon
          )}`
        );
      }
      if (tiers[2]) {
        lines.push(`구간3: KB시세 ${thresholdText(secondMax)} 초과 => 최대 ${capAsEokText(tiers[2].capManwon)}`);
      }
      break;
    }
    case 'flat_cap':
      lines.push(`한도: KB시세 × LTV ${ltvText} 비례 계산 후 최대 ${capText(rule?.capManwon)} 상한 적용`);
      break;
    case 'flat_threshold_cap':
      lines.push(`한도: KB시세 × LTV ${ltvText} 비례 계산`);
      lines.push(
        `단, KB시세 ${thresholdText(rule?.thresholdKbManwon)} 초과 시 최대 ${capText(rule?.capManwon)} 상한 적용`
      );
      break;
    case 'flat':
    default:
      lines.push(`한도: KB시세 × LTV ${ltvText} 비례 계산`);
      break;
  }

  return lines;
}

function appendReportDisclaimer(lines) {
  lines.push('────────────────────────');
  lines.push('⚠️ 안내사항');
  lines.push('');
  lines.push('본 리포트는 입력하신 정보와 KB시세를 기반으로 한 단순 예상치입니다.');
  lines.push('차주(고객)의 신용점수, 소득 상황에 따라 실제 한도 및 금리는 달라질 수 있습니다.');
  lines.push('정확한 심사를 위해 담당자에게 문의 바랍니다.');
  lines.push('');
  lines.push('📞 대출비서 박순호 대표 (010-3950-6886)');
  lines.push('담백스퀘어(주) 대출비서');
  lines.push('────────────────────────');
}

function appendRuleSpecialNotes(lines, rule) {
  const note1 = String(rule?.specialNote1 || '').trim();
  const note2 = String(rule?.specialNote2 || '').trim();
  const note3 = String(rule?.specialNote3 || '').trim();
  const note4 = String(rule?.specialNote4 || '').trim();
  if (note1) lines.push(`특이사항1: ${note1}`);
  if (note2) lines.push(`특이사항2: ${note2}`);
  if (note3) lines.push(`특이사항3: ${note3}`);
  if (note4) lines.push(`특이사항4: ${note4}`);
}

function isLivingFundProduct(productId) {
  return productId === 'living-fund-one-home' || productId === 'living-fund-multi-home';
}

function calculateLivingFundLimitByRule(rule, kbValueWon, totalBondWon) {
  const kbWon = Math.max(0, Math.floor(Number(kbValueWon) || 0));
  const bondWon = Math.max(0, Math.floor(Number(totalBondWon) || 0));
  const ltvPercent = Number(rule?.ltvPercent || 0);
  const ltvBaseWon = Math.floor((kbWon * ltvPercent) / 100);
  const availableBeforeCapWon = Math.max(0, ltvBaseWon - bondWon);

  if (!rule || !rule.mode || rule.mode === 'blocked') {
    return { ltvPercent, ltvBaseWon, availableBeforeCapWon, limitWon: 0 };
  }

  let limitWon = availableBeforeCapWon;
  if (rule.mode === 'flat_cap') {
    const capWon = Math.max(0, Math.floor((Number(rule.capManwon) || 0) * 10000));
    if (capWon > 0) limitWon = Math.min(limitWon, capWon);
  } else if (rule.mode === 'flat_threshold_cap') {
    const thresholdWon = Math.max(0, Math.floor((Number(rule.thresholdKbManwon) || 0) * 10000));
    const capWon = Math.max(0, Math.floor((Number(rule.capManwon) || 0) * 10000));
    if (thresholdWon > 0 && kbWon > thresholdWon && capWon > 0) limitWon = Math.min(limitWon, capWon);
  } else if (rule.mode === 'tiered_caps') {
    const kbManwon = Math.floor(kbWon / 10000);
    const tiers = Array.isArray(rule.tiers) ? rule.tiers : [];
    let capManwon = 0;
    for (const tier of tiers) {
      const maxKbManwon = tier?.maxKbManwon;
      if (maxKbManwon == null || kbManwon <= Number(maxKbManwon)) {
        capManwon = Number(tier?.capManwon) || 0;
        break;
      }
    }
    const capWon = Math.max(0, Math.floor(capManwon * 10000));
    if (capWon > 0) limitWon = Math.min(limitWon, capWon);
  }

  return { ltvPercent, ltvBaseWon, availableBeforeCapWon, limitWon: Math.max(0, limitWon) };
}

function appendRuleDrivenCaseSection(lines, productId, regionClass, kbValueWon, rateBank1, rateBank2, totalBondWon) {
  const rule = getScenarioRule(productId, regionClass);
  const title = getScenarioRuleProductTitle(productId);
  const calc = calculateLimitByScenarioRule(rule, kbValueWon, Number(rule?.ltvPercent || 0));
  const livingFundCalc = isLivingFundProduct(productId)
    ? calculateLivingFundLimitByRule(rule, kbValueWon, totalBondWon)
    : null;
  const limitWon = livingFundCalc ? livingFundCalc.limitWon : calc.limitWon;
  const ltvPercent = livingFundCalc ? livingFundCalc.ltvPercent : calc.ltvPercent;
  const years = 30;
  const bank1MonthlyWon = monthlyPaymentWon(limitWon, rateBank1, years);
  const bank2MonthlyWon = monthlyPaymentWon(limitWon, rateBank2, years);
  const dsrDivBank1 = Number(rule?.dsrDivBank1 || 6.2);
  const dsrDivBank2 = Number(rule?.dsrDivBank2 || 7.2);
  const bank1IncomeNeed = (limitWon / 10000) / dsrDivBank1;
  const bank2IncomeNeed = (limitWon / 10000) / dsrDivBank2;

  lines.push(`📊 3. ${title}`);
  lines.push(`지역 분류: ${regionClassLabel(regionClass)} (LTV ${numberFormat(ltvPercent)}%)`);
  if (livingFundCalc) {
    lines.push(`한도: (KB시세 × LTV ${numberFormat(ltvPercent)}%) - 총 채권최고액`);
    if (rule?.mode === 'flat_cap' && Number(rule?.capManwon || 0) > 0) {
      lines.push(`상한: 최대 ${numberFormat(Math.floor(Number(rule.capManwon) || 0))}만원 적용`);
    }
    lines.push(
      `계산식: (${formatEokManwonFromWon(kbValueWon)} × ${numberFormat(ltvPercent)}%) - ${formatEokManwonFromWon(
        totalBondWon
      )} = ${formatEokManwonFromWon(livingFundCalc.availableBeforeCapWon)}`
    );
  } else {
    buildRuleModeDescriptionLines(rule, calc).forEach((line) => lines.push(line));
  }
  const limitText = limitWon > 0 ? formatEokManwonFromWon(limitWon) : '한도 없음 (대출 불가)';
  const bank1IncomeNeedRounded = Math.round(bank1IncomeNeed);
  const bank2IncomeNeedRounded = Math.round(bank2IncomeNeed);
  lines.push(`대출액: ${limitText}`);
  lines.push(
    `1금융권 / ${limitText} / ${rateBank1.toFixed(
      1
    )}% / 월 원리금: ${formatMonthlyManwonText(bank1MonthlyWon)}(대출기간 30년 가정)`
  );
  lines.push(
    `DSR40%소득요건: 약 연소득 ${formatIncomeManwonWithEok(bank1IncomeNeedRounded)} 이상필요(기존 아무런 대출이 없다는 가정)`
  );
  lines.push(
    `2금융권 / ${limitText} / ${rateBank2.toFixed(
      1
    )}% / 월 원리금: ${formatMonthlyManwonText(bank2MonthlyWon)}(대출기간 30년 가정)`
  );
  lines.push(
    `DSR50%소득요건: 약 연소득 ${formatIncomeManwonWithEok(bank2IncomeNeedRounded)} 이상필요(기존 아무런 대출이 없다는 가정)`
  );
  appendRuleSpecialNotes(lines, rule);
  lines.push('');
}

function appendLegacyJeonseSection(lines, kbValueWon, rateBank1, rateBank2, totalBondWon, address, optionType) {
  const calc = calculateLegacyJeonseLimit(kbValueWon, totalBondWon, address, optionType);
  const dsrDivBank1 = Number(calc.caseRule?.dsrDivBank1 || 6.2);
  const dsrDivBank2 = Number(calc.caseRule?.dsrDivBank2 || 7.2);
  const note1 = String(calc.caseRule?.specialNote1 || '').trim();
  const note2 = String(calc.caseRule?.specialNote2 || '').trim();
  const note3 = String(calc.caseRule?.specialNote3 || '').trim();
  const note4 = String(calc.caseRule?.specialNote4 || '').trim();
  const limitText = calc.limitWon > 0 ? formatEokManwonFromWon(calc.limitWon) : '한도 없음 (대출 불가)';
  const bank1MonthlyWon = monthlyPaymentWon(calc.limitWon, rateBank1, 30);
  const bank2MonthlyWon = monthlyPaymentWon(calc.limitWon, rateBank2, 30);
  const bank1IncomeNeedRounded = Math.round((calc.limitWon / 10000) / dsrDivBank1);
  const bank2IncomeNeedRounded = Math.round((calc.limitWon / 10000) / dsrDivBank2);
  const caseLabel = calc.optionType === 'multi' ? '전세퇴거자금대출 (다주택자)' : '전세퇴거자금대출 (1주택자)';

  lines.push(`📊 3. ${caseLabel} 분석`);
  lines.push(`적용 규정: ${calc.label}`);
  lines.push(`한도: KB시세 × LTV ${calc.ltvPercent}%`);
  lines.push(
    `대출액: (${formatEokManwonFromWon(kbValueWon)} × ${calc.ltvPercent}%) - ${formatEokManwonFromWon(totalBondWon)} = ${limitText}`
  );
  lines.push(
    `1금융권 / ${limitText} / ${rateBank1.toFixed(
      1
    )}% / 월 원리금: ${formatMonthlyManwonText(bank1MonthlyWon)}(대출기간 30년 가정)`
  );
  lines.push(
    `DSR40%소득요건: 약 연소득 ${formatIncomeManwonWithEok(bank1IncomeNeedRounded)} 이상필요(기존 아무런 대출이 없다는 가정)`
  );
  lines.push(
    `2금융권 / ${limitText} / ${rateBank2.toFixed(
      1
    )}% / 월 원리금: ${formatMonthlyManwonText(bank2MonthlyWon)}(대출기간 30년 가정)`
  );
  lines.push(
    `DSR50%소득요건: 약 연소득 ${formatIncomeManwonWithEok(bank2IncomeNeedRounded)} 이상필요(기존 아무런 대출이 없다는 가정)`
  );
  if (note1) lines.push(`특이사항1: ${note1}`);
  if (note2) lines.push(`특이사항2: ${note2}`);
  if (note3) lines.push(`특이사항3: ${note3}`);
  if (note4) lines.push(`특이사항4: ${note4}`);
  lines.push('');
}

function appendLegacyJeonseBusinessSection(
  lines,
  kbValueWon,
  totalBondWon,
  roomDeductionManwon,
  rateMutual,
  rateSavingsCapital
) {
  const calc = calculateLegacyJeonseBusinessLimits(kbValueWon, totalBondWon, roomDeductionManwon);
  const note1 = String(calc.caseRule?.specialNote1 || '').trim();
  const note2 = String(calc.caseRule?.specialNote2 || '').trim();
  const note3 = String(calc.caseRule?.specialNote3 || '').trim();
  const note4 = String(calc.caseRule?.specialNote4 || '').trim();
  const mutualLimitText = calc.mutualLimitWon > 0 ? formatEokManwonFromWon(calc.mutualLimitWon) : '한도 없음 (대출 불가)';
  const savingsLimitText = calc.savingsLimitWon > 0 ? formatEokManwonFromWon(calc.savingsLimitWon) : '한도 없음 (대출 불가)';
  const mutualMonthlyInterestWon = monthlyInterestWon(calc.mutualLimitWon, rateMutual);
  const savingsMonthlyInterestWon = monthlyInterestWon(calc.savingsLimitWon, rateSavingsCapital);

  lines.push('📊 3. 전세퇴거자금대출 (사업자대출 활용) 분석');
  lines.push('적용 규정: 전체 지역 동일 규정 적용');
  lines.push('[상호금융(새마을,신협,농협,수협)]');
  lines.push(`한도: KB시세 × LTV ${numberFormat(calc.mutualLtvPercent)}% - 방공제금액`);
  lines.push(
    `대출액: (${formatEokManwonFromWon(kbValueWon)} × ${numberFormat(calc.mutualLtvPercent)}%) - ${formatEokManwonFromWon(
      calc.roomDeductionWon
    )} - ${formatEokManwonFromWon(totalBondWon)} = ${mutualLimitText}`
  );
  lines.push(
    `상호금융권 / ${mutualLimitText} / ${rateMutual.toFixed(
      1
    )}% / 월 이자: ${formatMonthlyManwonText(mutualMonthlyInterestWon)}(이자만 납부 거치요건)`
  );
  lines.push(DSR_NOT_REQUIRED_TEXT);
  lines.push('');
  lines.push('[저축은행&캐피탈]');
  lines.push(`한도: KB시세 × LTV ${numberFormat(calc.savingsLtvPercent)}%`);
  lines.push(
    `대출액: (${formatEokManwonFromWon(kbValueWon)} × ${numberFormat(calc.savingsLtvPercent)}%) - ${formatEokManwonFromWon(
      totalBondWon
    )} = ${savingsLimitText}`
  );
  lines.push(
    `저축은행&캐피탈 / ${savingsLimitText} / ${rateSavingsCapital.toFixed(
      1
    )}% / 월 이자: ${formatMonthlyManwonText(savingsMonthlyInterestWon)}(이자만 납부 거치요건)`
  );
  lines.push(DSR_NOT_REQUIRED_TEXT);
  if (note1) lines.push(`특이사항1: ${note1}`);
  if (note2) lines.push(`특이사항2: ${note2}`);
  if (note3) lines.push(`특이사항3: ${note3}`);
  if (note4) lines.push(`특이사항4: ${note4}`);
  lines.push('');
}

function appendBusinessOptionSection(
  lines,
  kbValueWon,
  totalBondWon,
  totalPrincipalWon,
  roomDeductionManwon,
  rateMutual,
  rateSavingsCapital,
  optionType
) {
  const calc = calculateBusinessOptionLimits(
    kbValueWon,
    totalBondWon,
    totalPrincipalWon,
    roomDeductionManwon,
    optionType
  );
  const isRefi = calc.optionType === 'refi';
  const title = isRefi ? '선순위 통대환 최대한도 (사업자대출)' : '후순위 추가대출 (사업자대출)';
  const note1 = String(calc.caseRule?.specialNote1 || '').trim();
  const note2 = String(calc.caseRule?.specialNote2 || '').trim();
  const note3 = String(calc.caseRule?.specialNote3 || '').trim();
  const note4 = String(calc.caseRule?.specialNote4 || '').trim();
  const mutualLimitText = calc.mutualLimitWon > 0 ? formatEokManwonFromWon(calc.mutualLimitWon) : '한도 없음 (대출 불가)';
  const savingsLimitText = calc.savingsLimitWon > 0 ? formatEokManwonFromWon(calc.savingsLimitWon) : '한도 없음 (대출 불가)';
  const totalPrincipalText = formatEokManwonFromWon(totalPrincipalWon);
  const totalBondText = formatEokManwonFromWon(totalBondWon);
  const mutualMonthlyInterestWon = monthlyInterestWon(calc.mutualInterestPrincipalWon, rateMutual);
  const savingsMonthlyInterestWon = monthlyInterestWon(calc.savingsInterestPrincipalWon, rateSavingsCapital);

  lines.push(`📊 3. ${title} 분석`);
  lines.push('적용 규정: 전체 지역 동일 규정 적용');
  lines.push('[상호금융(새마을,신협,농협,수협)]');
  if (isRefi) {
    lines.push(`한도: KB시세 × LTV ${numberFormat(calc.mutualLtvPercent)}% - 방공제금액 - 총대출원금`);
    lines.push(
      `대출액: (${formatEokManwonFromWon(kbValueWon)} × ${numberFormat(calc.mutualLtvPercent)}%) - ${formatEokManwonFromWon(
        calc.roomDeductionWon
      )} - ${totalPrincipalText} = ${mutualLimitText}`
    );
    lines.push(
      `상호금융권 / ${formatEokManwonFromWon(calc.mutualInterestPrincipalWon)} / ${rateMutual.toFixed(
        1
      )}% / 월 이자: ${formatMonthlyManwonText(mutualMonthlyInterestWon)}(이자만 납부 거치요건)`
    );
  } else {
    lines.push(`한도: KB시세 × LTV ${numberFormat(calc.mutualLtvPercent)}% - 방공제금액`);
    lines.push(
      `대출액: (${formatEokManwonFromWon(kbValueWon)} × ${numberFormat(calc.mutualLtvPercent)}%) - ${formatEokManwonFromWon(
        calc.roomDeductionWon
      )} - ${totalBondText} = ${mutualLimitText}`
    );
    lines.push(
      `상호금융권 / ${mutualLimitText} / ${rateMutual.toFixed(
        1
      )}% / 월 이자: ${formatMonthlyManwonText(mutualMonthlyInterestWon)}(이자만 납부 거치요건)`
    );
  }
  lines.push(DSR_NOT_REQUIRED_TEXT);
  lines.push('');
  lines.push('[저축은행&캐피탈]');
  lines.push(`한도: KB시세 × LTV ${numberFormat(calc.savingsLtvPercent)}%`);
  if (isRefi) {
    lines.push(
      `대출액: (${formatEokManwonFromWon(kbValueWon)} × ${numberFormat(calc.savingsLtvPercent)}%) - ${totalPrincipalText} = ${savingsLimitText}`
    );
    lines.push(
      `저축은행&캐피탈 / ${formatEokManwonFromWon(calc.savingsInterestPrincipalWon)} / ${rateSavingsCapital.toFixed(
        1
      )}% / 월 이자: ${formatMonthlyManwonText(savingsMonthlyInterestWon)}(이자만 납부 거치요건)`
    );
  } else {
    lines.push(
      `대출액: (${formatEokManwonFromWon(kbValueWon)} × ${numberFormat(calc.savingsLtvPercent)}%) - ${totalBondText} = ${savingsLimitText}`
    );
    lines.push(
      `저축은행&캐피탈 / ${savingsLimitText} / ${rateSavingsCapital.toFixed(
        1
      )}% / 월 이자: ${formatMonthlyManwonText(savingsMonthlyInterestWon)}(이자만 납부 거치요건)`
    );
  }
  lines.push(DSR_NOT_REQUIRED_TEXT);
  if (note1) lines.push(`특이사항1: ${note1}`);
  if (note2) lines.push(`특이사항2: ${note2}`);
  if (note3) lines.push(`특이사항3: ${note3}`);
  if (note4) lines.push(`특이사항4: ${note4}`);
  lines.push('');
}

function getFocusedCaseLimitWon(report, focusedProductId, regionClass, kbValueWon, totalBondWon) {
  if (isBusinessAutoCase(focusedProductId)) {
    const address = valueOf('addressInput').trim() || report?.address || '';
    const roomDeductionManwon = getRoomDeductionManwon(address);
    const totalPrincipalWon = Number(report?.debtSummary?.totalPrincipalWon || 0);
    const optionType = getBusinessOptionType();
    return calculateBusinessOptionLimits(kbValueWon, totalBondWon, totalPrincipalWon, roomDeductionManwon, optionType).bestLimitWon;
  }

  if (isLegacyJeonseBusinessCase(focusedProductId)) {
    const address = valueOf('addressInput').trim() || report?.address || '';
    const roomDeductionManwon = getRoomDeductionManwon(address);
    return calculateLegacyJeonseBusinessLimits(kbValueWon, totalBondWon, roomDeductionManwon).bestLimitWon;
  }

  if (isLegacyJeonseAutoCase(focusedProductId)) {
    const address = valueOf('addressInput').trim() || report?.address || '';
    const optionType = getLegacyJeonseOptionType();
    return calculateLegacyJeonseLimit(kbValueWon, totalBondWon, address, optionType).limitWon;
  }

  if (RULE_PRODUCT_IDS.includes(focusedProductId)) {
    const rule = getScenarioRule(focusedProductId, regionClass);
    const calc = calculateLimitByScenarioRule(rule, kbValueWon, Number(rule?.ltvPercent || 0));
    if (isLivingFundProduct(focusedProductId)) {
      return calculateLivingFundLimitByRule(rule, kbValueWon, totalBondWon).limitWon;
    }
    return calc.limitWon;
  }

  const cases = Array.isArray(report?.cases) ? report.cases : [];
  const selectedCase = cases.find((item) => item?.productId === focusedProductId);
  if (selectedCase && Number.isFinite(Number(selectedCase.limitWon))) return Number(selectedCase.limitWon);
  return Number(report?.summary?.bestLimitWon || 0);
}

function buildReportVisualSvgDataUrl(report, focusedProductId) {
  const activeProductId = focusedProductId || 'first-home';
  const brokerName = valueOf('brokerName').trim() || '-';
  const officeName = valueOf('officeName').trim() || '-';
  const customerName = valueOf('customerName').trim() || report?.customerName || '-';
  const ownerName = valueOf('ownerNameInput').trim() || '-';
  const address = valueOf('addressInput').trim() || report?.address || '-';
  const regionClass = valueOf('regionClass') || report?.regionClass || 'A';
  const exclusiveAreaValue = Number(valueOf('exclusiveArea') || 0);
  const exclusiveAreaText = exclusiveAreaValue > 0 ? `${exclusiveAreaValue.toFixed(2)} ㎡` : '-';
  const kbManwonInput = Number(valueOf('kbValue') || 0);
  const kbValueWon = kbManwonInput > 0 ? kbManwonInput * 10000 : Number(report?.kbValueWon || 0);
  const roomDeductionManwon = getRoomDeductionManwon(address);
  const totalPrincipalWon = Number(report?.debtSummary?.totalPrincipalWon || 0);
  const totalBondWon = Number(report?.debtSummary?.totalBondWon || 0);
  const netAssetWon = kbValueWon - totalPrincipalWon;
  const ltvRatio = ltvRatioText(totalPrincipalWon, kbValueWon);
  const ltvPercentNumber = Math.max(0, Math.min(100, Number.parseFloat(ltvRatio) || 0));

  const rateBank1 = resolveRatePercent(report?.rateVersion?.rates?.bank1?.ratePercent, 'rateBank1', 4.3);
  const rateBank2 = resolveRatePercent(report?.rateVersion?.rates?.bank2?.ratePercent, 'rateBank2', 4.0);
  const rateMutual = resolveRatePercent(report?.rateVersion?.rates?.mutual?.ratePercent, 'rateMutual', 4.9);
  const reportSavingsRate =
    Number(report?.rateVersion?.rates?.savings?.ratePercent || 0) || Number(report?.rateVersion?.rates?.capital?.ratePercent || 0);
  const rateSavings = resolveRatePercent(reportSavingsRate, 'rateSavingsCapital', 8.5);
  const recommendationBank1 = resolveRateRecommendation(report?.rateVersion?.recommendations?.bank1, 'rateBank1Recommendation');
  const recommendationBank2 = resolveRateRecommendation(report?.rateVersion?.recommendations?.bank2, 'rateBank2Recommendation');
  const recommendationMutual = resolveRateRecommendation(report?.rateVersion?.recommendations?.mutual, 'rateMutualRecommendation');
  const recommendationSavings = resolveRateRecommendation(report?.rateVersion?.recommendations?.savings, 'rateSavingsRecommendation');
  const specialNote1 = resolveRateSpecialNote(report?.rateVersion?.specialNote1 || report?.rateVersion?.specialNote, 'rateSpecialNote1');
  const specialNote2 = resolveRateSpecialNote(report?.rateVersion?.specialNote2, 'rateSpecialNote2');
  const createdDate = formatDateDot(report?.createdAt || report?.generatedAt || new Date().toISOString());
  const reportNo = String(report?.reportNo || latestActiveConsultationId || '').trim() || '-';

  const debtRows = collectDebtRows()
    .filter((row) => row.rank >= 1 && row.rank <= 5 && (row.bank || row.bond_won > 0 || row.principal_won > 0))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 5);

  const analysisLines = [];
  if (RULE_PRODUCT_IDS.includes(activeProductId)) {
    appendRuleDrivenCaseSection(analysisLines, activeProductId, regionClass, kbValueWon, rateBank1, rateBank2, totalBondWon);
  } else if (isBusinessAutoCase(activeProductId)) {
    appendBusinessOptionSection(
      analysisLines,
      kbValueWon,
      totalBondWon,
      totalPrincipalWon,
      roomDeductionManwon,
      rateMutual,
      rateSavings,
      getBusinessOptionType()
    );
  } else if (isLegacyJeonseBusinessCase(activeProductId)) {
    appendLegacyJeonseBusinessSection(analysisLines, kbValueWon, totalBondWon, roomDeductionManwon, rateMutual, rateSavings);
  } else if (isLegacyJeonseAutoCase(activeProductId)) {
    appendLegacyJeonseSection(analysisLines, kbValueWon, rateBank1, rateBank2, totalBondWon, address, getLegacyJeonseOptionType());
  } else {
    analysisLines.push(`📊 3. ${getProductDisplayName(activeProductId)} 분석`);
    analysisLines.push('해당 케이스는 수동 입력/검토 케이스입니다.');
    analysisLines.push('규칙표 자동계산을 적용하지 않으며 상담자가 직접 한도/조건을 입력합니다.');
  }

  while (analysisLines.length && !String(analysisLines[analysisLines.length - 1] || '').trim()) analysisLines.pop();
  const analysisHeaderRaw = String(analysisLines.shift() || `📊 3. ${getProductDisplayName(activeProductId)} 분석`).trim();
  const analysisHeader = analysisHeaderRaw.replace(/^📊\s*3\.\s*/, '').trim();

  const wrapLineByChars = (text, maxChars = 60) => {
    const source = String(text || '').trim();
    if (!source) return [];
    const lines = [];
    let remaining = source;
    while (remaining.length > maxChars) {
      let cut = remaining.lastIndexOf(' ', maxChars);
      if (cut < Math.floor(maxChars * 0.55)) cut = maxChars;
      lines.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
    }
    if (remaining) lines.push(remaining);
    return lines;
  };

  const expandLines = (lines, maxChars = 60) => {
    const result = [];
    (Array.isArray(lines) ? lines : []).forEach((line) => {
      if (!String(line || '').trim()) {
        result.push('');
        return;
      }
      result.push(...wrapLineByChars(line, maxChars));
    });
    return result;
  };

  const addressWrapped = wrapLineByChars(address, 46).slice(0, 3);
  const analysisWrapped = expandLines(analysisLines, 68);
  const rateNotices = [specialNote1, specialNote2].filter((item) => String(item || '').trim() && item !== '-');

  const rateGroups = [
    {
      icon: '🏦',
      name: '1금융권',
      rate: rateBank1,
      pctClass: 'pctBlue',
      desc: '시중은행 기준',
      recommendation: recommendationBank1
    },
    {
      icon: '🏘',
      name: '2금융권',
      rate: rateBank2,
      pctClass: 'pctGreen',
      desc: '저축은행·신협 등',
      recommendation: recommendationBank2
    },
    {
      icon: '👥',
      name: '상호금융 (사업자)',
      rate: rateMutual,
      pctClass: 'pctPurple',
      desc: '농협·수협·새마을',
      recommendation: recommendationMutual
    },
    {
      icon: '💰',
      name: '저축은행&캐피탈',
      rate: rateSavings,
      pctClass: 'pctRed',
      desc: '고금리 후순위 기준',
      recommendation: recommendationSavings
    }
  ];

  const ltvPalette =
    ltvPercentNumber >= 80
      ? { key: 'danger', text: '#991515', fillA: '#991515', fillB: '#ef4444', mark70: '#c44b0a', mark80: '#991515' }
      : ltvPercentNumber >= 60
        ? { key: 'warn', text: '#c44b0a', fillA: '#c44b0a', fillB: '#fb923c', mark70: '#c44b0a', mark80: '#991515' }
        : ltvPercentNumber >= 40
          ? { key: 'navy', text: '#1a3254', fillA: '#1a3254', fillB: '#2563eb', mark70: '#c44b0a', mark80: '#991515' }
          : { key: 'safe', text: '#1640b8', fillA: '#1640b8', fillB: '#3b82f6', mark70: '#c44b0a', mark80: '#991515' };

  const pageWidth = 1200;
  const docX = 70;
  const docY = 30;
  const docW = 1060;
  const left = docX + 40;
  const right = docX + docW - 40;
  const rowLabelX = left;
  const rowValueX = left + 92;
  const BOX_SCALE_Y = 1.2;
  const scaledBox = (value) => Math.max(1, Math.round(value * BOX_SCALE_Y));
  const nodes = [];

  let y = docY + 40;
  const drawSeparator = () => {
    nodes.push(`<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" class="sepLine" />`);
    y += 26;
  };
  const drawSectionTitle = (num, icon, title) => {
    nodes.push(`<rect x="${left}" y="${y - 15}" width="20" height="20" rx="5" class="secNumBg" />`);
    nodes.push(`<text x="${left + 10}" y="${y}" text-anchor="middle" class="secNum">${escapeXml(num)}</text>`);
    nodes.push(`<text x="${left + 30}" y="${y}" class="secTitle">${escapeXml(`${icon} ${title}`)}</text>`);
    nodes.push(`<line x1="${left}" y1="${y + 12}" x2="${right}" y2="${y + 12}" class="secUnderline" />`);
    y += 38;
  };
  const drawChip = (x, baselineY, text, tone = 'blue') => {
    const width = Math.max(70, Math.min(440, String(text || '').length * 11 + 18));
    const klass = tone === 'gold' ? 'chipGold' : tone === 'green' ? 'chipGreen' : 'chipBlue';
    nodes.push(`<rect x="${x}" y="${baselineY - 16}" width="${width}" height="21" rx="4" class="${klass}" />`);
    nodes.push(`<text x="${x + 9}" y="${baselineY}" class="chipText">${escapeXml(text)}</text>`);
    return width;
  };
  const pushRow = (label, valueLines, labelClass = 'lk', valueClass = 'lv') => {
    const lines = Array.isArray(valueLines) ? valueLines : [String(valueLines || '')];
    nodes.push(`<text x="${rowLabelX}" y="${y}" class="${labelClass}">${escapeXml(label)}</text>`);
    lines.forEach((line, idx) => {
      nodes.push(`<text x="${rowValueX}" y="${y + idx * 28}" class="${valueClass}">${escapeXml(line)}</text>`);
    });
    y += Math.max(28, lines.length * 28);
  };

  drawSeparator();
  nodes.push(`<text x="${left}" y="${y}" class="brandLine">🏢 담백스퀘어(주) 대출비서 리포트</text>`);
  y += 28;
  drawSeparator();
  nodes.push(`<text x="${left}" y="${y}" class="byline"><tspan class="bylineStrong">${escapeXml(brokerName)}</tspan> 중개사가 분석한</text>`);
  y += 25;
  nodes.push(`<text x="${left}" y="${y}" class="byline"><tspan class="bylineStrong">${escapeXml(officeName)}</tspan> 사무소의</text>`);
  y += 38;
  nodes.push(
    `<text x="${left}" y="${y}" class="clientName"><tspan class="clientAccent">${escapeXml(
      truncateText(customerName, 12)
    )}</tspan><tspan> 고객님 대출 리포트</tspan></text>`
  );
  y += 34;
  drawSeparator();

  drawSectionTitle('1', '📍', '기본 정보 및 지역 분류');
  pushRow('의뢰자', `${customerName} 님 대출리포트`, 'lk', 'lvBold');
  pushRow('소유자', `${ownerName} 님`, 'lk', 'lvBold');
  pushRow('주소지', [addressWrapped[0] || '-', addressWrapped[1] || '', addressWrapped[2] || ''].filter(Boolean), 'lk', 'lv');
  nodes.push(`<text x="${rowLabelX}" y="${y}" class="lk">지역 분류</text>`);
  drawChip(rowValueX, y, regionClassLabel(regionClass), 'blue');
  y += 30;
  pushRow('전용면적', exclusiveAreaText, 'lk', 'lvNavy');
  nodes.push(`<text x="${rowLabelX}" y="${y}" class="lk">KB 시세</text>`);
  nodes.push(`<text x="${rowValueX}" y="${y}" class="kbBig">${escapeXml(formatEokManwonFromWon(kbValueWon))}</text>`);
  const kbSubX = rowValueX + Math.max(188, String(formatEokManwonFromWon(kbValueWon)).length * 16);
  nodes.push(`<text x="${kbSubX}" y="${y}" class="kbSub">(${escapeXml(formatWonToManwonNumber(kbValueWon))}만원)</text>`);
  if (roomDeductionManwon > 0) {
    const chipX = Math.min(right - 210, kbSubX + 132);
    drawChip(chipX, y, `방공제 ${numberFormat(roomDeductionManwon)}만원`, 'gold');
  }
  y += 24;

  y += 12;
  drawSeparator();
  drawSectionTitle('2', '💳', '기대출 및 자산 평가');

  const tableX = left;
  const tableW = right - left;
  const colRank = 66;
  const colBank = 400;
  const colBond = 170;
  const colRatio = 110;
  const colPrincipal = tableW - (colRank + colBank + colBond + colRatio);
  const tableHeaderY = y - 2;
  const tableHeaderH = scaledBox(41);
  const rowH = scaledBox(50);
  const tableHeaderTextY = tableHeaderY + Math.floor(tableHeaderH / 2) + 4;

  nodes.push(`<rect x="${tableX}" y="${tableHeaderY}" width="${tableW}" height="${tableHeaderH}" rx="8" class="tableHeadBg" />`);
  nodes.push(`<text x="${tableX + 12}" y="${tableHeaderTextY}" class="tableHead">순위</text>`);
  nodes.push(`<text x="${tableX + colRank + 10}" y="${tableHeaderTextY}" class="tableHead">은행 / 기관명</text>`);
  nodes.push(`<text x="${tableX + colRank + colBank + colBond - 12}" y="${tableHeaderTextY}" class="tableHead right">채권최고액</text>`);
  nodes.push(
    `<text x="${tableX + colRank + colBank + colBond + Math.floor(colRatio / 2)}" y="${tableHeaderTextY}" text-anchor="middle" class="tableHead">채권비율</text>`
  );
  nodes.push(`<text x="${tableX + tableW - 12}" y="${tableHeaderTextY}" class="tableHead right">대출원금</text>`);

  let rowStartY = tableHeaderY + tableHeaderH + 2;
  if (!debtRows.length) {
    const emptyRowH = rowH + scaledBox(6);
    nodes.push(`<rect x="${tableX}" y="${rowStartY}" width="${tableW}" height="${emptyRowH}" rx="8" class="emptyRowBg" />`);
    nodes.push(
      `<text x="${tableX + tableW / 2}" y="${rowStartY + Math.floor(emptyRowH / 2) + 5}" text-anchor="middle" class="emptyText">기대출 내역 없음</text>`
    );
    rowStartY += emptyRowH + 10;
  } else {
    debtRows.forEach((row, idx) => {
      const yy = rowStartY + idx * rowH;
      const isOdd = idx % 2 === 1;
      nodes.push(`<rect x="${tableX}" y="${yy}" width="${tableW}" height="${rowH}" class="${isOdd ? 'tblRowAlt' : 'tblRow'}" />`);
      const rowTextY = yy + Math.floor(rowH / 2) + 5;
      const rankChipX = tableX + 10;
      const rankChipH = 20;
      const rankChipY = yy + Math.floor((rowH - rankChipH) / 2);
      nodes.push(`<rect x="${rankChipX}" y="${rankChipY}" width="44" height="${rankChipH}" rx="4" class="rankChipBg" />`);
      nodes.push(
        `<text x="${rankChipX + 22}" y="${rankChipY + Math.floor(rankChipH / 2) + 4}" text-anchor="middle" class="rankChipTxt">${escapeXml(
          `${row.rank}순위`
        )}</text>`
      );
      nodes.push(`<text x="${tableX + colRank + 10}" y="${rowTextY}" class="tableCell">${escapeXml(truncateText(row.bank || '-', 24))}</text>`);
      nodes.push(
        `<text x="${tableX + colRank + colBank + colBond - 12}" y="${rowTextY}" class="tableCell right">${escapeXml(
          formatEokManwonFromWon(Number(row.bond_won) || 0)
        )}</text>`
      );
      nodes.push(
        `<text x="${tableX + colRank + colBank + colBond + Math.floor(colRatio / 2)}" y="${rowTextY}" text-anchor="middle" class="tableCell muted">${escapeXml(
          row.ratio_percent ? `${row.ratio_percent}%` : '-'
        )}</text>`
      );
      nodes.push(
        `<text x="${tableX + tableW - 12}" y="${rowTextY}" class="tableCell right principal">${escapeXml(
          formatEokManwonFromWon(Number(row.principal_won) || 0)
        )}</text>`
      );
      nodes.push(`<line x1="${tableX}" y1="${yy + rowH}" x2="${tableX + tableW}" y2="${yy + rowH}" class="tblSplit" />`);
    });
    rowStartY += debtRows.length * rowH + 8;
  }
  y = rowStartY + 2;

  const sumX = tableX + 2;
  const sumW = tableW - 4;
  const sumH = scaledBox(126);
  nodes.push(`<rect x="${sumX}" y="${y}" width="${sumW}" height="${sumH}" rx="8" class="sumBlock" />`);
  nodes.push(`<rect x="${sumX}" y="${y}" width="3" height="${sumH}" class="sumLeftBar" />`);
  const sumRows = [
    ['총 대출원금 합계', formatEokManwonFromWon(totalPrincipalWon), 'sumValue'],
    ['총 채권최고액 합계', formatEokManwonFromWon(totalBondWon), 'sumValueMuted'],
    ['순자산 (KB시세 - 총원금)', `▲ ${formatEokManwonFromWon(netAssetWon)}`, 'sumValueGreen'],
    ['대출비율 (LTV)', `${ltvRatio}%`, 'sumValueLtv']
  ];
  const sumRowH = Math.floor(sumH / sumRows.length);
  sumRows.forEach(([label, value, valueClass], idx) => {
    const rowTop = y + idx * sumRowH;
    const rowTextY = rowTop + Math.floor(sumRowH / 2) + 5;
    nodes.push(`<text x="${sumX + 14}" y="${rowTextY}" class="sumKey">${escapeXml(label)}</text>`);
    nodes.push(`<text x="${sumX + sumW - 14}" y="${rowTextY}" text-anchor="end" class="${valueClass}">${escapeXml(value)}</text>`);
  });
  y += sumH + 26;

  const ltvBarX = tableX + 2;
  const ltvBarW = tableW - 4;
  const ltvFillW = Math.round((ltvBarW * ltvPercentNumber) / 100);
  const tickX = (pct) => Math.round(ltvBarX + (ltvBarW * pct) / 100);
  nodes.push(`<text x="${ltvBarX}" y="${y}" class="ltvCaption">LTV 현황 — KB시세 대비 총 대출원금 비율</text>`);
  nodes.push(`<text x="${ltvBarX + ltvBarW}" y="${y}" text-anchor="end" class="ltvPct">${escapeXml(`${ltvRatio}%`)}</text>`);
  y += 18;
  nodes.push(`<rect x="${ltvBarX}" y="${y}" width="${ltvBarW}" height="8" rx="8" class="ltvBg" />`);
  nodes.push(
    `<rect x="${ltvBarX}" y="${y}" width="${ltvFillW}" height="8" rx="8" fill="url(#ltvFillGrad)" />`
  );
  y += 24;
  nodes.push(`<text x="${tickX(0)}" y="${y}" text-anchor="middle" class="ltvMark">0%</text>`);
  nodes.push(`<text x="${tickX(25)}" y="${y}" text-anchor="middle" class="ltvMark">25%</text>`);
  nodes.push(`<text x="${tickX(50)}" y="${y}" text-anchor="middle" class="ltvMark">50%</text>`);
  nodes.push(`<text x="${tickX(70)}" y="${y}" text-anchor="middle" class="ltvMarkWarn">70%</text>`);
  nodes.push(`<text x="${tickX(80)}" y="${y}" text-anchor="middle" class="ltvMarkDanger">80%</text>`);
  nodes.push(`<text x="${tickX(100)}" y="${y}" text-anchor="middle" class="ltvMarkDanger">100%</text>`);
  y += 18;

  y += 6;
  drawSeparator();
  drawSectionTitle('3', '📊', truncateText(analysisHeader, 30));

  const analysisBoxX = left;
  const analysisBoxW = right - left;
  let analysisY = y + 4;
  if (!analysisWrapped.length) {
    analysisWrapped.push('표시할 분석 데이터가 없습니다.');
  }
  const analysisStartY = analysisY;
  analysisWrapped.forEach((line, idx) => {
    if (!line) {
      analysisY += scaledBox(14);
      return;
    }
    const isKey = /^(지역 분류:|한도:|대출액:|계산식:|적용 규정:)/.test(line);
    const isBank = /^(1금융권 \/|2금융권 \/|상호금융권 \/|저축은행&캐피탈 \/)/.test(line);
    const isDsr = /^DSR/.test(line) || line.includes('DSR 소득 요건');
    const isSubhead = /^\[.*\]$/.test(line);
    const isNote = /^특이사항/.test(line) || /^▶/.test(line);
    const rowHeight = isDsr ? scaledBox(41) : scaledBox(34);
    const rowY = analysisY;
    const rowTextY = rowY + Math.floor(rowHeight / 2) + 5;
    if (isDsr) {
      nodes.push(`<rect x="${analysisBoxX + 6}" y="${rowY}" width="${analysisBoxW - 12}" height="${rowHeight}" rx="6" class="dsrBg" />`);
      nodes.push(`<rect x="${analysisBoxX + 6}" y="${rowY}" width="3" height="${rowHeight}" class="dsrBar" />`);
    } else if (isNote) {
      const noteClass = idx % 2 === 0 ? 'noteInfo' : 'noteWarn';
      nodes.push(`<rect x="${analysisBoxX + 6}" y="${rowY}" width="${analysisBoxW - 12}" height="${rowHeight}" rx="7" class="${noteClass}" />`);
      nodes.push(`<rect x="${analysisBoxX + 6}" y="${rowY}" width="3" height="${rowHeight}" class="${noteClass === 'noteInfo' ? 'noteInfoBar' : 'noteWarnBar'}" />`);
    } else if (isKey || isBank || isSubhead) {
      nodes.push(`<rect x="${analysisBoxX + 6}" y="${rowY}" width="${analysisBoxW - 12}" height="${rowHeight}" rx="7" class="analysisRowBg" />`);
    }
    const clazz = isDsr
      ? 'analysisDsr'
      : isSubhead
        ? 'analysisSubhead'
        : isBank
          ? 'analysisBank'
          : isKey
            ? 'analysisBold'
            : isNote
              ? 'analysisNote'
              : 'analysisText';
    nodes.push(`<text x="${analysisBoxX + 16}" y="${rowTextY}" class="${clazz}">${escapeXml(line)}</text>`);
    analysisY += rowHeight + scaledBox(2);
  });
  const analysisBoxH = Math.max(62, analysisY - analysisStartY + 8);
  nodes.push(`<rect x="${analysisBoxX}" y="${analysisStartY - 20}" width="${analysisBoxW}" height="${analysisBoxH}" rx="9" class="analysisWrapBorder" />`);
  y = analysisStartY - 20 + analysisBoxH + 20;

  drawSeparator();
  drawSectionTitle('4', '📉', '현시점 예상 금리 안내');

  const rateX = left;
  const rateW = right - left;
  let rateY = y + 6;
  rateGroups.forEach((group) => {
    nodes.push(`<text x="${rateX}" y="${rateY}" class="rateIcon">${escapeXml(group.icon)}</text>`);
    nodes.push(`<text x="${rateX + 30}" y="${rateY}" class="rateName">${escapeXml(group.name)}</text>`);
    nodes.push(`<text x="${rateX + 242}" y="${rateY}" class="ratePct ${group.pctClass}">${escapeXml(`${group.rate.toFixed(1)}%`)}</text>`);
    nodes.push(`<text x="${rateX + 332}" y="${rateY}" class="rateDesc">${escapeXml(group.desc)}</text>`);
    rateY += 24;
    if (group.recommendation && group.recommendation !== '-') {
      const recLines = wrapLineByChars(`추천: ${group.recommendation}`, 72);
      recLines.forEach((recLine, recIdx) => {
        nodes.push(`<text x="${rateX + 30}" y="${rateY + recIdx * 20}" class="rateRec">${escapeXml(recIdx === 0 ? `↳ ${recLine}` : `   ${recLine}`)}</text>`);
      });
      rateY += recLines.length * 20;
    }
    nodes.push(`<line x1="${rateX}" y1="${rateY + 2}" x2="${rateX + rateW}" y2="${rateY + 2}" class="rateSplit" />`);
    rateY += 20;
  });

  rateNotices.forEach((note, idx) => {
    const noticeLines = wrapLineByChars(`${idx === 0 ? '특이사항1' : '특이사항2'}: ${note}`, 72);
    const noticeLineH = scaledBox(20);
    const noticePadY = scaledBox(10);
    const boxY = rateY - noticePadY;
    const boxH = noticePadY * 2 + noticeLines.length * noticeLineH;
    const isInfo = idx % 2 === 0;
    nodes.push(`<rect x="${rateX}" y="${boxY}" width="${rateW}" height="${boxH}" rx="7" class="${isInfo ? 'noteInfo' : 'noteWarn'}" />`);
    nodes.push(`<rect x="${rateX}" y="${boxY}" width="3" height="${boxH}" class="${isInfo ? 'noteInfoBar' : 'noteWarnBar'}" />`);
    noticeLines.forEach((line, lineIdx) => {
      const lineY = boxY + noticePadY + Math.floor(noticeLineH / 2) + 5 + lineIdx * noticeLineH;
      nodes.push(`<text x="${rateX + 10}" y="${lineY}" class="analysisNote">${escapeXml(line)}</text>`);
    });
    rateY += boxH + scaledBox(8);
  });
  y = rateY + 10;

  drawSeparator();
  nodes.push(`<text x="${left}" y="${y}" class="noticeTitle">⚠️ 안내사항</text>`);
  y += 30;
  [
    '본 리포트는 입력하신 정보와 KB시세를 기반으로 한 단순 예상치입니다.',
    '차주(고객)의 신용점수, 소득 상황에 따라 실제 한도 및 금리는 달라질 수 있습니다.',
    '정확한 심사를 위해 담당자에게 문의 바랍니다.'
  ].forEach((line) => {
    nodes.push(`<text x="${left}" y="${y}" class="noticeText">${escapeXml(line)}</text>`);
    y += 26;
  });
  nodes.push(`<text x="${left}" y="${y + 2}" class="contactLine">📞 대출비서 박순호 대표 (010-3950-6886)</text>`);
  y += 30;
  nodes.push(`<text x="${left}" y="${y + 2}" class="contactSub">담백스퀘어(주) 대출비서</text>`);
  y += 26;
  drawSeparator();
  nodes.push(`<text x="${left}" y="${y}" class="footerText"><tspan class="footerStrong">담백스퀘어(주)</tspan> 대출비서 | ${escapeXml(reportNo)}</text>`);
  nodes.push(`<text x="${right}" y="${y}" text-anchor="end" class="footerText">${escapeXml(`${createdDate} 발행`)}</text>`);
  y += 30;

  const docH = y - docY + 20;
  const pageHeight = docY + docH + 34;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidth}" height="${pageHeight}" viewBox="0 0 ${pageWidth} ${pageHeight}">
  <defs>
    <linearGradient id="ltvFillGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${ltvPalette.fillA}" />
      <stop offset="100%" stop-color="${ltvPalette.fillB}" />
    </linearGradient>
    <style>
      .pageBg { fill: #f5f7fa; }
      .doc { fill: #ffffff; stroke: #e2e8f0; stroke-width: 1; }
      .sepLine { stroke: #e2e8f0; stroke-width: 1; }
      .brandLine { fill: #1a3254; font-size: 25px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; letter-spacing: -0.3px; }
      .byline { fill: #64748b; font-size: 17px; font-weight: 500; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .bylineStrong { fill: #1a3254; font-weight: 800; }
      .clientName { fill: #0f172a; font-size: 33px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; letter-spacing: -0.7px; }
      .clientAccent { fill: #1e4070; }
      .secNumBg { fill: #1a3254; }
      .secNum { fill: #ffffff; font-size: 11px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .secTitle { fill: #1a3254; font-size: 21px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; letter-spacing: -0.3px; }
      .secUnderline { stroke: #e2e8f0; stroke-width: 2; }
      .lk { fill: #94a3b8; font-size: 16px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .lv { fill: #1e293b; font-size: 18px; font-weight: 600; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .lvBold { fill: #0f172a; font-size: 18px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .lvNavy { fill: #1a3254; font-size: 19px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .kbBig { fill: #1a3254; font-size: 26px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; letter-spacing: -0.4px; }
      .kbSub { fill: #94a3b8; font-size: 15px; font-weight: 500; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .chipBlue { fill: #eef5fb; stroke: #ccdff4; stroke-width: 1; }
      .chipGold { fill: #fdf8ea; stroke: #e8ca64; stroke-width: 1; }
      .chipGreen { fill: #edfaf3; stroke: #a7efc5; stroke-width: 1; }
      .chipText { fill: #1e4070; font-size: 15px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .tableHeadBg { fill: #0b1829; }
      .tableHead { fill: rgba(255,255,255,.72); font-size: 12px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .right { text-anchor: end; }
      .tblRow { fill: #ffffff; }
      .tblRowAlt { fill: #f8fafc; }
      .tblSplit { stroke: #eef2f8; stroke-width: 1; }
      .rankChipBg { fill: #eef5fb; stroke: #dce8f6; stroke-width: 1; }
      .rankChipTxt { fill: #1e4070; font-size: 11px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .tableCell { fill: #374151; font-size: 15px; font-weight: 600; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .principal { fill: #1a3254; font-size: 16px; font-weight: 900; }
      .muted { fill: #64748b; }
      .emptyRowBg { fill: #f7fbff; stroke: #dbe5f2; stroke-width: 1; }
      .emptyText { fill: #64748b; font-size: 16px; font-weight: 600; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .sumBlock { fill: #f8fafc; stroke: #dde5f0; stroke-width: 1.5; }
      .sumLeftBar { fill: #1a3254; }
      .sumKey { fill: #64748b; font-size: 14px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .sumValue { fill: #0f172a; font-size: 17px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .sumValueMuted { fill: #64748b; font-size: 17px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .sumValueGreen { fill: #0f6832; font-size: 20px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .sumValueLtv { fill: ${ltvPalette.text}; font-size: 20px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .ltvCaption { fill: #64748b; font-size: 13px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .ltvPct { fill: ${ltvPalette.text}; font-size: 28px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; letter-spacing: -0.6px; }
      .ltvBg { fill: #f0f4f9; stroke: #e2e8f0; stroke-width: 1; }
      .ltvMark { fill: #d1dae8; font-size: 11px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .ltvMarkWarn { fill: ${ltvPalette.mark70}; font-size: 11px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .ltvMarkDanger { fill: ${ltvPalette.mark80}; font-size: 11px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .analysisWrapBorder { fill: none; stroke: #dde5f0; stroke-width: 1.5; }
      .analysisRowBg { fill: #f5f8fc; stroke: #e4ebf5; stroke-width: 1; }
      .analysisText { fill: #374151; font-size: 15px; font-weight: 600; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .analysisBold { fill: #1a3254; font-size: 15px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .analysisSubhead { fill: #5b21b6; font-size: 15px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .analysisBank { fill: #1640b8; font-size: 15px; font-weight: 800; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .analysisDsr { fill: #0f6832; font-size: 14px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .analysisNote { fill: #374151; font-size: 14px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .dsrBg { fill: #edfaf3; }
      .dsrBar { fill: #18a349; }
      .noteInfo { fill: #f0f9ff; }
      .noteWarn { fill: #fff8f0; }
      .noteInfoBar { fill: #38bdf8; }
      .noteWarnBar { fill: #fb923c; }
      .rateIcon { fill: #64748b; font-size: 16px; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .rateName { fill: #374151; font-size: 16px; font-weight: 700; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .ratePct { font-size: 27px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; letter-spacing: -0.6px; }
      .pctBlue { fill: #1640b8; }
      .pctGreen { fill: #0f6832; }
      .pctPurple { fill: #6828d0; }
      .pctRed { fill: #991515; }
      .rateDesc { fill: #94a3b8; font-size: 14px; font-weight: 500; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .rateRec { fill: #374151; font-size: 14px; font-weight: 600; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .rateSplit { stroke: #e8eef7; stroke-width: 1; stroke-dasharray: 3 4; }
      .noticeTitle { fill: #7c2d12; font-size: 21px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .noticeText { fill: #374151; font-size: 15px; font-weight: 500; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .contactLine { fill: #1a3254; font-size: 18px; font-weight: 900; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .contactSub { fill: #64748b; font-size: 14px; font-weight: 600; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .footerText { fill: #94a3b8; font-size: 12px; font-weight: 500; font-family: Pretendard, 'Noto Sans KR', sans-serif; }
      .footerStrong { fill: #1a3254; font-weight: 800; }
    </style>
  </defs>
  <rect x="0" y="0" width="${pageWidth}" height="${pageHeight}" class="pageBg" />
  <rect x="${docX}" y="${docY}" width="${docW}" height="${docH}" rx="12" class="doc" />
  ${nodes.join('\n')}
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderReportVisualImage(report, focusedProductId) {
  if (!el.reportVisualPane) return;
  const dataUrl = buildReportVisualSvgDataUrl(report, focusedProductId);
  el.reportVisualPane.innerHTML = `<img class="report-visual-image" src="${dataUrl}" alt="대출비서 분석 리포트 이미지" />`;
}

function buildReportPlainText(report, focusedProductId) {
  const brokerName = valueOf('brokerName').trim() || '-';
  const officeName = valueOf('officeName').trim() || '-';
  const customerName = valueOf('customerName').trim() || report.customerName || '-';
  const ownerName = valueOf('ownerNameInput').trim() || '-';
  const address = valueOf('addressInput').trim() || report.address || '-';
  const regionClass = valueOf('regionClass') || report.regionClass || '-';
  const exclusiveAreaValue = Number(valueOf('exclusiveArea') || 0);
  const exclusiveAreaText = exclusiveAreaValue > 0 ? exclusiveAreaValue.toFixed(2) : '-';
  const kbManwonInput = Number(valueOf('kbValue') || 0);
  const kbValueWon = kbManwonInput > 0 ? kbManwonInput * 10000 : Number(report.kbValueWon || 0);
  const roomDeductionManwon = getRoomDeductionManwon(address);

  const debtRows = collectDebtRows()
    .filter((row) => row.rank >= 1 && row.rank <= 5 && (row.bank || row.bond_won > 0 || row.principal_won > 0))
    .sort((a, b) => a.rank - b.rank);

  const totalPrincipalWon = Number(report?.debtSummary?.totalPrincipalWon || 0);
  const totalBondWon = Number(report?.debtSummary?.totalBondWon || 0);
  const netAssetWon = kbValueWon - totalPrincipalWon;

  const rateBank1 = resolveRatePercent(report?.rateVersion?.rates?.bank1?.ratePercent, 'rateBank1', 4.3);
  const rateBank2 = resolveRatePercent(report?.rateVersion?.rates?.bank2?.ratePercent, 'rateBank2', 4.0);
  const rateMutual = resolveRatePercent(report?.rateVersion?.rates?.mutual?.ratePercent, 'rateMutual', 4.9);
  const reportSavingsRate =
    Number(report?.rateVersion?.rates?.savings?.ratePercent || 0) || Number(report?.rateVersion?.rates?.capital?.ratePercent || 0);
  const rateSavingsCapital = resolveRatePercent(reportSavingsRate, 'rateSavingsCapital', 8.5);
  const recommendationBank1 = resolveRateRecommendation(report?.rateVersion?.recommendations?.bank1, 'rateBank1Recommendation');
  const recommendationBank2 = resolveRateRecommendation(report?.rateVersion?.recommendations?.bank2, 'rateBank2Recommendation');
  const recommendationMutual = resolveRateRecommendation(report?.rateVersion?.recommendations?.mutual, 'rateMutualRecommendation');
  const recommendationSavings = resolveRateRecommendation(report?.rateVersion?.recommendations?.savings, 'rateSavingsRecommendation');
  const specialNote1 = resolveRateSpecialNote(
    report?.rateVersion?.specialNote1 || report?.rateVersion?.specialNote,
    'rateSpecialNote1'
  );
  const specialNote2 = resolveRateSpecialNote(report?.rateVersion?.specialNote2, 'rateSpecialNote2');

  const lines = [];
  lines.push('────────────────────────');
  lines.push('🏢 담백스퀘어(주) 대출비서 리포트');
  lines.push('────────────────────────');
  lines.push(`${brokerName} 중개사가 분석한`);
  lines.push(`${officeName} 사무소의`);
  lines.push(`${customerName} 고객님 대출 리포트`);
  lines.push('────────────────────────');
  lines.push('📍 1. 기본 정보 및 지역 분류');
  lines.push(`의뢰자:${customerName} 님 대출리포트`);
  lines.push(`소유자:${ownerName}님`);
  lines.push(`주소지:${address}`);
  lines.push(`지역 분류:${regionClassLabel(regionClass)}`);
  lines.push(`전용면적:${exclusiveAreaText}㎡`);
  lines.push(`KB시세:${formatEokManwonFromWon(kbValueWon)} / 방공제 금액 ${numberFormat(roomDeductionManwon)}만원`);
  lines.push('');
  lines.push('────────────────────────');
  lines.push('💳 2. 기대출 및 자산 평가');
  lines.push('순위 은행/기관 채권최고액(원), 채권비율%, 대출원금');
  if (!debtRows.length) {
    lines.push('기대출 내역 없음');
  } else {
    debtRows.forEach((row) => {
      const ratioText = row.ratio_percent ? `${row.ratio_percent}%` : '-';
      lines.push(
        `${row.rank}순위 ${row.bank || '-'} ${formatEokManwonFromWon(row.bond_won)}, ${ratioText}, ${formatEokManwonFromWon(
          row.principal_won
        )}`
      );
    });
  }
  lines.push(`총 대출원금합계: ${formatEokManwonFromWon(totalPrincipalWon)}`);
  lines.push(`총 채권최고액 합계: ${formatEokManwonFromWon(totalBondWon)}`);
  lines.push(`순자산: ${formatEokManwonFromWon(netAssetWon)} (KB시세 - 총원금)`);
  lines.push(`대출비율(LTV): ${ltvRatioText(totalPrincipalWon, kbValueWon)}% (현재 KB시세 대비 총 대출원금 비율)`);
  lines.push('');
  lines.push('────────────────────────');

  if (RULE_PRODUCT_IDS.includes(focusedProductId)) {
    appendRuleDrivenCaseSection(lines, focusedProductId, regionClass, kbValueWon, rateBank1, rateBank2, totalBondWon);
  } else if (isBusinessAutoCase(focusedProductId)) {
    appendBusinessOptionSection(
      lines,
      kbValueWon,
      totalBondWon,
      totalPrincipalWon,
      roomDeductionManwon,
      rateMutual,
      rateSavingsCapital,
      getBusinessOptionType()
    );
  } else if (isLegacyJeonseBusinessCase(focusedProductId)) {
    appendLegacyJeonseBusinessSection(
      lines,
      kbValueWon,
      totalBondWon,
      roomDeductionManwon,
      rateMutual,
      rateSavingsCapital
    );
  } else if (isLegacyJeonseAutoCase(focusedProductId)) {
    appendLegacyJeonseSection(
      lines,
      kbValueWon,
      rateBank1,
      rateBank2,
      totalBondWon,
      address,
      getLegacyJeonseOptionType()
    );
  } else if (MANUAL_ONLY_PRODUCT_IDS.includes(focusedProductId)) {
    lines.push(`📊 3. ${getProductDisplayName(focusedProductId)} 분석`);
    lines.push('해당 케이스는 수동 입력/검토 케이스입니다.');
    lines.push('규칙표 자동계산을 적용하지 않으며 상담자가 직접 한도/조건을 입력합니다.');
    lines.push('');
  }

  lines.push('────────────────────────');
  lines.push('📉 4. 현시점 예상 금리 안내');
  lines.push(`ㅁ1금융권: ${rateBank1 ? rateBank1.toFixed(1) : '-'}%`);
  lines.push(`1금융권 금융사 추천:${recommendationBank1}`);
  lines.push(`ㅁ2금융권: ${rateBank2 ? rateBank2.toFixed(1) : '-'}%`);
  lines.push(`2금융권 금융사 추천:${recommendationBank2}`);
  lines.push(`ㅁ상호금융(새마을,신협,농협,수협)-사업자대출: ${rateMutual ? rateMutual.toFixed(1) : '-'}%`);
  lines.push(`상호금융(새마을,신협,농협,수협)-사업자대출 금융사 추천:${recommendationMutual}`);
  lines.push(`ㅁ저축은행 & 캐피탈: ${rateSavingsCapital ? rateSavingsCapital.toFixed(1) : '-'}%`);
  lines.push(`저축은행 & 캐피탈 금융사 추천:${recommendationSavings}`);
  lines.push('');
  lines.push(`특이사항1:${specialNote1}`);
  lines.push(`특이사항2:${specialNote2}`);
  lines.push('');
  appendReportDisclaimer(lines);

  return lines.join('\n').trim();
}

function renderFullReport(result) {
  const report = result?.report || result;
  if (!report) return;
  latestGeneratedReport = report;
  latestActiveConsultationId = String(result?.consultationId || latestActiveConsultationId || '').trim();
  latestReportText = buildReportPlainText(report, selectedProductId);

  el.reportEmpty.classList.add('hidden');
  el.reportResult.classList.remove('hidden');
  el.reportResult.innerHTML = `<pre class="report-text-output">${escapeHtmlForPre(
    latestReportText
  )}</pre>`;
  renderReportVisualImage(report, selectedProductId);
}

function renderStoredReportSnapshot(consultation) {
  const report = consultation?.report || null;
  if (!report) {
    resetReportOutput();
    return;
  }

  const restoredProductId = String(consultation?.selectedProductId || consultation?.input?.productId || '').trim();
  const restoredOptionKey = String(
    consultation?.selectedProductOptionKey || consultation?.input?.productOptionKey || ''
  ).trim();
  if (restoredProductId && products.some((item) => item.id === restoredProductId)) {
    selectedProductId = restoredProductId;
    selectedProductOptionKey = restoredOptionKey || getDefaultOptionKeyForProduct(restoredProductId);
    const restoredOption = getSecuredOptionByKey(selectedProductOptionKey);
    if (restoredOption?.ownedHomes) {
      document.getElementById('ownedHomes').value = String(Number(restoredOption.ownedHomes) || 1);
    }
  }
  renderProducts();

  latestGeneratedReport = report;
  latestReportText = String(consultation?.renderedReportText || '').trim() || buildReportPlainText(report, selectedProductId);

  el.reportEmpty.classList.add('hidden');
  el.reportResult.classList.remove('hidden');
  el.reportResult.innerHTML = `<pre class="report-text-output">${escapeHtmlForPre(
    latestReportText
  )}</pre>`;
  renderReportVisualImage(report, selectedProductId);
  setGenerateReportCtaAttention(false);
  setInquiryCtaAttention(false);
}

function restoreConsultationSnapshot(consultation) {
  if (!consultation || typeof consultation !== 'object') return;
  const input = consultation.input && typeof consultation.input === 'object' ? consultation.input : {};
  latestActiveConsultationId = String(consultation.id || '').trim();

  document.getElementById('brokerName').value = String(input.brokerName || '');
  document.getElementById('officeName').value = String(input.officeName || '');
  document.getElementById('customerName').value = String(input.customerName || consultation.customerName || '');
  if (el.ownerNameInput) {
    el.ownerNameInput.value = String(input.ownerName || '');
  }

  const address = String(input.address || '');
  document.getElementById('addressInput').value = address;

  const regionClass = String(input.regionClass || '').toUpperCase();
  if (['A', 'B', 'C'].includes(regionClass)) {
    activateRegionButton(regionClass, 'manual');
  } else {
    autoClassifyRegionByAddress();
  }

  document.getElementById('exclusiveArea').value = Number(input.exclusiveArea || 0) || '';
  document.getElementById('kbValue').value = Number(input.kbValue || 0) ? Math.floor(Number(input.kbValue) / 10000) : '';
  document.getElementById('appraisalValue').value = Number(input.appraisalValue || 0) || 0;
  document.getElementById('ownedHomes').value = Number(input.ownedHomes || 0) || 0;
  document.getElementById('desiredYears').value = Number(input.desiredYears || 0) || 30;
  document.getElementById('incomeAnnual').value = Number(input.incomeAnnual || 0) || 0;
  document.getElementById('existingDebtAnnual').value = Number(input.existingDebtAnnual || 0) || 0;

  const roomDeductionInput = Number(input.roomDeductionManwon || 0);
  if (roomDeductionInput > 0) {
    setRoomDeductionManwon(roomDeductionInput);
  } else {
    updateRoomDeductionDisplay();
  }

  fillDebtRows(Array.isArray(input.debtRows) ? input.debtRows : []);
  setParseAlert('');
  updateKbDisplay();

  latestUploadedPdfMeta = consultation.uploadedPdf || input.uploadedPdf || null;
  latestUploadedPdfName = latestUploadedPdfMeta?.originalFileName || '';
  if (latestUploadedPdfUrl) {
    URL.revokeObjectURL(latestUploadedPdfUrl);
    latestUploadedPdfUrl = '';
  }
  if (latestUploadedPdfMeta?.originalFileName) {
    setUploadStatus(`복원: ${latestUploadedPdfMeta.originalFileName}`);
  } else {
    setUploadStatus('파일 미선택');
  }

  renderStoredReportSnapshot(consultation);
}

function resetReportOutput() {
  latestGeneratedReport = null;
  latestReportText = '';
  latestActiveConsultationId = '';
  if (el.reportResult) {
    el.reportResult.classList.add('hidden');
    el.reportResult.innerHTML = '';
  }
  if (el.reportEmpty) {
    el.reportEmpty.classList.remove('hidden');
  }
  if (el.reportVisualPane) {
    el.reportVisualPane.innerHTML = '<div class="report-visual-empty">리포트 이미지 미리보기</div>';
  }
  setGenerateReportCtaAttention(false);
  setInquiryCtaAttention(false);
}

function resetDebtTableToDefaultRows() {
  if (!el.debtTableBody) return;
  el.debtTableBody.innerHTML = '';
  for (let i = 1; i <= DEFAULT_DEBT_ROW_COUNT; i += 1) {
    el.debtTableBody.appendChild(createDebtRow(i));
  }
  refreshDebtRankLabels();
}

function clearUploadedPdfState() {
  if (latestUploadedPdfUrl) {
    URL.revokeObjectURL(latestUploadedPdfUrl);
  }
  latestUploadedPdfUrl = '';
  latestUploadedPdfName = '';
  latestUploadedPdfMeta = null;
  if (el.pdfUploadInput) {
    el.pdfUploadInput.value = '';
  }
  setUploadStatus('파일 미선택');
  setPdfProcessingState(false);
}

function resetAnalysisDataKeepRequestInfo() {
  if (el.ownerNameInput) el.ownerNameInput.value = '';
  const addressInput = document.getElementById('addressInput');
  if (addressInput) addressInput.value = '';

  activateRegionButton('A', 'manual');

  const exclusiveAreaInput = document.getElementById('exclusiveArea');
  if (exclusiveAreaInput) exclusiveAreaInput.value = '';
  const kbValueInput = document.getElementById('kbValue');
  if (kbValueInput) kbValueInput.value = '';
  const appraisalInput = document.getElementById('appraisalValue');
  if (appraisalInput) appraisalInput.value = '0';

  setRoomDeductionManwon(0);
  closeRoomDeductionMenu();
  setParseAlert('');
  resetDebtTableToDefaultRows();
  updateKbDisplay();
}

function resetForNewReportKeepRequestInfo() {
  clearUploadedPdfState();
  resetAnalysisDataKeepRequestInfo();
  resetReportOutput();
}

function updateRegionStatus(value, source = 'manual') {
  if (!el.regionStatus) return;
  const labels = {
    A: 'A 자동분류 (투기과열)',
    B: 'B 자동분류 (수도권 비규제)',
    C: 'C 자동분류 (수도권 외)'
  };
  if (!value) {
    el.regionStatus.textContent = '지역 미선택';
    return;
  }
  if (source === 'manual') {
    el.regionStatus.textContent = `수동선택: ${value}`;
    return;
  }
  el.regionStatus.textContent = labels[value] || `자동분류: ${value}`;
}

function activateRegionButton(value, source = 'manual') {
  el.regionClass.value = value;
  el.regionButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.value === value);
  });
  updateRegionStatus(value, source);
}

function initRegionButtons() {
  el.regionButtons.forEach((button) => {
    button.addEventListener('click', () => activateRegionButton(button.dataset.value, 'manual'));
  });
}

function classifyRegionFromAddress(address) {
  if (!address) return null;

  const text = String(address).trim();
  const compact = text.replace(/\s+/g, '');

  if (/(?:^|\s)서울(?:특별)?시/.test(text) || compact.includes('서울특별시') || compact.includes('서울시')) {
    return 'A';
  }

  if (/과천시|광명시|의왕시|하남시/.test(text)) {
    return 'A';
  }

  if (/성남시/.test(text) && /(분당구|수정구|중원구)/.test(text)) {
    return 'A';
  }

  if (/수원시/.test(text) && /(영통구|장안구|팔달구)/.test(text)) {
    return 'A';
  }

  if (/안양시/.test(text) && /동안구/.test(text)) {
    return 'A';
  }

  if (/용인시/.test(text) && /수지구/.test(text)) {
    return 'A';
  }

  // [B] 수도권 비규제:
  // 인천광역시 전역 + 경기도(단, [A]에서 이미 제외된 지역/구는 위에서 A로 선처리)
  if (/인천(?:광역)?시|인천/.test(text)) {
    return 'B';
  }

  if (/경기(?:도)?|경기도/.test(text)) {
    return 'B';
  }

  return 'C';
}

function autoClassifyRegionByAddress() {
  const address = document.getElementById('addressInput').value || '';
  const region = classifyRegionFromAddress(address);
  if (region) activateRegionButton(region, 'auto');
  updateRoomDeductionDisplay();
}

function ratioPresetDatalistHtml() {
  return RATIO_PRESET_VALUES.map((value) => `<option value="${value}"></option>`).join('');
}

function makeDebtRowCells(index, values = {}) {
  const bank = values.bank || '';
  const bondWon = parseNumberText(values.bond_won || values.bondWon || 0);
  const ratio = parseNumberText(values.ratio_percent || values.ratioPercent || 120) || 120;
  const principalWon = parseNumberText(values.principal_won || values.principalWon || 0);

  return `<td>${index}순위</td>
    <td><input class="debt-input debt-bank-input" type="text" placeholder="은행 · 기관명" value="${escapeHtml(bank)}" /></td>
    <td><input class="debt-input debt-bond-input debt-number-input" type="text" inputmode="numeric" value="${numberFormat(bondWon)}" /></td>
    <td><input class="debt-input debt-ratio-input debt-number-input" type="text" inputmode="numeric" list="debtRatioOptions" value="${ratio}" /></td>
    <td><input class="debt-input debt-principal-input debt-number-input" type="text" inputmode="numeric" value="${numberFormat(principalWon)}" /></td>`;
}

function refreshDebtRankLabels() {
  Array.from(el.debtTableBody.querySelectorAll('tr')).forEach((row, idx) => {
    row.children[0].textContent = `${idx + 1}순위`;
  });
}

function recalcDebtRowPrincipal(row) {
  if (row.dataset.principalManual === '1') return;
  const bondInput = row.querySelector('.debt-bond-input');
  const ratioInput = row.querySelector('.debt-ratio-input');
  const principalInput = row.querySelector('.debt-principal-input');
  if (!bondInput || !ratioInput || !principalInput) return;

  const bondWon = parseNumberText(bondInput.value);
  const ratio = parseNumberText(ratioInput.value);
  const principalWon = calculatePrincipal(bondWon, ratio);
  principalInput.value = numberFormat(principalWon);
}

function bindDebtRowEvents(row) {
  const bondInput = row.querySelector('.debt-bond-input');
  const ratioInput = row.querySelector('.debt-ratio-input');
  const principalInput = row.querySelector('.debt-principal-input');
  if (!bondInput || !ratioInput || !principalInput) return;

  row.dataset.principalManual = row.dataset.principalManual || '0';

  bondInput.addEventListener('input', () => {
    bondInput.value = onlyDigits(bondInput.value);
    recalcDebtRowPrincipal(row);
  });
  bondInput.addEventListener('blur', () => {
    bondInput.value = numberFormat(parseNumberText(bondInput.value));
    recalcDebtRowPrincipal(row);
  });

  ratioInput.addEventListener('input', () => {
    ratioInput.value = onlyDigits(ratioInput.value).slice(0, 4);
    recalcDebtRowPrincipal(row);
  });
  ratioInput.addEventListener('blur', () => {
    const ratio = parseNumberText(ratioInput.value);
    ratioInput.value = ratio ? String(ratio) : '120';
    recalcDebtRowPrincipal(row);
  });

  principalInput.addEventListener('input', () => {
    principalInput.value = onlyDigits(principalInput.value);
    row.dataset.principalManual = principalInput.value ? '1' : '0';
  });
  principalInput.addEventListener('blur', () => {
    principalInput.value = numberFormat(parseNumberText(principalInput.value));
  });
}

function createDebtRow(index, values = {}, principalManual = false) {
  const row = document.createElement('tr');
  row.innerHTML = makeDebtRowCells(index, values);
  row.dataset.principalManual = principalManual ? '1' : '0';
  bindDebtRowEvents(row);
  return row;
}

function ensureDebtRows(count) {
  while (el.debtTableBody.children.length < count) {
    const index = el.debtTableBody.children.length + 1;
    el.debtTableBody.appendChild(createDebtRow(index));
  }
}

function initDebtTable() {
  const minimumRows = Math.max(DEFAULT_DEBT_ROW_COUNT, el.debtTableBody.children.length || 0);
  el.debtTableBody.innerHTML = '';
  ensureDebtRows(minimumRows);
  refreshDebtRankLabels();
}

function ensureDebtRatioDatalist() {
  if (document.getElementById('debtRatioOptions')) return;
  const datalist = document.createElement('datalist');
  datalist.id = 'debtRatioOptions';
  datalist.innerHTML = ratioPresetDatalistHtml();
  document.body.appendChild(datalist);
}

function setDebtRowValues(row, values = {}, principalManual = false) {
  const bankInput = row.querySelector('.debt-bank-input');
  const bondInput = row.querySelector('.debt-bond-input');
  const ratioInput = row.querySelector('.debt-ratio-input');
  const principalInput = row.querySelector('.debt-principal-input');
  if (!bankInput || !bondInput || !ratioInput || !principalInput) return;

  const bondWon = parseNumberText(values.bond_won || values.bondWon || 0);
  const ratio = parseNumberText(values.ratio_percent || values.ratioPercent || 120) || 120;
  const principalWon = parseNumberText(values.principal_won || values.principalWon || 0);

  bankInput.value = values.bank || '';
  bondInput.value = numberFormat(bondWon);
  ratioInput.value = String(ratio);
  principalInput.value = numberFormat(principalWon);
  row.dataset.principalManual = principalManual ? '1' : '0';
}

function addDebtRow() {
  const index = el.debtTableBody.children.length + 1;
  const row = createDebtRow(index);
  el.debtTableBody.appendChild(row);
  refreshDebtRankLabels();
}

function fillDebtRows(loans) {
  const parsedRows = Array.isArray(loans) ? loans : [];
  const desiredCount = Math.max(DEFAULT_DEBT_ROW_COUNT, el.debtTableBody.children.length, parsedRows.length);
  ensureDebtRows(desiredCount);
  const rows = Array.from(el.debtTableBody.querySelectorAll('tr'));

  rows.forEach((row) => {
    setDebtRowValues(row, {
      bank: '',
      bond_won: 0,
      ratio_percent: 120,
      principal_won: 0
    });
  });

  parsedRows.forEach((loan, idx) => {
    const row = rows[idx];
    if (!row) return;
    setDebtRowValues(row, loan);
  });

  refreshDebtRankLabels();
}

function collectDebtRows() {
  return Array.from(el.debtTableBody.querySelectorAll('tr'))
    .map((row, idx) => {
      const bank = row.querySelector('.debt-bank-input')?.value.trim() || '';
      const bondWon = parseNumberText(row.querySelector('.debt-bond-input')?.value);
      const ratio = parseNumberText(row.querySelector('.debt-ratio-input')?.value);
      const principalWon = parseNumberText(row.querySelector('.debt-principal-input')?.value);
      return {
        rank: idx + 1,
        bank,
        bond_won: bondWon,
        ratio_percent: ratio,
        principal_won: principalWon
      };
    })
    .filter((item) => item.bank || item.bond_won || item.principal_won);
}

function applyParsedData(parsed) {
  if (!parsed) return;

  if (parsed.owner_name && el.ownerNameInput) {
    el.ownerNameInput.value = parsed.owner_name;
    if (!valueOf('customerName')) {
      document.getElementById('customerName').value = parsed.owner_name.split(',')[0].trim();
    }
  }

  if (parsed.address) {
    document.getElementById('addressInput').value = parsed.address;
    autoClassifyRegionByAddress();
  }

  if (parsed.exclusive_area) {
    document.getElementById('exclusiveArea').value = parsed.exclusive_area;
  }

  if (Array.isArray(parsed.loans)) {
    fillDebtRows(parsed.loans);
  }

  if (parsed.gapgu_alert) {
    setParseAlert('특이사항 압류/가압류/경매 가능성: 추가 검토 필요');
  } else {
    setParseAlert('');
  }
}

async function extractPdfText(file) {
  if (!window.pdfjsLib) {
    throw new Error('PDF.js 로드에 실패했습니다. 새로고침 후 다시 시도하세요.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';

  for (let i = 1; i <= pdf.numPages; i += 1) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    fullText += `${textContent.items.map((item) => item.str).join(' ')}\n`;
  }

  return { fullText, pageCount: pdf.numPages };
}

async function handlePdfFiles(fileList) {
  if (isPdfProcessing) return;

  const file = fileList && fileList[0];
  if (!file) return;

  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    alert('PDF 파일만 업로드할 수 있습니다.');
    return;
  }

  setLatestUploadedPdf(file);
  latestUploadedPdfMeta = null;
  latestActiveConsultationId = '';

  try {
    setGenerateReportCtaAttention(false);
    setPdfProcessingState(true);
    setUploadStatus(`PDF 저장중... ${file.name}`);
    latestUploadedPdfMeta = await uploadPdfToServer(file);

    setUploadStatus(`등기부 분석 처리중... ${file.name}`);
    const { fullText, pageCount } = await extractPdfText(file);

    const response = await fetchJson('/api/parse-pdf', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        pdfText: fullText
      })
    });

    applyParsedData(response.parsed);
    setUploadStatus(`완료: ${file.name} (${pageCount}p)`);
    setGenerateReportCtaAttention(true);
  } catch (error) {
    setUploadStatus('파싱 실패');
    setGenerateReportCtaAttention(false);
    alert(error.message);
  } finally {
    setPdfProcessingState(false);
    if (el.pdfUploadInput) el.pdfUploadInput.value = '';
  }
}

function initUploadBox() {
  if (!el.uploadDropZone || !el.pdfUploadInput) return;

  el.uploadDropZone.addEventListener('click', () => {
    el.pdfUploadInput.click();
  });

  el.uploadDropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      el.pdfUploadInput.click();
    }
  });

  el.pdfUploadInput.addEventListener('change', (event) => {
    handlePdfFiles(event.target.files);
  });

  el.uploadDropZone.addEventListener('dragover', (event) => {
    event.preventDefault();
    el.uploadDropZone.classList.add('drag-over');
  });

  el.uploadDropZone.addEventListener('dragleave', () => {
    el.uploadDropZone.classList.remove('drag-over');
  });

  el.uploadDropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    el.uploadDropZone.classList.remove('drag-over');
    handlePdfFiles(event.dataTransfer.files);
  });
}

function autoFillSample() {
  const first = customers[0];
  if (first) {
    document.getElementById('customerName').value = first.name;
    document.getElementById('addressInput').value = first.region;
  }

  if (el.ownerNameInput) el.ownerNameInput.value = '홍길동';
  document.getElementById('officeName').value = '해피부동산 공인중개사사무소';
  document.getElementById('brokerName').value = '김중개';
  document.getElementById('ownedHomes').value = 1;
  document.getElementById('incomeAnnual').value = 78000000;
  document.getElementById('existingDebtAnnual').value = 3000000;
  document.getElementById('desiredYears').value = 25;
  document.getElementById('exclusiveArea').value = 84.91;
  document.getElementById('appraisalValue').value = 950000000;
  document.getElementById('kbValue').value = 93000;
  updateKbDisplay();
  autoClassifyRegionByAddress();
}

async function openKbLand() {
  const popup = window.open(
    'https://kbland.kr/',
    'kbLandPopup',
    'popup=yes,width=1280,height=900,left=120,top=80,resizable=yes,scrollbars=yes'
  );
  if (!popup) {
    alert('팝업이 차단되어 새창을 열 수 없습니다.');
    return;
  }
  popup.focus();

  const address = valueOf('addressInput');
  const dongLotAddress = extractDongLotAddress(address);
  if (dongLotAddress) {
    await copyTextToClipboard(dongLotAddress);
  }
}

function openIrosSite() {
  const popup = window.open(
    'https://www.iros.go.kr/index.jsp',
    'irosWindow',
    'popup=yes,width=1280,height=900,left=140,top=90,resizable=yes,scrollbars=yes'
  );
  if (!popup) {
    alert('팝업이 차단되어 새창을 열 수 없습니다.');
    return;
  }
  popup.focus();
}

function openKakaoInquiry() {
  const popup = window.open(
    KAKAO_INQUIRY_URL,
    'kakaoInquiryWindow',
    'popup=yes,width=980,height=820,left=120,top=90,resizable=yes,scrollbars=yes'
  );
  if (!popup) {
    alert('팝업이 차단되어 카카오톡 문의 창을 열 수 없습니다.');
    return;
  }
  popup.focus();
}

function openUploadedPdfFile() {
  const serverPdfUrl = latestUploadedPdfMeta?.viewUrl || '';
  const openTarget = serverPdfUrl || latestUploadedPdfUrl;
  if (!openTarget) {
    alert('먼저 PDF 파일을 업로드하세요.');
    return;
  }
  const popup = window.open(
    openTarget,
    'uploadedRegistryPdf',
    'popup=yes,width=1280,height=900,left=140,top=90,resizable=yes,scrollbars=yes'
  );
  if (!popup) {
    alert('팝업이 차단되어 새창을 열 수 없습니다.');
    return;
  }
  popup.focus();
}

function todayDateText() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function populateRateForm(item) {
  const version = item || {};
  const rates = version.rates || {};
  const recommendations = version.recommendations || {};
  const savingsCapitalRate = rates.savings?.ratePercent ?? rates.capital?.ratePercent ?? 8.5;
  if (el.rateVersionName) el.rateVersionName.value = version.name || '';
  if (el.rateEffectiveDate) el.rateEffectiveDate.value = version.effectiveDate || todayDateText();
  if (el.rateBank1) el.rateBank1.value = rates.bank1?.ratePercent ?? 4.3;
  if (el.rateBank1Recommendation) el.rateBank1Recommendation.value = recommendations.bank1 || '';
  if (el.dsrBank1) el.dsrBank1.value = rates.bank1?.dsrPercent ?? 40;
  if (el.rateBank2) el.rateBank2.value = rates.bank2?.ratePercent ?? 4.0;
  if (el.rateBank2Recommendation) el.rateBank2Recommendation.value = recommendations.bank2 || '';
  if (el.dsrBank2) el.dsrBank2.value = rates.bank2?.dsrPercent ?? 50;
  if (el.rateMutual) el.rateMutual.value = rates.mutual?.ratePercent ?? 4.9;
  if (el.rateMutualRecommendation) el.rateMutualRecommendation.value = recommendations.mutual || '';
  if (el.rateSavingsCapital) el.rateSavingsCapital.value = savingsCapitalRate;
  if (el.rateSavingsRecommendation) el.rateSavingsRecommendation.value = recommendations.savings || '';
  if (el.rateSpecialNote1) el.rateSpecialNote1.value = version.specialNote1 || version.specialNote || '';
  if (el.rateSpecialNote2) el.rateSpecialNote2.value = version.specialNote2 || '';
}

function collectRateFormPayload() {
  const savingsCapitalRate = Number(el.rateSavingsCapital?.value || 0);
  const specialNote1 = el.rateSpecialNote1?.value?.trim() || '';
  const specialNote2 = el.rateSpecialNote2?.value?.trim() || '';
  return {
    name: el.rateVersionName?.value.trim() || `${todayDateText()} 금리`,
    effectiveDate: el.rateEffectiveDate?.value || todayDateText(),
    specialNote1,
    specialNote2,
    specialNote: specialNote1 || specialNote2 || '',
    recommendations: {
      bank1: el.rateBank1Recommendation?.value?.trim() || '',
      bank2: el.rateBank2Recommendation?.value?.trim() || '',
      mutual: el.rateMutualRecommendation?.value?.trim() || '',
      savings: el.rateSavingsRecommendation?.value?.trim() || ''
    },
    rates: {
      bank1: { ratePercent: Number(el.rateBank1?.value || 0), dsrPercent: Number(el.dsrBank1?.value || 0) },
      bank2: { ratePercent: Number(el.rateBank2?.value || 0), dsrPercent: Number(el.dsrBank2?.value || 0) },
      mutual: { ratePercent: Number(el.rateMutual?.value || 0) },
      savings: { ratePercent: savingsCapitalRate },
      capital: { ratePercent: savingsCapitalRate }
    }
  };
}

async function loadActiveRateSettings() {
  try {
    const res = await fetchJson('/api/settings/rates/active');
    populateRateForm(res.item);
  } catch (error) {
    if (el.rateEffectiveDate && !el.rateEffectiveDate.value) el.rateEffectiveDate.value = todayDateText();
  }
}

function openSettingsModal() {
  if (!el.settingsModal) return;
  el.settingsModal.classList.remove('hidden');
  el.settingsModal.setAttribute('aria-hidden', 'false');
}

function closeSettingsModal() {
  if (!el.settingsModal) return;
  el.settingsModal.classList.add('hidden');
  el.settingsModal.setAttribute('aria-hidden', 'true');
}

async function saveRateSettings() {
  const payload = collectRateFormPayload();
  await fetchJson('/api/settings/rates', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  closeSettingsModal();
  alert('금리 설정이 저장되었습니다.');
}

async function copyReportText() {
  if (!latestReportText) {
    alert('먼저 대출 리포트를 생성하세요.');
    return;
  }
  const ok = await copyTextToClipboard(latestReportText);
  if (!ok) {
    alert('리포트 복사에 실패했습니다.');
    return;
  }
  alert('리포트 텍스트를 복사했습니다.');
}

function sanitizeFileName(value) {
  return String(value || '')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function convertSvgDataUrlToPngDataUrl(svgDataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || 1000;
      const height = img.naturalHeight || 1700;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('이미지 변환에 실패했습니다.'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('이미지 변환에 실패했습니다.'));
    img.src = svgDataUrl;
  });
}

async function downloadReportImage() {
  const previewImage = el.reportVisualPane?.querySelector('.report-visual-image');
  const imageSrc = previewImage?.getAttribute('src') || '';
  if (!imageSrc) {
    alert('먼저 대출 리포트를 생성하세요.');
    return;
  }

  let downloadDataUrl = imageSrc;
  if (imageSrc.startsWith('data:image/svg+xml')) {
    downloadDataUrl = await convertSvgDataUrlToPngDataUrl(imageSrc);
  }

  const customerName = sanitizeFileName(valueOf('customerName')) || '고객';
  const link = document.createElement('a');
  link.href = downloadDataUrl;
  link.download = `${customerName}_대출리포트.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function persistRenderedReportText(consultationId) {
  if (!consultationId || !latestReportText) return;
  try {
    await fetchJson(`/api/consultations/${encodeURIComponent(consultationId)}/rendered-report`, {
      method: 'POST',
      body: JSON.stringify({
        renderedReportText: latestReportText,
        selectedProductId,
        selectedProductOptionKey
      })
    });
  } catch (error) {
    // ignore non-blocking sync failure
  }
}

async function analyze() {
  try {
    setGenerateReportCtaAttention(false);
    setInquiryCtaAttention(false);
    const kbManwon = numberOf('kbValue');
    const kbValue = Math.round(kbManwon * 10000);
    const appraisalValue = numberOf('appraisalValue') || kbValue;

    const payload = {
      brokerName: valueOf('brokerName').trim(),
      officeName: valueOf('officeName').trim(),
      customerName: valueOf('customerName').trim(),
      ownerName: valueOf('ownerNameInput').trim(),
      roomDeductionManwon: getRoomDeductionManwon(valueOf('addressInput').trim()),
      address: valueOf('addressInput').trim(),
      uploadedPdf: latestUploadedPdfMeta || null,
      exclusiveArea: numberOf('exclusiveArea'),
      appraisalValue,
      kbValue,
      incomeAnnual: numberOf('incomeAnnual'),
      existingDebtAnnual: numberOf('existingDebtAnnual'),
      ownedHomes: numberOf('ownedHomes'),
      regionClass: valueOf('regionClass'),
      productId: selectedProductId,
      productOptionKey: selectedProductOptionKey,
      desiredYears: numberOf('desiredYears'),
      debtRows: collectDebtRows()
    };

    const result = await fetchJson('/api/reports/generate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    const ownerNameNow = String(payload.ownerName || '').trim();

    if (Array.isArray(result.customers)) {
      customers = mergeOwnerNameIntoCustomers(result.customers, payload.customerName, ownerNameNow);
      renderCustomers(customers);
    }
    renderFullReport(result);
    setInquiryCtaAttention(true);
    await persistRenderedReportText(result.consultationId);
  } catch (error) {
    alert(error.message);
  }
}

async function init() {
  const [customerRes, productRes] = await Promise.all([fetchJson('/api/customers'), fetchJson('/api/products')]);
  loadScenarioRuleTable();

  customers = customerRes.items || [];
  products = productRes.items || [];
  selectedProductId = products.find((item) => item.id === 'business-max')?.id || products[0]?.id || null;
  selectedProductOptionKey = getDefaultOptionKeyForProduct(selectedProductId);

  renderCustomers(customers);
  renderProducts();
  initRegionButtons();
  ensureDebtRatioDatalist();
  initDebtTable();
  initRoomDeductionOptions();
  initUploadBox();
  await loadActiveRateSettings();
  applyAdminOnlyControlsVisibility();

  el.searchInput.addEventListener('input', () => {
    const query = el.searchInput.value.trim();
    const list = query ? customers.filter((customer) => customer.name.includes(query)) : customers;
    renderCustomers(list);
  });

  document.getElementById('addressInput').addEventListener('blur', autoClassifyRegionByAddress);
  document.getElementById('addressInput').addEventListener('change', autoClassifyRegionByAddress);
  document.getElementById('kbValue').addEventListener('input', updateKbDisplay);

  el.addDebtRowBtn.addEventListener('click', addDebtRow);
  el.autofillBtn.addEventListener('click', autoFillSample);
  el.kbCheckBtn.addEventListener('click', openKbLand);
  if (el.kakaoInquiryTopBtn) {
    el.kakaoInquiryTopBtn.addEventListener('click', openKakaoInquiry);
  }
  if (el.openUploadedPdfBtn) {
    el.openUploadedPdfBtn.addEventListener('click', openUploadedPdfFile);
  }
  if (el.openIrosBtn) {
    el.openIrosBtn.addEventListener('click', openIrosSite);
  }
  if (el.settingsBtn) {
    el.settingsBtn.addEventListener('click', openSettingsModal);
  }
  if (el.settingsCloseBtn) {
    el.settingsCloseBtn.addEventListener('click', closeSettingsModal);
  }
  if (el.settingsSaveBtn) {
    el.settingsSaveBtn.addEventListener('click', () => {
      saveRateSettings().catch((error) => alert(error.message));
    });
  }
  if (el.settingsModal) {
    el.settingsModal.addEventListener('click', (event) => {
      if (event.target === el.settingsModal) closeSettingsModal();
    });
  }
  if (el.ruleSettingsBtn) {
    el.ruleSettingsBtn.addEventListener('click', openRuleSettingsModal);
  }
  if (el.ruleSettingsCloseBtn) {
    el.ruleSettingsCloseBtn.addEventListener('click', closeRuleSettingsModal);
  }
  if (el.ruleSettingsSaveBtn) {
    el.ruleSettingsSaveBtn.addEventListener('click', saveRuleSettingsTable);
  }
  if (el.ruleSettingsResetBtn) {
    el.ruleSettingsResetBtn.addEventListener('click', resetRuleSettingsTable);
  }
  if (el.ruleSettingsModal) {
    el.ruleSettingsModal.addEventListener('click', (event) => {
      if (event.target === el.ruleSettingsModal) closeRuleSettingsModal();
    });
  }
  if (el.reportCopyBtn) {
    el.reportCopyBtn.addEventListener('click', () => {
      copyReportText().catch((error) => alert(error.message));
    });
  }
  if (el.reportImageDownloadBtn) {
    el.reportImageDownloadBtn.addEventListener('click', () => {
      downloadReportImage().catch((error) => alert(error.message));
    });
  }
  if (el.reportInquiryBtn) {
    el.reportInquiryBtn.addEventListener('click', () => {
      setInquiryCtaAttention(false);
      openInquiryModal();
    });
  }
  if (el.inquiryCloseBtn) {
    el.inquiryCloseBtn.addEventListener('click', closeInquiryModal);
  }
  if (el.inquiryModal) {
    el.inquiryModal.addEventListener('click', (event) => {
      if (event.target === el.inquiryModal) closeInquiryModal();
    });
  }
  if (el.inquiryPhoneInput) {
    el.inquiryPhoneInput.addEventListener('input', () => {
      el.inquiryPhoneInput.value = normalizeInquiryPhone(el.inquiryPhoneInput.value);
    });
  }
  if (el.inquirySubmitBtn) {
    el.inquirySubmitBtn.addEventListener('click', () => {
      submitInquiryLead().catch((error) => alert(error.message));
    });
  }
  el.analyzeBtn.addEventListener('click', resetForNewReportKeepRequestInfo);
  if (el.generateReportWideBtn) {
    el.generateReportWideBtn.addEventListener('click', analyze);
  }
  if (adminOpenTarget === 'settings') {
    openSettingsModal();
  } else if (adminOpenTarget === 'rules') {
    openRuleSettingsModal();
  }
  if (directConsultationId) {
    await loadConsultationSnapshotById(directConsultationId);
  }
  setGenerateReportCtaAttention(false);
  setInquiryCtaAttention(false);
  updateKbDisplay();
  updateRoomDeductionDisplay();
}

window.addEventListener('beforeunload', () => {
  if (latestUploadedPdfUrl) {
    URL.revokeObjectURL(latestUploadedPdfUrl);
  }
});

init().catch((error) => {
  alert(error.message);
});
