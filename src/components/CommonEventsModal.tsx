import React, { useState } from 'react';
import { Plus, X, Network } from 'lucide-react';
import {
  CommonEventData,
  JsonScriptAsset,
  formatCommandSummary,
} from '../types/engine';
import { DialogueGraphModal } from './DialogueGraphModal';

interface CommonEventsModalProps {
  commonEvents: CommonEventData[];
  jsonScripts: JsonScriptAsset[];
  onChangeCommonEvents: (next: CommonEventData[]) => void;
  onClose: () => void;
}

export const CommonEventsModal: React.FC<CommonEventsModalProps> = ({
  commonEvents,
  jsonScripts,
  onChangeCommonEvents,
  onClose,
}) => {
  const [tab, setTab] = useState<'common' | 'json'>('common');
  const [selectedCeId, setSelectedCeId] = useState(commonEvents[0]?.id ?? '');
  const [selectedJsonPath, setSelectedJsonPath] = useState(
    jsonScripts[0]?.filePath ?? ''
  );
  const [showGraphForCe, setShowGraphForCe] = useState(false);

  const activeCe = commonEvents.find((c) => c.id === selectedCeId) ?? commonEvents[0];
  const activeJson =
    jsonScripts.find((s) => s.filePath === selectedJsonPath) ?? jsonScripts[0];

  const handleAddCommonEvent = () => {
    const id = `ce_custom_${commonEvents.length + 1}`;
    const created: CommonEventData = {
      id,
      name: `Common Event ${commonEvents.length + 1}`,
      trigger: 'None',
      switchKey: '',
      commands: [
        {
          id: 'cmd_' + Math.random().toString(36).slice(2, 7),
          type: 'ShowText',
          speaker: 'System',
          position: 'Bottom',
          typewriterSpeed: 48,
          text: 'Common event executed!',
        },
      ],
    };
    onChangeCommonEvents([...commonEvents, created]);
    setSelectedCeId(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded-lg border border-slate-700 bg-[#131B2E] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Common Events & Reusable CallJson Library
            </h2>
            <p className="text-xs text-slate-400">
              Global event subroutines invoked via CallCommonEvent or external CallJson scripts
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 border-b border-slate-800 bg-[#0F172A] px-5 py-2">
          <button
            onClick={() => setTab('common')}
            className={`rounded px-3 py-1.5 text-xs font-medium ${
              tab === 'common'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Global Common Events ({commonEvents.length})
          </button>
          <button
            onClick={() => setTab('json')}
            className={`rounded px-3 py-1.5 text-xs font-medium ${
              tab === 'json'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            External CallJson Scripts ({jsonScripts.length})
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-12 overflow-hidden text-xs">
          {tab === 'common' ? (
            <>
              <div className="col-span-4 overflow-y-auto border-r border-slate-800 bg-[#0B1120] p-3 space-y-1.5">
                {commonEvents.map((ce) => (
                  <button
                    key={ce.id}
                    onClick={() => setSelectedCeId(ce.id)}
                    className={`w-full rounded px-3 py-2 text-left transition-colors ${
                      activeCe?.id === ce.id
                        ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                        : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                    }`}
                  >
                    <div className="font-medium">{ce.name}</div>
                    <div className="font-mono text-[10px] text-slate-500">{ce.id}</div>
                  </button>
                ))}
                <button
                  onClick={handleAddCommonEvent}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded border border-dashed border-slate-700 py-2 text-slate-300 hover:border-blue-500 hover:text-blue-400"
                >
                  <Plus className="h-3.5 w-3.5" /> New Common Event
                </button>
              </div>

              <div className="col-span-8 overflow-y-auto p-5 space-y-4">
                {!activeCe ? (
                  <div className="flex h-full flex-col items-center justify-center rounded border border-dashed border-slate-800 p-8 text-center text-slate-500">
                    <p className="text-sm font-medium text-slate-300">Chưa có Common Event nào</p>
                    <p className="mt-1 text-xs">
                      Nhấn <span className="text-blue-400 font-medium">New Common Event</span> ở cột trái để tạo sự kiện dùng chung mới.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-slate-400">Name</label>
                        <input
                          value={activeCe.name}
                          onChange={(e) =>
                            onChangeCommonEvents(
                              commonEvents.map((c) =>
                                c.id === activeCe.id ? { ...c, name: e.target.value } : c
                              )
                            )
                          }
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">Trigger Mode</label>
                        <select
                          value={activeCe.trigger}
                          onChange={(e) =>
                            onChangeCommonEvents(
                              commonEvents.map((c) =>
                                c.id === activeCe.id
                                  ? {
                                      ...c,
                                      trigger: e.target.value as CommonEventData['trigger'],
                                    }
                                  : c
                              )
                            )
                          }
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-100"
                        >
                          <option value="None">None (Called via CallCommonEvent)</option>
                          <option value="Autorun">Autorun</option>
                          <option value="Parallel">Parallel</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between font-medium text-slate-300">
                        <span>Command Sequence ({activeCe.commands.length})</span>
                        <button
                          onClick={() => setShowGraphForCe(true)}
                          className="flex items-center gap-1.5 rounded border border-sky-500/40 bg-sky-600/20 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-600/35"
                        >
                          <Network className="h-3.5 w-3.5" />
                          Mở Sơ đồ Node Graph
                        </button>
                      </div>
                      {activeCe.commands.map((cmd, i) => (
                        <div
                          key={cmd.id}
                          className="rounded border border-slate-800 bg-[#0F172A] px-3 py-2 font-mono text-slate-200"
                        >
                          {i + 1}. {formatCommandSummary(cmd)}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="col-span-4 overflow-y-auto border-r border-slate-800 bg-[#0B1120] p-3 space-y-1.5">
                {jsonScripts.map((s) => (
                  <button
                    key={s.filePath}
                    onClick={() => setSelectedJsonPath(s.filePath)}
                    className={`w-full rounded px-3 py-2 text-left transition-colors ${
                      activeJson?.filePath === s.filePath
                        ? 'bg-blue-600/20 text-blue-300 border border-blue-500/40'
                        : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                    }`}
                  >
                    <div className="font-medium">{s.name}</div>
                    <div className="font-mono text-[10px] text-slate-500">{s.filePath}</div>
                  </button>
                ))}
              </div>
              <div className="col-span-8 overflow-y-auto p-5 space-y-4">
                {!activeJson ? (
                  <div className="flex h-full flex-col items-center justify-center rounded border border-dashed border-slate-800 p-8 text-center text-slate-500">
                    <p className="text-sm font-medium text-slate-300">Chưa có CallJson Script nào</p>
                    <p className="mt-1 text-xs">
                      Project hiện tại chưa có script cutscene JSON. Bạn có thể tạo file trong thư mục <span className="font-mono text-slate-400">data/cutscenes/</span> hoặc mở <span className="font-mono text-sky-400">DemoGuideProject</span> để xem mẫu.
                    </p>
                  </div>
                ) : (
                  <>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">
                        {activeJson.name}
                      </h3>
                      <p className="mt-1 text-slate-400">{activeJson.description}</p>
                    </div>
                    <div>
                      <div className="mb-1.5 font-medium text-slate-300">
                        Default Parameters
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.entries(activeJson.parameters).map(([k, v]) => (
                          <div
                            key={k}
                            className="flex items-center justify-between rounded border border-slate-800 bg-[#0F172A] px-3 py-1.5 font-mono"
                          >
                            <span className="text-amber-300">${k}</span>
                            <span className="text-slate-200">{v}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 font-medium text-slate-300">
                        Script Stack Commands
                      </div>
                      <div className="space-y-1.5">
                        {activeJson.commands.map((cmd, i) => (
                          <div
                            key={cmd.id}
                            className="rounded border border-slate-800 bg-[#0F172A] px-3 py-2 font-mono text-slate-200"
                          >
                            {i + 1}. {formatCommandSummary(cmd)}
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {showGraphForCe && activeCe && (
        <DialogueGraphModal
          eventName={activeCe.name}
          initialCommands={activeCe.commands}
          onSave={(updatedCmds) => {
            onChangeCommonEvents(
              commonEvents.map((c) =>
                c.id === activeCe.id ? { ...c, commands: updatedCmds } : c
              )
            );
            setShowGraphForCe(false);
          }}
          onClose={() => setShowGraphForCe(false)}
        />
      )}
    </div>
  );
};
