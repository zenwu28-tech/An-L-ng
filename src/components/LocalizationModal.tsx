import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Globe,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  BehaviorData,
  CommonEventData,
  CustomDatabaseData,
  GameSystemConfig,
  LocalizationData,
  MapData,
} from '../types/engine';
import {
  exportLocalizationToCsv,
  extractLocalizationEntries,
  importLocalizationFromCsv,
} from '../utils/localization';

interface LocalizationModalProps {
  localizationData: LocalizationData;
  behaviors: Record<string, BehaviorData>;
  commonEvents: CommonEventData[];
  database: CustomDatabaseData;
  gameSystem: GameSystemConfig;
  maps: MapData[];
  onSave: (updated: LocalizationData) => void;
  onClose: () => void;
}

export const LocalizationModal: React.FC<LocalizationModalProps> = ({
  localizationData,
  behaviors,
  commonEvents,
  database,
  gameSystem,
  maps,
  onSave,
  onClose,
}) => {
  const [data, setData] = useState<LocalizationData>(() => ({
    ...localizationData,
    entries:
      localizationData.entries.length > 0
        ? localizationData.entries
        : extractLocalizationEntries({
            behaviors,
            commonEvents,
            database,
            gameSystem,
            maps,
          }),
  }));

  const [activeTab, setActiveTab] = useState<
    'all' | 'dialogue' | 'choice' | 'item' | 'skill' | 'quest' | 'ui'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(
    null
  );

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMsg({ text, type });
    setTimeout(() => setStatusMsg(null), 3500);
  };

  // Extract / refresh strings from project
  const handleExtract = () => {
    const updatedEntries = extractLocalizationEntries({
      behaviors,
      commonEvents,
      database,
      gameSystem,
      maps,
      existingEntries: data.entries,
    });
    setData((prev) => ({ ...prev, entries: updatedEntries }));
    showNotification(`Đã trích xuất và đồng bộ ${updatedEntries.length} chuỗi văn bản.`);
  };

  // Export CSV
  const handleExportCsv = () => {
    try {
      const csv = exportLocalizationToCsv(data);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `MakerForge_Translations_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showNotification('Đã xuất file CSV thành công!');
    } catch {
      showNotification('Lỗi khi xuất file CSV', 'error');
    }
  };

  // Import CSV
  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = String(event.target?.result ?? '');
        const merged = importLocalizationFromCsv(text, data);
        setData(merged);
        showNotification(
          `Đã nhập thành công! Cập nhật ${merged.entries.length} chuỗi bản dịch.`
        );
      } catch (err: any) {
        showNotification(err?.message || 'Lỗi khi nhập file CSV', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Update a single translation
  const updateTranslation = (key: string, locale: string, val: string) => {
    setData((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) => {
        if (entry.key !== key) return entry;
        return {
          ...entry,
          translations: {
            ...entry.translations,
            [locale]: val,
          },
        };
      }),
    }));
  };

  // Filtered entries
  const filteredEntries = useMemo(() => {
    return data.entries.filter((entry) => {
      if (activeTab !== 'all' && entry.category !== activeTab) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        entry.key.toLowerCase().includes(q) ||
        entry.sourceText.toLowerCase().includes(q) ||
        Object.values(entry.translations).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [data.entries, activeTab, searchQuery]);

  const counts = useMemo(() => {
    const res: Record<string, number> = {
      all: data.entries.length,
      dialogue: 0,
      choice: 0,
      item: 0,
      skill: 0,
      quest: 0,
      ui: 0,
    };
    for (const e of data.entries) {
      if (res[e.category] !== undefined) res[e.category]++;
    }
    return res;
  }, [data.entries]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex h-[90vh] w-full max-w-6xl flex-col rounded-lg border border-slate-700 bg-[#0B1120] text-slate-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                Quản lý Đa ngôn ngữ & Bảng dịch (Localization)
                <span className="rounded bg-blue-900/60 px-2 py-0.5 text-xs font-mono text-blue-300 border border-blue-700/50">
                  {data.entries.length} chuỗi
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Xuất/Nhập CSV cho biên dịch viên Excel/Google Sheets & chuyển đổi nhanh ngôn ngữ hiển thị
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {statusMsg && (
              <span
                className={`text-xs px-2.5 py-1 rounded border ${
                  statusMsg.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                    : 'bg-rose-950/60 border-rose-700 text-rose-300'
                }`}
              >
                {statusMsg.text}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131B2E] px-6 py-3">
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-400">Ngôn ngữ kích hoạt:</label>
            <select
              value={data.activeLocale}
              onChange={(e) => setData({ ...data, activeLocale: e.target.value })}
              className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-100"
            >
              {data.supportedLocales.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.name} ({loc.code.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExtract}
              className="flex items-center gap-1.5 rounded border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className="h-3.5 w-3.5 text-blue-400" />
              Trích xuất lại từ Project
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 rounded border border-emerald-700/60 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/50"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              Xuất CSV (Excel / Sheets)
            </button>
            <label className="flex cursor-pointer items-center gap-1.5 rounded border border-blue-700/60 bg-blue-950/40 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-900/50">
              <Upload className="h-3.5 w-3.5 text-blue-400" />
              Nhập file CSV
              <input
                type="file"
                accept=".csv"
                onChange={handleImportCsv}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Categories Tabs & Search */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0F172A] px-6 py-2.5">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'dialogue', label: 'Hội thoại' },
                { id: 'choice', label: 'Lựa chọn' },
                { id: 'item', label: 'Vật phẩm' },
                { id: 'skill', label: 'Kỹ năng' },
                { id: 'quest', label: 'Nhiệm vụ' },
                { id: 'ui', label: 'UI / Terms' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {tab.label}
                <span className="ml-1.5 text-[10px] opacity-75 font-mono tabular-nums">
                  ({counts[tab.id] ?? 0})
                </span>
              </button>
            ))}
          </div>

          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm key hoặc nội dung..."
              className="w-full rounded border border-slate-700 bg-slate-900 pl-8 pr-3 py-1 text-xs text-slate-100 placeholder-slate-500"
            />
          </div>
        </div>

        {/* Translations Table */}
        <div className="flex-1 overflow-auto p-6">
          <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#131B2E]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 font-medium text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 w-44">Key / Nhãn</th>
                  <th className="px-3 py-2.5 w-24">Danh mục</th>
                  <th className="px-4 py-2.5 w-1/3">Tiếng Việt (Gốc)</th>
                  <th className="px-4 py-2.5 w-1/3">English (EN)</th>
                  <th className="px-4 py-2.5 w-1/3">Tiếng Nhật (JA)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      Không tìm thấy chuỗi bản dịch nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => (
                    <tr key={entry.key} className="hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400 truncate max-w-[180px]">
                        {entry.key}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] uppercase font-mono text-slate-300">
                          {entry.category}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-slate-200 select-all">
                        {entry.sourceText}
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={entry.translations['en'] ?? ''}
                          onChange={(e) =>
                            updateTranslation(entry.key, 'en', e.target.value)
                          }
                          placeholder="English translation..."
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-100 placeholder-slate-600 focus:border-blue-500"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={entry.translations['ja'] ?? ''}
                          onChange={(e) =>
                            updateTranslation(entry.key, 'ja', e.target.value)
                          }
                          placeholder="日本語訳..."
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-slate-100 placeholder-slate-600 focus:border-blue-500"
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3 bg-[#0F172A]">
          <div className="text-xs text-slate-400">
            Hiển thị {filteredEntries.length} / {data.entries.length} chuỗi
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded px-4 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(data);
                onClose();
              }}
              className="flex items-center gap-1.5 rounded bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-500 shadow-md"
            >
              <Check className="h-4 w-4" />
              Lưu & Áp dụng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
