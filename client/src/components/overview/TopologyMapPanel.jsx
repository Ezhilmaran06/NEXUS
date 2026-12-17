import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Background,
  BaseEdge,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  getBezierPath,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import {
  Bell,
  Cpu,
  CreditCard,
  Database,
  ExternalLink,
  Globe2,
  Lock,
  Network,
  ServerCog,
  X,
} from 'lucide-react';
import { Empty, Status } from '../UI';

function statusPalette(status) {
  if (status === 'Healthy') return { main: '#22C55E', glow: 'rgba(34, 197, 94, 0.32)', edge: '#06B6D4' };
  if (status === 'Down') return { main: '#EF4444', glow: 'rgba(239, 68, 68, 0.38)', edge: '#EF4444' };
  return { main: '#F59E0B', glow: 'rgba(245, 158, 11, 0.34)', edge: '#F59E0B' };
}

function ServiceIcon({ type }) {
  switch (type) {
    case 'Frontend':
      return <Globe2 size={15} />;
    case 'Gateway':
      return <Network size={15} />;
    case 'Authentication':
      return <Lock size={15} />;
    case 'Database':
    case 'Cache':
      return <Database size={15} />;
    case 'Payment':
      return <CreditCard size={15} />;
    case 'Notification':
    case 'Worker':
      return <Bell size={15} />;
    default:
      return <ServerCog size={15} />;
  }
}

function NexusServiceNode({ data, selected }) {
  const palette = statusPalette(data.status);

  return (
    <div
      className={`rf-nexus-node ${selected ? 'selected' : ''}`}
      style={{
        borderColor: selected ? '#A855F7' : palette.main,
        boxShadow: selected
          ? `0 0 26px rgba(168, 85, 247, 0.45)`
          : `0 0 18px ${palette.glow}`,
      }}
    >
      <Handle type="target" position={Position.Left} className="rf-handle" />
      <div className="rf-node-head">
        <div
          className="rf-node-ring"
          style={{
            borderColor: palette.main,
            color: palette.main,
            background: `${palette.main}18`,
          }}
        >
          <ServiceIcon type={data.type} />
          <span className="rf-node-pulse" style={{ background: palette.main }} />
        </div>
        <div className="rf-node-title">
          <b>{data.name}</b>
          <small>
            {data.type} · {data.environment}
          </small>
        </div>
      </div>
      <div className="rf-node-metrics">
        <span>{data.telemetry?.cpu ?? 0}% CPU</span>
        <span>{data.telemetry?.responseTime ?? 0}ms</span>
      </div>
      <Handle type="source" position={Position.Right} className="rf-handle" />
    </div>
  );
}

function NexusFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const color = data?.color || '#06B6D4';
  const duration = data?.isWarning ? '1.6s' : '2.4s';

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: color,
          strokeWidth: 1.75,
          strokeOpacity: 0.55,
          filter: `drop-shadow(0 0 4px ${color})`,
        }}
      />
      <circle r="3.2" fill={color}>
        <animateMotion dur={duration} repeatCount="indefinite" path={edgePath} />
      </circle>
    </>
  );
}

const NODE_TYPES = { nexusNode: NexusServiceNode };
const EDGE_TYPES = { nexusEdge: NexusFlowEdge };

const LAYER_X = {
  Frontend: 30,
  Gateway: 270,
  Authentication: 520,
  API: 520,
  Database: 780,
  Cache: 780,
  Payment: 780,
  Worker: 780,
  Notification: 780,
};

function buildGraph(services = []) {
  const byLayer = new Map();
  const nodes = services.map((svc) => {
    const x = LAYER_X[svc.type] ?? 520;
    const countInCol = byLayer.get(x) || 0;
    byLayer.set(x, countInCol + 1);

    const yOffset = x === 30 ? 150 : x === 270 ? 150 : x === 520 ? 75 : 24;
    return {
      id: String(svc._id),
      type: 'nexusNode',
      position: { x, y: yOffset + countInCol * 116 },
      data: {
        ...svc,
        name: svc.name,
        ownerName: svc.owner?.name || 'Platform Team',
      },
    };
  });

  const findByType = (types) => nodes.filter((n) => types.includes(n.data.type));
  const frontends = findByType(['Frontend']);
  const gateways = findByType(['Gateway']);
  const cores = findByType(['API', 'Authentication']);
  const backends = findByType(['Database', 'Cache', 'Payment', 'Worker', 'Notification']);

  const edges = [];
  const addEdge = (src, dst) => {
    if (!src || !dst || src.id === dst.id) return;
    const pal = statusPalette(dst.data.status);
    edges.push({
      id: `e-${src.id}-${dst.id}`,
      source: src.id,
      target: dst.id,
      type: 'nexusEdge',
      data: {
        color: pal.edge,
        isWarning: dst.data.status !== 'Healthy',
      },
    });
  };

  const entryNode = gateways[0] || cores[0];
  frontends.forEach((f) => addEdge(f, entryNode));
  if (gateways[0]) {
    cores.forEach((c) => addEdge(gateways[0], c));
  }
  const coreHub = cores.find((c) => c.data.type === 'API') || cores[0] || gateways[0];
  backends.forEach((b) => addEdge(coreHub, b));

  // Fallback chain if user deleted core types
  if (edges.length === 0 && nodes.length > 1) {
    for (let i = 1; i < nodes.length; i++) {
      addEdge(nodes[0], nodes[i]);
    }
  }

  return { nodes, edges };
}

export default function TopologyMapPanel({ services = [], height = 430, compactHeader = false }) {
  const graph = useMemo(() => buildGraph(services), [services]);
  const [nodes, setNodes, onNodesChange] = useNodesState(graph.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(graph.edges);
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
  }, [graph, setNodes, setEdges]);

  const activeSelection = selectedNode
    ? nodes.find((n) => n.id === selectedNode.id)?.data || selectedNode.data
    : null;

  return (
    <section className="panel topology-panel">
      <div className="panel-title">
        <div>
          <h3>{compactHeader ? 'Live Infrastructure Topology' : 'Network Topology Map'}</h3>
          <p>Interactive service dependency graph · live animated data flow</p>
        </div>
        <div className="topology-legend">
          <span>
            <i style={{ background: '#22C55E' }} /> Healthy
          </span>
          <span>
            <i style={{ background: '#F59E0B' }} /> Warning
          </span>
          <span>
            <i style={{ background: '#EF4444' }} /> Down
          </span>
          <Link to="/infrastructure" className="panel-link" title="Open full map">
            Full map <ExternalLink size={12} />
          </Link>
        </div>
      </div>

      <div className="topology-canvas-wrap" style={{ height }}>
        {services.length === 0 ? (
          <Empty label="No services registered in this environment" />
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, node) => setSelectedNode(node)}
            fitView
            minZoom={0.45}
            maxZoom={1.6}
          >
            <Background color="#1e293b" gap={22} size={1} />
            <Controls />
            <MiniMap
              nodeColor={(n) => statusPalette(n.data?.status).main}
              maskColor="#080B14cc"
            />
          </ReactFlow>
        )}

        {activeSelection && (
          <div className="topology-detail-drawer">
            <div className="drawer-head">
              <div>
                <b>{activeSelection.name}</b>
                <small>
                  {activeSelection.type} · {activeSelection.environment}
                </small>
              </div>
              <button
                type="button"
                className="icon-btn small"
                onClick={() => setSelectedNode(null)}
                aria-label="Close node details"
              >
                <X size={14} />
              </button>
            </div>
            <div className="drawer-badges">
              <Status value={activeSelection.status} />
              <span className="sim-tag">v{activeSelection.version || '1.0.0'}</span>
            </div>
            <div className="drawer-stats">
              <div>
                <span>CPU</span>
                <b>{activeSelection.telemetry?.cpu ?? 0}%</b>
              </div>
              <div>
                <span>Memory</span>
                <b>{activeSelection.telemetry?.memory ?? 0}%</b>
              </div>
              <div>
                <span>Latency</span>
                <b>{activeSelection.telemetry?.responseTime ?? 0}ms</b>
              </div>
              <div>
                <span>Uptime</span>
                <b>{activeSelection.telemetry?.uptime ?? 100}%</b>
              </div>
            </div>
            {activeSelection.endpoint && (
              <p className="drawer-endpoint">
                <Cpu size={12} /> <code>{activeSelection.endpoint}</code>
              </p>
            )}
            <div className="drawer-actions">
              <Link to="/services" className="secondary small-btn">
                Manage service
              </Link>
              <Link to="/incidents" className="primary small-btn">
                View incidents
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
