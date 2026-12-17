import { useState } from 'react';
import { toast } from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { PageHead, PanelTitle } from '../components/UI';

function ProfileForm({ user, setUser }) {
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    emailAlerts: user?.notificationPreferences?.email ?? true,
    pushAlerts: user?.notificationPreferences?.push ?? true,
  });
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) {
      toast.error('Display name must be at least 2 characters');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put('/settings/profile', {
        name: form.name.trim(),
        phone: form.phone.trim(),
        notificationPreferences: {
          email: form.emailAlerts,
          push: form.pushAlerts,
        },
      });
      setUser(res.data.data);
      localStorage.setItem('nexus_user', JSON.stringify(res.data.data));
      toast.success('Settings saved');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form-grid" onSubmit={save}>
      <label>
        Display name
        <input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
          minLength={2}
        />
      </label>
      <label>
        Email
        <input value={user?.email || ''} disabled />
      </label>
      <label className="span-2">
        Phone number
        <input
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="+1 555 000 0000"
        />
      </label>
      <label className="toggle-row">
        <span>Email notifications</span>
        <input
          type="checkbox"
          checked={form.emailAlerts}
          onChange={(e) => setForm({ ...form, emailAlerts: e.target.checked })}
        />
      </label>
      <label className="toggle-row">
        <span>Push notifications</span>
        <input
          type="checkbox"
          checked={form.pushAlerts}
          onChange={(e) => setForm({ ...form, pushAlerts: e.target.checked })}
        />
      </label>
      <div className="modal-actions span-2">
        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.currentPassword || form.newPassword.length < 6) {
      toast.error('Current password and new password (min 6 characters) are required');
      return;
    }
    setSaving(true);
    try {
      await api.put('/settings/password', form);
      toast.success('Password updated');
      setForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form-grid" onSubmit={submit}>
      <label className="span-2">
        Current password
        <input
          type="password"
          value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
          required
        />
      </label>
      <label className="span-2">
        New password
        <input
          type="password"
          value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          required
          minLength={6}
        />
      </label>
      <div className="modal-actions span-2">
        <button type="submit" className="secondary" disabled={saving}>
          {saving ? 'Updating...' : 'Update password'}
        </button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { user, setUser } = useAuth();

  return (
    <>
      <PageHead title="Settings" caption="Personalize profile and operational preferences" />
      <div className="settings-layout">
        <section className="panel">
          <PanelTitle title="Profile" caption="Account and notification details" />
          <ProfileForm
            key={`${user?.id}-${user?.name}-${user?.phone}`}
            user={user}
            setUser={setUser}
          />
        </section>
        <section className="panel">
          <PanelTitle title="Security" caption="Password and session protection" />
          <PasswordForm />
        </section>
      </div>
    </>
  );
}
