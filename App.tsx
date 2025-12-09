import React, { useState, useEffect } from 'react';
import { UserRole, LeaveStatus, LeaveRequest, AppSettings, User, LeaveUnit } from './types';
import { Button, Card, Input, StatusBadge, ToastMessage, ToastContainer } from './components/ui';
import {
  Users,
  Calendar,
  Clock,
  Settings,
  Plus,
  FileText,
  LogOut,
  Sparkles,
  ChevronRight,
  XCircle,
  CheckCircle,
  AlertCircle,
  Phone,
  User as UserIcon,
  Bell,
  MessageSquare,
  Lock
} from 'lucide-react';

// --- Constants ---
const SYSTEM_BOSS_CODE = 'gainian491001';

const JOB_TITLES = ['总监', '烫染师', '发型师', '美容师', '洗护师', '其他'];

// --- Helper Functions ---
const formatDate = (dateStr: string, includeTime = false) => {
  const date = new Date(dateStr);
  const datePart = `${date.getMonth() + 1}月${date.getDate()}日`;
  if (!includeTime) return datePart;
  return `${datePart} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
};

const calculateDuration = (start: string, end: string, unit: LeaveUnit) => {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const diffMs = endDate.getTime() - startDate.getTime();

  if (unit === 'day') {
    const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24)) + (diffMs === 0 ? 1 : 0);
    return { val: Math.max(1, days), text: `${Math.max(1, days)} 天` };
  } else {
    const hours = diffMs / (1000 * 60 * 60);
    return { val: hours, text: `${hours.toFixed(1)} 小时` };
  }
};

const triggerWxNotification = (type: 'apply' | 'approve' | 'reject', userName: string, details: string) => {
  // SIMULATION: In a real environment, this would call wx.cloud.callFunction
  // console.log(`[Cloud Function] Sending ${type} notification for ${userName}: ${details}`);
  return new Promise(resolve => setTimeout(resolve, 500));
};

// --- Imports ---
import { api } from './services/api';

const App: React.FC = () => {
  // Global State
  const [companyCode, setCompanyCode] = useState(''); // Store current company code
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    minAdvanceDays: 1,
    cancelDeadlineHours: 2,
    maxDailyLeaves: 2,
    defaultMonthlyLeaveQuota: 4,
    companyInviteCode: ''
  });
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'home' | 'apply' | 'colleagues' | 'approve' | 'staff' | 'settings'>('home');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Auth Form State
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  // const [loginCode, setLoginCode] = useState(''); // Removed, using password

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regJobNumber, setRegJobNumber] = useState('');
  const [regJobTitle, setRegJobTitle] = useState('其他'); // Default to Other
  const [inviteCode, setInviteCode] = useState('');

  // Forgot Password State
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotCode, setForgotCode] = useState('');
  const [forgotPassword, setForgotPassword] = useState('');
  const [forgotStep, setForgotStep] = useState(1); // 1: Phone, 2: Code, 3: New Password

  // Leave Form State
  const [leaveType, setLeaveType] = useState<LeaveRequest['type']>('月假');
  const [leaveUnit, setLeaveUnit] = useState<LeaveUnit>('day');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  // Manage State
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());

  // Quota & Permission Management State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingQuota, setEditingQuota] = useState('');
  const [bulkQuota, setBulkQuota] = useState('');
  const [showBulkEdit, setShowBulkEdit] = useState(false);

  // --- Effects ---
  useEffect(() => {
    if (toasts.length > 0) {
      const timer = setTimeout(() => setToasts(prev => prev.slice(1)), 3000);
      return () => clearTimeout(timer);
    }
  }, [toasts]);

  // Data Fetching
  const fetchDashboardData = async (code: string) => {
    try {
      const data = await api.initjs(code);
      if (data) {
        setUsers(data.users || []);
        setRequests(data.requests || []);
        // Update settings if exists in data or defaults 
        // Note: Backend doesn't explicitly store 'settings' object in jsonDb yet, assuming default
      }
    } catch (err) {
      addToast('error', '加载数据失败');
    }
  };

  useEffect(() => {
    // Poll for updates if logged in (Simple sync)
    // Real app would use Sockets or SWR. Here we just fetch once on mount/login
    if (currentUser && companyCode) {
      fetchDashboardData(companyCode);
      const interval = setInterval(() => fetchDashboardData(companyCode), 5000);
      return () => clearInterval(interval);
    }
  }, [currentUser, companyCode]);

  const addToast = (type: ToastMessage['type'], message: string) => {
    setToasts(prev => [...prev, { id: Date.now().toString(), type, message }]);
  };

  // --- Auth Handlers ---
  const handleLogin = async () => {
    if (!loginPhone || !loginCode) {
      addToast('error', '请输入手机号和企业码');
      return;
    }

    try {
      const res = await api.login(loginPhone, loginCode);
      if (res.success) {
        setCompanyCode(loginCode);
        setCurrentUser(res.user);
        setActiveTab('home');
        addToast('success', `欢迎回来, ${res.user.name}`);
        // Trigger fetch
        fetchDashboardData(loginCode);
      }
    } catch (e: any) {
      addToast('error', e.message || '登录失败');
    }
  };

  const handleRegister = async () => {
    if (!regName || !regPhone || !inviteCode || !regJobNumber) {
      addToast('error', '请填写完整信息');
      return;
    }

    try {
      const res = await api.register({
        name: regName,
        phone: regPhone,
        jobNumber: regJobNumber,
        inviteCode: inviteCode,
        jobTitle: regJobTitle
      });

      if (res.success) {
        // If Boss, they get a new code. Show it.
        if (res.companyCode && res.companyCode !== inviteCode) {
          addToast('success', `BOSS账号创建成功! 您的企业码是: ${res.companyCode}`);
          setLoginCode(res.companyCode); // Auto-fill for login
        } else {
          addToast('success', '注册成功，请联系管理员激活');
          setLoginCode(inviteCode);
        }
        setAuthMode('login');
        setLoginPhone(regPhone);
      }
    } catch (e: any) {
      addToast('error', e.message || '注册失败');
    }
  };

  const handleActivateUser = async (userId: string) => {
    try {
      await api.updateUser(companyCode, userId, { isActive: true });
      addToast('success', '用户已激活');
      fetchDashboardData(companyCode);
    } catch (e) { addToast('error', '操作失败'); }
  };

  // --- Leave Handlers ---
  // --- Leave Handlers ---
  const handleApply = async () => {
    if (!startDate || !endDate || !reason) return;
    if (!currentUser) return;

    const { val, text } = calculateDuration(startDate, endDate, leaveUnit);

    const isFreeLeave = leaveType === '月假' && leaveUnit === 'hour' && val <= 3;
    const willDeduct = leaveType === '月假' && !isFreeLeave;

    if (willDeduct && currentUser.monthlyLeaveBalance < val) {
      addToast('error', `月假余额不足 (剩余 ${currentUser.monthlyLeaveBalance} ${leaveUnit === 'day' ? '天' : '小时'})`);
      return;
    }

    const newRequest = {
      userId: currentUser.id,
      userName: currentUser.name,
      userAvatar: currentUser.avatar,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      unit: leaveUnit,
      durationVal: val,
      durationDisplay: text,
      type: leaveType,
      reason,
      deductsQuota: willDeduct
    };

    try {
      await api.submitLeave(companyCode, newRequest);
      setActiveTab('home');
      setStartDate('');
      setEndDate('');
      setReason('');
      addToast('info', '申请已提交');
      fetchDashboardData(companyCode);
    } catch (e: any) { addToast('error', e.message || '提交失败'); }
  };

  const handleApprove = async (reqId: string) => {
    const req = requests.find(r => r.id === reqId);
    if (!req) return;

    try {
      let deduction = 0;
      if (req.deductsQuota) {
        deduction = req.unit === 'day' ? req.durationVal : (req.durationVal / 8);
      }
      await api.reviewLeave(companyCode, {
        reqId,
        status: LeaveStatus.APPROVED,
        userId: req.userId,
        deduction: deduction
      });
      addToast('success', '已同意申请');
      fetchDashboardData(companyCode);
    } catch (e) { addToast('error', '操作失败'); }
  };

  const handleReject = async (reqId: string) => {
    if (!rejectionReason.trim()) return;
    try {
      await api.reviewLeave(companyCode, {
        reqId,
        status: LeaveStatus.REJECTED,
        userId: '', // No deduction needed
        rejectionReason
      });
      setRejectingId(null);
      setRejectionReason('');
      addToast('success', '已拒绝申请');
      fetchDashboardData(companyCode);
    } catch (e) { addToast('error', '操作失败'); }
  };

  const handleUpdateQuota = async (userId: string) => {
    const val = parseFloat(editingQuota);
    if (isNaN(val)) return;
    try {
      await api.updateUser(companyCode, userId, { monthlyLeaveBalance: val });
      setEditingUserId(null);
      setEditingQuota('');
      addToast('success', '额度已更新');
      fetchDashboardData(companyCode);
    } catch (e) { addToast('error', '更新失败'); }
  };

  const handleTogglePermission = async (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (!user) return;
    try {
      await api.updateUser(companyCode, userId, { canApprove: !user.canApprove });
      fetchDashboardData(companyCode);
    } catch (e) { addToast('error', '操作失败'); }
  };

  const handleBulkUpdate = async () => {
    const val = parseFloat(bulkQuota);
    if (isNaN(val)) return;
    try {
      await api.bulkUpdateQuota(companyCode, val);
      setShowBulkEdit(false);
      setBulkQuota('');
      addToast('success', '全员额度已更新');
      fetchDashboardData(companyCode);
    } catch (e) { addToast('error', '更新失败'); }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('确定要删除该员工吗？此操作不可逆。')) return;
    try {
      await api.deleteUser(companyCode, userId);
      addToast('success', '员工已删除');
      fetchDashboardData(companyCode);
    } catch (e) { addToast('error', '删除失败'); }
  };

  // --- Views Components ---

  const LoginView = () => (
    <div className="h-full flex flex-col items-center justify-center px-6 bg-slate-50 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-64 h-64 bg-brand-200 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2"></div>
      <div className="w-full max-w-sm relative z-10">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-serif font-bold text-slate-800 mb-2">Concept Beauty</h1>
          <p className="text-slate-500">专业美业人事管理系统</p>
        </div>

        <Card className="mb-6">
          <div className="flex gap-4 mb-6 border-b border-slate-100 pb-2">
            <button
              onClick={() => setAuthMode('login')}
              className={`flex-1 pb-2 text-sm font-semibold transition-colors ${authMode === 'login' ? 'text-brand-600 border-b-2 border-brand-600' : 'text-slate-400'}`}
            >
              登录
            </button>
            <button
              onClick={() => setAuthMode('register')}
              className={`flex-1 pb-2 text-sm font-semibold transition-colors ${authMode === 'register' ? 'text-brand-600 border-b-2 border-brand-600' : 'text-slate-400'}`}
            >
              注册
            </button>
          </div>

          {authMode === 'login' ? (
            <div className="space-y-4">
              <Input
                label="手机号"
                placeholder="请输入手机号"
                icon={<Phone className="w-4 h-4" />}
                value={loginPhone}
                onChange={e => setLoginPhone(e.target.value)}
              />
              <Input
                label="密码"
                placeholder="请输入密码"
                type="password"
                icon={<Lock className="w-4 h-4" />}
                value={loginPassword}
                onChange={e => setLoginPassword(e.target.value)}
              />
              <Button onClick={handleLogin}>进入系统</Button>
              <div className="text-right">
                <button onClick={() => setShowForgotPassword(true)} className="text-xs text-brand-600 hover:text-brand-700">
                  忘记密码/找回密码?
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Input
                label="姓名"
                placeholder="请输入真实姓名"
                icon={<UserIcon className="w-4 h-4" />}
                value={regName}
                onChange={e => setRegName(e.target.value)}
              />
              <Input
                label="手机号"
                placeholder="请输入手机号"
                icon={<Phone className="w-4 h-4" />}
                value={regPhone}
                onChange={e => setRegPhone(e.target.value)}
              />
              <Input
                label="密码"
                placeholder="设置登录密码"
                type="password"
                icon={<Lock className="w-4 h-4" />}
                value={regPassword}
                onChange={e => setRegPassword(e.target.value)}
              />
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 ml-1">职务</label>
                <div className="flex bg-white/50 border border-slate-200 rounded-xl overflow-hidden p-1 gap-1">
                  {JOB_TITLES.slice(0, 3).map(title => (
                    <button
                      key={title}
                      onClick={() => setRegJobTitle(title)}
                      className={`flex-1 py-1.5 text-xs rounded-lg transition-colors ${regJobTitle === title ? 'bg-brand-500 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                    >{title}</button>
                  ))}
                </div>
                <div className="flex bg-white/50 border border-slate-200 rounded-xl overflow-hidden p-1 gap-1">
                  {JOB_TITLES.slice(3).map(title => (
                    <button
                      key={title}
                      onClick={() => setRegJobTitle(title)}
                      className={`flex-1 py-1.5 text-xs rounded-lg transition-colors ${regJobTitle === title ? 'bg-brand-500 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                    >{title}</button>
                  ))}
                </div>
              </div>
              <Input
                label="工号"
                placeholder="请输入工号"
                icon={<FileText className="w-4 h-4" />}
                value={regJobNumber}
                onChange={e => setRegJobNumber(e.target.value)}
              />
              <Input
                label="邀请码"
                placeholder="请输入老板给的邀请码"
                icon={<Settings className="w-4 h-4" />}
                value={inviteCode}
                onChange={e => setInviteCode(e.target.value)}
              />
              <Button onClick={handleRegister}>立即注册</Button>
            </div>
          )}
        </Card>

        {/* Forgot Password Overlay */}
        {showForgotPassword && (
          <div className="absolute inset-0 bg-white/95 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-6 animate-fade-in">
            <div className="w-full max-w-xs bg-white p-6 rounded-2xl shadow-xl border border-slate-100">
              <h3 className="text-xl font-bold text-slate-800 mb-4 text-center">找回密码</h3>

              {forgotStep === 1 && (
                <div className="space-y-4">
                  <Input label="手机号" placeholder="请输入手机号" value={forgotPhone} onChange={e => setForgotPhone(e.target.value)} icon={<Phone className="w-4 h-4" />} />
                  <Button onClick={() => {
                    if (!forgotPhone) return addToast('error', '请输入手机号');
                    setForgotStep(2);
                    setTimeout(handleVerifyCode, 500); // Simulate API call
                  }}>获取验证码</Button>
                </div>
              )}

              {forgotStep === 2 && (
                <div className="space-y-4">
                  <div className="text-center text-sm text-slate-500 mb-2">已发送验证码至 {forgotPhone}</div>
                  <Input label="验证码" placeholder="请输入验证码" value={forgotCode} onChange={e => setForgotCode(e.target.value)} icon={<MessageSquare className="w-4 h-4" />} />
                  <Button onClick={() => {
                    if (forgotCode !== '123456') return addToast('error', '验证码错误');
                    setForgotStep(3);
                  }}>验证</Button>
                </div>
              )}

              {forgotStep === 3 && (
                <div className="space-y-4">
                  <Input label="新密码" placeholder="设置新密码" type="password" value={forgotPassword} onChange={e => setForgotPassword(e.target.value)} icon={<Lock className="w-4 h-4" />} />
                  <Button onClick={handleResetPassword}>重置并登录</Button>
                </div>
              )}

              <button onClick={() => { setShowForgotPassword(false); setForgotStep(1); }} className="w-full mt-4 text-sm text-slate-400">取消</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );


  const WeeklyCalendar = () => {
    // Generate next 7 days
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      days.push(d);
    }

    const getLeavesForDate = (date: Date) => {
      const startOfDay = new Date(date); startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date); endOfDay.setHours(23, 59, 59, 999);

      return requests.filter(req => {
        const rStart = new Date(req.startDate);
        const rEnd = new Date(req.endDate);
        const active = (req.status === LeaveStatus.APPROVED || req.status === LeaveStatus.PENDING);
        return active && rStart <= endOfDay && rEnd >= startOfDay;
      });
    };

    const selectedLeaves = getLeavesForDate(selectedDate);

    return (
      <div className="mb-6">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-lg text-slate-800">一周排班概览</h3>
        </div>

        {/* Date Strip */}
        <div className="flex overflow-x-auto gap-3 pb-2 no-scrollbar mb-4 snap-x">
          {days.map((d, i) => {
            const isSelected = d.toDateString() === selectedDate.toDateString();
            const dayLeaves = getLeavesForDate(d);
            const hasLeaves = dayLeaves.length > 0;
            const isToday = d.toDateString() === today.toDateString();

            return (
              <button
                key={i}
                onClick={() => setSelectedDate(d)}
                className={`snap-start min-w-[60px] flex flex-col items-center p-3 rounded-2xl border transition-all ${isSelected
                  ? 'bg-brand-600 text-white border-brand-600 shadow-lg scale-105'
                  : 'bg-white border-slate-100 text-slate-600'
                  }`}
              >
                <span className="text-[10px] uppercase font-bold opacity-80">
                  {['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]}
                </span>
                <span className={`text-lg font-bold my-1 ${isToday && !isSelected ? 'text-brand-600' : ''}`}>
                  {d.getDate()}
                </span>
                <div className="h-1.5 w-1.5 rounded-full mt-1" style={{ backgroundColor: hasLeaves ? (isSelected ? 'white' : '#cbd5e1') : 'transparent' }} />
              </button>
            );
          })}
        </div>

        {/* Selected Day Detail */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-50 min-h-[100px]">
          <div className="text-xs font-bold text-slate-400 uppercase mb-3">
            {selectedDate.getMonth() + 1}月{selectedDate.getDate()}日 • 休假人员
          </div>

          {selectedLeaves.length === 0 ? (
            <div className="text-center py-4 text-slate-400 text-sm flex flex-col items-center">
              <CheckCircle className="w-6 h-6 mb-2 opacity-20" />
              全员在岗
            </div>
          ) : (
            <div className="space-y-3">
              {selectedLeaves.map(req => (
                <div key={req.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <img src={req.userAvatar} className={`w-10 h-10 rounded-full border-2 border-white ${req.status === LeaveStatus.PENDING ? 'grayscale opacity-70' : ''}`} alt="" />
                      {req.status === LeaveStatus.PENDING && (
                        <div className="absolute -bottom-1 -right-1 bg-amber-400 text-[8px] px-1 rounded text-white font-bold">待审</div>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-slate-700">{req.userName}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {req.unit === 'hour' ? (
                          `${formatDate(req.startDate, true).split(' ')[1]} - ${formatDate(req.endDate, true).split(' ')[1]}`
                        ) : '全天'}
                      </div>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded font-medium ${req.status === LeaveStatus.APPROVED ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                    {req.type}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const ColleaguesView = () => (
    <div className="px-5 pb-32 pt-6">
      <h2 className="text-2xl font-serif font-bold text-slate-800 mb-6">我的同事</h2>
      <div className="space-y-3">
        {users.filter(u => u.isActive && u.id !== currentUser?.id).map((user, idx) => {
          // Check if on leave today
          const onLeave = requests.some(r =>
            r.userId === user.id &&
            r.status === LeaveStatus.APPROVED &&
            new Date(r.startDate) <= new Date() &&
            new Date(r.endDate) >= new Date()
          );

          return (
            <Card key={user.id} delay={`${idx * 0.05}s`} className="flex items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <img src={user.avatar} className="w-12 h-12 rounded-full bg-slate-100" alt={user.name} />
                <div>
                  <div className="font-bold text-slate-800 flex items-center gap-2">
                    {user.name}
                    <span className="text-[10px] bg-slate-100 text-slate-500 px-1 py-0.5 rounded">#{user.jobNumber}</span>
                  </div>
                  <div className="text-xs text-slate-400">{user.jobTitle || (user.role === UserRole.BOSS ? '店长/老板' : '员工')}</div>
                </div>
              </div>
              <div>
                {onLeave ? (
                  <span className="flex items-center gap-1 text-xs font-bold text-amber-500 bg-amber-50 px-2 py-1 rounded-full">
                    <Clock className="w-3 h-3" /> 休假中
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-xs font-bold text-emerald-500 bg-emerald-50 px-2 py-1 rounded-full">
                    <CheckCircle className="w-3 h-3" /> 在岗
                  </span>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );

  const HomeView = () => (
    <div className="px-5 pb-32 pt-28 relative z-10"> {/* Offset for Fixed Header + Safe Area */}
      {WeeklyCalendar()}

      {currentUser?.role === UserRole.EMPLOYEE && (
        <Card className="mb-6 bg-gradient-to-r from-violet-50 to-white border-l-4 border-l-brand-500">
          <div className="flex justify-between items-center">
            <div>
              <div className="text-brand-800/60 text-xs font-medium uppercase">本月剩余月假</div>
              <div className="text-2xl font-bold text-brand-900 mt-1">
                {currentUser.monthlyLeaveBalance} <span className="text-sm text-brand-400 font-normal">天</span>
              </div>
            </div>
            <Button size="sm" onClick={() => setActiveTab('apply')}>
              <Plus className="w-4 h-4" /> 申请
            </Button>
          </div>
        </Card>
      )}

      <div className="flex items-center justify-between mb-4 mt-6">
        <h3 className="font-bold text-lg text-slate-800">最近动态</h3>
      </div>

      {/* Recent requests list (Same as before but filtered for relevant display) */}
      <div className="space-y-4">
        {requests.slice(0, 5).map(req => (
          <div key={req.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-50 flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className={`w-2 h-10 rounded-full ${req.type === '月假' ? 'bg-purple-400' : 'bg-blue-400'
                }`}></div>
              <div>
                <div className="font-bold text-sm text-slate-700">{req.userName}</div>
                <div className="text-xs text-slate-400">{req.type} • {req.durationDisplay}</div>
              </div>
            </div>
            <StatusBadge status={req.status} />
          </div>
        ))}
      </div>
    </div>
  );

  const ManageStaffView = () => {
    const pendingUsers = users.filter(u => !u.isActive);

    return (
      <div className="px-5 pb-32 pt-6">
        <h2 className="text-2xl font-serif font-bold text-slate-800 mb-6">员工管理</h2>

        {/* User Activations */}
        {pendingUsers.length > 0 && (
          <div className="mb-8">
            <h3 className="text-sm font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
              <UserIcon className="w-4 h-4" /> 新用户注册待审
            </h3>
            <div className="space-y-3">
              {pendingUsers.map(u => (
                <Card key={u.id} className="flex justify-between items-center border-brand-100 bg-brand-50/30">
                  <div>
                    <div className="font-bold text-slate-800">{u.name}</div>
                    <div className="text-xs text-slate-500">{u.phone}</div>
                  </div>
                  <Button size="sm" className="w-auto" onClick={() => handleActivateUser(u.id)}>
                    激活账号
                  </Button>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Staff List */}
        <div className="mb-8">
          <div className="flex justify-between items-end mb-3">
            <h3 className="text-sm font-bold text-slate-500 uppercase flex items-center gap-2">
              <Users className="w-4 h-4" /> 员工列表 ({users.filter(u => u.isActive).length})
            </h3>
            <button
              onClick={() => setShowBulkEdit(!showBulkEdit)}
              className="text-xs text-brand-600 font-bold bg-brand-50 px-2 py-1 rounded-lg"
            >
              {showBulkEdit ? '取消批量' : '批量调整额度'}
            </button>
          </div>

          {showBulkEdit && (
            <div className="mb-4 bg-white p-3 rounded-xl border border-brand-100 shadow-sm animate-fade-in">
              <label className="text-xs font-bold text-slate-700 mb-2 block">一键设置所有员工月假额度</label>
              <div className="flex gap-2">
                <Input
                  label=""
                  placeholder="输入天数"
                  value={bulkQuota}
                  onChange={e => setBulkQuota(e.target.value)}
                  type="number"
                />
                <Button className="w-24" onClick={handleBulkUpdate}>应用</Button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {users.filter(u => u.isActive).map((u) => (
              <div key={u.id} className="bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <img src={u.avatar} className="w-8 h-8 rounded-full" alt="" />
                    <div>
                      <div className="font-bold text-sm text-slate-700 flex items-center gap-1">
                        {u.name}
                        <span className="text-[10px] bg-slate-100 text-slate-500 px-1 py-0.5 rounded">#{u.jobNumber}</span>
                        {u.role === UserRole.BOSS && <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-700">老板</span>}
                        {u.canApprove && u.role !== UserRole.BOSS && <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-100 text-blue-700">可审批</span>}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">{u.jobTitle} • 余额: <span className="text-brand-600 font-bold">{u.monthlyLeaveBalance}天</span></div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col items-end gap-2">
                    {editingUserId === u.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          className="w-12 text-sm border rounded px-1 py-1"
                          type="number"
                          value={editingQuota}
                          onChange={e => setEditingQuota(e.target.value)}
                          autoFocus
                        />
                        <button onClick={() => handleUpdateQuota(u.id)} className="text-xs bg-brand-600 text-white px-2 py-1 rounded">确认</button>
                        <button onClick={() => setEditingUserId(null)} className="text-xs text-slate-400 px-1">取消</button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditingUserId(u.id); setEditingQuota(u.monthlyLeaveBalance.toString()); }}
                        className="text-xs font-medium text-slate-500 hover:text-brand-600 px-2 py-1 bg-slate-50 rounded"
                      >
                        调整额度
                      </button>
                    )}

                    {/* Delete Button (Only Boss) */}
                    {currentUser?.role === UserRole.BOSS && u.id !== currentUser.id && (
                      <button
                        onClick={() => handleDeleteUser(u.id)}
                        className="text-xs text-red-300 hover:text-red-500 flex items-center gap-1"
                      >
                        删除
                      </button>
                    )}
                  </div>
                </div>

                {/* Permission Toggle (Only for employees) */}
                {u.role !== UserRole.BOSS && (
                  <div className="mt-2 pt-2 border-t border-slate-50 flex justify-between items-center">
                    <span className="text-xs text-slate-500">审批权限</span>
                    <button
                      onClick={() => handleTogglePermission(u.id)}
                      className={`text-xs px-2 py-1 rounded-full transition-colors ${u.canApprove ? 'bg-emerald-100 text-emerald-600 font-bold' : 'bg-slate-100 text-slate-400'}`}
                    >
                      {u.canApprove ? '已授权' : '未授权'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const ManageApprovalView = () => {
    const pendingRequests = requests.filter(r => r.status === LeaveStatus.PENDING);

    return (
      <div className="px-5 pb-32 pt-6">
        <h2 className="text-2xl font-serif font-bold text-slate-800 mb-6">审批中心</h2>
        <h3 className="text-sm font-bold text-slate-500 uppercase mb-3 flex items-center gap-2">
          <FileText className="w-4 h-4" /> 待审批请假
        </h3>

        <div className="space-y-4">
          {pendingRequests.length === 0 ? (
            <div className="text-center py-10 text-slate-400 bg-white rounded-2xl border border-slate-50">
              <CheckCircle className="w-10 h-10 mx-auto mb-2 text-emerald-400 opacity-50" />
              <p>暂无待办事项</p>
            </div>
          ) : (
            pendingRequests.map((req, idx) => (
              <Card key={req.id} delay={`${idx * 0.05}s`} className="border-l-4 border-l-amber-400">
                <div className="flex items-center gap-3 mb-4">
                  <img src={req.userAvatar} className="w-10 h-10 rounded-full" alt={req.userName} />
                  <div>
                    <div className="font-bold text-slate-800">{req.userName}</div>
                    <div className="text-xs text-slate-500">申请 {req.type} • {req.durationDisplay}</div>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-700 mb-4 flex items-start gap-2">
                  <span className="text-slate-400 text-xs whitespace-nowrap mt-0.5">事由:</span>
                  {req.reason}
                </div>

                {!req.deductsQuota && (
                  <div className="mb-3 flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                    <Sparkles className="w-3 h-3" />
                    <span>3小时以内小时假，不扣除月假余额</span>
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs text-slate-400 mb-4">
                  <Clock className="w-3 h-3" />
                  <span>{formatDate(req.startDate, true)} - {formatDate(req.endDate, true)}</span>
                </div>

                {rejectingId === req.id ? (
                  <div className="bg-red-50 p-3 rounded-xl border border-red-100 animate-fade-in">
                    <label className="text-xs font-bold text-red-500 mb-1 block">拒绝原因 (必填)</label>
                    <textarea
                      className="w-full bg-white border border-red-200 rounded-lg p-2 text-sm text-slate-700 mb-2 focus:outline-none focus:ring-1 focus:ring-red-300"
                      placeholder="请输入驳回理由..."
                      rows={2}
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" variant="danger" onClick={() => handleReject(req.id)}>确认拒绝</Button>
                      <Button size="sm" variant="ghost" onClick={() => { setRejectingId(null); setRejectionReason(''); }}>取消</Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Button variant="secondary" onClick={() => setRejectingId(req.id)}>
                      拒绝
                    </Button>
                    <Button onClick={() => handleApprove(req.id)}>
                      同意
                    </Button>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      </div>
    );
  };

  // Main Render
  if (!currentUser) return (
    <div className="h-[100dvh] w-full overflow-hidden bg-slate-50">
      <ToastContainer toasts={toasts} removeToast={() => { }} />
      {LoginView()}
    </div>
  );

  return (
    // Outer container fixes height to 100dvh (dynamic viewport height) for mobile browsers
    // Max-w-md keeps it looking like an app on desktop, w-full fills screen on mobile
    <div className="h-[100dvh] w-full max-w-md mx-auto shadow-2xl overflow-hidden relative flex flex-col bg-slate-50">
      <ToastContainer toasts={toasts} removeToast={() => { }} />

      {/* Dynamic Header for Home */}
      {activeTab === 'home' && (
        <div
          className="absolute top-0 left-0 w-full z-0 h-48 bg-gradient-to-b from-brand-600 to-brand-500 rounded-b-[40px] shadow-lg"
          // Add padding top for Safe Area (notch)
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
          <div className="p-6 text-white flex justify-between items-center mt-2">
            <div>
              <h1 className="text-xl font-serif font-bold">Concept Beauty</h1>
              <p className="text-brand-200 text-xs">欢迎, {currentUser.name}</p>
            </div>
            <div onClick={() => { setCurrentUser(null); setAuthMode('login'); }} className="bg-white/20 p-2 rounded-full cursor-pointer hover:bg-white/30 backdrop-blur-sm">
              <LogOut className="w-5 h-5 text-white" />
            </div>
          </div>
        </div>
      )}

      <main
        className="flex-1 overflow-y-auto no-scrollbar relative z-10"
        // If not home, we still need padding for status bar/notch
        style={{ paddingTop: activeTab !== 'home' ? 'env(safe-area-inset-top)' : '0' }}
      >
        {activeTab === 'home' && HomeView()}
        {activeTab === 'colleagues' && ColleaguesView()}

        {activeTab === 'apply' && (
          <div className="px-5 pb-32 pt-6">
            <h2 className="text-2xl font-serif font-bold text-slate-800 mb-6">新建请假申请</h2>
            <Card className="mb-6">
              <div className="space-y-5">
                {/* Unit Toggle */}
                <div className="flex p-1 bg-slate-100 rounded-xl">
                  <button
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${leaveUnit === 'day' ? 'bg-white shadow-sm text-brand-600' : 'text-slate-500'}`}
                    onClick={() => setLeaveUnit('day')}
                  >
                    按天请假
                  </button>
                  <button
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${leaveUnit === 'hour' ? 'bg-white shadow-sm text-brand-600' : 'text-slate-500'}`}
                    onClick={() => setLeaveUnit('hour')}
                  >
                    按小时请假
                  </button>
                </div>

                <div>
                  <label className="block text-slate-500 text-xs font-semibold mb-2 ml-1 uppercase">请假类型</label>
                  <div className="grid grid-cols-4 gap-2">
                    {['月假', '事假', '病假', '调休'].map(type => (
                      <button
                        key={type}
                        onClick={() => setLeaveType(type as any)}
                        className={`py-2 px-1 rounded-lg text-sm font-medium border transition-all ${leaveType === type
                          ? 'bg-brand-50 border-brand-200 text-brand-600'
                          : 'bg-white border-slate-100 text-slate-600 hover:border-brand-100'
                          }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>

                  {leaveType === '月假' && (
                    <div className="mt-3 p-2 bg-brand-50/50 rounded-lg text-xs text-brand-600 border border-brand-100 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <div>
                        <p>当前月假余额: <strong>{currentUser.monthlyLeaveBalance} 天</strong></p>
                        {leaveUnit === 'hour' && (
                          <p className="mt-1 text-brand-500/80">提示: 3小时内请假不扣除余额</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="开始时间"
                    type={leaveUnit === 'day' ? 'date' : 'datetime-local'}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                  <Input
                    label="结束时间"
                    type={leaveUnit === 'day' ? 'date' : 'datetime-local'}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-slate-500 text-xs font-semibold ml-1 uppercase">请假事由</label>
                  </div>
                  <textarea
                    className="w-full bg-slate-50 rounded-xl p-4 text-sm text-slate-800 focus:bg-white focus:ring-2 focus:ring-brand-100 outline-none transition-all resize-none border border-transparent focus:border-brand-200"
                    rows={4}
                    placeholder="请详细描述请假原因..."
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </div>

                <Button onClick={handleApply} disabled={!startDate || !endDate || !reason}>
                  提交申请
                </Button>
                <div className="text-center">
                  <button onClick={() => setActiveTab('home')} className="text-slate-400 text-sm hover:text-slate-600">
                    取消
                  </button>
                </div>
              </div>
            </Card>
          </div>
        )}

        {activeTab === 'staff' && ManageStaffView()}
        {activeTab === 'approve' && ManageApprovalView()}

        {activeTab === 'settings' && (
          <div className="px-5 pb-32 pt-6">
            <h2 className="text-2xl font-serif font-bold text-slate-800 mb-6">设置</h2>
            <Card>
              <div className="p-4 text-center">
                <img src={currentUser.avatar} className="w-20 h-20 rounded-full mx-auto mb-3" alt="" />
                <h3 className="font-bold text-lg">{currentUser.name}</h3>
                <p className="text-slate-400 text-sm mb-2">{currentUser.phone}</p>
                <div className="inline-block bg-slate-100 px-3 py-1 rounded-full text-xs text-slate-500 mb-4">
                  企业码: <span className="font-mono font-bold text-slate-700">{companyCode}</span>
                </div>

                <div className="mb-6 text-left border-t border-slate-100 pt-4">
                  <label className="text-xs font-bold text-slate-500 mb-2 block uppercase">个人信息</label>

                  <div className="mb-3">
                    <label className="text-xs text-slate-400 mb-1 block">职务 (可修改)</label>
                    <div className="flex gap-2">
                      <select
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-lg p-2 text-sm outline-none focus:border-brand-300"
                        value={currentUser.jobTitle || '其他'}
                        onChange={async (e) => {
                          const newTitle = e.target.value;
                          // Optimistic update
                          setCurrentUser({ ...currentUser, jobTitle: newTitle });
                          // API update
                          try {
                            await api.updateUser(companyCode, currentUser.id, { jobTitle: newTitle });
                            addToast('success', '职务已更新');
                          } catch (e) { addToast('error', '更新失败'); }
                        }}
                      >
                        {JOB_TITLES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                  </div>

                  {currentUser.role === UserRole.BOSS && (
                    <div className="bg-brand-50 p-3 rounded-xl border border-brand-100">
                      <label className="text-xs font-bold text-brand-800 mb-1 block">老板专属设置</label>
                      <p className="text-xs text-brand-600 mb-2">分享此邀请码给员工即可加入您的企业:</p>
                      <div className="bg-white p-2 rounded border border-brand-200 text-center font-mono text-lg font-bold select-all tracking-widest text-brand-700">
                        {companyCode}
                      </div>
                    </div>
                  )}
                </div>

                <Button variant="outline" onClick={() => {
                  setCurrentUser(null);
                  setCompanyCode('');
                  setAuthMode('login');
                  // Clear interval if any? (Effect handles it on currentUser change)
                }}>
                  退出登录
                </Button>
              </div>
            </Card>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav
        className="absolute bottom-0 w-full bg-white/90 backdrop-blur-md border-t border-slate-100 px-6 py-3 flex justify-between items-center z-50"
        style={{ paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' }}
      >
        <button
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'home' ? 'text-brand-600' : 'text-slate-400 hover:text-slate-600'}`}
        >
          <Calendar className="w-6 h-6" strokeWidth={activeTab === 'home' ? 2.5 : 2} />
          <span className="text-[10px] font-medium">首页</span>
        </button>

        {currentUser.role === UserRole.EMPLOYEE && (
          <button
            onClick={() => setActiveTab('colleagues')}
            className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'colleagues' ? 'text-brand-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <Users className="w-6 h-6" strokeWidth={activeTab === 'colleagues' ? 2.5 : 2} />
            <span className="text-[10px] font-medium">同事</span>
          </button>
        )}

        {/* Staff Tab for Boss */}
        {(currentUser.role === UserRole.BOSS || currentUser.canApprove) && (
          <button
            onClick={() => setActiveTab('staff')}
            className={`relative flex flex-col items-center gap-1 transition-colors ${activeTab === 'staff' ? 'text-brand-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <div className="relative">
              <Users className="w-6 h-6" strokeWidth={activeTab === 'staff' ? 2.5 : 2} />
              {users.filter(u => !u.isActive).length > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
              )}
            </div>
            <span className="text-[10px] font-medium">员工</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('apply')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'apply' ? 'text-brand-600' : 'text-slate-400 hover:text-slate-600'}`}
        >
          <div className={`w-12 h-12 rounded-full flex items-center justify-center -mt-6 shadow-lg transition-transform active:scale-95 ${activeTab === 'apply' ? 'bg-brand-600 text-white shadow-brand-200' : 'bg-white border border-slate-100 text-brand-600'}`}>
            <Plus className="w-6 h-6" />
          </div>
          <span className="text-[10px] font-medium">请假</span>
        </button>

        {/* Approval Tab for Boss */}
        {(currentUser.role === UserRole.BOSS || currentUser.canApprove) && (
          <button
            onClick={() => setActiveTab('approve')}
            className={`relative flex flex-col items-center gap-1 transition-colors ${activeTab === 'approve' ? 'text-brand-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <div className="relative">
              <FileText className="w-6 h-6" strokeWidth={activeTab === 'approve' ? 2.5 : 2} />
              {requests.filter(r => r.status === LeaveStatus.PENDING).length > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>
              )}
            </div>
            <span className="text-[10px] font-medium">审批</span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('settings')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'settings' ? 'text-brand-600' : 'text-slate-400 hover:text-slate-600'}`}
        >
          <Settings className="w-6 h-6" strokeWidth={activeTab === 'settings' ? 2.5 : 2} />
          <span className="text-[10px] font-medium">设置</span>
        </button>
      </nav>
    </div>
  );
};

export default App;