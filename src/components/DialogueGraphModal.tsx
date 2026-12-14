import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  MessageSquare,
  GitBranch,
  HelpCircle,
  Zap,
  Check,
  Plus,
  Trash2,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  List,
  Network,
  ArrowRight,
  Sliders,
  Split,
  Square,
} from 'lucide-react';
import {
  DialogueGraphData,
  DialogueGraphEdge,
  DialogueGraphNode,
  DialogueGraphNodeType,
  EventCommand,
  formatCommandSummary,
} from '../types/engine';
import { convertCommandsToGraph, convertGraphToCommands } from '../utils/nodeGraphConverter';

interface DialogueGraphModalProps {
  initialCommands: EventCommand[];
  initialGraphData?: DialogueGraphData;
  eventName: string;
  onSave: (commands: EventCommand[], graphData: DialogueGraphData) => void;
  onClose: () => void;
}

export const DialogueGraphModal: React.FC<DialogueGraphModalProps> = ({
  initialCommands,
  initialGraphData,
  eventName,
  onSave,
  onClose,
}) => {
  // Mode: 'graph' or 'list'
  const [viewMode, setViewMode] = useState<'graph' | 'list'>('graph');

  // Graph state
  const [graph, setGraph] = useState<DialogueGraphData>(() => {
    if (initialGraphData && initialGraphData.nodes.length > 0) {
      return initialGraphData;
    }
    return convertCommandsToGraph(initialCommands);
  });

  // Canvas Pan & Zoom
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 40, y: 40 });
  const [zoom, setZoom] = useState<number>(1);
  const [isPanning, setIsPanning] = useState<boolean>(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Node Dragging
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Port Connection Dragging
  const [connecting, setConnecting] = useState<{
    fromNodeId: string;
    fromPortId: string;
  } | null>(null);
  const [mouseCanvasPos, setMouseCanvasPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Selected Node for inline property editing
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Test Dialogue Simulator
  const [showSim, setShowSim] = useState<boolean>(false);
  const [simNodeId, setSimNodeId] = useState<string | null>(null);
  const [simHistory, setSimHistory] = useState<string[]>([]);

  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId);

  // Convert mouse event coordinates to graph canvas space
  const screenToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      if (!canvasRef.current) return { x: 0, y: 0 };
      const rect = canvasRef.current.getBoundingClientRect();
      const x = (clientX - rect.left - pan.x) / zoom;
      const y = (clientY - rect.top - pan.y) / zoom;
      return { x, y };
    },
    [pan, zoom]
  );

  const handleMouseDownCanvas = (e: React.MouseEvent) => {
    // Middle click or Alt+Click or Left click on background to pan
    if (e.button === 1 || (e.button === 0 && e.target === canvasRef.current)) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const pos = screenToCanvas(e.clientX, e.clientY);
    setMouseCanvasPos(pos);

    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    } else if (draggingNodeId) {
      setGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) =>
          n.id === draggingNodeId
            ? { ...n, x: Math.round(pos.x - dragOffset.x), y: Math.round(pos.y - dragOffset.y) }
            : n
        ),
      }));
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    setDraggingNodeId(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextZoom = Math.min(1.8, Math.max(0.4, zoom * zoomFactor));
    setZoom(nextZoom);
  };

  // Node Drag Start
  const handleNodeDragStart = (e: React.MouseEvent, node: DialogueGraphNode) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setSelectedNodeId(node.id);
    setDraggingNodeId(node.id);
    const pos = screenToCanvas(e.clientX, e.clientY);
    setDragOffset({
      x: pos.x - node.x,
      y: pos.y - node.y,
    });
  };

  // Connection Start & Finish
  const handlePortMouseDown = (
    e: React.MouseEvent,
    nodeId: string,
    portId: string,
    isOutput: boolean
  ) => {
    e.stopPropagation();
    if (isOutput) {
      setConnecting({ fromNodeId: nodeId, fromPortId: portId });
    } else if (connecting) {
      // Connect to this input port
      if (connecting.fromNodeId !== nodeId) {
        const newEdge: DialogueGraphEdge = {
          id: `edge_${connecting.fromNodeId}_${connecting.fromPortId}_${nodeId}`,
          fromNodeId: connecting.fromNodeId,
          fromPortId: connecting.fromPortId,
          toNodeId: nodeId,
          toPortId: portId,
        };
        // Replace existing edge from this same port if single output
        setGraph((prev) => ({
          ...prev,
          edges: [
            ...prev.edges.filter(
              (edge) =>
                !(
                  edge.fromNodeId === connecting.fromNodeId &&
                  edge.fromPortId === connecting.fromPortId &&
                  connecting.fromPortId !== 'out'
                )
            ),
            newEdge,
          ],
        }));
      }
      setConnecting(null);
    }
  };

  const handleDeleteEdge = (edgeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setGraph((prev) => ({
      ...prev,
      edges: prev.edges.filter((edge) => edge.id !== edgeId),
    }));
  };

  const handleAddNode = (type: DialogueGraphNodeType) => {
    const id = 'node_' + Math.random().toString(36).slice(2, 8);
    const centerX = -pan.x / zoom + 350;
    const centerY = -pan.y / zoom + 200;

    let newNode: DialogueGraphNode;
    switch (type) {
      case 'Dialogue':
        newNode = {
          id,
          type: 'Dialogue',
          title: 'Dialogue',
          x: centerX,
          y: centerY,
          speaker: 'NPC',
          text: 'Xin chào nhà thám hiểm!',
          typewriterSpeed: 45,
          position: 'Bottom',
        };
        break;
      case 'Choice':
        newNode = {
          id,
          type: 'Choice',
          title: 'Choices Branch',
          x: centerX,
          y: centerY,
          text: 'Bạn muốn làm gì?',
          choices: [
            { id: 'choice_0', label: 'Đồng ý' },
            { id: 'choice_1', label: 'Từ chối' },
          ],
        };
        break;
      case 'Condition':
        newNode = {
          id,
          type: 'Condition',
          title: 'Condition Check',
          x: centerX,
          y: centerY,
          condition: {
            sourceType: 'Switch',
            key: 'quest_started',
            operator: 'Equals',
            compareValue: 'true',
          },
        };
        break;
      case 'Action':
        newNode = {
          id,
          type: 'Action',
          title: 'Give Gold / Play SE',
          x: centerX,
          y: centerY,
          actionCommand: {
            id: 'cmd_' + Math.random().toString(36).slice(2, 8),
            type: 'PlaySE',
            audioId: 'assets/audio/sfx/chime.wav',
            volume: 0.85,
          },
        };
        break;
      case 'Exit':
        newNode = {
          id,
          type: 'Exit',
          title: 'Exit Dialogue',
          x: centerX,
          y: centerY,
        };
        break;
    }

    setGraph((prev) => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
    }));
    setSelectedNodeId(id);
  };

  const handleDeleteNode = (nodeId: string) => {
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((n) => n.id !== nodeId),
      edges: prev.edges.filter((e) => e.fromNodeId !== nodeId && e.toNodeId !== nodeId),
      startNodeId: prev.startNodeId === nodeId ? undefined : prev.startNodeId,
    }));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const handleAutoLayout = () => {
    // Simple topological layer layout
    const layers = new Map<string, number>();
    const outgoing = new Map<string, string[]>();
    for (const n of graph.nodes) {
      layers.set(n.id, 0);
      outgoing.set(n.id, []);
    }
    for (const e of graph.edges) {
      outgoing.get(e.fromNodeId)?.push(e.toNodeId);
    }

    // Assign layers
    for (let iter = 0; iter < graph.nodes.length; iter++) {
      for (const e of graph.edges) {
        const fromL = layers.get(e.fromNodeId) ?? 0;
        const toL = layers.get(e.toNodeId) ?? 0;
        if (toL <= fromL) {
          layers.set(e.toNodeId, fromL + 1);
        }
      }
    }

    // Group by layer
    const layerGroups = new Map<number, string[]>();
    for (const [id, l] of layers.entries()) {
      if (!layerGroups.has(l)) layerGroups.set(l, []);
      layerGroups.get(l)!.push(id);
    }

    const updatedNodes = graph.nodes.map((node) => {
      const l = layers.get(node.id) ?? 0;
      const group = layerGroups.get(l) || [node.id];
      const idxInLayer = group.indexOf(node.id);
      const x = 80 + l * 340;
      const y = 80 + idxInLayer * 240;
      return { ...node, x, y };
    });

    setGraph((prev) => ({ ...prev, nodes: updatedNodes }));
  };

  const handleStartSim = () => {
    const root = graph.startNodeId || graph.nodes[0]?.id;
    if (root) {
      setSimNodeId(root);
      setSimHistory([]);
      setShowSim(true);
    }
  };

  const handleSimStep = (targetNodeId?: string) => {
    if (!targetNodeId) {
      setShowSim(false);
      return;
    }
    setSimHistory((prev) => [...prev, simNodeId || '']);
    setSimNodeId(targetNodeId);
  };

  const currentSimNode = graph.nodes.find((n) => n.id === simNodeId);

  const handleSaveAndClose = () => {
    const commands = convertGraphToCommands(graph);
    onSave(commands, graph);
    onClose();
  };

  // Convert to commands for the List View mode
  const previewCommands = convertGraphToCommands(graph);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="flex h-[92vh] w-full max-w-7xl flex-col rounded-lg border border-slate-700 bg-[#0B1120] shadow-2xl">
        {/* Header Toolbar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#131B2E] px-4 py-3">
          <div className="flex items-center gap-3">
            <Network className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Visual Dialogue & Event Node Graph — {eventName}
              </h2>
              <p className="text-xs text-slate-400">
                Chuyển đổi 2 chiều giữa Sơ đồ nhánh hội thoại/quest (Dialogue Tree) và Danh sách lệnh (RPG Maker Command List)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex items-center rounded border border-slate-700 bg-slate-900 p-0.5">
              <button
                onClick={() => setViewMode('graph')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'graph' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Network className="h-3.5 w-3.5" />
                Sơ đồ nhánh (Graph)
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Danh sách lệnh (List)
              </button>
            </div>

            <button
              onClick={handleStartSim}
              className="flex items-center gap-1.5 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 whitespace-nowrap"
              title="Test interactive dialogue branching flow"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Chạy thử hội thoại
            </button>

            <button
              onClick={handleSaveAndClose}
              className="flex items-center gap-1.5 rounded bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" />
              Lưu & Đồng bộ Sự kiện
            </button>

            <button
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Graph Sub-Toolbar (Node Adding & Canvas Controls) */}
        {viewMode === 'graph' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0F172A] px-4 py-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mr-1">
                Thêm Node:
              </span>
              <button
                onClick={() => handleAddNode('Dialogue')}
                className="flex items-center gap-1 rounded border border-sky-500/40 bg-sky-600/20 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-600/35 whitespace-nowrap"
              >
                <MessageSquare className="h-3 w-3" />
                + Hội thoại (Dialogue)
              </button>
              <button
                onClick={() => handleAddNode('Choice')}
                className="flex items-center gap-1 rounded border border-amber-500/40 bg-amber-600/20 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-600/35 whitespace-nowrap"
              >
                <GitBranch className="h-3 w-3" />
                + Nhánh lựa chọn (Choices)
              </button>
              <button
                onClick={() => handleAddNode('Condition')}
                className="flex items-center gap-1 rounded border border-purple-500/40 bg-purple-600/20 px-2.5 py-1 text-xs font-medium text-purple-300 hover:bg-purple-600/35 whitespace-nowrap"
              >
                <HelpCircle className="h-3 w-3" />
                + Điều kiện (Condition)
              </button>
              <button
                onClick={() => handleAddNode('Action')}
                className="flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-600/20 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-600/35 whitespace-nowrap"
              >
                <Zap className="h-3 w-3" />
                + Lệnh hành động (Action)
              </button>
              <button
                onClick={() => handleAddNode('Exit')}
                className="flex items-center gap-1 rounded border border-rose-500/40 bg-rose-600/20 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-600/35 whitespace-nowrap"
              >
                <Square className="h-3 w-3" />
                + Kết thúc (Exit)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleAutoLayout}
                className="flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-700 whitespace-nowrap"
                title="Tự động sắp xếp node theo cây phân cấp"
              >
                <Split className="h-3 w-3" />
                Auto Layout
              </button>

              <div className="flex items-center gap-1 rounded border border-slate-700 bg-slate-900 p-0.5">
                <button
                  onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))}
                  className="rounded p-1 text-slate-300 hover:bg-slate-800"
                  title="Thu nhỏ"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-[11px] text-slate-400 px-1.5 tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))}
                  className="rounded p-1 text-slate-300 hover:bg-slate-800"
                  title="Phóng to"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 40, y: 40 });
                  }}
                  className="rounded p-1 text-slate-300 hover:bg-slate-800"
                  title="Reset góc nhìn"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MAIN BODY: Graph or List View */}
        <div className="relative flex-1 overflow-hidden">
          {viewMode === 'list' ? (
            /* Parallel RPG Maker Command List View */
            <div className="h-full overflow-y-auto p-6">
              <div className="mx-auto max-w-3xl rounded-lg border border-slate-800 bg-[#0F172A] p-5 shadow">
                <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Danh sách lệnh được chuyển đổi từ Node Graph ({previewCommands.length} lệnh)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Được đồng bộ tự động 100% với cấu trúc đồ thị hiện tại
                    </p>
                  </div>
                  <button
                    onClick={() => setViewMode('graph')}
                    className="flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    <Network className="h-3.5 w-3.5" />
                    Mở lại Sơ đồ Node
                  </button>
                </div>

                <div className="divide-y divide-slate-800/80">
                  {previewCommands.map((cmd, i) => (
                    <div
                      key={cmd.id}
                      className="flex items-start justify-between gap-3 py-2.5 font-mono text-xs text-slate-300"
                    >
                      <div className="flex items-start gap-2">
                        <span className="text-slate-500 tabular-nums">{i + 1}.</span>
                        <div>
                          <div className="font-semibold text-sky-400">{cmd.type}</div>
                          <div className="text-slate-300 break-words">{formatCommandSummary(cmd)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Visual Interactive Node Canvas */
            <div
              ref={canvasRef}
              onMouseDown={handleMouseDownCanvas}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onWheel={handleWheel}
              className="relative h-full w-full select-none overflow-hidden bg-[#070B14] cursor-grab active:cursor-grabbing"
              style={{
                backgroundImage:
                  'radial-gradient(circle, rgba(56, 189, 248, 0.08) 1px, transparent 1px)',
                backgroundSize: `${32 * zoom}px ${32 * zoom}px`,
                backgroundPosition: `${pan.x}px ${pan.y}px`,
              }}
            >
              {/* SVG Connecting Wires */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: '0 0',
                }}
              >
                <defs>
                  <linearGradient id="edgeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#818cf8" stopOpacity="0.9" />
                  </linearGradient>
                </defs>

                {graph.edges.map((edge) => {
                  const fromNode = graph.nodes.find((n) => n.id === edge.fromNodeId);
                  const toNode = graph.nodes.find((n) => n.id === edge.toNodeId);
                  if (!fromNode || !toNode) return null;

                  // Compute port coordinates
                  let fromX = fromNode.x + 280;
                  let fromY = fromNode.y + 40;

                  if (fromNode.type === 'Choice' && fromNode.choices) {
                    const cIdx = fromNode.choices.findIndex((c) => c.id === edge.fromPortId);
                    if (cIdx >= 0) fromY = fromNode.y + 90 + cIdx * 34;
                  } else if (fromNode.type === 'Condition') {
                    if (edge.fromPortId === 'true') fromY = fromNode.y + 50;
                    else if (edge.fromPortId === 'false') fromY = fromNode.y + 85;
                  }

                  const toX = toNode.x;
                  const toY = toNode.y + 36;

                  const deltaX = Math.abs(toX - fromX) * 0.55;
                  const pathData = `M ${fromX} ${fromY} C ${fromX + deltaX} ${fromY}, ${
                    toX - deltaX
                  } ${toY}, ${toX} ${toY}`;

                  return (
                    <g key={edge.id} className="pointer-events-auto group cursor-pointer">
                      <path
                        d={pathData}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                        onClick={(e) => handleDeleteEdge(edge.id, e)}
                      />
                      <path
                        d={pathData}
                        fill="none"
                        stroke="url(#edgeGrad)"
                        strokeWidth={2.5}
                        className="transition-colors group-hover:stroke-rose-400 group-hover:stroke-[3.5]"
                      />
                      {/* Port connection dots */}
                      <circle cx={fromX} cy={fromY} r={3.5} fill="#38bdf8" />
                      <circle cx={toX} cy={toY} r={3.5} fill="#818cf8" />
                    </g>
                  );
                })}

                {/* Active in-progress drag connection */}
                {connecting && (
                  <path
                    d={`M ${
                      (graph.nodes.find((n) => n.id === connecting.fromNodeId)?.x ?? 0) + 280
                    } ${
                      (graph.nodes.find((n) => n.id === connecting.fromNodeId)?.y ?? 0) + 40
                    } C ${mouseCanvasPos.x - 40} ${mouseCanvasPos.y}, ${mouseCanvasPos.x - 40} ${
                      mouseCanvasPos.y
                    }, ${mouseCanvasPos.x} ${mouseCanvasPos.y}`}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth={2}
                    strokeDasharray="5,5"
                  />
                )}
              </svg>

              {/* Render Nodes */}
              <div
                className="absolute inset-0 origin-top-left pointer-events-none"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                }}
              >
                {graph.nodes.map((node) => {
                  const isSelected = selectedNodeId === node.id;
                  const isSimActive = showSim && simNodeId === node.id;

                  return (
                    <div
                      key={node.id}
                      style={{
                        transform: `translate(${node.x}px, ${node.y}px)`,
                        width: '280px',
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                      }}
                      className={`pointer-events-auto absolute rounded-lg border shadow-xl transition-shadow ${
                        isSimActive
                          ? 'border-emerald-400 ring-4 ring-emerald-500/40'
                          : isSelected
                            ? 'border-blue-400 ring-2 ring-blue-500/30'
                            : 'border-slate-800 bg-[#0F172A]'
                      }`}
                    >
                      {/* Node Header (Draggable) */}
                      <div
                        onMouseDown={(e) => handleNodeDragStart(e, node)}
                        className={`flex cursor-move items-center justify-between rounded-t-lg px-3 py-2 text-xs font-semibold ${
                          node.type === 'Dialogue'
                            ? 'bg-sky-950/80 text-sky-200 border-b border-sky-800/60'
                            : node.type === 'Choice'
                              ? 'bg-amber-950/80 text-amber-200 border-b border-amber-800/60'
                              : node.type === 'Condition'
                                ? 'bg-purple-950/80 text-purple-200 border-b border-purple-800/60'
                                : node.type === 'Action'
                                  ? 'bg-emerald-950/80 text-emerald-200 border-b border-emerald-800/60'
                                  : 'bg-rose-950/80 text-rose-200 border-b border-rose-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          {node.type === 'Dialogue' && <MessageSquare className="h-3.5 w-3.5" />}
                          {node.type === 'Choice' && <GitBranch className="h-3.5 w-3.5" />}
                          {node.type === 'Condition' && <HelpCircle className="h-3.5 w-3.5" />}
                          {node.type === 'Action' && <Zap className="h-3.5 w-3.5" />}
                          {node.type === 'Exit' && <Square className="h-3.5 w-3.5" />}
                          <span className="truncate">{node.title}</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNode(node.id);
                          }}
                          className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                          title="Xóa node"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Input Port (Left Handle) */}
                      <div
                        onMouseDown={(e) => handlePortMouseDown(e, node.id, 'in', false)}
                        className="absolute -left-2.5 top-9 h-5 w-5 rounded-full border-2 border-slate-900 bg-indigo-500 hover:scale-125 cursor-pointer shadow"
                        title="Cổng vào (Input)"
                      />

                      {/* Node Body Content */}
                      <div className="p-3 text-xs text-slate-300 space-y-2 bg-[#0F172A]/95 rounded-b-lg">
                        {node.type === 'Dialogue' && (
                          <>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-400">Người nói:</span>
                              <input
                                type="text"
                                value={node.speaker || ''}
                                onChange={(e) =>
                                  setGraph((prev) => ({
                                    ...prev,
                                    nodes: prev.nodes.map((n) =>
                                      n.id === node.id ? { ...n, speaker: e.target.value } : n
                                    ),
                                  }))
                                }
                                className="flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-amber-300 font-medium"
                                placeholder="NPC / Hero"
                              />
                            </div>
                            <textarea
                              rows={2}
                              value={node.text || ''}
                              onChange={(e) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, text: e.target.value } : n
                                  ),
                                }))
                              }
                              className="w-full rounded border border-slate-700 bg-slate-900 p-2 text-xs text-slate-200 resize-none"
                              placeholder="Nội dung lời thoại..."
                            />
                            {/* Standard Output Port (Right) */}
                            <div
                              onMouseDown={(e) => handlePortMouseDown(e, node.id, 'out', true)}
                              className="absolute -right-2.5 top-9 h-5 w-5 rounded-full border-2 border-slate-900 bg-sky-500 hover:scale-125 cursor-pointer shadow"
                              title="Cổng ra (Output) -> kéo sang node kế tiếp"
                            />
                          </>
                        )}

                        {node.type === 'Choice' && (
                          <>
                            <input
                              type="text"
                              value={node.text || ''}
                              onChange={(e) =>
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, text: e.target.value } : n
                                  ),
                                }))
                              }
                              className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-amber-300 font-medium"
                              placeholder="Câu hỏi lựa chọn..."
                            />

                            <div className="space-y-1.5 pt-1">
                              {(node.choices || []).map((ch, idx) => (
                                <div
                                  key={ch.id}
                                  className="relative flex items-center justify-between rounded bg-slate-900 px-2 py-1 border border-slate-800"
                                >
                                  <span className="text-[11px] font-medium text-slate-200 truncate pr-4">
                                    {idx + 1}. {ch.label}
                                  </span>

                                  {/* Choice Dedicated Output Port on right */}
                                  <div
                                    onMouseDown={(e) =>
                                      handlePortMouseDown(e, node.id, ch.id, true)
                                    }
                                    className="absolute -right-2.5 top-1.5 h-4 w-4 rounded-full border-2 border-slate-900 bg-amber-400 hover:scale-125 cursor-pointer shadow"
                                    title={`Nhánh: ${ch.label} -> kéo sang node`}
                                  />
                                </div>
                              ))}
                            </div>

                            <button
                              onClick={() => {
                                const nextChoices = [
                                  ...(node.choices || []),
                                  {
                                    id: `choice_${(node.choices || []).length}`,
                                    label: `Lựa chọn ${(node.choices || []).length + 1}`,
                                  },
                                ];
                                setGraph((prev) => ({
                                  ...prev,
                                  nodes: prev.nodes.map((n) =>
                                    n.id === node.id ? { ...n, choices: nextChoices } : n
                                  ),
                                }));
                              }}
                              className="mt-1 flex w-full items-center justify-center gap-1 rounded bg-slate-800 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
                            >
                              <Plus className="h-3 w-3" />
                              Thêm nhánh
                            </button>
                          </>
                        )}

                        {node.type === 'Condition' && (
                          <>
                            <div className="flex items-center gap-1">
                              <span className="font-mono text-[10px] text-purple-300">
                                {node.condition?.key} {node.condition?.operator}{' '}
                                {node.condition?.compareValue}
                              </span>
                            </div>

                            <div className="space-y-2 pt-1 text-[11px]">
                              <div className="relative flex items-center justify-between rounded bg-emerald-950/60 px-2 py-1 border border-emerald-800/50 text-emerald-200">
                                <span>✔ Nếu ĐÚNG (True)</span>
                                <div
                                  onMouseDown={(e) =>
                                    handlePortMouseDown(e, node.id, 'true', true)
                                  }
                                  className="absolute -right-2.5 top-1.5 h-4 w-4 rounded-full border-2 border-slate-900 bg-emerald-400 hover:scale-125 cursor-pointer shadow"
                                  title="Cổng nhánh ĐÚNG (True)"
                                />
                              </div>

                              <div className="relative flex items-center justify-between rounded bg-rose-950/60 px-2 py-1 border border-rose-800/50 text-rose-200">
                                <span>✖ Nếu SAI (False)</span>
                                <div
                                  onMouseDown={(e) =>
                                    handlePortMouseDown(e, node.id, 'false', true)
                                  }
                                  className="absolute -right-2.5 top-1.5 h-4 w-4 rounded-full border-2 border-slate-900 bg-rose-400 hover:scale-125 cursor-pointer shadow"
                                  title="Cổng nhánh SAI (False)"
                                />
                              </div>
                            </div>
                          </>
                        )}

                        {node.type === 'Action' && (
                          <>
                            <div className="font-mono text-[11px] text-emerald-300">
                              {node.actionCommand ? formatCommandSummary(node.actionCommand) : 'PlaySE / Chime'}
                            </div>
                            {/* Standard Output Port (Right) */}
                            <div
                              onMouseDown={(e) => handlePortMouseDown(e, node.id, 'out', true)}
                              className="absolute -right-2.5 top-9 h-5 w-5 rounded-full border-2 border-slate-900 bg-emerald-500 hover:scale-125 cursor-pointer shadow"
                              title="Cổng ra (Output) -> kéo sang node kế tiếp"
                            />
                          </>
                        )}

                        {node.type === 'Exit' && (
                          <div className="text-[11px] text-slate-400 italic text-center py-1">
                            Kết thúc cuộc hội thoại / sự kiện
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Instructions Overlay */}
              <div className="pointer-events-none absolute bottom-4 left-4 rounded border border-slate-800 bg-[#0F172A]/90 p-2.5 text-[11px] text-slate-400">
                <div className="font-semibold text-slate-200 mb-0.5">Thao tác Node Graph:</div>
                <div>• Kéo chấm tròn màu ở cạnh phải để nối dây sang node tiếp theo</div>
                <div>• Nhấp vào đường dây để xóa kết nối</div>
                <div>• Kéo tiêu đề node để di chuyển vị trí · Cuộn chuột để phóng to/thu nhỏ</div>
              </div>
            </div>
          )}

          {/* Interactive Dialogue Simulator Overlay */}
          {showSim && currentSimNode && (
            <div className="absolute right-6 top-6 z-20 w-96 rounded-lg border border-sky-500/50 bg-[#131B2E] p-4 shadow-2xl">
              <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Chạy thử tương tác (Live Preview)
                </div>
                <button
                  onClick={() => setShowSim(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {currentSimNode.type === 'Dialogue' && (
                <div className="space-y-3">
                  <div className="rounded border border-slate-700 bg-slate-900 p-3">
                    <div className="text-xs font-bold text-amber-300 mb-1">
                      {currentSimNode.speaker || 'Narrator'}
                    </div>
                    <div className="text-xs text-slate-100 leading-relaxed">
                      {currentSimNode.text}
                    </div>
                  </div>
                  {(() => {
                    const nextEdge = graph.edges.find(
                      (e) => e.fromNodeId === currentSimNode.id && e.fromPortId === 'out'
                    );
                    return nextEdge ? (
                      <button
                        onClick={() => handleSimStep(nextEdge.toNodeId)}
                        className="flex w-full items-center justify-center gap-1.5 rounded bg-blue-600 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                      >
                        Tiếp tục <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => setShowSim(false)}
                        className="w-full rounded bg-slate-800 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
                      >
                        Kết thúc hội thoại
                      </button>
                    );
                  })()}
                </div>
              )}

              {currentSimNode.type === 'Choice' && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-amber-300">
                    {currentSimNode.text || 'Lựa chọn của bạn:'}
                  </div>
                  {(currentSimNode.choices || []).map((ch) => {
                    const targetEdge = graph.edges.find(
                      (e) => e.fromNodeId === currentSimNode.id && e.fromPortId === ch.id
                    );
                    return (
                      <button
                        key={ch.id}
                        onClick={() => handleSimStep(targetEdge?.toNodeId)}
                        className="flex w-full items-center justify-between rounded border border-slate-700 bg-slate-800 px-3 py-2 text-left text-xs font-medium text-slate-200 hover:border-sky-500 hover:bg-blue-600/30"
                      >
                        <span>{ch.label}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      </button>
                    );
                  })}
                </div>
              )}

              {currentSimNode.type === 'Condition' && (
                <div className="space-y-2">
                  <div className="text-xs text-purple-300">
                    Kiểm tra điều kiện: {currentSimNode.condition?.key}{' '}
                    {currentSimNode.condition?.operator} {currentSimNode.condition?.compareValue}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        const trueEdge = graph.edges.find(
                          (e) => e.fromNodeId === currentSimNode.id && e.fromPortId === 'true'
                        );
                        handleSimStep(trueEdge?.toNodeId);
                      }}
                      className="flex-1 rounded bg-emerald-600 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      Giả lập ĐÚNG (True)
                    </button>
                    <button
                      onClick={() => {
                        const falseEdge = graph.edges.find(
                          (e) => e.fromNodeId === currentSimNode.id && e.fromPortId === 'false'
                        );
                        handleSimStep(falseEdge?.toNodeId);
                      }}
                      className="flex-1 rounded bg-rose-600 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
                    >
                      Giả lập SAI (False)
                    </button>
                  </div>
                </div>
              )}

              {(currentSimNode.type === 'Action' || currentSimNode.type === 'Exit') && (
                <div className="space-y-2">
                  <div className="text-xs text-emerald-300">
                    {currentSimNode.type === 'Exit' ? 'Hội thoại kết thúc.' : 'Kích hoạt hành động.'}
                  </div>
                  {(() => {
                    const nextEdge = graph.edges.find(
                      (e) => e.fromNodeId === currentSimNode.id && e.fromPortId === 'out'
                    );
                    return nextEdge ? (
                      <button
                        onClick={() => handleSimStep(nextEdge.toNodeId)}
                        className="w-full rounded bg-blue-600 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
                      >
                        Bước tiếp
                      </button>
                    ) : (
                      <button
                        onClick={() => setShowSim(false)}
                        className="w-full rounded bg-slate-800 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700"
                      >
                        Đóng
                      </button>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
