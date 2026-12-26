import { useEffect, useState } from 'react';
import { api, getAdminToken, setAdminToken } from './api';

const REMEMBER_KEY = 'farm_admin_remember';

const TABS = [
  { key: 'overview', label: 'ទិដ្ឋភាពទូទៅ' },
  { key: 'farms', label: 'កសិដ្ឋាន' },
  { key: 'plots', label: 'ដីឡូត៍' },
  { key: 'crops', label: 'ដំណាំ' },
  { key: 'inputs', label: 'ធាតុចូល' },
  { key: 'activities', label: 'សកម្មភាព' },
  { key: 'logs', label: 'កំណត់ហេតុ Admin' },
];

const COLUMN_LABELS = {
  id: 'ល.រ',
  name: 'ឈ្មោះ',
  location: 'ទីតាំង',
  area_hectares: 'ផ្ទៃដី (ហិកតា)',
  farm_id: 'លេខកសិដ្ឋាន',
  farm_name: 'កសិដ្ឋាន',
  soil_type: 'ប្រភេទដី',
  variety: 'ពូជ',
  season: 'រដូវកាល',
  category: 'ប្រភេទ',
  unit: 'ឯកតា',
  unit_cost: 'តម្លៃឯកតា',
  stock_qty: 'ស្តុកនៅសល់',
  plot_id: 'លេខដីឡូត៍',
  plot_name: 'ដីឡូត៍',
  crop_id: 'លេខដំណាំ',
  crop_name: 'ដំណាំ',
  activity_type: 'ប្រភេទសកម្មភាព',
  activity_date: 'កាលបរិច្ឆេទ',
  notes: 'កំណត់ចំណាំ',
  created_at: 'កាលបរិច្ឆេទបង្កើត',
  timestamp: 'ពេលវេលា',
  actor_name: 'ឈ្មោះ Admin',
  actor: 'គណនី Admin',
  action: 'ប្រតិបត្តិការ',
  resource: 'ផ្នែក',
  ip: 'IP',
};

const ACTIVITY_TYPES = [
  { value: 'fertilizing', label: 'ដាក់ជី' },
  { value: 'planting', label: 'ដាំដុះ' },
  { value: 'watering', label: 'ស្រោចទឹក' },
  { value: 'weeding', label: 'ដកស្មៅ' },
  { value: 'harvest', label: 'ប្រមូលផល' },
];

function loadRememberedCredentials() {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    if (!raw) return { identifier: '', password: '', remember: true };
    const parsed = JSON.parse(raw);
    return {
      identifier: parsed.identifier || '',
      password: parsed.password || '',
      remember: true,
    };
  } catch {
    return { identifier: '', password: '', remember: true };
  }
}

function toDateInputValue(val) {
  if (!val) return new Date().toISOString().slice(0, 10);
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function formatCellValue(col, val) {
  if (val === null || val === undefined || val === '') return '-';
  if (col === 'activity_type') {
    const label = ACTIVITY_TYPES.find((t) => t.value === val)?.label || String(val);
    return <span className="badge">{label}</span>;
  }
  if (col === 'activity_date' || col === 'created_at' || col === 'timestamp') {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return col === 'activity_date' ? d.toISOString().slice(0, 10) : d.toLocaleString('km-KH');
    }
  }
  return String(val);
}

export default function App() {
  const remembered = loadRememberedCredentials();
  const [activeTab, setActiveTab] = useState('overview');
  const [health, setHealth] = useState(null);
  const [adminUser, setAdminUser] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  const [loginForm, setLoginForm] = useState({
    identifier: remembered.identifier,
    password: remembered.password,
    remember: remembered.remember,
  });
  const [registerForm, setRegisterForm] = useState({
    full_name: '',
    contact: '',
    password: '',
  });
  const [loginError, setLoginError] = useState('');

  const [data, setData] = useState({
    farms: [],
    plots: [],
    crops: [],
    inputs: [],
    activities: [],
    logs: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [farmForm, setFarmForm] = useState({ name: '', location: '', area_hectares: '' });
  const [plotForm, setPlotForm] = useState({ farm_id: '', name: '', soil_type: '', area_hectares: '' });
  const [cropForm, setCropForm] = useState({ name: '', variety: '', season: '' });
  const [inputForm, setInputForm] = useState({
    name: '',
    category: 'fertilizer',
    unit: 'kg',
    unit_cost: '',
    stock_qty: '',
  });
  const [activityForm, setActivityForm] = useState({
    plot_id: '',
    crop_id: '',
    activity_type: 'fertilizing',
    activity_date: new Date().toISOString().slice(0, 10),
    notes: '',
    input_id: '',
    quantity_used: '',
  });

  const isAdmin = Boolean(adminUser);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [h, farms, plots, crops, inputs, activities] = await Promise.all([
        api.health(),
        api.getFarms(),
        api.getPlots(),
        api.getCrops(),
        api.getInputs(),
        api.getActivities(),
      ]);
      setHealth(h);

      let currentAdmin = '';
      if (getAdminToken()) {
        try {
          const me = await api.getMe();
          currentAdmin = me.username || 'admin';
        } catch {
          setAdminToken('');
        }
      }
      setAdminUser(currentAdmin);

      let logs = [];
      if (currentAdmin) {
        try {
          logs = await api.getAuditLogs();
        } catch {
          logs = [];
        }
      }

      setData({ farms, plots, crops, inputs, activities, logs });
      setPlotForm((prev) => ({ ...prev, farm_id: prev.farm_id || (farms[0]?.id ?? '') }));
      setActivityForm((prev) => ({
        ...prev,
        plot_id: prev.plot_id || (plots[0]?.id ?? ''),
        crop_id: prev.crop_id || (crops[0]?.id ?? ''),
        input_id: prev.input_id || (inputs[0]?.id ?? ''),
      }));
    } catch (err) {
      setError(err.message || 'មិនអាចទាញទិន្នន័យបានទេ');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openAuthModal(mode = 'login') {
    setAuthMode(mode);
    setLoginError('');
    setShowAuthModal(true);
  }

  async function handleAdminRegister(e) {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await api.registerAdmin(registerForm);
      const savedContact = registerForm.contact.trim();
      const savedPass = registerForm.password;
      localStorage.setItem(
        REMEMBER_KEY,
        JSON.stringify({ identifier: savedContact, password: savedPass })
      );
      setLoginForm({ identifier: savedContact, password: savedPass, remember: true });
      setRegisterForm({ full_name: '', contact: '', password: '' });
      setAuthMode('login');
      setNotice(res.message || 'បានចុះឈ្មោះចូលប្រើដោយជោគជ័យ។');
    } catch (err) {
      setLoginError(err.message || 'ចុះឈ្មោះបរាជ័យ');
    }
  }

  async function handleAdminLogin(e) {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await api.loginAdmin({
        identifier: loginForm.identifier,
        password: loginForm.password,
      });
      if (loginForm.remember) {
        localStorage.setItem(
          REMEMBER_KEY,
          JSON.stringify({
            identifier: loginForm.identifier.trim(),
            password: loginForm.password,
          })
        );
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
      setAdminToken(res.token);
      setAdminUser(res.full_name || res.username);
      setShowAuthModal(false);
      setNotice(`បានចូលប្រើគណនី Admin (${res.full_name || res.username}) ដោយជោគជ័យ។`);
      await loadAll();
    } catch (err) {
      setLoginError(err.message || 'ចូលប្រព័ន្ធបរាជ័យ');
    }
  }

  async function handleLogout() {
    await api.logoutAdmin();
    setAdminToken('');
    setAdminUser('');
    setEditingId(null);
    setData({ farms: [], plots: [], crops: [], inputs: [], activities: [], logs: [] });
    setNotice('បានចាកចេញពីគណនី Admin។');
  }

  function requireAdminOrOpenModal() {
    if (isAdmin) return true;
    openAuthModal('login');
    setError('សូមចូលប្រព័ន្ធជា Admin ជាមុនសិន ដើម្បីបន្ថែម កែប្រែ ឬលុបទិន្នន័យ។');
    return false;
  }

  function switchTab(tabKey) {
    if (tabKey === 'logs' && !isAdmin) {
      openAuthModal('login');
      return;
    }
    setActiveTab(tabKey);
    setEditingId(null);
    setError('');
  }

  function startEdit(row) {
    if (!requireAdminOrOpenModal()) return;
    setEditingId(row.id);
    setError('');
    setNotice('');
    if (activeTab === 'farms') {
      setFarmForm({ name: row.name ?? '', location: row.location ?? '', area_hectares: row.area_hectares ?? '' });
    } else if (activeTab === 'plots') {
      setPlotForm({ farm_id: row.farm_id ?? '', name: row.name ?? '', soil_type: row.soil_type ?? '', area_hectares: row.area_hectares ?? '' });
    } else if (activeTab === 'crops') {
      setCropForm({ name: row.name ?? '', variety: row.variety ?? '', season: row.season ?? '' });
    } else if (activeTab === 'inputs') {
      setInputForm({ name: row.name ?? '', category: row.category ?? 'fertilizer', unit: row.unit ?? 'kg', unit_cost: row.unit_cost ?? '', stock_qty: row.stock_qty ?? '' });
    } else if (activeTab === 'activities') {
      setActivityForm({
        plot_id: row.plot_id ?? '',
        crop_id: row.crop_id ?? '',
        activity_type: row.activity_type ?? 'fertilizing',
        activity_date: toDateInputValue(row.activity_date),
        notes: row.notes ?? '',
        input_id: data.inputs[0]?.id ?? '',
        quantity_used: '',
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSave(e, entity) {
    e.preventDefault();
    if (!requireAdminOrOpenModal()) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      if (entity === 'farms') {
        const payload = { name: farmForm.name.trim(), location: farmForm.location.trim(), area_hectares: Number(farmForm.area_hectares) };
        editingId !== null ? await api.updateFarm(editingId, payload) : await api.createFarm(payload);
        setFarmForm({ name: '', location: '', area_hectares: '' });
      } else if (entity === 'plots') {
        const payload = { farm_id: Number(plotForm.farm_id), name: plotForm.name.trim(), soil_type: plotForm.soil_type.trim(), area_hectares: Number(plotForm.area_hectares) };
        editingId !== null ? await api.updatePlot(editingId, payload) : await api.createPlot(payload);
        setPlotForm((p) => ({ ...p, name: '', soil_type: '', area_hectares: '' }));
      } else if (entity === 'crops') {
        const payload = { name: cropForm.name.trim(), variety: cropForm.variety.trim(), season: cropForm.season.trim() };
        editingId !== null ? await api.updateCrop(editingId, payload) : await api.createCrop(payload);
        setCropForm({ name: '', variety: '', season: '' });
      } else if (entity === 'inputs') {
        const payload = { name: inputForm.name.trim(), category: inputForm.category.trim(), unit: inputForm.unit.trim(), unit_cost: Number(inputForm.unit_cost), stock_qty: Number(inputForm.stock_qty) };
        editingId !== null ? await api.updateInput(editingId, payload) : await api.createInput(payload);
        setInputForm({ name: '', category: 'fertilizer', unit: 'kg', unit_cost: '', stock_qty: '' });
      } else if (entity === 'activities') {
        const inputsPayload =
          activityForm.input_id && Number(activityForm.quantity_used) > 0
            ? [{ input_id: Number(activityForm.input_id), quantity_used: Number(activityForm.quantity_used) }]
            : [];
        const payload = {
          plot_id: Number(activityForm.plot_id),
          crop_id: Number(activityForm.crop_id),
          activity_type: activityForm.activity_type,
          activity_date: activityForm.activity_date,
          notes: activityForm.notes,
          inputs: inputsPayload,
        };
        editingId !== null ? await api.updateActivity(editingId, payload) : await api.createActivity(payload);
        setActivityForm((p) => ({ ...p, notes: '', quantity_used: '' }));
      }
      setEditingId(null);
      setNotice('បានរក្សាទុកទិន្នន័យដោយជោគជ័យ។');
      await loadAll();
    } catch (err) {
      setError(err.message || 'មិនអាចរក្សាទុកបានទេ');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(row) {
    if (!requireAdminOrOpenModal()) return;
    if (!window.confirm(`តើអ្នកប្រាកដជាចង់លុបទិន្នន័យលេខ #${row.id} មែនទេ?`)) return;
    setError('');
    setNotice('');
    try {
      if (activeTab === 'farms') await api.deleteFarm(row.id);
      else if (activeTab === 'plots') await api.deletePlot(row.id);
      else if (activeTab === 'crops') await api.deleteCrop(row.id);
      else if (activeTab === 'inputs') await api.deleteInput(row.id);
      else if (activeTab === 'activities') await api.deleteActivity(row.id);
      if (editingId === row.id) setEditingId(null);
      setNotice('បានលុបទិន្នន័យដោយជោគជ័យ។');
      await loadAll();
    } catch (err) {
      setError(err.message || 'មិនអាចលុបបានទេ');
    }
  }

  const rows = data[activeTab] || [];
  const showCrudTable = ['farms', 'plots', 'crops', 'inputs', 'activities'].includes(activeTab);

  return (
    <div className="dash-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h2>ផ្ទាំងគ្រប់គ្រងកសិដ្ឋាន</h2>
          <p>ប្រព័ន្ធគ្រប់គ្រងទិន្នន័យកសិកម្ម</p>
        </div>

        <nav className="side-nav" aria-label="ម៉ឺនុយ Dashboard">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`side-btn ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => switchTab(tab.key)}
            >
              <span>{tab.label}</span>
              {tab.key !== 'overview' && (
                <span className="side-count">{data[tab.key]?.length ?? 0}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="admin-badge">
            ស្ថានភាព៖ {isAdmin ? `Admin (${adminUser})` : 'ភ្ញៀវ (អានតែប៉ុណ្ណោះ)'}
          </div>
          {isAdmin ? (
            <button type="button" className="btn-secondary" onClick={handleLogout}>
              ចាកចេញពី Admin
            </button>
          ) : (
            <>
              <button type="button" className="submit-btn" onClick={() => openAuthModal('login')}>
                ចូលជា Admin
              </button>
              <button type="button" className="btn-secondary" onClick={() => openAuthModal('register')}>
                ចុះឈ្មោះចូលប្រើ
              </button>
            </>
          )}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <h1 className="brand-title">
            {TABS.find((t) => t.key === activeTab)?.label || 'ប្រព័ន្ធគ្រប់គ្រងកសិដ្ឋាន'}
          </h1>
          <div className="topbar-actions">
            <button type="button" className="btn-secondary" onClick={loadAll}>
              ផ្ទុកឡើងវិញ
            </button>
          </div>
        </header>

        {error && !error.includes('Admin') && <div className="alert alert-error">{error}</div>}
        {notice && <div className="alert alert-success">{notice}</div>}

        <section className="stats-grid">
          <div className="stat-card"><div className="stat-label">កសិដ្ឋាន</div><div className="stat-value">{data.farms.length}</div></div>
          <div className="stat-card"><div className="stat-label">ដីឡូត៍</div><div className="stat-value">{data.plots.length}</div></div>
          <div className="stat-card"><div className="stat-label">ដំណាំ</div><div className="stat-value">{data.crops.length}</div></div>
          <div className="stat-card"><div className="stat-label">ធាតុចូល</div><div className="stat-value">{data.inputs.length}</div></div>
          <div className="stat-card"><div className="stat-label">សកម្មភាព</div><div className="stat-value">{data.activities.length}</div></div>
        </section>

        {activeTab === 'farms' && (
          <section className="panel">
            <div className="edit-banner">
              <h2 className="panel-title">{editingId !== null ? `កែប្រែកសិដ្ឋាន #${editingId}` : 'បន្ថែមកសិដ្ឋានថ្មី'}</h2>
              {editingId !== null && <button type="button" className="btn-secondary" onClick={() => setEditingId(null)}>បោះបង់</button>}
            </div>
            <form className="form-grid" onSubmit={(e) => handleSave(e, 'farms')}>
              <div className="field"><label>ឈ្មោះកសិដ្ឋាន</label><input type="text" value={farmForm.name} onChange={(e) => setFarmForm({ ...farmForm, name: e.target.value })} required /></div>
              <div className="field"><label>ទីតាំង</label><input type="text" value={farmForm.location} onChange={(e) => setFarmForm({ ...farmForm, location: e.target.value })} required /></div>
              <div className="field"><label>ផ្ទៃដី (ហិកតា)</label><input type="number" step="0.01" value={farmForm.area_hectares} onChange={(e) => setFarmForm({ ...farmForm, area_hectares: e.target.value })} required /></div>
              <div className="field"><button className="submit-btn" type="submit" disabled={submitting}>{editingId !== null ? 'រក្សាទុកការកែប្រែ' : 'បន្ថែមកសិដ្ឋាន'}</button></div>
            </form>
          </section>
        )}

        {activeTab === 'plots' && (
          <section className="panel">
            <div className="edit-banner">
              <h2 className="panel-title">{editingId !== null ? `កែប្រែដីឡូត៍ #${editingId}` : 'បន្ថែមដីឡូត៍ថ្មី'}</h2>
              {editingId !== null && <button type="button" className="btn-secondary" onClick={() => setEditingId(null)}>បោះបង់</button>}
            </div>
            <form className="form-grid" onSubmit={(e) => handleSave(e, 'plots')}>
              <div className="field"><label>កសិដ្ឋាន</label><select value={plotForm.farm_id} onChange={(e) => setPlotForm({ ...plotForm, farm_id: e.target.value })} required>{data.farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
              <div className="field"><label>ឈ្មោះដីឡូត៍</label><input type="text" value={plotForm.name} onChange={(e) => setPlotForm({ ...plotForm, name: e.target.value })} required /></div>
              <div className="field"><label>ប្រភេទដី</label><input type="text" value={plotForm.soil_type} onChange={(e) => setPlotForm({ ...plotForm, soil_type: e.target.value })} required /></div>
              <div className="field"><label>ផ្ទៃដី (ហិកតា)</label><input type="number" step="0.01" value={plotForm.area_hectares} onChange={(e) => setPlotForm({ ...plotForm, area_hectares: e.target.value })} required /></div>
              <div className="field"><button className="submit-btn" type="submit" disabled={submitting}>{editingId !== null ? 'រក្សាទុកការកែប្រែ' : 'បន្ថែមដីឡូត៍'}</button></div>
            </form>
          </section>
        )}

        {activeTab === 'crops' && (
          <section className="panel">
            <div className="edit-banner">
              <h2 className="panel-title">{editingId !== null ? `កែប្រែដំណាំ #${editingId}` : 'បន្ថែមដំណាំថ្មី'}</h2>
              {editingId !== null && <button type="button" className="btn-secondary" onClick={() => setEditingId(null)}>បោះបង់</button>}
            </div>
            <form className="form-grid" onSubmit={(e) => handleSave(e, 'crops')}>
              <div className="field"><label>ឈ្មោះដំណាំ</label><input type="text" value={cropForm.name} onChange={(e) => setCropForm({ ...cropForm, name: e.target.value })} required /></div>
              <div className="field"><label>ពូជ</label><input type="text" value={cropForm.variety} onChange={(e) => setCropForm({ ...cropForm, variety: e.target.value })} required /></div>
              <div className="field"><label>រដូវកាល</label><input type="text" value={cropForm.season} onChange={(e) => setCropForm({ ...cropForm, season: e.target.value })} required /></div>
              <div className="field"><button className="submit-btn" type="submit" disabled={submitting}>{editingId !== null ? 'រក្សាទុកការកែប្រែ' : 'បន្ថែមដំណាំ'}</button></div>
            </form>
          </section>
        )}

        {activeTab === 'inputs' && (
          <section className="panel">
            <div className="edit-banner">
              <h2 className="panel-title">{editingId !== null ? `កែប្រែធាតុចូល #${editingId}` : 'បន្ថែមធាតុចូលថ្មី'}</h2>
              {editingId !== null && <button type="button" className="btn-secondary" onClick={() => setEditingId(null)}>បោះបង់</button>}
            </div>
            <form className="form-grid" onSubmit={(e) => handleSave(e, 'inputs')}>
              <div className="field"><label>ឈ្មោះធាតុចូល</label><input type="text" value={inputForm.name} onChange={(e) => setInputForm({ ...inputForm, name: e.target.value })} required /></div>
              <div className="field"><label>ប្រភេទ</label><input type="text" value={inputForm.category} onChange={(e) => setInputForm({ ...inputForm, category: e.target.value })} required /></div>
              <div className="field"><label>ឯកតា</label><input type="text" value={inputForm.unit} onChange={(e) => setInputForm({ ...inputForm, unit: e.target.value })} required /></div>
              <div className="field"><label>តម្លៃឯកតា</label><input type="number" step="0.01" value={inputForm.unit_cost} onChange={(e) => setInputForm({ ...inputForm, unit_cost: e.target.value })} required /></div>
              <div className="field"><label>ស្តុកនៅសល់</label><input type="number" step="0.01" value={inputForm.stock_qty} onChange={(e) => setInputForm({ ...inputForm, stock_qty: e.target.value })} required /></div>
              <div className="field"><button className="submit-btn" type="submit" disabled={submitting}>{editingId !== null ? 'រក្សាទុកការកែប្រែ' : 'បន្ថែមធាតុចូល'}</button></div>
            </form>
          </section>
        )}

        {activeTab === 'activities' && (
          <section className="panel">
            <div className="edit-banner">
              <h2 className="panel-title">{editingId !== null ? `កែប្រែសកម្មភាព #${editingId}` : 'កត់ត្រាសកម្មភាព (រួមទាំងធាតុចូល)'}</h2>
              {editingId !== null && <button type="button" className="btn-secondary" onClick={() => setEditingId(null)}>បោះបង់</button>}
            </div>
            <form className="form-grid" onSubmit={(e) => handleSave(e, 'activities')}>
              <div className="field"><label>ដីឡូត៍</label><select value={activityForm.plot_id} onChange={(e) => setActivityForm({ ...activityForm, plot_id: e.target.value })} required>{data.plots.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
              <div className="field"><label>ដំណាំ</label><select value={activityForm.crop_id} onChange={(e) => setActivityForm({ ...activityForm, crop_id: e.target.value })} required>{data.crops.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div className="field"><label>ប្រភេទសកម្មភាព</label><select value={activityForm.activity_type} onChange={(e) => setActivityForm({ ...activityForm, activity_type: e.target.value })} required>{ACTIVITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
              <div className="field"><label>កាលបរិច្ឆេទ</label><input type="date" value={activityForm.activity_date} onChange={(e) => setActivityForm({ ...activityForm, activity_date: e.target.value })} required /></div>
              <div className="field"><label>ធាតុចូល</label><select value={activityForm.input_id} onChange={(e) => setActivityForm({ ...activityForm, input_id: e.target.value })}>{data.inputs.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</select></div>
              <div className="field"><label>បរិមាណប្រើប្រាស់</label><input type="number" step="0.01" value={activityForm.quantity_used} onChange={(e) => setActivityForm({ ...activityForm, quantity_used: e.target.value })} /></div>
              <div className="field field-span-2"><label>កំណត់ចំណាំ</label><input type="text" value={activityForm.notes} onChange={(e) => setActivityForm({ ...activityForm, notes: e.target.value })} /></div>
              <div className="field"><button className="submit-btn" type="submit" disabled={submitting}>{editingId !== null ? 'រក្សាទុកការកែប្រែ' : 'រក្សាទុកសកម្មភាព'}</button></div>
            </form>
          </section>
        )}

        {activeTab === 'overview' && (
          <section className="panel">
            <h2 className="panel-title">សកម្មភាពចុងក្រោយ</h2>
            {data.activities.length === 0 ? (
              <p className="empty-state">មិនទាន់មានសកម្មភាពទេ។</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ល.រ</th>
                      <th>ដីឡូត៍</th>
                      <th>ដំណាំ</th>
                      <th>ប្រភេទសកម្មភាព</th>
                      <th>កាលបរិច្ឆេទ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.activities.slice(0, 5).map((row) => (
                      <tr key={row.id}>
                        <td>{row.id}</td>
                        <td>{row.plot_name || row.plot_id}</td>
                        <td>{row.crop_name || row.crop_id}</td>
                        <td>{formatCellValue('activity_type', row.activity_type)}</td>
                        <td>{formatCellValue('activity_date', row.activity_date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {activeTab === 'logs' && (
          <section className="panel">
            <h2 className="panel-title">កំណត់ហេតុចូលប្រព័ន្ធ និងប្រតិបត្តិការ Admin</h2>
            {data.logs.length === 0 ? (
              <div className="empty-state">មិនទាន់មានកំណត់ហេតុទេ។</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {Object.keys(data.logs[0]).map((col) => (
                        <th key={col}>{COLUMN_LABELS[col] || col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.logs.map((row) => (
                      <tr key={row.id}>
                        {Object.keys(data.logs[0]).map((col) => (
                          <td key={col}>{formatCellValue(col, row[col])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {showCrudTable && (
          loading ? (
            <div className="empty-state">កំពុងផ្ទុកទិន្នន័យ...</div>
          ) : rows.length === 0 ? (
            <div className="empty-state">មិនមានទិន្នន័យក្នុងផ្នែកនេះទេ។</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {Object.keys(rows[0]).filter((col) => col !== "admin_id").filter((col) => col !== "admin_id").map((col) => (
                      <th key={col}>{COLUMN_LABELS[col] || col}</th>
                    ))}
                    <th style={{ whiteSpace: 'nowrap', width: 1 }}>សកម្មភាព</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      {Object.keys(rows[0]).filter((col) => col !== "admin_id").filter((col) => col !== "admin_id").map((col) => (
                        <td key={col}>{formatCellValue(col, row[col])}</td>
                      ))}
                      <td style={{ whiteSpace: 'nowrap', width: 1 }}>
                        <div className="actions-cell">
                          <button type="button" className="btn-edit" onClick={() => startEdit(row)}>កែប្រែ</button>
                          <button type="button" className="btn-delete" onClick={() => handleDelete(row)}>លុប</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {showAuthModal && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="គណនី Admin">
            <div className="modal-card">
              <div className="edit-banner">
                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={authMode === 'register' ? 'submit-btn' : 'btn-secondary'}
                    style={{ width: 'auto', padding: '0.48rem 0.9rem' }}
                    onClick={() => { setAuthMode('register'); setLoginError(''); }}
                  >
                    ១. ចុះឈ្មោះចូលប្រើ
                  </button>
                  <button
                    type="button"
                    className={authMode === 'login' ? 'submit-btn' : 'btn-secondary'}
                    style={{ width: 'auto', padding: '0.48rem 0.9rem' }}
                    onClick={() => { setAuthMode('login'); setLoginError(''); }}
                  >
                    ២. ចូលគណនី Admin
                  </button>
                </div>
                <button type="button" className="btn-secondary" onClick={() => setShowAuthModal(false)}>បិទ</button>
              </div>

              {loginError && <div className="alert alert-error">{loginError}</div>}

              {authMode === 'register' ? (
                <form onSubmit={handleAdminRegister} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div className="field">
                    <label htmlFor="reg_name">ឈ្មោះពេញ</label>
                    <input
                      id="reg_name"
                      type="text"
                      placeholder="ឧ. តា ណា"
                      value={registerForm.full_name}
                      onChange={(e) => setRegisterForm({ ...registerForm, full_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="reg_contact">លេខទូរស័ព្ទ ឬ Email</label>
                    <input
                      id="reg_contact"
                      type="text"
                      placeholder="012345678 ឬ admin@farm.kh"
                      value={registerForm.contact}
                      onChange={(e) => setRegisterForm({ ...registerForm, contact: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="reg_pass">ពាក្យសម្ងាត់ (យ៉ាងតិច ៦ តួអក្សរ)</label>
                    <input
                      id="reg_pass"
                      type="password"
                      minLength={6}
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      required
                    />
                  </div>
                  <button className="submit-btn" type="submit">បង្កើតគណនី Admin</button>
                </form>
              ) : (
                <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  <div className="field">
                    <label htmlFor="login_id">លេខទូរស័ព្ទ ឬ Email</label>
                    <input
                      id="login_id"
                      type="text"
                      placeholder="012345678 ឬ admin@farm.kh"
                      value={loginForm.identifier}
                      onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="login_pass">ពាក្យសម្ងាត់</label>
                    <input
                      id="login_pass"
                      type="password"
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      required
                    />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={loginForm.remember}
                      onChange={(e) => setLoginForm({ ...loginForm, remember: e.target.checked })}
                    />
                    <span>ចងចាំលេខទូរស័ព្ទ/Email និងពាក្យសម្ងាត់</span>
                  </label>
                  <button className="submit-btn" type="submit">ចូលប្រើគណនី</button>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
