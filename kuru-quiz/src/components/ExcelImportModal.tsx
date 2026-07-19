
import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import { X, FileSpreadsheet, AlertCircle, CheckCircle2, Upload, Loader2 } from 'lucide-react';

interface QuestionInput {
  type: 'multiple-choice' | 'true-false' | 'puzzle';
  text: string;
  options: string[];
  correctIndex: number;
  duration: number;
}

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (questions: QuestionInput[]) => void;
}

interface ParsedRow {
  question: string;
  options: string[];
  correctIndex: number;
  type: 'multiple-choice' | 'true-false' | 'puzzle';
  error?: string;
}

const ExcelImportModal: React.FC<ExcelImportModalProps> = ({ isOpen, onClose, onImport }) => {
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setParsedData([]);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert to JSON array of arrays (raw data)
        const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
        
        const results: ParsedRow[] = [];

        // Skip header if it looks like one (optional, but let's assume first col is question)
        // We start from index 0 or 1 depending on content. 
        // Let's check if first row is a header by looking for "*" in options.
        let startIndex = 0;
        if (rows.length > 0) {
            const firstRow = rows[0];
            // If first row has no "*" in any column and looks like labels, skip it.
            const hasCorrectMarker = firstRow.some(cell => String(cell).trim().startsWith('*'));
            if (!hasCorrectMarker && rows.length > 1) {
                startIndex = 1;
            }
        }

        for (let i = startIndex; i < rows.length; i++) {
          const row = rows[i];
          if (!row || row.length === 0) continue;

          const questionText = String(row[0] || '').trim();
          if (!questionText) continue;

          const optionsRaw = row.slice(1).filter(cell => cell !== null && cell !== undefined && String(cell).trim() !== '');
          
          if (optionsRaw.length < 2) {
            results.push({
              question: questionText,
              options: [],
              correctIndex: -1,
              type: 'multiple-choice',
              error: 'Minimal 2 pilihan jawaban diperlukan.'
            });
            continue;
          }

          let correctIndex = -1;
          const cleanOptions: string[] = [];
          let asteriskCount = 0;
          let isPuzzle = false;

          // Check if it's a puzzle (no asterisk, but multiple options)
          // Or if it's true-false (only 2 options, one has asterisk)
          const hasAsterisk = optionsRaw.some(opt => String(opt).trim().startsWith('*'));
          
          if (!hasAsterisk && optionsRaw.length > 2) {
            isPuzzle = true;
          }

          optionsRaw.forEach((opt, idx) => {
            let optStr = String(opt).trim();
            if (optStr.startsWith('*')) {
              asteriskCount++;
              correctIndex = idx;
              optStr = optStr.substring(1).trim();
            }
            cleanOptions.push(optStr);
          });

          let rowError = '';
          let type: 'multiple-choice' | 'true-false' | 'puzzle' = 'multiple-choice';

          if (isPuzzle) {
            type = 'puzzle';
          } else if (cleanOptions.length === 2 && (cleanOptions[0].toLowerCase() === 'benar' || cleanOptions[0].toLowerCase() === 'salah')) {
            type = 'true-false';
            if (asteriskCount === 0) rowError = 'Jawaban benar (tanda *) tidak ditemukan.';
          } else {
            if (asteriskCount === 0) rowError = 'Jawaban benar (tanda *) tidak ditemukan.';
            if (asteriskCount > 1) rowError = 'Lebih dari satu jawaban benar ditemukan.';
          }

          results.push({
            question: questionText,
            options: cleanOptions,
            correctIndex,
            type,
            error: rowError || undefined
          });
        }

        setParsedData(results);
      } catch (err) {
        console.error("Excel Parse Error:", err);
        setError("Gagal membaca file Excel. Pastikan formatnya benar.");
      } finally {
        setLoading(false);
      }
    };

    reader.onerror = () => {
      setError("Gagal membaca file.");
      setLoading(false);
    };

    reader.readAsArrayBuffer(file);
  };

  const handleConfirm = () => {
    const validQuestions = parsedData
      .filter(row => !row.error)
      .map(row => ({
        type: row.type,
        text: row.question,
        options: row.options,
        correctIndex: row.correctIndex,
        duration: 20 // Default duration
      }));

    if (validQuestions.length === 0) {
      alert("Tidak ada pertanyaan valid untuk diimpor.");
      return;
    }

    onImport(validQuestions);
    onClose();
  };

  const validCount = parsedData.filter(r => !r.error).length;
  const errorCount = parsedData.filter(r => r.error).length;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gray-900 p-8 flex items-center justify-between text-white">
          <div className="flex items-center">
            <div className="bg-[#E31B23] p-3 rounded-2xl mr-4">
              <FileSpreadsheet className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black uppercase tracking-tighter italic">Import dari Excel</h2>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Format: Kolom A (Soal), Kolom B+ (Opsi, * untuk Benar)</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-8">
          {!parsedData.length && !loading ? (
            <div className="h-64 border-4 border-dashed border-gray-100 rounded-[2rem] flex flex-col items-center justify-center text-center p-10 group hover:border-[#E31B23]/30 transition-all">
              <Upload className="h-12 w-12 text-gray-300 mb-4 group-hover:text-[#E31B23] transition-colors" />
              <p className="text-gray-500 font-bold mb-6">Pilih file .xlsx untuk memulai import</p>
              <input 
                type="file" 
                accept=".xlsx, .xls" 
                className="hidden" 
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="px-8 py-4 bg-gray-900 text-white rounded-2xl font-black text-sm hover:bg-black transition-all shadow-xl"
              >
                PILIH FILE EXCEL
              </button>
            </div>
          ) : loading ? (
            <div className="h-64 flex flex-col items-center justify-center">
              <Loader2 className="h-12 w-12 text-[#E31B23] animate-spin mb-4" />
              <p className="text-gray-400 font-black uppercase tracking-widest">Menganalisa File...</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-50 border-2 border-emerald-100 p-6 rounded-3xl flex items-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500 mr-4" />
                  <div>
                    <p className="text-2xl font-black text-emerald-700">{validCount}</p>
                    <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Siap Diimpor</p>
                  </div>
                </div>
                <div className="bg-red-50 border-2 border-red-100 p-6 rounded-3xl flex items-center">
                  <AlertCircle className="h-8 w-8 text-red-500 mr-4" />
                  <div>
                    <p className="text-2xl font-black text-red-700">{errorCount}</p>
                    <p className="text-[10px] font-bold text-red-600 uppercase tracking-widest">Bermasalah</p>
                  </div>
                </div>
              </div>

              {/* Preview Table */}
              <div className="border-2 border-gray-100 rounded-3xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">No</th>
                      <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">Tipe</th>
                      <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">Pertanyaan</th>
                      <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">Opsi</th>
                      <th className="p-4 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {parsedData.map((row, idx) => (
                      <tr key={idx} className={row.error ? 'bg-red-50/30' : ''}>
                        <td className="p-4 font-black text-gray-400 text-sm">{idx + 1}</td>
                        <td className="p-4">
                          <span className={`text-[8px] font-black px-2 py-1 rounded-md uppercase tracking-tighter ${
                            row.type === 'puzzle' ? 'bg-blue-100 text-blue-600' : 
                            row.type === 'true-false' ? 'bg-amber-100 text-amber-600' : 
                            'bg-gray-100 text-gray-600'
                          }`}>
                            {row.type === 'puzzle' ? 'Puzzle' : row.type === 'true-false' ? 'T/F' : 'MCQ'}
                          </span>
                        </td>
                        <td className="p-4">
                          <p className="font-bold text-gray-900 text-sm line-clamp-2">{row.question}</p>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-1">
                            {row.options.map((opt, oIdx) => (
                              <span key={oIdx} className={`text-[10px] px-2 py-1 rounded-md font-bold ${
                                row.type === 'puzzle' ? 'bg-blue-50 text-blue-500 border border-blue-100' :
                                oIdx === row.correctIndex ? 'bg-emerald-500 text-white' : 'bg-gray-100 text-gray-500'
                              }`}>
                                {row.type === 'puzzle' && <span className="mr-1 opacity-50">{oIdx + 1}</span>}
                                {opt}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-4">
                          {row.error ? (
                            <span className="text-[10px] font-black text-red-500 uppercase flex items-center">
                              <AlertCircle className="h-3 w-3 mr-1" /> {row.error}
                            </span>
                          ) : (
                            <span className="text-[10px] font-black text-emerald-500 uppercase flex items-center">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> OK
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-8 bg-gray-50 border-t border-gray-100 flex items-center justify-between">
          <button 
            onClick={() => {
              setParsedData([]);
              setError(null);
            }}
            className="text-gray-400 font-black text-xs uppercase tracking-widest hover:text-gray-600 transition-colors"
          >
            Reset File
          </button>
          <div className="flex space-x-4">
            <button 
              onClick={onClose}
              className="px-8 py-4 bg-white border-2 border-gray-200 text-gray-500 rounded-2xl font-black text-sm hover:bg-gray-50 transition-all"
            >
              BATAL
            </button>
            <button 
              onClick={handleConfirm}
              disabled={validCount === 0}
              className="px-10 py-4 bg-[#E31B23] text-white rounded-2xl font-black text-sm hover:bg-red-700 disabled:opacity-50 transition-all shadow-xl shadow-red-100"
            >
              IMPOR {validCount} PERTANYAAN
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExcelImportModal;
