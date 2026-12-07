import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import {
  Cloud,
  Database,
  Globe,
  Layers,
  Network,
  RotateCcw,
  Server,
  Share2,
  ShieldAlert,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge.jsx';
import Loading from '../components/Loading.jsx';
import ErrorState from '../components/ErrorState.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { monitoringApi } from '../services/api.js';
import { useMonitoringResource } from '../hooks/useMonitoring.js';
import { getStatusMeta, STATUS_META } from '../utils/statusHelper.js';

const CATEGORY_ICON = {
  'Cloud Provider': Cloud,
  'SaaS Provider': Layers,
  'Backend Services': Server,
  Website: Globe,
  Database: Database,
  'External Services': Share2,
};

function DependencyCustomNode({ data, selected }) {
  const meta = getStatusMeta(data.status);
  const Icon = CATEGORY_ICON[data.category] || Server;
  const highlightIncident = Boolean(data.incidentRelated);

  return (
    <div
      className={`min-w-[220px] max-w-[250px] rounded-xl p-3 bg-noc-surface border-2 transition-all shadow-lg ${
        selected
          ? 'border-cyan-400 ring-2 ring-cyan-500/30'
          : highlightIncident
          ? data.status === 'outage'
            ? 'border-red-500/80 shadow-red-950/40'
            : 'border-amber-500/80 shadow-amber-950/30'
          : 'border-noc-border'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-cyan-400 !border-noc-bg"
      />

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-400">
        <span className="inline-flex items-center gap-1 text-cyan-300 truncate">
          <Icon className="w-3.5 h-3.5 shrink-0" />
          {data.category}
        </span>
        {highlightIncident && (
          <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 font-semibold">
            INCIDENT
          </span>
        )}
      </div>

      <div className="mt-1.5 text-xs font-bold text-slate-100 leading-snug">{data.label}</div>

      <div className="mt-2.5 pt-2 border-t border-noc-border/70 flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 truncate">{data.provider}</span>
        <span
          className="inline-flex items-center gap-1 text-[11px] font-semibold"
          style={{ color: meta.hex }}
        >
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: meta.hex }} />
          {meta.label}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-cyan-400 !border-noc-bg"
      />
    </div>
  );
}

const nodeTypes = {
  dependencyNode: DependencyCustomNode,
};

export default function DependencyMap() {
  const [highlightOnlyImpacted, setHighlightOnlyImpacted] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  const fetchGraph = useCallback(async ({ signal }) => {
    return monitoringApi.getDependencies({ signal });
  }, []);

  const { data: graphData, loading, error, retry } = useMonitoringResource(fetchGraph, []);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const buildStyledGraph = useCallback(
    (rawGraph) => {
      if (!rawGraph) return;
      const builtNodes = (rawGraph.nodes || []).map((n) => {
        const dimmed = highlightOnlyImpacted && !n.data?.incidentRelated;
        return {
          ...n,
          type: 'dependencyNode',
          style: { opacity: dimmed ? 0.3 : 1, transition: 'opacity 0.2s ease' },
        };
      });

      const builtEdges = (rawGraph.edges || []).map((e) => {
        const isImpacted = Boolean(e.impacted);
        const strokeColor = isImpacted ? '#ef4444' : '#38bdf8';
        return {
          ...e,
          animated: isImpacted,
          labelStyle: { fill: '#cbd5e1', fontSize: 10, fontWeight: 500 },
          labelBgStyle: { fill: '#0d1627', fillOpacity: 0.9 },
          labelBgPadding: [6, 3],
          labelBgBorderRadius: 4,
          style: {
            stroke: strokeColor,
            strokeWidth: isImpacted ? 2.4 : 1.5,
            opacity: highlightOnlyImpacted && !isImpacted ? 0.2 : 0.9,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
          },
        };
      });

      setNodes(builtNodes);
      setEdges(builtEdges);
      if (!selectedNodeId && builtNodes.length > 0) {
        setSelectedNodeId(builtNodes[0].id);
      }
    },
    [highlightOnlyImpacted, selectedNodeId, setEdges, setNodes]
  );

  useEffect(() => {
    if (graphData) {
      buildStyledGraph(graphData);
    }
  }, [graphData, buildStyledGraph]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return { upstream: [], downstream: [] };
    const upstream = edges
      .filter((e) => e.target === selectedNode.id)
      .map((e) => ({
        edge: e,
        node: nodes.find((n) => n.id === e.source),
      }));
    const downstream = edges
      .filter((e) => e.source === selectedNode.id)
      .map((e) => ({
        edge: e,
        node: nodes.find((n) => n.id === e.target),
      }));
    return { upstream, downstream };
  }, [selectedNode, edges, nodes]);

  if (loading && !graphData) {
    return <Loading message="Đang dựng sơ đồ phụ thuộc chuỗi dịch vụ (Dependency Map)..." />;
  }

  if (error && !graphData) {
    return (
      <ErrorState
        title="Không thể tải sơ đồ phụ thuộc"
        message={error}
        onRetry={retry}
      />
    );
  }

  if (!graphData?.nodes?.length) {
    return (
      <EmptyState
        title="Chưa có dữ liệu đồ thị phụ thuộc"
        description="Backend chưa trả về danh sách nodes và edges tại endpoint /api/dependencies."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Network className="w-5 h-5 text-cyan-400" />
            Service Chain Dependency Map
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Mô hình hóa quan hệ phụ thuộc giữa Cloud Provider, SaaS, Database, Backend Services và Website. Kéo thả node để quan sát.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHighlightOnlyImpacted((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
              highlightOnlyImpacted
                ? 'bg-red-500/20 border-red-500/40 text-red-300'
                : 'bg-noc-surface border-noc-border text-slate-200 hover:border-cyan-500/40'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {highlightOnlyImpacted ? 'Đang lọc chuỗi bị ảnh hưởng' : 'Tô sáng chuỗi sự cố'}
          </button>

          <button
            type="button"
            onClick={() => buildStyledGraph(graphData)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-noc-surface hover:bg-noc-panel border border-noc-border text-xs font-medium text-cyan-300 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Khôi phục vị trí Node
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* React Flow Canvas */}
        <div className="xl:col-span-8 noc-card bg-noc-surface border border-noc-border rounded-xl overflow-hidden flex flex-col">
          <div className="h-[540px] w-full bg-[#060c18]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.18 }}
              minZoom={0.4}
              maxZoom={1.8}
              proOptions={{ hideAttribution: true }}
            >
              <Background color="#1e3152" gap={22} size={1} />
              <Controls />
              <MiniMap
                nodeColor={(n) => getStatusMeta(n.data?.status).hex}
                maskColor="rgba(7, 13, 25, 0.75)"
              />
            </ReactFlow>
          </div>

          {/* Status Legend */}
          <div className="px-4 py-3 bg-noc-panel border-t border-noc-border flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-slate-400 font-medium">Chú thích trạng thái:</span>
              {Object.values(STATUS_META).map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5 text-slate-200">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: item.hex }}
                  />
                  {item.label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5 text-red-300">
                <span className="w-4 h-0.5 bg-red-500 inline-block" />
                Cạnh lan truyền sự cố
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {nodes.length} Nodes • {edges.length} Dependency Edges
            </span>
          </div>
        </div>

        {/* Node Inspector Side Panel */}
        <div className="xl:col-span-4 noc-card bg-noc-surface border border-noc-border rounded-xl p-5 space-y-4">
          <div className="border-b border-noc-border pb-3">
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              Chi tiết Thành phần (Node Inspector)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Nhấn vào bất kỳ node nào trên sơ đồ để phân tích phụ thuộc thượng nguồn / hạ nguồn
            </p>
          </div>

          {selectedNode ? (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-noc-panel border border-noc-border space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-cyan-400 uppercase">
                    {selectedNode.data.category}
                  </span>
                  <StatusBadge status={selectedNode.data.status} size="xs" />
                </div>
                <h4 className="text-base font-bold text-slate-100">{selectedNode.data.label}</h4>
                <div className="text-slate-400">
                  Đơn vị vận hành: <span className="text-slate-200">{selectedNode.data.provider}</span>
                </div>
                {selectedNode.data.metrics && (
                  <div className="font-mono text-cyan-300 pt-1">{selectedNode.data.metrics}</div>
                )}
              </div>

              {selectedNode.data.notes && (
                <div className="p-3.5 rounded-xl bg-noc-panel/70 border border-noc-border text-slate-300 leading-relaxed">
                  {selectedNode.data.notes}
                </div>
              )}

              {selectedNode.data.incidentRelated && (
                <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 space-y-2">
                  <div className="font-semibold text-red-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Node đang liên quan tới sự cố
                  </div>
                  {selectedNode.data.incidentId && (
                    <Link
                      to={`/incidents?selected=${encodeURIComponent(selectedNode.data.incidentId)}`}
                      className="inline-block text-cyan-300 hover:underline font-mono"
                    >
                      Mở sự cố {selectedNode.data.incidentId} &rarr;
                    </Link>
                  )}
                </div>
              )}

              {/* Upstream Dependencies */}
              <div className="space-y-2">
                <h5 className="font-semibold uppercase tracking-wider text-slate-400 text-[11px]">
                  Phụ thuộc vào (Upstream: {connectedEdges.upstream.length})
                </h5>
                {connectedEdges.upstream.length > 0 ? (
                  <div className="space-y-1.5">
                    {connectedEdges.upstream.map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => node && setSelectedNodeId(node.id)}
                        className="w-full text-left p-2.5 rounded-lg bg-noc-panel border border-noc-border hover:border-cyan-500/40 flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-200 font-medium truncate">
                          {node?.data?.label || edge.source}
                        </span>
                        <StatusBadge status={node?.data?.status} size="xs" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Không phụ thuộc dịch vụ thượng nguồn nào.</p>
                )}
              </div>

              {/* Downstream Consumers */}
              <div className="space-y-2">
                <h5 className="font-semibold uppercase tracking-wider text-slate-400 text-[11px]">
                  Tác động tới (Downstream: {connectedEdges.downstream.length})
                </h5>
                {connectedEdges.downstream.length > 0 ? (
                  <div className="space-y-1.5">
                    {connectedEdges.downstream.map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => node && setSelectedNodeId(node.id)}
                        className="w-full text-left p-2.5 rounded-lg bg-noc-panel border border-noc-border hover:border-cyan-500/40 flex items-center justify-between gap-2"
                      >
                        <span className="text-slate-200 font-medium truncate">
                          {node?.data?.label || edge.target}
                        </span>
                        <StatusBadge status={node?.data?.status} size="xs" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Là điểm cuối chuỗi phục vụ người dùng.</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Hãy chọn một node trên sơ đồ.</p>
          )}
        </div>
      </div>
    </div>
  );
}
