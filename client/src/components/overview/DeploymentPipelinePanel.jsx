import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock3,
  GitCommitHorizontal,
  Loader2,
  Rocket,
  XCircle,
} from 'lucide-react';
import { Empty, Status } from '../UI';

const STAGE_LABEL_MAP = {
  Build: 'Build',
  Testing: 'Test',
  Staging: 'Staging',
  Production: 'Deploy',
  Verification: 'Verification',
};

function buildSixStages(deployment) {
  if (!deployment) return [];
  const backendStages = deployment.stages || [];
  const mapped = [
    { name: 'Source', status: 'Complete' },
    ...['Build', 'Testing', 'Staging', 'Production', 'Verification'].map((key) => {
      const found = backendStages.find((s) => s.name === key);
      return {
        name: STAGE_LABEL_MAP[key],
        status: found?.status || (deployment.status === 'Successful' ? 'Complete' : 'Pending'),
      };
    }),
  ];
  return mapped;
}

function getProgress(stages, status) {
  if (status === 'Successful') return 100;
  if (!stages.length) return 0;
  const completed = stages.filter((s) => s.status === 'Complete').length;
  const running = stages.some((s) => s.status === 'Running') ? 0.5 : 0;
  return Math.min(100, Math.round(((completed + running) / stages.length) * 100));
}

function getDurationLabel(deployment) {
  const start = new Date(deployment.createdAt).getTime();
  const end = new Date(deployment.updatedAt || deployment.createdAt).getTime();
  const diffSec = Math.max(12, Math.round((end - start) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${mins}m ${secs}s`;
}

export default function DeploymentPipelinePanel({ deployments = [], loading = false }) {
  const [selectedId, setSelectedId] = useState(null);
  const activeDeployment =
    deployments.find((d) => d._id === selectedId) || deployments[0] || null;

  const stages = buildSixStages(activeDeployment);
  const progressPct = activeDeployment ? getProgress(stages, activeDeployment.status) : 0;
  const currentStage =
    stages.find((s) => s.status === 'Running' || s.status === 'Failed')?.name ||
    stages.slice().reverse().find((s) => s.status === 'Complete')?.name ||
    'Source';

  const toneClass =
    activeDeployment?.status === 'Successful'
      ? 'success'
      : activeDeployment?.status === 'Failed'
        ? 'failed'
        : activeDeployment?.status === 'Rolled Back'
          ? 'warning'
          : 'running';

  return (
    <motion.section
      className={`panel pipeline-panel ${toneClass}`}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="panel-title pipeline-header">
        <div>
          <div className="title-with-badge">
            <h3>Deployment Pipeline Tracking</h3>
            <span className="sim-tag">Live Tracking</span>
          </div>
          <p>6-stage release pipeline status synced via Socket.IO</p>
        </div>

        <div className="pipeline-selector-row">
          {deployments.slice(0, 4).map((d) => (
            <button
              key={d._id}
              type="button"
              className={`pipeline-tab ${activeDeployment?._id === d._id ? 'active' : ''}`}
              onClick={() => setSelectedId(d._id)}
            >
              <GitCommitHorizontal size={13} />
              <span>
                {d.service?.name?.split(' ')[0] || 'Svc'} v{d.version}
              </span>
            </button>
          ))}
          <Link to="/deployments" className="panel-link">
            All pipelines
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 150, borderRadius: 12 }} />
      ) : !activeDeployment ? (
        <Empty label="No deployment pipelines recorded" />
      ) : (
        <>
          <div className="pipeline-meta-strip">
            <div className="pipeline-service-id">
              <div className="deploy-icon">
                <Rocket size={17} />
              </div>
              <div>
                <b>{activeDeployment.service?.name || 'Platform Service'}</b>
                <small>
                  v{activeDeployment.version} · {activeDeployment.environment} · Stage:{' '}
                  <strong>{currentStage}</strong>
                </small>
              </div>
            </div>

            <div className="pipeline-right-meta">
              <span className="duration-pill">
                <Clock3 size={13} /> {getDurationLabel(activeDeployment)}
              </span>
              <span className="progress-pill">{progressPct}%</span>
              <Status value={activeDeployment.status} />
            </div>
          </div>

          <div className="pipeline-progress-bar">
            <motion.div
              className={`pipeline-progress-fill ${toneClass}`}
              initial={{ width: 0 }}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.75, ease: 'easeOut' }}
            />
          </div>

          <div className="six-stage-track">
            {stages.map((st, idx) => {
              const stClass = st.status.toLowerCase();
              const isFlowing = st.status === 'Complete' || st.status === 'Running';
              return (
                <div className={`six-stage-item ${stClass}`} key={`${activeDeployment._id}-${st.name}`}>
                  <div className="six-stage-node-wrap">
                    <div className="six-stage-dot">
                      {st.status === 'Complete' ? (
                        <CheckCircle2 size={15} />
                      ) : st.status === 'Failed' ? (
                        <XCircle size={15} />
                      ) : st.status === 'Running' ? (
                        <Loader2 size={15} className="spin-icon" />
                      ) : (
                        <span>{idx + 1}</span>
                      )}
                    </div>
                    {idx < stages.length - 1 && (
                      <div className="six-stage-connector">
                        {isFlowing && <span className="stage-particle" />}
                      </div>
                    )}
                  </div>
                  <b className="six-stage-name">{st.name}</b>
                  <small className="six-stage-state">{st.status}</small>
                </div>
              );
            })}
          </div>
        </>
      )}
    </motion.section>
  );
}
