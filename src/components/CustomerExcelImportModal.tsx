import React, { useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import { saveOrShareFile } from '../utils/nativeDownload';

export interface ExtractedCustomerRow {
  farmerCode?: string;
  name: string;
  phone: string;
  place: string;
  address: string;
}

interface CustomerExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  templateFilename: string;
  includeFarmerCode?: boolean;
  onImport: (rows: ExtractedCustomerRow[]) => void;
}

export const CustomerExcelImportModal: React.FC<CustomerExcelImportModalProps> = ({
  isOpen,
  onClose,
  title,
  templateFilename,
  includeFarmerCode = false,
  onImport,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractedRows, setExtractedRows] = useState<ExtractedCustomerRow[]>([]);
  const [skippedCount, setSkippedCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasExtracted, setHasExtracted] = useState(false);

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const sampleData = includeFarmerCode
      ? [
          {
            'Unique ID': '101',
            'Name*': 'Ramesh Kumar',
            'Mobile Number*': '9876543210',
            Place: 'Bhadrachalam',
            Address: 'Main Road, Sector 1',
          },
          {
            'Unique ID': '102',
            'Name*': 'Sita Devi',
            'Mobile Number*': '9123456789',
            Place: 'Sarapaka',
            Address: '',
          },
        ]
      : [
          {
            'Name*': 'Ramesh Kumar',
            'Mobile Number*': '9876543210',
            Place: 'Bhadrachalam',
            Address: 'Main Road, Sector 1',
          },
          {
            'Name*': 'Sita Devi',
            'Mobile Number*': '9123456789',
            Place: 'Sarapaka',
            Address: '',
          },
        ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = includeFarmerCode
      ? [{ wch: 12 }, { wch: 22 }, { wch: 16 }, { wch: 16 }, { wch: 28 }]
      : [{ wch: 22 }, { wch: 16 }, { wch: 16 }, { wch: 28 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    void saveOrShareFile({
      filename: templateFilename,
      mimeType: blob.type,
      blob,
    });
  };

  const handleExtract = async () => {
    setErrorMsg('');
    if (!selectedFile) {
      setErrorMsg('Please select a filled Excel (.xlsx / .xls / .csv) file first.');
      return;
    }
    try {
      const buffer = await selectedFile.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        setErrorMsg('No worksheet found in the uploaded file.');
        return;
      }
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
        defval: '',
      });
      if (rawRows.length === 0) {
        setErrorMsg('The uploaded Excel file has no data rows.');
        return;
      }

      const valid: ExtractedCustomerRow[] = [];
      let skipped = 0;

      rawRows.forEach((raw) => {
        const normalized: Record<string, string> = {};
        Object.entries(raw).forEach(([k, v]) => {
          normalized[k.trim().toLowerCase().replace(/\*/g, '').trim()] = String(v ?? '').trim();
        });

        const farmerCode = (
          normalized['unique id'] ||
          normalized['farmer id'] ||
          normalized['id'] ||
          ''
        ).replace(/[^0-9]/g, '');
        const name = normalized['name'] || normalized['customer name'] || '';
        const phone =
          normalized['mobile number'] ||
          normalized['mobile'] ||
          normalized['phone'] ||
          normalized['phone number'] ||
          '';
        const place = normalized['place'] || normalized['area'] || normalized['village'] || '';
        const address = normalized['address'] || '';

        if (!name || !phone) {
          skipped += 1;
          return;
        }
        valid.push({
          farmerCode: farmerCode || undefined,
          name,
          phone,
          place,
          address,
        });
      });

      setExtractedRows(valid);
      setSkippedCount(skipped);
      setHasExtracted(true);
      if (valid.length === 0) {
        setErrorMsg('No valid rows found. Make sure Name and Mobile Number are filled.');
      }
    } catch {
      setErrorMsg('Could not read the uploaded Excel file. Please check the format.');
    }
  };

  const handleConfirmImport = () => {
    if (extractedRows.length === 0) return;
    onImport(extractedRows);
    setSelectedFile(null);
    setExtractedRows([]);
    setSkippedCount(0);
    setHasExtracted(false);
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] bg-white rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#15803D]" />
            <h3 className="text-[17px] font-bold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Download Template */}
        <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 space-y-2">
          <p className="text-[12px] font-bold text-[#15803D] uppercase tracking-wider">
            Step 1: Download Excel Template
          </p>
          <p className="text-[12px] text-slate-600">
            Fill in <strong>Name*</strong>, <strong>Mobile Number*</strong>, <strong>Place</strong>{' '}
            (e.g. Bhadrachalam / Sarapaka), and optional <strong>Address</strong>.
          </p>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="w-full py-2.5 rounded-xl bg-white border border-emerald-300 text-[#15803D] text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Template (.xlsx)</span>
          </button>
        </div>

        {/* Step 2: Upload & Extract */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
          <p className="text-[12px] font-bold text-slate-700 uppercase tracking-wider">
            Step 2: Upload Filled Excel & Extract
          </p>
          <label className="block w-full border-2 border-dashed border-slate-300 rounded-xl p-3 text-center cursor-pointer hover:border-[#15803D] bg-white">
            <Upload className="w-5 h-5 text-slate-400 mx-auto mb-1" />
            <span className="text-[12.5px] font-semibold text-slate-700 block truncate">
              {selectedFile ? selectedFile.name : 'Tap to choose filled Excel (.xlsx / .csv)'}
            </span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] || null);
                setHasExtracted(false);
                setExtractedRows([]);
                setErrorMsg('');
              }}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleExtract}
            disabled={!selectedFile}
            className="w-full py-2.5 rounded-xl bg-slate-900 disabled:opacity-40 text-white text-[13.5px] font-bold cursor-pointer"
          >
            Extract Data from Excel
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[12px] font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Step 3: Preview Extracted Data */}
        {hasExtracted && extractedRows.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-bold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                Extracted {extractedRows.length} customers
              </span>
              {skippedCount > 0 && (
                <span className="text-amber-700 font-semibold">
                  {skippedCount} skipped (missing Name/Mobile)
                </span>
              )}
            </div>

            <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
              {extractedRows.slice(0, 20).map((r, idx) => (
                <div key={idx} className="px-3 py-2 text-[12px] flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">{r.name}</p>
                    <p className="text-slate-400 truncate">
                      {r.place || 'No place'} {r.address ? `• ${r.address}` : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-700 shrink-0 ml-2">{r.phone}</span>
                </div>
              ))}
              {extractedRows.length > 20 && (
                <p className="px-3 py-2 text-[11.5px] text-slate-400 text-center">
                  +{extractedRows.length - 20} more rows ready to import
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleConfirmImport}
              className="w-full py-3 rounded-full bg-[#16A34A] text-white text-[14px] font-bold cursor-pointer"
            >
              Import {extractedRows.length} Customers
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
