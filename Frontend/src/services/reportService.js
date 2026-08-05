import { apiRequest } from './api';

/**
 * @typedef {'uploaded'|'processing'|'completed'|'failed'|'needs_review'} ReportStatus
 *
 * @typedef {Object} ReportListItem
 * @property {string} id
 * @property {string|null} title
 * @property {string} original_filename
 * @property {string} file_type
 * @property {number} file_size
 * @property {ReportStatus} status
 * @property {number} progress_percent
 * @property {string} created_at
 * @property {string|null} processed_at
 * @property {number|null} page_count
 * @property {boolean} is_scanned
 *
 * @typedef {Object} ReportDetail
 * @property {string} id
 * @property {string|null} title
 * @property {string} original_filename
 * @property {string} file_type
 * @property {string} mime_type
 * @property {number} file_size
 * @property {ReportStatus} status
 * @property {number} progress_percent
 * @property {string|null} progress_message
 * @property {number|null} page_count
 * @property {boolean} is_scanned
 * @property {string|null} ocr_engine
 * @property {string|null} error_message
 * @property {string} created_at
 * @property {string} updated_at
 * @property {string|null} processed_at
 * @property {boolean} has_extracted_text
 *
 * @typedef {Object} ReportStatusResponse
 * @property {string} id
 * @property {ReportStatus} status
 * @property {number} progress_percent
 * @property {string|null} progress_message
 * @property {string|null} error_message
 * @property {string|null} processed_at
 *
 * @typedef {Object} ExtractedTextResponse
 * @property {string} id
 * @property {ReportStatus} status
 * @property {string|null} extracted_text
 * @property {number|null} page_count
 * @property {boolean} is_scanned
 * @property {string|null} ocr_engine
 * @property {number} character_count
 */

/** @param {File} file */
export async function uploadReport(file) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest('/reports/upload', {
    method: 'POST',
    formData,
  });
}

/** @param {{ skip?: number, limit?: number }} [params] */
export async function listReports(params = {}) {
  const q = new URLSearchParams();
  if (params.skip != null) q.set('skip', String(params.skip));
  if (params.limit != null) q.set('limit', String(params.limit));
  const qs = q.toString();
  return apiRequest(`/reports${qs ? `?${qs}` : ''}`);
}

/** @param {string} reportId */
export async function getReport(reportId) {
  return apiRequest(`/reports/${reportId}`);
}

/** @param {string} reportId @param {{ title?: string }} payload */
export async function updateReport(reportId, payload) {
  return apiRequest(`/reports/${reportId}`, {
    method: 'PATCH',
    body: payload,
  });
}

/** @param {string} reportId */
export async function deleteReport(reportId) {
  return apiRequest(`/reports/${reportId}`, { method: 'DELETE' });
}

/** @param {string} reportId */
export async function analyzeReport(reportId) {
  return apiRequest(`/reports/${reportId}/analyze`, { method: 'POST' });
}

/** @param {string} reportId */
export async function getReportStatus(reportId) {
  return apiRequest(`/reports/${reportId}/status`);
}

/** @param {string} reportId */
export async function getExtractedText(reportId) {
  return apiRequest(`/reports/${reportId}/extracted-text`);
}

/** @param {string} reportId */
export async function interpretReport(reportId) {
  return apiRequest(`/reports/${reportId}/interpret`, { method: 'POST' });
}

/** @param {string} reportId */
export async function getInterpretation(reportId) {
  return apiRequest(`/reports/${reportId}/interpretation`);
}

/** @param {string} reportId */
export async function getAnalysisStatus(reportId) {
  return apiRequest(`/reports/${reportId}/analysis-status`);
}

/**
 * @param {string} reportId
 * @param {{ corrections: Array<{test_name: string, value?: number, unit?: string, reference_low?: number, reference_high?: number, status?: string, source_text?: string}>, note?: string }} payload
 */
export async function applyCorrections(reportId, payload) {
  return apiRequest(`/reports/${reportId}/corrections`, {
    method: 'POST',
    body: payload,
  });
}

/**
 * Poll NLP interpretation until terminal status.
 * @param {string} reportId
 * @param {{ intervalMs?: number, timeoutMs?: number, onProgress?: (s: any) => void }} [options]
 */
export async function pollInterpretation(reportId, options = {}) {
  const intervalMs = options.intervalMs ?? 1000;
  const timeoutMs = options.timeoutMs ?? 180000;
  const started = Date.now();
  const terminal = new Set(['COMPLETED', 'NEEDS_REVIEW', 'FAILED']);

  while (Date.now() - started < timeoutMs) {
    const status = await getAnalysisStatus(reportId);
    if (options.onProgress) options.onProgress(status);
    if (terminal.has(status.interpretation_status)) return status;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error('NLP interpretation timed out. Please try again.');
}

/**
 * Poll until terminal status or timeout.
 * @param {string} reportId
 * @param {{ intervalMs?: number, timeoutMs?: number, onProgress?: (s: ReportStatusResponse) => void }} [options]
 */
export async function pollUntilComplete(reportId, options = {}) {
  const intervalMs = options.intervalMs ?? 1000;
  const timeoutMs = options.timeoutMs ?? 120000;
  const started = Date.now();
  const terminal = new Set(['completed', 'failed', 'needs_review']);

  while (Date.now() - started < timeoutMs) {
    const status = await getReportStatus(reportId);
    if (options.onProgress) options.onProgress(status);
    if (terminal.has(status.status)) return status;
    await new Promise((r) => setTimeout(r, intervalMs));
  }

  throw new Error('Report processing timed out. Please try again.');
}

/**
 * Map API report list item into a dashboard-friendly card shape
 * while demo SAMPLE_REPORTS remain available for sample analysis.
 */
export function toDashboardReport(apiReport) {
  const created = apiReport.created_at ? new Date(apiReport.created_at) : null;
  return {
    id: apiReport.id,
    title: apiReport.title || apiReport.original_filename,
    laboratory: 'Uploaded Report',
    date: created
      ? created.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : '—',
    patientName: '',
    status: formatStatusLabel(apiReport.status),
    apiStatus: apiReport.status,
    progressPercent: apiReport.progress_percent ?? 0,
    totalBiomarkers: 0,
    abnormalCount: 0,
    summaryText: statusSummary(apiReport),
    doctorQuestions: [],
    biomarkers: [],
    isApiReport: true,
    originalFilename: apiReport.original_filename,
    fileType: apiReport.file_type,
  };
}

function formatStatusLabel(status) {
  const map = {
    uploaded: 'Uploaded',
    processing: 'Processing',
    completed: 'Completed',
    failed: 'Failed',
    needs_review: 'Needs Review',
  };
  return map[status] || status;
}

function statusSummary(report) {
  switch (report.status) {
    case 'uploaded':
      return 'File uploaded securely. Start analysis to extract text via OCR.';
    case 'processing':
      return report.progress_message || 'OCR extraction in progress…';
    case 'completed':
      return 'Text extraction completed. Review the extracted report content.';
    case 'needs_review':
      return 'Extraction finished with low confidence — please verify against the original.';
    case 'failed':
      return 'Extraction failed. You can retry analysis or re-upload the file.';
    default:
      return '';
  }
}
