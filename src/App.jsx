import {
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Hammer,
  Home,
  LogOut,
  Megaphone,
  PackageSearch,
  PenLine,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
  Wrench
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const demo = {
  owner: { account: 'owner001', password: '123456' },
  staff: { account: 'staff001', password: '123456' }
};

const ownerInitialRepair = {
  order_type: '报修',
  category: '水电',
  description: '',
  address: '幸福小区 3 栋 1201'
};

const ownerInitialFeedback = {
  category: '公共设施',
  content: ''
};

const noticeInitial = {
  title: '',
  type: '普通通知',
  content: '',
  status: '已发布'
};

const lostInitial = {
  title: '',
  description: '',
  found_place: '',
  contact_phone: '13800000002',
  status: '待认领'
};

function loadStored(role) {
  try {
    return JSON.parse(localStorage.getItem(`pocket-property-${role}`)) ?? null;
  } catch {
    return null;
  }
}

function saveStored(role, auth) {
  if (auth) {
    localStorage.setItem(`pocket-property-${role}`, JSON.stringify(auth));
  } else {
    localStorage.removeItem(`pocket-property-${role}`);
  }
}

function formatDate(value) {
  if (!value) return '未记录';
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));
}

function StatusPill({ value }) {
  const tone =
    value?.includes('完成') || value?.includes('处理') || value === '已发布'
      ? 'good'
      : value?.includes('中')
        ? 'work'
        : value?.includes('撤回') || value?.includes('下架') || value?.includes('取消')
          ? 'muted'
          : 'wait';
  return <span className={`status ${tone}`}>{value}</span>;
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="stat">
      <Icon size={20} />
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

function TextInput({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...props} />
    </label>
  );
}

function SelectInput({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select {...props}>{children}</select>
    </label>
  );
}

function TextArea({ label, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea {...props} />
    </label>
  );
}

function LoginPanel({ role, setRole, onAuth }) {
  const [form, setForm] = useState(demo[role]);
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(register ? { account: '', password: '', phone: '', address: '' } : demo[role]);
    setError('');
  }, [role, register]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const path = register
        ? '/auth/owner/register'
        : role === 'owner'
          ? '/auth/owner/login'
          : '/auth/staff/login';
      const payload = register ? form : { account: form.account, password: form.password };
      const auth = await api(path, { method: 'POST', body: payload });
      saveStored(role, auth);
      onAuth(auth);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-layout">
      <section className="login-brand">
        <div className="brand-mark">
          <Building2 size={34} />
        </div>
        <p className="eyebrow">Pocket Property</p>
        <h1>掌上物业</h1>
        <p className="brand-copy">
          业主提交服务事项，物业在网页端受理、处理和发布通知，所有记录进入 PostgreSQL 并保留状态审计。
        </p>
        <div className="security-strip">
          <ShieldCheck size={18} />
          <span>JWT 鉴权 · bcrypt 密码哈希 · 事务更新 · 并发版本控制</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="segmented">
          <button className={role === 'owner' ? 'active' : ''} onClick={() => setRole('owner')} type="button">
            <Home size={16} />
            业主端
          </button>
          <button className={role === 'staff' ? 'active' : ''} onClick={() => setRole('staff')} type="button">
            <Wrench size={16} />
            物业端
          </button>
        </div>

        <form onSubmit={submit} className="form-stack">
          <h2>{register ? '业主注册' : role === 'owner' ? '业主登录' : '物业登录'}</h2>
          <TextInput
            label={role === 'staff' ? '用户名' : '账号'}
            value={form.account ?? ''}
            onChange={(e) => setForm({ ...form, account: e.target.value })}
            placeholder={role === 'staff' ? 'staff001' : 'owner001'}
          />
          <TextInput
            label="密码"
            type="password"
            value={form.password ?? ''}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="123456"
          />
          {register && (
            <>
              <TextInput
                label="手机号"
                value={form.phone ?? ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="13800000003"
              />
              <TextInput
                label="住址"
                value={form.address ?? ''}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="幸福小区 5 栋 801"
              />
            </>
          )}
          {error && <p className="error">{error}</p>}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? <RefreshCw className="spin" size={16} /> : <ShieldCheck size={16} />}
            {busy ? '处理中' : register ? '注册并进入' : '进入系统'}
          </button>
          {role === 'owner' && (
            <button className="text-button" type="button" onClick={() => setRegister(!register)}>
              {register ? '已有账号，返回登录' : '创建新的业主账号'}
            </button>
          )}
        </form>
      </section>
    </main>
  );
}

function AppShell({ role, auth, onLogout, children }) {
  return (
    <div className={`app-shell ${role}`}>
      <aside className="sidebar">
        <div className="side-logo">
          <Building2 size={24} />
          <div>
            <strong>掌上物业</strong>
            <span>{role === 'owner' ? '业主移动端' : '物业网页端'}</span>
          </div>
        </div>
        <div className="user-badge">
          <img src={auth.user.avatar_url || `https://api.dicebear.com/9.x/initials/svg?seed=${auth.user.id}`} alt="" />
          <div>
            <strong>{role === 'owner' ? auth.user.account : auth.user.username}</strong>
            <span>{role === 'owner' ? auth.user.address : auth.user.duty_type}</span>
          </div>
        </div>
        <button className="ghost" onClick={onLogout} type="button">
          <LogOut size={16} />
          退出登录
        </button>
      </aside>
      {children}
    </div>
  );
}

function OwnerDashboard({ auth }) {
  const [profile, setProfile] = useState(auth.user);
  const [repairs, setRepairs] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [notices, setNotices] = useState([]);
  const [lostFound, setLostFound] = useState([]);
  const [repairForm, setRepairForm] = useState(ownerInitialRepair);
  const [feedbackForm, setFeedbackForm] = useState(ownerInitialFeedback);
  const [message, setMessage] = useState('');
  const token = auth.token;

  const openRepairs = repairs.filter((item) => item.status !== '已完成' && item.status !== '已取消').length;
  const doneItems = [...repairs.filter((item) => item.status === '已完成'), ...feedbacks.filter((item) => item.status === '已处理')];

  async function refresh() {
    const [profileData, repairData, feedbackData, noticeData, lostData] = await Promise.all([
      api('/owner/profile', { token }),
      api('/owner/repairs', { token }),
      api('/owner/feedbacks', { token }),
      api('/notices', { token }),
      api('/lost-found', { token })
    ]);
    setProfile(profileData);
    setRepairs(repairData);
    setFeedbacks(feedbackData);
    setNotices(noticeData);
    setLostFound(lostData);
  }

  useEffect(() => {
    refresh().catch((err) => setMessage(err.message));
  }, []);

  async function submitRepair(event) {
    event.preventDefault();
    await api('/owner/repairs', { method: 'POST', token, body: repairForm });
    setRepairForm({ ...ownerInitialRepair, address: profile.address });
    setMessage('报修报失已提交');
    await refresh();
  }

  async function submitFeedback(event) {
    event.preventDefault();
    await api('/owner/feedbacks', { method: 'POST', token, body: feedbackForm });
    setFeedbackForm(ownerInitialFeedback);
    setMessage('问题反馈已提交');
    await refresh();
  }

  async function updateProfile(event) {
    event.preventDefault();
    const updated = await api('/owner/profile', { method: 'PUT', token, body: profile });
    setProfile(updated);
    setMessage('个人资料已更新');
  }

  async function evaluate(targetType, targetId, score) {
    await api('/owner/evaluations', {
      method: 'POST',
      token,
      body: {
        target_type: targetType,
        target_id: targetId,
        score,
        content: score >= 5 ? '处理及时，服务满意' : '已评价'
      }
    });
    setMessage('评价已提交');
    await refresh();
  }

  return (
    <main className="workspace owner-workspace">
      <header className="topbar">
        <div>
          <p className="eyebrow">Owner Service</p>
          <h1>业主服务台</h1>
        </div>
        <button className="icon-button" onClick={refresh} title="刷新" type="button">
          <RefreshCw size={18} />
        </button>
      </header>

      {message && <div className="toast">{message}</div>}

      <section className="stats-grid">
        <Stat icon={Hammer} label="进行中事项" value={openRepairs} />
        <Stat icon={Bell} label="小区通知" value={notices.length} />
        <Stat icon={PackageSearch} label="失物招领" value={lostFound.length} />
      </section>

      <section className="content-grid">
        <form className="panel form-stack" onSubmit={submitRepair}>
          <div className="section-title">
            <Hammer size={19} />
            <h2>报失报修</h2>
          </div>
          <SelectInput label="类型" value={repairForm.order_type} onChange={(e) => setRepairForm({ ...repairForm, order_type: e.target.value })}>
            <option>报修</option>
            <option>报失</option>
          </SelectInput>
          <SelectInput label="分类" value={repairForm.category} onChange={(e) => setRepairForm({ ...repairForm, category: e.target.value })}>
            <option>水电</option>
            <option>门禁</option>
            <option>电梯</option>
            <option>公共设施</option>
            <option>其他</option>
          </SelectInput>
          <TextArea
            label="问题描述"
            value={repairForm.description}
            onChange={(e) => setRepairForm({ ...repairForm, description: e.target.value })}
            placeholder="请描述位置、现象和方便上门时间"
          />
          <TextInput
            label="地址"
            value={repairForm.address}
            onChange={(e) => setRepairForm({ ...repairForm, address: e.target.value })}
          />
          <button className="primary" type="submit">
            <PenLine size={16} />
            提交事项
          </button>
        </form>

        <form className="panel form-stack" onSubmit={submitFeedback}>
          <div className="section-title">
            <ClipboardList size={19} />
            <h2>问题反馈</h2>
          </div>
          <SelectInput label="分类" value={feedbackForm.category} onChange={(e) => setFeedbackForm({ ...feedbackForm, category: e.target.value })}>
            <option>环境卫生</option>
            <option>安全秩序</option>
            <option>公共设施</option>
            <option>服务建议</option>
            <option>其他</option>
          </SelectInput>
          <TextArea
            label="反馈内容"
            value={feedbackForm.content}
            onChange={(e) => setFeedbackForm({ ...feedbackForm, content: e.target.value })}
            placeholder="请写清问题位置和影响范围"
          />
          <button className="secondary" type="submit">
            <Megaphone size={16} />
            提交反馈
          </button>
        </form>
      </section>

      <section className="split-grid">
        <DataList
          title="我的报修"
          icon={Hammer}
          items={repairs}
          empty="暂无报修报失记录"
          render={(item) => (
            <RecordItem key={`repair-${item.id}`} title={`${item.order_type} · ${item.category}`} subtitle={item.description} meta={item.address}>
              <StatusPill value={item.status} />
              <small>{formatDate(item.created_at)}</small>
              {item.status === '已完成' && !item.evaluated && (
                <button className="mini" onClick={() => evaluate('repair', item.id, 5)} type="button">
                  <Star size={14} />
                  评价
                </button>
              )}
            </RecordItem>
          )}
        />

        <DataList
          title="我的反馈"
          icon={ClipboardList}
          items={feedbacks}
          empty="暂无反馈记录"
          render={(item) => (
            <RecordItem key={`feedback-${item.id}`} title={item.category} subtitle={item.content} meta={item.handling_note || '等待物业处理'}>
              <StatusPill value={item.status} />
              <small>{formatDate(item.created_at)}</small>
              {item.status === '已处理' && !item.evaluated && (
                <button className="mini" onClick={() => evaluate('feedback', item.id, 5)} type="button">
                  <Star size={14} />
                  评价
                </button>
              )}
            </RecordItem>
          )}
        />
      </section>

      <section className="split-grid">
        <DataList
          title="小区通知"
          icon={Bell}
          items={notices}
          empty="暂无通知"
          render={(item) => (
            <RecordItem key={`notice-${item.id}`} title={item.title} subtitle={item.content} meta={item.type}>
              <StatusPill value={item.status} />
              <small>{formatDate(item.published_at)}</small>
            </RecordItem>
          )}
        />

        <DataList
          title="失物招领"
          icon={PackageSearch}
          items={lostFound}
          empty="暂无失物招领"
          render={(item) => (
            <RecordItem key={`lost-${item.id}`} title={item.title} subtitle={item.description} meta={item.found_place}>
              <StatusPill value={item.status} />
              <small>{item.contact_phone}</small>
            </RecordItem>
          )}
        />
      </section>

      <form className="panel profile-form" onSubmit={updateProfile}>
        <div className="section-title">
          <UserRound size={19} />
          <h2>个人信息维护</h2>
        </div>
        <TextInput label="手机号" value={profile.phone ?? ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
        <TextInput label="住址" value={profile.address ?? ''} onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
        <TextInput label="头像 URL" value={profile.avatar_url ?? ''} onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })} />
        <button className="secondary" type="submit">
          <CheckCircle2 size={16} />
          保存资料
        </button>
      </form>
    </main>
  );
}

function StaffDashboard({ auth }) {
  const [profile, setProfile] = useState(auth.user);
  const [repairs, setRepairs] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [notices, setNotices] = useState([]);
  const [lostFound, setLostFound] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [noticeForm, setNoticeForm] = useState(noticeInitial);
  const [lostForm, setLostForm] = useState(lostInitial);
  const [message, setMessage] = useState('');
  const token = auth.token;

  const waiting = useMemo(
    () => repairs.filter((item) => item.status === '待受理').length + feedbacks.filter((item) => item.status === '待处理').length,
    [repairs, feedbacks]
  );

  async function refresh() {
    const [profileData, repairData, feedbackData, noticeData, lostData, evaluationData] = await Promise.all([
      api('/staff/profile', { token }),
      api('/staff/repairs', { token }),
      api('/staff/feedbacks', { token }),
      api('/notices?all=true', { token }),
      api('/lost-found?all=true', { token }),
      api('/staff/evaluations', { token })
    ]);
    setProfile(profileData);
    setRepairs(repairData);
    setFeedbacks(feedbackData);
    setNotices(noticeData);
    setLostFound(lostData);
    setEvaluations(evaluationData);
  }

  useEffect(() => {
    refresh().catch((err) => setMessage(err.message));
  }, []);

  async function updateRepair(item, body) {
    await api(`/staff/repairs/${item.id}`, {
      method: 'PUT',
      token,
      body: { ...body, version: item.version }
    });
    setMessage('维修记录已更新');
    await refresh();
  }

  async function updateFeedback(item, body) {
    await api(`/staff/feedbacks/${item.id}`, {
      method: 'PUT',
      token,
      body: { ...body, version: item.version }
    });
    setMessage('反馈记录已更新');
    await refresh();
  }

  async function createNotice(event) {
    event.preventDefault();
    await api('/staff/notices', { method: 'POST', token, body: noticeForm });
    setNoticeForm(noticeInitial);
    setMessage('通知已发布');
    await refresh();
  }

  async function createLost(event) {
    event.preventDefault();
    await api('/staff/lost-found', { method: 'POST', token, body: lostForm });
    setLostForm(lostInitial);
    setMessage('失物招领已发布');
    await refresh();
  }

  async function updateProfile(event) {
    event.preventDefault();
    const updated = await api('/staff/profile', { method: 'PUT', token, body: profile });
    setProfile(updated);
    setMessage('物业资料已更新');
  }

  return (
    <main className="workspace staff-workspace">
      <header className="topbar">
        <div>
          <p className="eyebrow">Property Console</p>
          <h1>物业工作台</h1>
        </div>
        <button className="icon-button" onClick={refresh} title="刷新" type="button">
          <RefreshCw size={18} />
        </button>
      </header>

      {message && <div className="toast">{message}</div>}

      <section className="stats-grid">
        <Stat icon={ClipboardList} label="待处理事项" value={waiting} />
        <Stat icon={Star} label="评价记录" value={evaluations.length} />
        <Stat icon={Bell} label="通知总数" value={notices.length} />
        <Stat icon={PackageSearch} label="失物招领" value={lostFound.length} />
      </section>

      <section className="split-grid wide">
        <DataList
          title="维修记录"
          icon={Hammer}
          items={repairs}
          empty="暂无维修记录"
          render={(item) => (
            <StaffWorkItem
              key={`repair-${item.id}`}
              item={item}
              title={`${item.order_type} · ${item.category}`}
              subtitle={item.description}
              meta={`${item.owner_account} · ${item.owner_phone} · ${item.address}`}
              statuses={['待受理', '处理中', '已完成', '已取消']}
              onSave={(body) => updateRepair(item, body)}
            />
          )}
        />

        <DataList
          title="问题处理记录"
          icon={ClipboardList}
          items={feedbacks}
          empty="暂无反馈记录"
          render={(item) => (
            <StaffWorkItem
              key={`feedback-${item.id}`}
              item={item}
              title={item.category}
              subtitle={item.content}
              meta={`${item.owner_account} · ${item.owner_phone} · ${item.owner_address}`}
              statuses={['待处理', '处理中', '已处理', '已关闭']}
              onSave={(body) => updateFeedback(item, body)}
            />
          )}
        />
      </section>

      <section className="content-grid">
        <form className="panel form-stack" onSubmit={createNotice}>
          <div className="section-title">
            <Bell size={19} />
            <h2>通知广播</h2>
          </div>
          <TextInput label="标题" value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} />
          <SelectInput label="类型" value={noticeForm.type} onChange={(e) => setNoticeForm({ ...noticeForm, type: e.target.value })}>
            <option>停水停电</option>
            <option>设施维护</option>
            <option>活动公告</option>
            <option>安全提醒</option>
            <option>普通通知</option>
          </SelectInput>
          <TextArea label="正文" value={noticeForm.content} onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })} />
          <button className="primary" type="submit">
            <Megaphone size={16} />
            发布通知
          </button>
        </form>

        <form className="panel form-stack" onSubmit={createLost}>
          <div className="section-title">
            <PackageSearch size={19} />
            <h2>失物招领</h2>
          </div>
          <TextInput label="物品名称" value={lostForm.title} onChange={(e) => setLostForm({ ...lostForm, title: e.target.value })} />
          <TextArea label="物品描述" value={lostForm.description} onChange={(e) => setLostForm({ ...lostForm, description: e.target.value })} />
          <TextInput label="拾取地点" value={lostForm.found_place} onChange={(e) => setLostForm({ ...lostForm, found_place: e.target.value })} />
          <TextInput label="联系电话" value={lostForm.contact_phone} onChange={(e) => setLostForm({ ...lostForm, contact_phone: e.target.value })} />
          <button className="secondary" type="submit">
            <PackageSearch size={16} />
            发布失物
          </button>
        </form>
      </section>

      <section className="split-grid">
        <DataList
          title="已发布通知"
          icon={Bell}
          items={notices}
          empty="暂无通知"
          render={(item) => (
            <RecordItem key={`notice-${item.id}`} title={item.title} subtitle={item.content} meta={item.type}>
              <StatusPill value={item.status} />
              <button className="mini" onClick={() => api(`/staff/notices/${item.id}`, { method: 'DELETE', token }).then(refresh)} type="button">
                撤回
              </button>
            </RecordItem>
          )}
        />

        <DataList
          title="服务评价"
          icon={Star}
          items={evaluations}
          empty="暂无评价"
          render={(item) => (
            <RecordItem key={`evaluation-${item.id}`} title={`${item.score} 分 · ${item.target_type}`} subtitle={item.content || '无文字评价'} meta={item.owner_account}>
              <StatusPill value="已评价" />
              <small>{formatDate(item.created_at)}</small>
            </RecordItem>
          )}
        />
      </section>

      <form className="panel profile-form" onSubmit={updateProfile}>
        <div className="section-title">
          <UserRound size={19} />
          <h2>个人信息维护</h2>
        </div>
        <TextInput label="手机号" value={profile.phone ?? ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
        <TextInput label="负责业务" value={profile.duty_type ?? ''} onChange={(e) => setProfile({ ...profile, duty_type: e.target.value })} />
        <TextInput label="头像 URL" value={profile.avatar_url ?? ''} onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })} />
        <button className="secondary" type="submit">
          <CheckCircle2 size={16} />
          保存资料
        </button>
      </form>
    </main>
  );
}

function DataList({ title, icon: Icon, items, empty, render }) {
  return (
    <section className="panel">
      <div className="section-title">
        <Icon size={19} />
        <h2>{title}</h2>
      </div>
      <div className="list">
        {items.length === 0 ? <p className="empty">{empty}</p> : items.map(render)}
      </div>
    </section>
  );
}

function RecordItem({ title, subtitle, meta, children }) {
  return (
    <article className="record">
      <div className="record-main">
        <strong>{title}</strong>
        <p>{subtitle}</p>
        <span>{meta}</span>
      </div>
      <div className="record-side">{children}</div>
    </article>
  );
}

function StaffWorkItem({ item, title, subtitle, meta, statuses, onSave }) {
  const [status, setStatus] = useState(item.status);
  const [note, setNote] = useState(item.handling_note ?? '');

  useEffect(() => {
    setStatus(item.status);
    setNote(item.handling_note ?? '');
  }, [item.id, item.status, item.handling_note]);

  return (
    <article className="work-item">
      <div className="work-summary">
        <div>
          <strong>{title}</strong>
          <p>{subtitle}</p>
          <span>{meta}</span>
        </div>
        <div className="work-meta">
          <StatusPill value={item.status} />
          <small>v{item.version}</small>
        </div>
      </div>
      <div className="work-controls">
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          {statuses.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="处理说明" />
        <button className="mini" onClick={() => onSave({ status, handling_note: note })} type="button">
          保存
        </button>
      </div>
    </article>
  );
}

export default function App() {
  const [role, setRole] = useState('owner');
  const [auth, setAuth] = useState(() => loadStored('owner'));

  function switchRole(nextRole) {
    setRole(nextRole);
    setAuth(loadStored(nextRole));
  }

  function logout() {
    saveStored(role, null);
    setAuth(null);
  }

  if (!auth) {
    return <LoginPanel role={role} setRole={switchRole} onAuth={setAuth} />;
  }

  return (
    <AppShell role={role} auth={auth} onLogout={logout}>
      {role === 'owner' ? <OwnerDashboard auth={auth} /> : <StaffDashboard auth={auth} />}
    </AppShell>
  );
}

