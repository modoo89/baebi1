const el = {
  refreshBtn: document.getElementById('refreshBtn'),
  consultationTableBody: document.getElementById('consultationTableBody'),
  inquiryTableBody: document.getElementById('inquiryTableBody'),
  reportTextView: document.getElementById('reportTextView'),
  uploadList: document.getElementById('uploadList')
};

function formatDateText(value) {
  const d = value ? new Date(value) : null;
  if (!d || Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('ko-KR', { hour12: false });
}

function formatFileSize(bytes) {
  const value = Number(bytes || 0);
  if (!value) return '-';
  if (value < 1024 * 1024) return `${Math.round(value / 1024)}KB`;
  return `${(value / (1024 * 1024)).toFixed(2)}MB`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(json.error || `요청 실패 (${res.status})`);
  return json;
}

function renderUploads(items) {
  if (!el.uploadList) return;
  const uploads = Array.isArray(items) ? items : [];
  if (!uploads.length) {
    el.uploadList.innerHTML = '<li class="empty-cell">업로드된 PDF가 없습니다.</li>';
    return;
  }

  el.uploadList.innerHTML = uploads
    .slice(0, 40)
    .map((item) => {
      const viewUrl = item.viewUrl || '';
      const downloadUrl = item.downloadUrl || '';
      const name = item.originalFileName || item.storedFileName || '-';
      return `
        <li>
          <div class="file-name">${escapeHtml(name)}</div>
          <div class="file-meta">${escapeHtml(formatDateText(item.uploadedAt))} · ${escapeHtml(formatFileSize(item.sizeBytes))}</div>
          <div class="file-meta">
            ${viewUrl ? `<a class="action-link" href="${escapeHtml(viewUrl)}" target="_blank" rel="noopener noreferrer">열기</a>` : ''}
            ${downloadUrl ? `<a class="action-link" href="${escapeHtml(downloadUrl)}" target="_blank" rel="noopener noreferrer">다운로드</a>` : ''}
          </div>
        </li>
      `;
    })
    .join('');
}

function resolveReportText(item) {
  const rendered = String(item?.renderedReportText || '').trim();
  if (rendered) return rendered;
  return String(item?.report?.reportText || '').trim() || '리포트 본문이 없습니다.';
}

function renderInquiries(items) {
  if (!el.inquiryTableBody) return;
  const list = Array.isArray(items) ? items : [];
  if (!list.length) {
    el.inquiryTableBody.innerHTML = '<tr><td colspan="8" class="empty-cell">문의 접수 내역이 없습니다.</td></tr>';
    return;
  }

  el.inquiryTableBody.innerHTML = list
    .slice(0, 300)
    .map((item) => {
      const context = item.context || {};
      const customerOwner = `${context.customerName || '-'} / ${context.ownerName || '-'}`;
      const region = context.regionClass ? `[${context.regionClass}]` : '-';
      const addressText = [context.address || '-', region].join(' ');
      const consultationId = item.consultationId || '-';
      const loanTypeLabel = item.loanTypeLabel || item.loanTypeKey || '-';
      const inquiryMessage = item.inquiryMessage || '-';
      return `
        <tr>
          <td>${escapeHtml(formatDateText(item.createdAt))}</td>
          <td>${escapeHtml(item.inquirerName || '-')}</td>
          <td>${escapeHtml(item.contactPhone || '-')}</td>
          <td>${escapeHtml(loanTypeLabel)}</td>
          <td class="inquiry-message-cell">${escapeHtml(inquiryMessage)}</td>
          <td>${escapeHtml(customerOwner)}</td>
          <td>${escapeHtml(addressText)}</td>
          <td>${escapeHtml(consultationId)}</td>
        </tr>
      `;
    })
    .join('');
}

function buildInquiryLookup(items) {
  const map = new Map();
  (Array.isArray(items) ? items : []).forEach((item) => {
    const consultationId = String(item?.consultationId || '').trim();
    if (!consultationId) return;
    const current = map.get(consultationId) || [];
    current.push(item);
    map.set(consultationId, current);
  });
  return map;
}

function renderConsultations(items, inquiries = []) {
  const list = Array.isArray(items) ? items : [];
  const inquiryLookup = buildInquiryLookup(inquiries);
  if (!el.consultationTableBody) return;

  if (!list.length) {
    el.consultationTableBody.innerHTML = '<tr><td colspan="7" class="empty-cell">상담 데이터가 없습니다.</td></tr>';
    return;
  }

  el.consultationTableBody.innerHTML = list
    .map((item) => {
      const createdAt = formatDateText(item.createdAt);
      const customerName = item.customerName || item.input?.customerName || '-';
      const brokerName = item.input?.brokerName || '-';
      const officeName = item.input?.officeName || '-';
      const region = item.input?.regionClass || item.report?.regionClass || '-';
      const pdf = item.uploadedPdf || item.input?.uploadedPdf || null;
      const pdfLinks = pdf
        ? `
          <a class="action-link" href="${escapeHtml(pdf.viewUrl || '#')}" target="_blank" rel="noopener noreferrer">열기</a>
          <a class="action-link" href="${escapeHtml(pdf.downloadUrl || '#')}" target="_blank" rel="noopener noreferrer">다운로드</a>
        `
        : '<span class="empty-cell">없음</span>';
      const inquiryItems = inquiryLookup.get(String(item.id || '').trim()) || [];
      const latestInquiry = inquiryItems[0] || null;
      const inquiryCell = latestInquiry
        ? `
          <span class="inquiry-badge">문의 ${inquiryItems.length}건</span>
          <div class="inquiry-meta">${escapeHtml(latestInquiry.inquirerName || '-')} / ${escapeHtml(
            latestInquiry.contactPhone || '-'
          )}</div>
          <div class="inquiry-meta">${escapeHtml(latestInquiry.loanTypeLabel || latestInquiry.loanTypeKey || '-')}</div>
        `
        : '<span class="inquiry-empty">없음</span>';
      const rowClass = inquiryItems.length ? 'has-inquiry' : '';
      return `
        <tr data-id="${escapeHtml(item.id)}" class="${rowClass}">
          <td>${escapeHtml(createdAt)}</td>
          <td>${escapeHtml(customerName)}</td>
          <td>${escapeHtml(`${brokerName} / ${officeName}`)}</td>
          <td>${escapeHtml(region)}</td>
          <td>${inquiryCell}</td>
          <td>${pdfLinks}</td>
          <td><button type="button" class="view-btn" data-id="${escapeHtml(item.id)}">리포트 보기</button></td>
        </tr>
      `;
    })
    .join('');

  const map = new Map(list.map((item) => [item.id, item]));
  el.consultationTableBody.querySelectorAll('.view-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const item = map.get(button.dataset.id);
      if (!item || !el.reportTextView) return;
      el.reportTextView.textContent = resolveReportText(item);
      const consultationId = String(item.id || '').trim();
      if (consultationId) {
        const target = `/?consultationId=${encodeURIComponent(consultationId)}`;
        const popup = window.open(
          target,
          `consultation_${consultationId}`,
          'popup=yes,width=1500,height=960,left=80,top=60,resizable=yes,scrollbars=yes'
        );
        if (!popup) {
          alert('팝업이 차단되어 최종 리포트 화면을 열 수 없습니다.');
          return;
        }
        popup.focus();
      }
    });
  });

  if (el.reportTextView) {
    el.reportTextView.textContent = resolveReportText(list[0]);
  }
}

async function loadAdminData() {
  const [consultationsRes, uploadsRes, inquiriesRes] = await Promise.all([
    fetchJson('/api/consultations'),
    fetchJson('/api/uploads'),
    fetchJson('/api/inquiries')
  ]);
  renderConsultations(consultationsRes.items || [], inquiriesRes.items || []);
  renderUploads(uploadsRes.items || []);
  renderInquiries(inquiriesRes.items || []);
}

async function init() {
  await loadAdminData();
  if (el.refreshBtn) {
    el.refreshBtn.addEventListener('click', () => {
      loadAdminData().catch((error) => alert(error.message));
    });
  }
}

init().catch((error) => {
  alert(error.message);
});
