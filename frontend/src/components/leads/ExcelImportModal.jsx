import React, { useState } from 'react';
import { 
  FileSpreadsheet, 
  Upload, 
  X, 
  CheckCircle2, 
  AlertTriangle, 
  Download, 
  Loader2, 
  FileCheck2,
  AlertCircle
} from 'lucide-react';
import { uploadExcelLeads, downloadSampleTemplate } from '../../services/leadService';

export const ExcelImportModal = ({ isOpen, onClose, onSuccess }) => {
  const [file, setFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (selectedFile) => {
    setErrorMsg('');
    setImportResult(null);

    const isExcel = selectedFile.name.toLowerCase().endsWith('.xlsx');
    if (!isExcel) {
      setErrorMsg('Invalid file format. Please upload a valid .xlsx Excel document.');
      return;
    }

    setFile(selectedFile);
  };

  const handleUpload = async () => {
    if (!file) return;

    try {
      setLoading(true);
      setErrorMsg('');
      const data = await uploadExcelLeads(file);

      if (data.success) {
        setImportResult(data);
        if (onSuccess) onSuccess();
      } else {
        setErrorMsg(data.message || 'Import failed. Please check file formatting.');
      }
    } catch (err) {
      console.error('Import upload error:', err);
      setErrorMsg(err.response?.data?.message || 'Failed to upload and process Excel file.');
    } finally {
      setLoading(false);
    }
  };

  const resetModal = () => {
    setFile(null);
    setImportResult(null);
    setErrorMsg('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 md:p-6 flex items-center justify-center animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-xl w-full border border-crm-border shadow-modal overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[88vh] my-auto relative">
        {/* Header */}
        <div className="px-6 py-4 border-b border-crm-border flex items-center justify-between bg-slate-50">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-crm-heading text-lg">Import New Leads from Excel</h3>
              <p className="text-xs text-crm-muted">Upload .xlsx spreadsheet to import real estate leads</p>
            </div>
          </div>
          <button
            onClick={resetModal}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Top Banner Info */}
          <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80 flex items-start justify-between">
            <div className="flex items-start space-x-3">
              <FileCheck2 className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
              <div className="text-xs text-blue-900 leading-relaxed">
                <span className="font-semibold">Expected Excel Columns:</span>
                <p className="text-slate-600 mt-0.5">
                  Name / Full Name, Phone, Email, Project, City, Budget / Estimated Budget, Desired Property Size, Purpose, Holding Period, Source, Date
                </p>
              </div>
            </div>
            <button
              onClick={downloadSampleTemplate}
              className="text-xs font-semibold text-blue-700 hover:text-blue-900 bg-white hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-md transition-colors shrink-0 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Sample
            </button>
          </div>

          {/* Drag and Drop Zone */}
          {!importResult && (
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
                dragActive
                  ? 'border-crm-accent bg-blue-50/50 scale-[0.99]'
                  : 'border-slate-300 hover:border-blue-400 bg-slate-50/50'
              }`}
            >
              <input
                type="file"
                id="excel-file-input"
                accept=".xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleFileChange}
                className="hidden"
              />

              {!file ? (
                <label htmlFor="excel-file-input" className="cursor-pointer block">
                  <div className="w-12 h-12 rounded-full bg-blue-100/70 text-crm-accent flex items-center justify-center mx-auto mb-3">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-crm-heading">
                    Drag and drop your Excel file here
                  </p>
                  <p className="text-xs text-crm-muted mt-1">or click to browse from your computer</p>
                  <span className="inline-block mt-3 px-3 py-1 bg-white border border-slate-200 text-slate-600 rounded-md text-[11px] font-medium">
                    Supports .XLSX Excel files (Max 10MB)
                  </span>
                </label>
              ) : (
                <div className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg">
                  <div className="flex items-center space-x-3 overflow-hidden">
                    <FileSpreadsheet className="w-8 h-8 text-emerald-600 shrink-0" />
                    <div className="text-left truncate">
                      <p className="text-xs font-semibold text-crm-heading truncate">{file.name}</p>
                      <p className="text-[10px] text-crm-muted">{(file.size / 1024).toFixed(1)} KB</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setFile(null)}
                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between gap-2 text-xs text-rose-700">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {errorMsg.toLowerCase().includes('token')
                    ? 'Your session has expired. Please log in again to import leads.'
                    : errorMsg}
                </span>
              </div>
              {errorMsg.toLowerCase().includes('token') && (
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('evernest_token');
                    localStorage.removeItem('evernest_user');
                    localStorage.removeItem('evernest_active_role');
                    window.location.href = '/login';
                  }}
                  className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded text-[11px] whitespace-nowrap transition-colors"
                >
                  Log In
                </button>
              )}
            </div>
          )}

          {/* Import Result Summary Report */}
          {importResult && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50/80 border border-emerald-200 rounded-xl flex items-start space-x-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-900">Import Processing Complete</h4>
                  <p className="text-xs text-emerald-700 mt-1">
                    Processed <span className="font-bold">{importResult.stats.totalRows}</span> total rows.
                  </p>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-center">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Imported Leads</span>
                  <div className="text-2xl font-extrabold text-emerald-600">{importResult.stats.importedCount}</div>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-center">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Failed Rows</span>
                  <div className="text-2xl font-extrabold text-rose-600">{importResult.stats.failedCount}</div>
                </div>
              </div>

              {/* Failed Rows Detail List */}
              {importResult.failedRows && importResult.failedRows.length > 0 && (
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                  <h5 className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    Failed Rows Breakdown ({importResult.failedRows.length})
                  </h5>
                  <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                    {importResult.failedRows.map((item, idx) => (
                      <div key={idx} className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs space-y-1">
                        <div className="flex items-center justify-between font-medium">
                          <span className="text-rose-600">Row #{item.rowNumber} - {item.rawData.Name}</span>
                        </div>
                        <ul className="list-disc list-inside text-[11px] text-slate-500 pl-1">
                          {item.errors.map((err, eIdx) => (
                            <li key={eIdx}>{err}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-crm-border bg-slate-50 flex items-center justify-end space-x-3">
          {!importResult ? (
            <>
              <button
                type="button"
                onClick={resetModal}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpload}
                disabled={!file || loading}
                className={`px-5 py-2 rounded-lg text-xs font-semibold text-white flex items-center space-x-2 transition-all cursor-pointer ${
                  !file || loading
                    ? 'bg-slate-300 cursor-not-allowed'
                    : 'bg-crm-accent hover:bg-crm-accentHover shadow-sm'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Excel...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>Import Leads</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={resetModal}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-crm-heading hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
