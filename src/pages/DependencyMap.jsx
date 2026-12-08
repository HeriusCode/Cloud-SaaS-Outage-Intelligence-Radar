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
import { useMonitoring, useMonitoringResource } from '../hooks/useMonitoring.js';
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
      className={`min-w-[235px] max-w-[265px] rounded-2xl p-3.5 bg-white/95 dark:bg-gradient-to-b dark:from-[#0e1b33]/95 dark:to-[#081020]/95 backdrop-blur-md border-2 transition-all ${
        selected
          ? 'border-sky-500 dark:border-cyan-400 ring-4 ring-sky-500/20 dark:ring-cyan-500/20 shadow-lg dark:shadow-[0_0_24px_rgba(34,211,238,0.28)]'
          : highlightIncident
          ? data.status === 'outage'
            ? 'border-rose-500/85 shadow-md shadow-rose-200/80 dark:shadow-[0_0_22px_rgba(244,63,94,0.28)]'
            : 'border-amber-500/85 dark:border-amber-400/85 shadow-md shadow-amber-200/70 dark:shadow-[0_0_20px_rgba(245,158,11,0.22)]'
          : 'border-slate-300 dark:border-slate-700/90 shadow-md dark:shadow-xl'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-3 !h-3 !bg-sky-500 dark:!bg-cyan-400 !border-2 !border-white dark:!border-[#050a15]"
      />

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-500/12 dark:bg-cyan-500/12 border border-sky-400/35 dark:border-cyan-400/25 text-sky-700 dark:text-cyan-300 font-semibold truncate">
          <Icon className="w-3 h-3 shrink-0" />
          {data.category}
        </span>
        {highlightIncident && (
          <span className="px-1.5 py-0.5 rounded-md bg-rose-500/15 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40 font-bold">
            IMPACTED
          </span>
        )}
      </div>

      <div className="mt-2 text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white leading-snug">
        {data.label}
      </div>

      {data.metrics && (
        <div className="mt-1.5 text-[11px] font-mono font-semibold text-sky-700 dark:text-cyan-300/90">
          {data.metrics}
        </div>
      )}

      <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {data.provider}
        </span>
        <span
          className="inline-flex items-center gap-1.5 text-[11px] font-bold"
          style={{ color: meta.hex }}
        >
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: meta.hex, boxShadow: `0 0 8px ${meta.hex}` }}
          />
          {meta.label}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-3 !h-3 !bg-sky-500 dark:!bg-cyan-400 !border-2 !border-white dark:!border-[#050a15]"
      />
    </div>
  );
}

const nodeTypes = {
  dependencyNode: DependencyCustomNode,
};

export default function DependencyMap() {
  const { theme } = useMonitoring();
  const isLight = theme === 'light';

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
          style: { opacity: dimmed ? 0.28 : 1, transition: 'opacity 0.25s ease' },
        };
      });

      const normalEdgeColor = isLight ? '#0284c7' : '#22d3ee';
      const impactedEdgeColor = isLight ? '#e11d48' : '#f43f5e';

      const builtEdges = (rawGraph.edges || []).map((e) => {
        const isImpacted = Boolean(e.impacted);
        const strokeColor = isImpacted ? impactedEdgeColor : normalEdgeColor;
        return {
          ...e,
          animated: true,
          labelStyle: {
            fill: isLight ? '#0f172a' : '#e2e8f0',
            fontSize: 10,
            fontWeight: 700,
          },
          labelBgStyle: {
            fill: isLight ? '#ffffff' : '#081225',
            fillOpacity: 0.94,
            stroke: isLight ? '#cbd5e1' : '#1e3358',
            strokeWidth: 1,
          },
          labelBgPadding: [6, 3],
          labelBgBorderRadius: 6,
          style: {
            stroke: strokeColor,
            strokeWidth: isImpacted ? 2.6 : 1.8,
            opacity: highlightOnlyImpacted && !isImpacted ? 0.18 : 0.9,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
          },
        };
      });

      setNodes(builtNodes);
      setEdges(builtEdges);
      if (builtNodes.length > 0) {
        setSelectedNodeId((prev) => prev || builtNodes[0].id);
      }
    },
    [highlightOnlyImpacted, isLight, setEdges, setNodes]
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
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Network className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
            Service Chain Dependency Graph
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Mô hình hóa lan truyền tác động giữa Cloud Provider, SaaS, Database, Backend Microservices và cổng giao tiếp người dùng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHighlightOnlyImpacted((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              highlightOnlyImpacted
                ? 'bg-rose-500/15 border-rose-500/50 text-rose-700 dark:bg-rose-500/20 dark:border-rose-400/50 dark:text-rose-200'
                : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700 dark:bg-slate-900/80 dark:border-slate-700/80 dark:text-slate-200 dark:hover:border-cyan-400/40'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            {highlightOnlyImpacted ? 'Đang lọc chuỗi bị ảnh hưởng' : 'Tô sáng chuỗi sự cố'}
          </button>

          <button
            type="button"
            onClick={() => buildStyledGraph(graphData)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-900/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-sky-700 dark:text-cyan-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Khôi phục vị trí Node
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 noc-card border border-slate-200/90 dark:border-cyan-500/20 rounded-2xl overflow-hidden flex flex-col">
          <div className="h-[560px] w-full bg-slate-50 dark:bg-[#040a16]">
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
              <Background color={isLight ? '#cbd5e1' : '#173058'} gap={24} size={1.3} />
              <Controls />
              <MiniMap
                nodeColor={(n) => getStatusMeta(n.data?.status).hex}
                maskColor={isLight ? 'rgba(241, 245, 249, 0.78)' : 'rgba(4, 10, 22, 0.78)'}
              />
            </ReactFlow>
          </div>

          <div className="px-4 py-3 bg-white dark:bg-[#071020] border-t border-slate-200 dark:border-cyan-500/15 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-slate-500 dark:text-slate-400 font-semibold text-[11px] uppercase tracking-wider">
                Node Health:
              </span>
              {Object.values(STATUS_META).map((item) => (
                <span
                  key={item.key}
                  className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-medium"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: item.hex, boxShadow: `0 0 8px ${item.hex}` }}
                  />
                  {item.label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-300 font-semibold">
                <span className="w-4 h-0.5 bg-rose-500 inline-block" />
                Fault Propagation Path
              </span>
            </div>
            <span className="text-[11px] font-mono font-semibold text-sky-700 dark:text-cyan-300/80">
              {nodes.length} Nodes • {edges.length} Dependency Links
            </span>
          </div>
        </div>

        <div className="xl:col-span-4 noc-card border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Node Topology Inspector
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chọn một node để kiểm tra chuỗi phụ thuộc thượng nguồn và hạ nguồn
            </p>
          </div>

          {selectedNode ? (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/85 border border-sky-400/35 dark:border-cyan-500/25 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sky-700 dark:text-cyan-300 uppercase font-bold">
                    {selectedNode.data.category}
                  </span>
                  <StatusBadge status={selectedNode.data.status} size="xs" />
                </div>
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {selectedNode.data.label}
                </h4>
                <div className="text-slate-500 dark:text-slate-400">
                  Vận hành bởi:{' '}
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">
                    {selectedNode.data.provider}
                  </span>
                </div>
                {selectedNode.data.metrics && (
                  <div className="font-mono text-sky-700 dark:text-cyan-300 pt-1 font-semibold">
                    {selectedNode.data.metrics}
                  </div>
                )}
              </div>

              {selectedNode.data.notes && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
                  {selectedNode.data.notes}
                </div>
              )}

              {selectedNode.data.incidentRelated && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2">
                  <div className="font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" />
                    Thành phần chịu tác động sự cố
                  </div>
                  {selectedNode.data.incidentId && (
                    <Link
                      to={`/incidents?selected=${encodeURIComponent(selectedNode.data.incidentId)}`}
                      className="inline-block text-sky-700 hover:text-sky-600 dark:text-cyan-300 dark:hover:text-cyan-200 underline font-mono font-semibold"
                    >
                      Xem hồ sơ sự cố {selectedNode.data.incidentId} &rarr;
                    </Link>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <h5 className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-[11px]">
                  Upstream Dependencies ({connectedEdges.upstream.length})
                </h5>
                {connectedEdges.upstream.length > 0 ? (
                  <div className="space-y-1.5">
                    {connectedEdges.upstream.map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => node && setSelectedNodeId(node.id)}
                        className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-cyan-400/40 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-slate-800 dark:text-slate-200 font-semibold truncate">
                          {node?.data?.label || edge.source}
                        </span>
                        <StatusBadge status={node?.data?.status} size="xs" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Tầng hạ tầng gốc (Root Infrastructure).</p>
                )}
              </div>

              <div className="space-y-2">
                <h5 className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-[11px]">
                  Downstream Consumers ({connectedEdges.downstream.length})
                </h5>
                {connectedEdges.downstream.length > 0 ? (
                  <div className="space-y-1.5">
                    {connectedEdges.downstream.map(({ edge, node }) => (
                      <button
                        key={edge.id}
                        type="button"
                        onClick={() => node && setSelectedNodeId(node.id)}
                        className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 hover:border-sky-400 dark:hover:border-cyan-400/40 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-slate-800 dark:text-slate-200 font-semibold truncate">
                          {node?.data?.label || edge.target}
                        </span>
                        <StatusBadge status={node?.data?.status} size="xs" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Điểm giao tiếp người dùng cuối.</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chọn một node trên sơ đồ để xem chi tiết.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
