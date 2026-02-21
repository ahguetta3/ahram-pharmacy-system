import React, { useState, useEffect } from 'react';
import { 
  PlusCircle, 
  XCircle, 
  Wallet, 
  Banknote, 
  History, 
  LayoutDashboard, 
  ArrowRightLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Types
interface Expense {
  id: number;
  category: string;
  amount: number;
  source: 'Cash' | 'Digital';
  digital_provider?: string;
  is_from_opening: number;
  description: string;
  timestamp: string;
}

interface Transfer {
  id: number;
  from_fund: string;
  to_fund: string;
  amount: number;
  timestamp: string;
}

interface Shift {
  id: number;
  type: 'Morning' | 'Evening';
  start_time: string;
  opening_cash: number;
  opening_bankily: number;
  opening_masrvi: number;
  opening_sedad: number;
  opening_bimbank: number;
  status: 'Open' | 'Closed';
}

const CATEGORIES = ['العامل', 'الغداء', 'الشركة', 'أخرى'];
const SOURCES = ['Cash', 'Digital'];
const DIGITAL_PROVIDERS = ['Bankily', 'Masrvi', 'Sedad', 'BimBank'];
const ALL_FUNDS = ['Cash', ...DIGITAL_PROVIDERS];

export default function App() {
  const [currentShift, setCurrentShift] = useState<Shift | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [view, setView] = useState<'home' | 'expense' | 'close' | 'dashboard' | 'money-details' | 'transfer' | 'history' | 'start-shift'>('home');
  const [loading, setLoading] = useState(true);
  const [expenseSource, setExpenseSource] = useState<'Cash' | 'Digital'>('Cash');
  const [monthlyReport, setMonthlyReport] = useState<any>(null);
  const [shiftHistory, setShiftHistory] = useState<any[]>([]);

  // Fetch initial data
  useEffect(() => {
    fetchCurrentShift();
  }, []);

  const fetchCurrentShift = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/current-shift');
      if (!res.ok) throw new Error('Failed to fetch shift');
      const contentType = res.headers.get("content-type");
      if (!contentType || contentType.indexOf("application/json") === -1) {
        throw new Error("Invalid response from server");
      }
      const data = await res.json();
      setCurrentShift(data);
      if (data) {
        fetchExpenses(data.id);
        fetchTransfers(data.id);
      } else {
        setView('start-shift');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchExpenses = async (shiftId: number) => {
    try {
      const res = await fetch(`/api/expenses/${shiftId}`);
      if (!res.ok) throw new Error('Failed to fetch expenses');
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.indexOf("application/json") !== -1) {
        const data = await res.json();
        setExpenses(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTransfers = async (shiftId: number) => {
    try {
      const res = await fetch(`/api/transfers/${shiftId}`);
      if (!res.ok) throw new Error('Failed to fetch transfers');
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.indexOf("application/json") !== -1) {
        const data = await res.json();
        setTransfers(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchMonthlyReport = async () => {
    try {
      const res = await fetch('/api/reports/monthly');
      if (!res.ok) throw new Error('Failed to fetch monthly report');
      const data = await res.json();
      setMonthlyReport(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchShiftHistory = async () => {
    try {
      const res = await fetch('/api/shifts/history');
      if (!res.ok) throw new Error('Failed to fetch history');
      const data = await res.json();
      setShiftHistory(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (view === 'dashboard') {
      fetchMonthlyReport();
    }
    if (view === 'history') {
      fetchShiftHistory();
    }
  }, [view]);

  const startShift = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      type: formData.get('type'),
      opening_cash: parseFloat(formData.get('opening_cash') as string || '0'),
      opening_bankily: parseFloat(formData.get('opening_bankily') as string || '0'),
      opening_masrvi: parseFloat(formData.get('opening_masrvi') as string || '0'),
      opening_sedad: parseFloat(formData.get('opening_sedad') as string || '0'),
      opening_bimbank: parseFloat(formData.get('opening_bimbank') as string || '0'),
    };

    try {
      const res = await fetch('/api/shifts/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        fetchCurrentShift();
        setView('home');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const addExpense = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      shift_id: currentShift?.id,
      category: formData.get('category'),
      amount: parseFloat(formData.get('amount') as string),
      source: formData.get('source'),
      digital_provider: formData.get('digital_provider'),
      is_from_opening: formData.get('expense_type') === 'Opening',
      description: formData.get('description'),
    };

    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      
      if (!res.ok) {
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.indexOf("application/json") !== -1) {
          const errorData = await res.json();
          throw new Error(errorData.error || 'فشل في إضافة المصروف');
        } else {
          throw new Error(`خطأ في الخادم: ${res.status}`);
        }
      }
      
      await fetchExpenses(currentShift!.id);
      setView('home');
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'حدث خطأ أثناء إضافة المصروف');
    }
  };

  const addTransfer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      shift_id: currentShift?.id,
      from_fund: formData.get('from_fund'),
      to_fund: formData.get('to_fund'),
      amount: parseFloat(formData.get('amount') as string),
    };

    if (payload.from_fund === payload.to_fund) {
      alert('لا يمكن التحويل لنفس الصندوق');
      return;
    }

    try {
      await fetch('/api/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      fetchTransfers(currentShift!.id);
      setView('money-details');
    } catch (err) {
      console.error(err);
    }
  };

  const closeShift = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const payload = {
      id: currentShift?.id,
      closed_cash: parseFloat(formData.get('cash') as string),
      closed_bankily: parseFloat(formData.get('bankily') as string),
      closed_masrvi: parseFloat(formData.get('masrvi') as string),
      closed_sedad: parseFloat(formData.get('sedad') as string),
      closed_bimbank: parseFloat(formData.get('bimbank') as string),
    };

    try {
      await fetch('/api/shifts/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      fetchCurrentShift();
      setView('home');
    } catch (err) {
      console.error(err);
    }
  };

  const getFundBalance = (fundName: string) => {
    if (!currentShift) return 0;
    
    let opening = 0;
    if (fundName === 'Cash') opening = currentShift.opening_cash;
    else if (fundName === 'Bankily') opening = currentShift.opening_bankily;
    else if (fundName === 'Masrvi') opening = currentShift.opening_masrvi;
    else if (fundName === 'Sedad') opening = currentShift.opening_sedad;
    else if (fundName === 'BimBank') opening = currentShift.opening_bimbank;

    const fundExpenses = expenses
      .filter(e => (e.source === 'Cash' && fundName === 'Cash') || (e.source === 'Digital' && e.digital_provider === fundName))
      .reduce((sum, e) => sum + e.amount, 0);

    const transfersIn = transfers
      .filter(t => t.to_fund === fundName)
      .reduce((sum, t) => sum + t.amount, 0);

    const transfersOut = transfers
      .filter(t => t.from_fund === fundName)
      .reduce((sum, t) => sum + t.amount, 0);

    return opening - fundExpenses + transfersIn - transfersOut;
  };

  const activeExpenses = expenses.filter(e => Number(e.is_from_opening) === 0).reduce((sum, e) => sum + e.amount, 0);
  const openingExpenses = expenses.filter(e => Number(e.is_from_opening) === 1).reduce((sum, e) => sum + e.amount, 0);
  const totalExpenses = activeExpenses + openingExpenses;

  const openingTotal = currentShift ? (
    currentShift.opening_cash + 
    currentShift.opening_bankily + 
    currentShift.opening_masrvi + 
    currentShift.opening_sedad + 
    currentShift.opening_bimbank
  ) : 0;

  const currentCalculatedTotal = ALL_FUNDS.reduce((sum, fund) => sum + getFundBalance(fund), 0);

  // Note: Shift Income calculation as requested: (Current + Expenses) - Opening
  // Since we don't have "Actual Current" until closing, we show 0 or based on calculated if they want.
  // But usually, they want to see how much they SOLD.
  // If they haven't entered "Actual", we can't know income.
  // I'll add a small "Actual Total" input in Money Details to show "Live Income".
  const [tempActualTotal, setTempActualTotal] = useState<number | null>(null);
  const shiftIncome = tempActualTotal !== null ? (tempActualTotal + totalExpenses - openingTotal) : 0;

  if (loading) return (
    <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center font-sans">
      <div className="animate-pulse text-zinc-500">جاري التحميل...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-zinc-900 font-sans pb-20" dir="rtl">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 px-6 py-4 sticky top-0 z-10">
        <div className="flex justify-between items-center max-w-lg mx-auto">
          <div>
            <h1 className="text-xl font-bold tracking-tight">صيدلية الأهرام</h1>
            <p className="text-xs text-zinc-500">
              {currentShift?.type === 'Morning' ? 'الوردية الصباحية' : 'الوردية المسائية'} | {new Date().toLocaleDateString('ar-EG')}
            </p>
          </div>
          <div className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-medium border border-emerald-100">
            نشط
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto p-6 space-y-6">
        <AnimatePresence mode="wait">
          {view === 'home' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* Summary Card */}
              <button 
                onClick={() => setView('money-details')}
                className="w-full text-right block"
              >
                <div className="bg-zinc-900 text-white rounded-3xl p-6 shadow-xl shadow-zinc-200 relative overflow-hidden transition-transform active:scale-[0.98]">
                  <div className="relative z-10">
                    <div className="flex justify-between items-start mb-1">
                      <p className="text-zinc-400 text-sm">إجمالي الرصيد المتوقع</p>
                      <ChevronRight size={16} className="text-zinc-500 rotate-180" />
                    </div>
                    <h2 className="text-4xl font-light tracking-tighter mb-6">
                      {currentCalculatedTotal.toLocaleString()} <span className="text-lg opacity-50">أوقية</span>
                    </h2>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-sm">
                        <p className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1">مصاريف الوردية</p>
                        <p className="text-lg font-medium">{activeExpenses.toLocaleString()}</p>
                      </div>
                      <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-sm">
                        <p className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1">سحب من العهدة</p>
                        <p className="text-lg font-medium">{openingExpenses.toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                  <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-emerald-500/20 rounded-full blur-3xl" />
                </div>
              </button>

              {/* Quick Actions */}
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setView('expense')}
                  className="flex flex-col items-center justify-center bg-white p-6 rounded-3xl border border-zinc-200 hover:border-emerald-500 transition-colors group"
                >
                  <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center mb-3 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                    <PlusCircle size={24} />
                  </div>
                  <span className="font-medium">إضافة مصروف</span>
                </button>
                <button 
                  onClick={() => setView('close')}
                  className="flex flex-col items-center justify-center bg-white p-6 rounded-3xl border border-zinc-200 hover:border-zinc-900 transition-colors group"
                >
                  <div className="w-12 h-12 bg-zinc-50 rounded-2xl flex items-center justify-center mb-3 group-hover:bg-zinc-900 group-hover:text-white transition-colors">
                    <LogOut size={24} />
                  </div>
                  <span className="font-medium">إغلاق الوردية</span>
                </button>
              </div>

              {/* Recent Expenses */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-lg">آخر المصاريف</h3>
                  <button className="text-emerald-600 text-sm font-medium">عرض الكل</button>
                </div>
                <div className="space-y-3">
                  {expenses.length === 0 ? (
                    <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-zinc-300">
                      <p className="text-zinc-400 text-sm">لا توجد مصاريف مسجلة بعد</p>
                    </div>
                  ) : (
                    expenses.map(expense => (
                      <div key={expense.id} className="bg-white p-4 rounded-2xl border border-zinc-100 flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${expense.source === 'Cash' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'}`}>
                          {expense.source === 'Cash' ? <Banknote size={20} /> : <Wallet size={20} />}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm">
                            {expense.category} 
                            {expense.is_from_opening === 1 && <span className="mr-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold">من العهدة</span>}
                          </p>
                          <p className="text-xs text-zinc-400">{expense.digital_provider ? `${expense.digital_provider} | ` : ''}{expense.description || 'بدون وصف'}</p>
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-red-600">-{expense.amount}</p>
                          <p className="text-[10px] text-zinc-400">{new Date(expense.timestamp).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {view === 'money-details' && (
            <motion.div 
              key="money-details"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button onClick={() => setView('home')} className="p-2 hover:bg-zinc-100 rounded-full">
                    <ChevronRight size={24} />
                  </button>
                  <h2 className="text-xl font-bold">تفاصيل الأموال</h2>
                </div>
                <button 
                  onClick={() => setView('transfer')}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2"
                >
                  <ArrowRightLeft size={16} />
                  تحويل
                </button>
              </div>

              {/* Shift Income Calculator */}
              <div className="bg-white rounded-3xl p-6 border border-zinc-200 space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-sm text-zinc-500">دخل الوردية (تقديري)</h3>
                  <CheckCircle2 className="text-emerald-500" size={18} />
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <input 
                      type="number" 
                      placeholder="أدخل الجرد الفعلي الحالي..." 
                      className="flex-1 p-3 bg-zinc-50 rounded-xl border border-zinc-200 text-sm focus:ring-2 focus:ring-emerald-500/20 outline-none"
                      onChange={(e) => setTempActualTotal(e.target.value ? parseFloat(e.target.value) : null)}
                    />
                  </div>
                  {tempActualTotal !== null && (
                    <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100 flex justify-between items-center">
                      <span className="text-sm font-medium text-emerald-800">صافي دخل الوردية:</span>
                      <span className="text-xl font-bold text-emerald-700">{shiftIncome.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Fund Breakdown */}
              <div className="grid grid-cols-1 gap-3">
                {ALL_FUNDS.map(fund => (
                  <div key={fund} className="bg-white p-5 rounded-3xl border border-zinc-100 flex justify-between items-center shadow-sm">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${fund === 'Cash' ? 'bg-amber-50 text-amber-600' : 'bg-blue-50 text-blue-600'}`}>
                        {fund === 'Cash' ? <Banknote size={24} /> : <Wallet size={24} />}
                      </div>
                      <div>
                        <p className="font-bold">{fund === 'Cash' ? 'نقدي (كاش)' : fund}</p>
                        <p className="text-xs text-zinc-400">الرصيد المتوفر</p>
                      </div>
                    </div>
                    <div className="text-left">
                      <p className="text-xl font-medium tracking-tight">{getFundBalance(fund).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {view === 'transfer' && (
            <motion.div 
              key="transfer"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-4">
                <button onClick={() => setView('money-details')} className="p-2 hover:bg-zinc-100 rounded-full">
                  <ChevronRight size={24} />
                </button>
                <h2 className="text-xl font-bold">تحويل بين الصناديق</h2>
              </div>

              <form onSubmit={addTransfer} className="bg-white rounded-3xl p-6 border border-zinc-200 space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">من</label>
                    <select name="from_fund" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200 text-sm outline-none" required>
                      {ALL_FUNDS.map(f => <option key={f} value={f}>{f === 'Cash' ? 'كاش' : f}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">إلى</label>
                    <select name="to_fund" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200 text-sm outline-none" required>
                      {ALL_FUNDS.map(f => <option key={f} value={f}>{f === 'Cash' ? 'كاش' : f}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">المبلغ المراد تحويله</label>
                  <input 
                    type="number" 
                    name="amount" 
                    placeholder="0.00" 
                    className="w-full p-4 bg-zinc-50 rounded-2xl border border-zinc-200 text-2xl font-light tracking-tighter outline-none"
                    required 
                  />
                </div>

                <button type="submit" className="w-full bg-zinc-900 text-white p-4 rounded-2xl font-bold hover:bg-zinc-800 transition-colors">
                  تأكيد التحويل
                </button>
              </form>
            </motion.div>
          )}

          {view === 'expense' && (
            <motion.div 
              key="expense"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-4">
                <button onClick={() => setView('home')} className="p-2 hover:bg-zinc-100 rounded-full">
                  <ChevronRight size={24} />
                </button>
                <h2 className="text-xl font-bold">تسجيل مصروف جديد</h2>
              </div>

              <form onSubmit={addExpense} className="bg-white rounded-3xl p-6 border border-zinc-200 space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">الفئة</label>
                  <div className="grid grid-cols-2 gap-2">
                    {CATEGORIES.map(cat => (
                      <label key={cat} className="relative">
                        <input type="radio" name="category" value={cat} defaultChecked={cat === 'العامل'} className="peer sr-only" required />
                        <div className="p-3 text-center rounded-xl border border-zinc-200 peer-checked:border-emerald-500 peer-checked:bg-emerald-50 peer-checked:text-emerald-700 transition-all cursor-pointer text-sm font-medium">
                          {cat}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">نوع المصروف (مصدر المال)</label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="relative">
                      <input type="radio" name="expense_type" value="Active" defaultChecked className="peer sr-only" required />
                      <div className="p-3 text-center rounded-xl border border-zinc-200 peer-checked:border-emerald-500 peer-checked:bg-emerald-50 peer-checked:text-emerald-700 transition-all cursor-pointer text-sm font-medium">
                        الصندوق النشط (الدخل)
                      </div>
                    </label>
                    <label className="relative">
                      <input type="radio" name="expense_type" value="Opening" className="peer sr-only" required />
                      <div className="p-3 text-center rounded-xl border border-zinc-200 peer-checked:border-amber-500 peer-checked:bg-amber-50 peer-checked:text-amber-700 transition-all cursor-pointer text-sm font-medium">
                        من الافتتاحي (العهدة)
                      </div>
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">المبلغ</label>
                  <input 
                    type="number" 
                    name="amount" 
                    placeholder="0.00" 
                    className="w-full p-4 bg-zinc-50 rounded-2xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-2xl font-light tracking-tighter"
                    required 
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">مصدر الصرف</label>
                  <div className="grid grid-cols-2 gap-2">
                    {SOURCES.map(source => (
                      <label key={source} className="relative">
                        <input 
                          type="radio" 
                          name="source" 
                          value={source} 
                          checked={expenseSource === source}
                          onChange={() => setExpenseSource(source as any)}
                          className="peer sr-only" 
                          required 
                        />
                        <div className="p-3 text-center rounded-xl border border-zinc-200 peer-checked:border-emerald-500 peer-checked:bg-emerald-50 peer-checked:text-emerald-700 transition-all cursor-pointer text-sm font-medium">
                          {source === 'Cash' ? 'نقدي (كاش)' : 'رقمي (تطبيق)'}
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {expenseSource === 'Digital' && (
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">اختر التطبيق</label>
                    <div className="grid grid-cols-2 gap-2">
                      {DIGITAL_PROVIDERS.map(provider => (
                        <label key={provider} className="relative">
                          <input type="radio" name="digital_provider" value={provider} defaultChecked={provider === 'Bankily'} className="peer sr-only" required />
                          <div className="p-3 text-center rounded-xl border border-zinc-200 peer-checked:border-blue-500 peer-checked:bg-blue-50 peer-checked:text-blue-700 transition-all cursor-pointer text-xs font-medium">
                            {provider}
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">الوصف (اختياري)</label>
                  <textarea 
                    name="description" 
                    rows={3}
                    className="w-full p-4 bg-zinc-50 rounded-2xl border border-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-sm"
                    placeholder="أضف تفاصيل إضافية هنا..."
                  />
                </div>

                <button type="submit" className="w-full bg-zinc-900 text-white p-4 rounded-2xl font-bold hover:bg-zinc-800 transition-colors shadow-lg shadow-zinc-200">
                  تأكيد العملية
                </button>
              </form>
            </motion.div>
          )}

          {view === 'close' && (
            <motion.div 
              key="close"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-4">
                <button onClick={() => setView('home')} className="p-2 hover:bg-zinc-100 rounded-full">
                  <ChevronRight size={24} />
                </button>
                <h2 className="text-xl font-bold">إغلاق الوردية والجرد</h2>
              </div>

              <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex gap-3">
                <AlertCircle className="text-amber-600 shrink-0" size={20} />
                <p className="text-xs text-amber-800 leading-relaxed">
                  يرجى إدخال المبالغ الفعلية الموجودة حالياً في الصندوق والتطبيقات. سيتم ترحيل هذه المبالغ كرصيد افتتاحي للوردية القادمة.
                </p>
              </div>

              <form onSubmit={closeShift} className="space-y-4">
                <div className="bg-white rounded-3xl p-6 border border-zinc-200 space-y-4">
                  <h3 className="font-bold text-sm text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-2">الجرد النقدي</h3>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-zinc-500">النقد (Cash) في الدرج</label>
                    <input type="number" name="cash" step="0.01" className="w-full p-4 bg-zinc-50 rounded-2xl border border-zinc-200 text-xl font-medium" required />
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-6 border border-zinc-200 space-y-4">
                  <h3 className="font-bold text-sm text-zinc-400 uppercase tracking-widest border-b border-zinc-100 pb-2">الجرد الرقمي</h3>
                  <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-500">بنكيلي (Bankily)</label>
                      <input type="number" name="bankily" step="0.01" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200" required />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-500">مصرفي (Masrvi)</label>
                      <input type="number" name="masrvi" step="0.01" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200" required />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-500">سداد (Sedad)</label>
                      <input type="number" name="sedad" step="0.01" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200" required />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-500">بيم بنك (BimBank)</label>
                      <input type="number" name="bimbank" step="0.01" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200" required />
                    </div>
                  </div>
                </div>

                <button type="submit" className="w-full bg-zinc-900 text-white p-5 rounded-2xl font-bold hover:bg-zinc-800 transition-colors shadow-xl">
                  إغلاق الوردية وترحيل العهدة
                </button>
              </form>
            </motion.div>
          )}

          {view === 'start-shift' && (
            <motion.div 
              key="start-shift"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold">بدء وردية جديدة</h2>
                <p className="text-zinc-500 text-sm">لا توجد وردية نشطة حالياً. يرجى إدخال الرصيد الافتتاحي للبدء.</p>
              </div>

              <form onSubmit={startShift} className="space-y-4">
                <div className="bg-white rounded-3xl p-6 border border-zinc-200 space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">نوع الوردية</label>
                    <select name="type" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200 text-sm outline-none" required>
                      <option value="Morning">صباحية</option>
                      <option value="Evening">مسائية</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">النقد (كاش)</label>
                    <input type="number" name="opening_cash" placeholder="0.00" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200" required />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-500">بنكيلي</label>
                      <input type="number" name="opening_bankily" placeholder="0.00" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-500">مصرفي</label>
                      <input type="number" name="opening_masrvi" placeholder="0.00" className="w-full p-3 bg-zinc-50 rounded-xl border border-zinc-200" />
                    </div>
                  </div>
                </div>

                <button type="submit" className="w-full bg-emerald-600 text-white p-4 rounded-2xl font-bold shadow-lg shadow-emerald-100">
                  فتح الوردية والبدء
                </button>
              </form>
            </motion.div>
          )}

          {view === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-4">
                <button onClick={() => setView('home')} className="p-2 hover:bg-zinc-100 rounded-full">
                  <ChevronRight size={24} />
                </button>
                <h2 className="text-xl font-bold">سجل الورديات السابقة</h2>
              </div>

              <div className="space-y-3">
                {shiftHistory.map(shift => (
                  <div key={shift.id} className="bg-white p-5 rounded-3xl border border-zinc-100 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold">{shift.type === 'Morning' ? 'الوردية الصباحية' : 'الوردية المسائية'}</p>
                        <p className="text-[10px] text-zinc-400">{new Date(shift.start_time).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                      </div>
                      <div className="bg-zinc-100 text-zinc-600 px-2 py-1 rounded text-[10px] font-bold">مغلقة</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-50">
                      <div>
                        <p className="text-[10px] text-zinc-400">الافتتاحي</p>
                        <p className="text-sm font-medium">{(shift.opening_cash + shift.opening_bankily + shift.opening_masrvi + shift.opening_sedad + shift.opening_bimbank).toLocaleString()}</p>
                      </div>
                      <div className="text-left">
                        <p className="text-[10px] text-zinc-400">الإغلاق الفعلي</p>
                        <p className="text-sm font-bold text-emerald-600">{(shift.closed_cash + shift.closed_bankily + shift.closed_masrvi + shift.closed_sedad + shift.closed_bimbank).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                ))}
                {shiftHistory.length === 0 && (
                  <div className="text-center p-12 text-zinc-400">لا توجد ورديات سابقة مسجلة</div>
                )}
              </div>
            </motion.div>
          )}
          {view === 'dashboard' && (
             <motion.div 
              key="dashboard"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-4">
                <button onClick={() => setView('home')} className="p-2 hover:bg-zinc-100 rounded-full">
                  <ChevronRight size={24} />
                </button>
                <h2 className="text-xl font-bold">التقارير الشهرية</h2>
              </div>
              
              {monthlyReport ? (
                <div className="space-y-6">
                  {/* Monthly Summary */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-5 rounded-3xl border border-zinc-100 shadow-sm">
                      <p className="text-[10px] text-zinc-400 uppercase font-bold mb-1">مصاريف الوردية</p>
                      <p className="text-xl font-bold text-red-600">{(monthlyReport.summary.shift_expenses || 0).toLocaleString()}</p>
                    </div>
                    <div className="bg-white p-5 rounded-3xl border border-zinc-100 shadow-sm">
                      <p className="text-[10px] text-zinc-400 uppercase font-bold mb-1">سحب من العهدة</p>
                      <p className="text-xl font-bold text-amber-600">{(monthlyReport.summary.opening_deductions || 0).toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="bg-zinc-900 text-white p-6 rounded-3xl shadow-xl">
                    <p className="text-zinc-400 text-xs mb-1">إجمالي العمليات هذا الشهر</p>
                    <p className="text-3xl font-light">{monthlyReport.summary.total_count} <span className="text-sm opacity-50">عملية</span></p>
                  </div>

                  {/* Daily Breakdown */}
                  <div className="space-y-3">
                    <h3 className="font-bold text-sm text-zinc-500 px-1">التفصيل اليومي للمصاريف</h3>
                    <div className="bg-white rounded-3xl border border-zinc-200 overflow-hidden">
                      {monthlyReport.dailyIncome.map((day: any, idx: number) => (
                        <div key={day.date} className={`p-4 flex justify-between items-center ${idx !== monthlyReport.dailyIncome.length - 1 ? 'border-b border-zinc-100' : ''}`}>
                          <div>
                            <p className="font-medium text-sm">{new Date(day.date).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })}</p>
                            <p className="text-[10px] text-zinc-400">إجمالي المصاريف</p>
                          </div>
                          <p className="font-bold text-zinc-900">{day.total_expenses.toLocaleString()}</p>
                        </div>
                      ))}
                      {monthlyReport.dailyIncome.length === 0 && (
                        <div className="p-8 text-center text-zinc-400 text-sm">لا توجد بيانات لهذا الشهر</div>
                      )}
                    </div>
                  </div>

                  <button 
                    onClick={() => window.print()}
                    className="w-full bg-white border border-zinc-200 p-4 rounded-2xl text-sm font-bold flex items-center justify-center gap-2 hover:bg-zinc-50 transition-colors"
                  >
                    <History size={18} />
                    طباعة التقرير / حفظ كـ PDF
                  </button>
                </div>
              ) : (
                <div className="bg-white p-8 rounded-3xl border border-zinc-200 text-center text-zinc-400">
                  جاري تحميل التقرير...
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-zinc-200 px-6 py-3 z-10">
        <div className="max-w-lg mx-auto flex justify-around items-center">
          <button 
            onClick={() => setView('home')}
            className={`flex flex-col items-center gap-1 ${view === 'home' ? 'text-emerald-600' : 'text-zinc-400'}`}
          >
            <ArrowRightLeft size={20} />
            <span className="text-[10px] font-bold">الرئيسية</span>
          </button>
          <button 
            onClick={() => setView('dashboard')}
            className={`flex flex-col items-center gap-1 ${view === 'dashboard' ? 'text-emerald-600' : 'text-zinc-400'}`}
          >
            <LayoutDashboard size={20} />
            <span className="text-[10px] font-bold">التقارير</span>
          </button>
          <button 
            onClick={() => setView('history')}
            className={`flex flex-col items-center gap-1 ${view === 'history' ? 'text-emerald-600' : 'text-zinc-400'}`}
          >
            <History size={20} />
            <span className="text-[10px] font-bold">السجل</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
