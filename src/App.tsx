/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Download, Trash2, Loader2, RotateCcw, FileDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Summary {
  blankCells: number;
  duplicateRows: number;
  extraSpaces: number;
  totalRows: number;
}

export default function App() {
  const FIXED_COLUMNS = ["RollNo", "Name", "Email", "Phone", "Age", "City", "Department"];
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<{
    summary: Summary;
    columns: string[];
    preview: any[];
    rawData: any[];
    fileName: string;
  } | null>(null);
  const [cleaned, setCleaned] = useState(false);
  const [downloadingOriginal, setDownloadingOriginal] = useState(false);
  const [error, setError] = useState<{ message: string; details?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setAnalysis(null);
      setCleaned(false);
      setError(null);
    }
  };

  const uploadAndAnalyze = async () => {
    if (!file) return;

    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze file');
      }

      setAnalysis(data);
    } catch (err: any) {
      console.error(err);
      setError({
        message: err.message,
        details: err.details || 'Please ensure you are uploading a valid, non-empty Excel (.xlsx, .xls) or CSV file.'
      });
    } finally {
      setLoading(false);
    }
  };

  const cleanData = async () => {
    if (!analysis) return;

    setLoading(true);
    try {
      const response = await fetch('/api/clean', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: analysis.rawData,
          fileName: analysis.fileName
        }),
      });

      if (!response.ok) throw new Error('Failed to clean file');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cleaned_${analysis.fileName}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      setCleaned(true);
    } catch (error) {
      console.error(error);
      alert('Error cleaning file.');
    } finally {
      setLoading(false);
    }
  };

  const downloadOriginal = async () => {
    if (!analysis) return;

    setDownloadingOriginal(true);
    try {
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: analysis.rawData,
          fileName: analysis.fileName
        }),
      });

      if (!response.ok) throw new Error('Failed to download original file');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `original_${analysis.fileName}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      alert('Error downloading original file.');
    } finally {
      setDownloadingOriginal(false);
    }
  };

  const undoCleaning = () => {
    setCleaned(false);
  };

  const reset = () => {
    setFile(null);
    setAnalysis(null);
    setCleaned(false);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
   <div className="min-h-screen bg-[#f5f5f5] font-sans text-[#1a1a1a] p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <header className="mb-12 text-center">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center justify-center p-3 bg-emerald-100 rounded-2xl mb-4"
          >
            <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="text-4xl font-bold tracking-tight mb-2"
          >
            Excel Cleaner
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-gray-500 text-lg"
          >
            Fix common spreadsheet issues in seconds.
          </motion.p>
        </header>

        <main className="space-y-6">
          {/* Error Message */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-rose-50 border border-rose-100 rounded-2xl p-4 flex items-start gap-3"
              >
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-rose-800">{error.message}</h4>
                  <p className="text-sm text-rose-600">{error.details}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Upload Section */}
          {!analysis && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-3xl p-8 shadow-sm border border-gray-100 text-center"
            >
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-200 rounded-2xl p-12 cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition-all group"
              >
                <Upload className="w-12 h-12 text-gray-300 mx-auto mb-4 group-hover:text-emerald-500 transition-colors" />
                <p className="text-xl font-medium mb-1">
                  {file ? file.name : "Click to upload or drag and drop"}
                </p>
                <p className="text-gray-400 text-sm">Supports .xlsx, .xls, and .csv</p>
                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                />
              </div>

              {file && (
                <button
                  onClick={uploadAndAnalyze}
                  disabled={loading}
                  className="mt-6 w-full py-4 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Analyze File"
                  )}
                </button>
              )}
            </motion.div>
          )}

          {/* Analysis Results */}
          <AnimatePresence>
            {analysis && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-6"
              >
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3 mb-2">
                      <AlertCircle className="w-5 h-5 text-amber-500" />
                      <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Blank Cells</span>
                    </div>
                    <p className="text-3xl font-bold">{analysis.summary.blankCells}</p>
                  </div>
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3 mb-2">
                      <AlertCircle className="w-5 h-5 text-rose-500" />
                      <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Duplicates</span>
                    </div>
                    <p className="text-3xl font-bold">{analysis.summary.duplicateRows}</p>
                  </div>
                  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3 mb-2">
                      <AlertCircle className="w-5 h-5 text-blue-500" />
                      <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Extra Spaces</span>
                    </div>
                    <p className="text-3xl font-bold">{analysis.summary.extraSpaces}</p>
                  </div>
                </div>

                {/* Preview Table */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="p-4 border-bottom border-gray-100 bg-gray-50 flex justify-between items-center">
                    <h3 className="font-semibold text-gray-700">Data Preview (First 10 Rows)</h3>
                    <span className="text-xs text-gray-400 uppercase font-bold tracking-widest">Total Rows: {analysis.summary.totalRows}</span>
                  </div>
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                          {analysis.preview.length > 0 && Object.keys(analysis.preview[0]).map(key => (
                            <th key={key} className="p-3 text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">
                              {key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {analysis.preview.map((row, i) => (
                          <tr key={i} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                            {Object.values(row).map((val: any, j) => (
                              <td key={j} className="p-3 text-sm text-gray-600 whitespace-nowrap">
                                {val === "" ? <span className="text-gray-300 italic">empty</span> : String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="flex-1 flex flex-col md:flex-row gap-4">
                    <button
                      onClick={cleanData}
                      disabled={loading || cleaned}
                      className="flex-1 py-4 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : cleaned ? (
                        <>
                          <CheckCircle2 className="w-5 h-5" />
                          Cleaned & Downloaded
                        </>
                      ) : (
                        <>
                          <Download className="w-5 h-5" />
                          Clean & Download
                        </>
                      )}
                    </button>

                    {cleaned && (
                      <motion.button
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        onClick={undoCleaning}
                        className="py-4 px-6 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl font-semibold hover:bg-amber-100 transition-colors flex items-center justify-center gap-2"
                      >
                        <RotateCcw className="w-5 h-5" />
                        Undo
                      </motion.button>
                    )}
                  </div>

                  <div className="flex flex-col md:flex-row gap-4">
                    <button
                      onClick={downloadOriginal}
                      disabled={downloadingOriginal}
                      className="py-4 px-6 bg-white text-gray-600 border border-gray-200 rounded-xl font-semibold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                    >
                      {downloadingOriginal ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <FileDown className="w-5 h-5" />
                          Download Original
                        </>
                      )}
                    </button>
                    <button
                      onClick={reset}
                      className="py-4 px-8 bg-white text-gray-600 border border-gray-200 rounded-xl font-semibold hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-5 h-5" />
                      Start Over
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Footer Info */}
        <footer className="mt-12 text-center text-gray-400 text-sm">
          <p>Files are processed temporarily and deleted immediately after analysis.</p>
        </footer>
      </div>
    </div>
  );
}
