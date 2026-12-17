import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { UserCog } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';
import { Empty, ErrorState, PageHead } from '../components/UI';

const ROLES = ['Admin', 'DevOps Engineer', 'Developer', 'Viewer'];

export default function TeamPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTeam = useCallback(() => {
    api
      .get('/team')
      .then((res) => {
        setError('');
        setUsers(res.data.data || []);
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load team members'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  useSocketEvent('team.updated', loadTeam);

  const changeRole = async (id, role) => {
    try {
      await api.put(`/team/${id}/role`, { role });
      toast.success('Role updated');
      loadTeam();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update role');
    }
  };

  return (
    <>
      <PageHead title="Team Management" caption="Manage access roles and incident ownership" />

      {error && <ErrorState message={error} onRetry={loadTeam} />}

      {!loading && !users.length ? (
        <div className="panel">
          <Empty label="No team members found" />
        </div>
      ) : (
        <div className="team-grid">
          {users.map((u) => (
            <article className="team-card" key={u._id}>
              <div className="team-avatar">{u.name?.charAt(0) || 'U'}</div>
              <h3>{u.name}</h3>
              <p>{u.email}</p>
              <div className="team-role">
                <UserCog size={14} />
                <select
                  value={u.role}
                  disabled={!isAdmin}
                  title={isAdmin ? 'Change user role' : 'Admin permissions required to change roles'}
                  onChange={(e) => changeRole(u._id, e.target.value)}
                >
                  {ROLES.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div className="workload">
                <span>Active workload</span>
                <b>{u.activeAssignments}</b>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
