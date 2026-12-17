import { useCallback, useEffect, useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import api from '../services/api';
import { useSocketEvent } from '../context/SocketContext';
import { Empty, ErrorState, PageHead, Status } from '../components/UI';

const statusColor = (status) => {
  if (status === 'Healthy') return '#22C55E';
  if (status === 'Down') return '#EF4444';
  return '#F59E0B';
};

export default function InfrastructurePage() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNode, setSelectedNode] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTopology = useCallback(() => {
    api
      .get('/infrastructure')
      .then((res) => {
        setError('');
        const rawNodes = res.data.data?.nodes || [];
        const rawEdges = res.data.data?.edges || [];

        setNodes(
          rawNodes.map((n) => {
            const borderColor = statusColor(n.status);
            return {
              id: n.id,
              position: n.position,
              data: {
                ...n.data,
                label: `${n.label} (${n.status})`,
                serviceName: n.label,
                status: n.status,
              },
              style: {
                background: '#111827',
                color: '#F8FAFC',
                border: `1px solid ${borderColor}`,
                boxShadow: `0 0 18px ${borderColor}22`,
                borderRadius: 10,
                padding: 10,
                width: 190,
                fontSize: 12,
                fontWeight: 600,
              },
            };
          })
        );

        setEdges(
          rawEdges.map((e) => ({
            ...e,
            style: { stroke: '#6D5BD0', strokeWidth: 1.5 },
            markerEnd: { type: 'arrowclosed', color: '#6D5BD0' },
          }))
        );
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load topology'))
      .finally(() => setLoading(false));
  }, [setNodes, setEdges]);

  useEffect(() => {
    loadTopology();
  }, [loadTopology]);

  useSocketEvent('service.status.changed', loadTopology);
  useSocketEvent('service.deleted', loadTopology);

  return (
    <>
      <PageHead
        title="Infrastructure Map"
        caption="Interactive service architecture · simulated topology"
        action={
          <div className="live-badge">
            <span className="pulse" /> Live topology
          </div>
        }
      />

      {error && <ErrorState message={error} onRetry={loadTopology} />}

      <div className="topology">
        {!loading && nodes.length === 0 ? (
          <Empty label="No services registered to map" />
        ) : (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, node) => setSelectedNode(node)}
            fitView
          >
            <Background color="#1F2937" gap={20} />
            <Controls />
            <MiniMap
              nodeColor={(n) => statusColor(n.data?.status)}
              maskColor="#080B14cc"
            />
          </ReactFlow>
        )}
      </div>

      {selectedNode && (
        <div className="panel topology-inspector">
          <div>
            <b>{selectedNode.data?.serviceName}</b>
            <p className="muted">
              {selectedNode.data?.type} · {selectedNode.data?.environment} · v
              {selectedNode.data?.version || '1.0.0'}
            </p>
            {selectedNode.data?.endpoint && <code>{selectedNode.data.endpoint}</code>}
          </div>
          <div className="row-actions">
            <Status value={selectedNode.data?.status} />
            <button
              type="button"
              className="secondary small-btn"
              onClick={() => setSelectedNode(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
