import { useState } from 'react';
import {
  Camera,
  Moon,
  Plus,
  Radio,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import api from '../api/axios.js';
import { useCameraFocus } from '../context/CameraFocusContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { clearLocalVideoEntry, getLocalVideoEntry, setLocalVideoObjectUrl } from '../utils/videoStore.js';
import { AVAILABILITY_META, formatCoords } from '../utils/formatters.js';

const PRESETS = ['tiger', 'elephant', 'rhino', 'wolf', 'aviary', 'marsh'];

const EMPTY_CAMERA = {
  cameraCode: '',
  name: '',
  enclosureName: '',
  zone: '',
  type: 'fixed',
  species: '',
  animalCount: 2,
  scenePreset: 'tiger',
  lightingMode: 'day',
  feedMode: 'procedural',
  videoUrl: '',
  lat: '22.9000',
  lng: '86.2000',
  status: 'online',
};

const EMPTY_TEAM = {
  name: '',
  email: '',
  password: '',
  teamCode: '',
  sector: '',
  phone: '',
  lat: '22.9020',
  lng: '86.2040',
};

export default function FleetManagerPage() {
  const { cameras, setCameras, teams, setTeams } = useCameraFocus();
  const { pushToast } = useSocket();

  const [tab, setTab] = useState('cameras');
  const [editingCameraId, setEditingCameraId] = useState(null);
  const [camForm, setCamForm] = useState(EMPTY_CAMERA);
  const [showCamModal, setShowCamModal] = useState(false);

  const [teamForm, setTeamForm] = useState(EMPTY_TEAM);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const openNewCamera = () => {
    setEditingCameraId(null);
    setCamForm(EMPTY_CAMERA);
    setError('');
    setShowCamModal(true);
  };

  const openEditCamera = (cam) => {
    setEditingCameraId(cam._id);
    setCamForm({
      cameraCode: cam.cameraCode || '',
      name: cam.name || '',
      enclosureName: cam.enclosureName || '',
      zone: cam.zone || '',
      type: cam.type || 'fixed',
      species: cam.species || '',
      animalCount: cam.animalCount ?? 1,
      scenePreset: cam.scenePreset || 'tiger',
      lightingMode: cam.lightingMode || 'day',
      feedMode: cam.feedMode || 'procedural',
      videoUrl: cam.videoUrl || '',
      lat: String(cam.location?.coordinates?.[1] ?? 22.9),
      lng: String(cam.location?.coordinates?.[0] ?? 86.2),
      status: cam.status || 'online',
    });
    setError('');
    setShowCamModal(true);
  };

  const handleSaveCamera = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      cameraCode: camForm.cameraCode,
      name: camForm.name,
      enclosureName: camForm.enclosureName,
      zone: camForm.zone,
      type: camForm.type,
      species: camForm.species,
      animalCount: Number(camForm.animalCount) || 1,
      scenePreset: camForm.scenePreset,
      lightingMode: camForm.lightingMode,
      feedMode: camForm.feedMode,
      videoUrl: camForm.feedMode === 'local_video' ? camForm.videoUrl || null : null,
      status: camForm.status,
      coordinates: [Number(camForm.lng), Number(camForm.lat)],
    };

    try {
      if (editingCameraId) {
        const { data } = await api.put(`/cameras/${editingCameraId}`, payload);
        setCameras((prev) => prev.map((c) => (c._id === editingCameraId ? data.camera : c)));
        pushToast({ type: 'success', title: 'Updated', message: `${data.camera.cameraCode} saved.` });
      } else {
        const { data } = await api.post('/cameras', payload);
        setCameras((prev) => [...prev, data.camera]);
        pushToast({ type: 'success', title: 'Added', message: `${data.camera.cameraCode} added to fleet.` });
      }
      setShowCamModal(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save camera.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCamera = async (cam) => {
    if (!window.confirm(`Delete ${cam.cameraCode} (${cam.enclosureName})?`)) return;
    try {
      await api.delete(`/cameras/${cam._id}`);
      clearLocalVideoEntry(cam._id);
      setCameras((prev) => prev.filter((c) => c._id !== cam._id));
      pushToast({ type: 'info', title: 'Removed', message: `${cam.cameraCode} deleted.` });
    } catch (err) {
      pushToast({ type: 'alert', title: 'Delete failed', message: err.response?.data?.message || 'Error' });
    }
  };

  const handleLocalFilePick = async (cam, file) => {
    if (!file) return;
    setLocalVideoObjectUrl(cam._id, file);
    try {
      await api.put(`/cameras/${cam._id}`, { feedMode: 'local_video' });
      pushToast({
        type: 'success',
        title: 'Local Video Attached',
        message: `${file.name} piped through ${cam.cameraCode} thermal canvas.`,
      });
    } catch {
      pushToast({
        type: 'info',
        title: 'Local Preview Ready',
        message: `Attached ${file.name} locally to ${cam.cameraCode}.`,
      });
    }
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/auth/register', {
        name: teamForm.name,
        email: teamForm.email,
        password: teamForm.password,
        role: 'aid_team',
        teamCode: teamForm.teamCode,
        sector: teamForm.sector,
        phone: teamForm.phone,
        coordinates: [Number(teamForm.lng), Number(teamForm.lat)],
      });
      setTeams((prev) => [...prev, data.user]);
      setTeamForm(EMPTY_TEAM);
      setShowTeamModal(false);
      pushToast({ type: 'success', title: 'Aid Team Created', message: `${data.user.name} added to roster.` });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to register team member.');
    } finally {
      setSaving(false);
    }
  };

  const handleTeamAvailability = async (teamId, availability) => {
    try {
      const { data } = await api.patch(`/teams/${teamId}/availability`, { availability });
      setTeams((prev) => prev.map((t) => (t._id === teamId ? { ...t, ...data.team } : t)));
    } catch (err) {
      pushToast({ type: 'alert', title: 'Failed', message: err.response?.data?.message || 'Error' });
    }
  };

  return (
    <div className="mx-auto max-w-[1480px] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Fleet Manager</h1>
          <p className="mt-0.5 text-xs text-muted">
            Administer fixed cameras, patrolling drones, local .mp4/.webm video overrides, and Aid
            Team accounts.
          </p>
        </div>

        {tab === 'cameras' ? (
          <button
            type="button"
            onClick={openNewCamera}
            className="inline-flex items-center gap-2 rounded-lg bg-healthy px-3.5 py-2 text-xs font-semibold text-[#0B100E] hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Add Camera / Drone
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTeamForm(EMPTY_TEAM);
              setError('');
              setShowTeamModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-drone px-3.5 py-2 text-xs font-semibold text-[#0B100E] hover:bg-cyan-400"
          >
            <UserPlus className="h-4 w-4" />
            Add Aid Team Member
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-line pb-3">
        <button
          type="button"
          onClick={() => setTab('cameras')}
          className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
            tab === 'cameras'
              ? 'border-healthy/45 bg-healthy/15 text-healthy'
              : 'border-transparent bg-surface text-muted hover:text-ink'
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          Cameras &amp; Drones ({cameras.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('teams')}
          className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-medium ${
            tab === 'teams'
              ? 'border-drone/45 bg-drone/15 text-drone'
              : 'border-transparent bg-surface text-muted hover:text-ink'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Aid Team Roster ({teams.length})
        </button>
      </div>

      {/* Cameras Table */}
      {tab === 'cameras' ? (
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-panel">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-elevated/50 text-[10px] uppercase tracking-wider text-muted">
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Enclosure / Species</th>
                  <th className="px-4 py-2.5">Type &amp; Lighting</th>
                  <th className="px-4 py-2.5">Video Engine</th>
                  <th className="px-4 py-2.5">GPS Coordinates</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {cameras.map((cam) => {
                  const localEntry = getLocalVideoEntry(cam._id);
                  return (
                    <tr key={cam._id} className="hover:bg-elevated/30">
                      <td className="mono-nums whitespace-nowrap px-4 py-3 font-semibold text-drone">
                        {cam.cameraCode}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{cam.enclosureName}</p>
                        <p className="text-[11px] text-muted">
                          {cam.species} · {cam.animalCount} animals · {cam.zone}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded border border-line bg-elevated px-2 py-0.5 text-[10.5px] capitalize">
                            {cam.type === 'drone' ? (
                              <Radio className="h-3 w-3 text-drone" />
                            ) : (
                              <Camera className="h-3 w-3 text-healthy" />
                            )}
                            {cam.type}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10.5px] capitalize text-muted">
                            {cam.lightingMode === 'night' ? (
                              <Moon className="h-3 w-3 text-drone" />
                            ) : (
                              <Sun className="h-3 w-3 text-amberops" />
                            )}
                            {cam.lightingMode}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="mono-nums rounded border border-line bg-elevated px-2 py-0.5 text-[10px]">
                            {cam.feedMode === 'local_video' ? 'LOCAL VIDEO' : `SIM · ${cam.scenePreset}`}
                          </span>
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-drone/40 bg-drone/10 px-2 py-0.5 text-[10px] font-medium text-drone hover:bg-drone/20">
                            <Upload className="h-2.5 w-2.5" />
                            <span>Attach .mp4</span>
                            <input
                              type="file"
                              accept="video/mp4,video/webm"
                              className="hidden"
                              onChange={(e) => handleLocalFilePick(cam, e.target.files?.[0])}
                            />
                          </label>
                          {localEntry && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-healthy">
                              <Video className="h-3 w-3" /> {localEntry.fileName}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="mono-nums whitespace-nowrap px-4 py-3 text-[11px] text-muted">
                        {formatCoords(cam.location?.coordinates)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCamera(cam)}
                            className="rounded-lg border border-line bg-elevated px-2.5 py-1 text-[11px] font-medium text-ink hover:border-healthy/40"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCamera(cam)}
                            className="rounded-lg border border-line p-1.5 text-muted hover:border-aid/50 hover:text-aid"
                            title="Delete camera"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Aid Teams Table */
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-panel">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-elevated/50 text-[10px] uppercase tracking-wider text-muted">
                  <th className="px-4 py-2.5">Code</th>
                  <th className="px-4 py-2.5">Team Member</th>
                  <th className="px-4 py-2.5">Sector</th>
                  <th className="px-4 py-2.5">GPS Location</th>
                  <th className="px-4 py-2.5">Availability Override</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {teams.map((team) => {
                  const meta = AVAILABILITY_META[team.availability] || AVAILABILITY_META.offline;
                  return (
                    <tr key={team._id} className="hover:bg-elevated/30">
                      <td className="mono-nums whitespace-nowrap px-4 py-3 font-semibold text-drone">
                        {team.teamCode || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{team.name}</p>
                        <p className="mono-nums text-[10.5px] text-muted">{team.email}</p>
                      </td>
                      <td className="px-4 py-3 text-muted">{team.sector}</td>
                      <td className="mono-nums whitespace-nowrap px-4 py-3 text-[11px] text-muted">
                        {formatCoords(team.location?.coordinates)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                          <select
                            value={team.availability}
                            onChange={(e) => handleTeamAvailability(team._id, e.target.value)}
                            className="rounded-lg border border-line bg-elevated px-2.5 py-1 text-xs text-ink focus:outline-none"
                          >
                            <option value="available">Available</option>
                            <option value="busy">Busy</option>
                            <option value="offline">Offline</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Camera Add/Edit Modal */}
      {showCamModal && (
        <div className="fixed inset-0 z-[1150] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveCamera}
            className="w-full max-w-xl rounded-2xl border border-line bg-surface p-6 shadow-float"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-semibold text-ink">
                {editingCameraId ? 'Edit Camera / Drone' : 'Add Camera / Drone'}
              </h2>
              <button
                type="button"
                onClick={() => setShowCamModal(false)}
                className="rounded-lg p-1 text-muted hover:bg-elevated hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Input label="Camera Code" value={camForm.cameraCode} onChange={(v) => setCamForm({ ...camForm, cameraCode: v })} required placeholder="CAM-07" />
              <Input label="Display Name" value={camForm.name} onChange={(v) => setCamForm({ ...camForm, name: v })} required placeholder="Leopard Outcrop Cam" />
              <Input label="Enclosure Name" value={camForm.enclosureName} onChange={(v) => setCamForm({ ...camForm, enclosureName: v })} required placeholder="Leopard Outcrop" />
              <Input label="Zone" value={camForm.zone} onChange={(v) => setCamForm({ ...camForm, zone: v })} required placeholder="West Sector" />
              <Input label="Species" value={camForm.species} onChange={(v) => setCamForm({ ...camForm, species: v })} required placeholder="Indian Leopard" />
              <Input label="Animal Count" type="number" value={camForm.animalCount} onChange={(v) => setCamForm({ ...camForm, animalCount: v })} />

              <div>
                <label className="mono-nums mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Type</label>
                <select value={camForm.type} onChange={(e) => setCamForm({ ...camForm, type: e.target.value })} className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-xs text-ink">
                  <option value="fixed">Fixed Camera</option>
                  <option value="drone">Patrol Drone</option>
                </select>
              </div>
              <div>
                <label className="mono-nums mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Scene Preset</label>
                <select value={camForm.scenePreset} onChange={(e) => setCamForm({ ...camForm, scenePreset: e.target.value })} className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-xs capitalize text-ink">
                  {PRESETS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mono-nums mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Feed Mode</label>
                <select value={camForm.feedMode} onChange={(e) => setCamForm({ ...camForm, feedMode: e.target.value })} className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-xs text-ink">
                  <option value="procedural">Procedural Simulation</option>
                  <option value="local_video">Local Video (.mp4 / .webm)</option>
                </select>
              </div>
              <div>
                <label className="mono-nums mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">Default Lighting</label>
                <select value={camForm.lightingMode} onChange={(e) => setCamForm({ ...camForm, lightingMode: e.target.value })} className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-xs text-ink">
                  <option value="day">Day</option>
                  <option value="night">Night</option>
                </select>
              </div>

              {camForm.feedMode === 'local_video' && (
                <div className="sm:col-span-2">
                  <Input
                    label="Local Video Path (inside client/public/videos/)"
                    value={camForm.videoUrl}
                    onChange={(v) => setCamForm({ ...camForm, videoUrl: v })}
                    placeholder="/videos/tiger-ridge.mp4"
                  />
                </div>
              )}

              <Input label="Latitude" value={camForm.lat} onChange={(v) => setCamForm({ ...camForm, lat: v })} required />
              <Input label="Longitude" value={camForm.lng} onChange={(v) => setCamForm({ ...camForm, lng: v })} required />
            </div>

            {error && <p className="mt-3 text-xs text-aid">{error}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCamModal(false)} className="rounded-lg border border-line px-4 py-2 text-xs text-muted hover:text-ink">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-lg bg-healthy px-4 py-2 text-xs font-semibold text-[#0B100E] hover:bg-emerald-400">
                {saving ? 'Saving...' : 'Save Feed'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Aid Team Add Modal */}
      {showTeamModal && (
        <div className="fixed inset-0 z-[1150] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateTeam}
            className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-float"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-semibold text-ink">Register Aid Team Member</h2>
              <button
                type="button"
                onClick={() => setShowTeamModal(false)}
                className="rounded-lg p-1 text-muted hover:bg-elevated hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Input label="Team Name" value={teamForm.name} onChange={(v) => setTeamForm({ ...teamForm, name: v })} required placeholder="Aid Team Delta" />
              <Input label="Team Code" value={teamForm.teamCode} onChange={(v) => setTeamForm({ ...teamForm, teamCode: v })} required placeholder="DELTA" />
              <Input label="Email" type="email" value={teamForm.email} onChange={(v) => setTeamForm({ ...teamForm, email: v })} required placeholder="delta@wildwatch.local" />
              <Input label="Password" type="password" value={teamForm.password} onChange={(v) => setTeamForm({ ...teamForm, password: v })} required placeholder="Min 6 chars" />
              <Input label="Sector" value={teamForm.sector} onChange={(v) => setTeamForm({ ...teamForm, sector: v })} placeholder="West Sector Base" />
              <Input label="Phone" value={teamForm.phone} onChange={(v) => setTeamForm({ ...teamForm, phone: v })} placeholder="+91-98000-00104" />
              <Input label="Latitude" value={teamForm.lat} onChange={(v) => setTeamForm({ ...teamForm, lat: v })} required />
              <Input label="Longitude" value={teamForm.lng} onChange={(v) => setTeamForm({ ...teamForm, lng: v })} required />
            </div>

            {error && <p className="mt-3 text-xs text-aid">{error}</p>}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setShowTeamModal(false)} className="rounded-lg border border-line px-4 py-2 text-xs text-muted hover:text-ink">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="rounded-lg bg-drone px-4 py-2 text-xs font-semibold text-[#0B100E] hover:bg-cyan-400">
                {saving ? 'Registering...' : 'Create Team Account'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Input({ label, value, onChange, type = 'text', required = false, placeholder = '' }) {
  return (
    <div>
      <label className="mono-nums mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted">
        {label}
      </label>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-line bg-elevated px-3 py-2 text-xs text-ink placeholder:text-muted/70 focus:border-healthy/55 focus:outline-none"
      />
    </div>
  );
}
