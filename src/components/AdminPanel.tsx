import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, getDocs, updateDoc, doc, where, orderBy, limit, Timestamp } from 'firebase/firestore';
import { Shield, UserMinus, UserCheck, Search, X, Clock, AlertTriangle } from 'lucide-react';
import { motion } from 'motion/react';

interface User {
  uid: string;
  name: string;
  email: string;
  avatarUrl?: string;
  isBlocked?: boolean;
  blockedUntil?: any;
}

export function AdminPanel({ onClose }: { onClose: () => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [blockDuration, setBlockDuration] = useState('0'); // minutes, 0 = permanent

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'users'), limit(50));
      const snapshot = await getDocs(q);
      const userData = snapshot.docs.map(doc => doc.data() as User);
      setUsers(userData);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'users');
    } finally {
      setLoading(false);
    }
  };

  const toggleBlock = async (user: User) => {
    try {
      const userRef = doc(db, 'users', user.uid);
      const isBlocking = !user.isBlocked;
      let blockedUntil = null;

      if (isBlocking && blockDuration !== '0') {
        const date = new Date();
        date.setMinutes(date.getMinutes() + parseInt(blockDuration));
        blockedUntil = Timestamp.fromDate(date);
      }

      await updateDoc(userRef, {
        isBlocked: isBlocking,
        blockedUntil: blockedUntil
      });

      setUsers(users.map(u => u.uid === user.uid ? { ...u, isBlocked: isBlocking, blockedUntil } : u));
      setSelectedUser(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white dark:bg-[#111b21] w-full max-w-4xl max-h-[80vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:border-white/10"
      >
        <div className="p-6 border-b border-gray-100 dark:border-white/5 flex items-center justify-between bg-indigo-600 text-white">
          <div className="flex items-center gap-3">
            <Shield size={24} />
            <h2 className="text-xl font-bold">لوحة تحكم البرمجة (EXA Admin)</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-colors">
            <X size={24} />
          </button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto bg-gray-50 dark:bg-[#0b141a]">
          <div className="mb-6 relative">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input 
              type="text"
              placeholder="البحث عن مستخدم بالاسم أو البريد الإلكتروني..."
              className="w-full pr-12 pl-4 py-3 bg-white dark:bg-[#202c33] rounded-xl border border-gray-200 dark:border-white/5 outline-none focus:ring-2 focus:ring-indigo-500 transition-all dark:text-white"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="flex justify-center p-12">
              <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredUsers.map(user => (
                <div 
                  key={user.uid}
                  className="bg-white dark:bg-[#202c33] p-4 rounded-xl shadow-sm border border-gray-100 dark:border-white/5 flex items-center gap-4 hover:shadow-md transition-all"
                >
                  <img src={user.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${user.uid}`} className="w-12 h-12 rounded-full border border-gray-100" alt="" />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-gray-800 dark:text-gray-200 truncate">{user.name}</h3>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                    {user.isBlocked && (
                      <span className="inline-block mt-1 text-[10px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">
                        محظور {user.blockedUntil ? `حتى ${new Date(user.blockedUntil.toDate()).toLocaleString('ar-EG')}` : 'نهائياً'}
                      </span>
                    )}
                  </div>
                  <button 
                    onClick={() => {
                      if (user.email === 'elpoppr2010@gmail.com') return;
                      setSelectedUser(user);
                    }}
                    disabled={user.email === 'elpoppr2010@gmail.com'}
                    className={`p-3 rounded-xl transition-all ${user.isBlocked ? 'bg-green-100 text-green-600 hover:bg-green-200' : 'bg-red-100 text-red-600 hover:bg-red-200'} ${user.email === 'elpoppr2010@gmail.com' ? 'opacity-30 cursor-not-allowed' : ''}`}
                  >
                    {user.isBlocked ? <UserCheck size={20} /> : <UserMinus size={20} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedUser && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="bg-white dark:bg-[#2a3942] w-full max-w-md rounded-2xl p-8 shadow-2xl relative"
            >
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2 dark:text-white">
                <AlertTriangle className="text-amber-500" />
                {selectedUser.isBlocked ? 'إلغاء حظر المستخدم' : 'تأكيد حظر المستخدم'}
              </h3>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                هل أنت متأكد أنك تريد {selectedUser.isBlocked ? 'إلغاء حظر' : 'حظر'} {selectedUser.name}؟
              </p>

              {!selectedUser.isBlocked && (
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center gap-2">
                    <Clock size={16} /> مدة الحظر (بالدقائق):
                  </label>
                  <select 
                    className="w-full p-3 bg-gray-50 dark:bg-[#202c33] rounded-xl border border-gray-200 dark:border-white/5 outline-none dark:text-white"
                    value={blockDuration}
                    onChange={(e) => setBlockDuration(e.target.value)}
                  >
                    <option value="0">نهائياً (حتى إشعار آخر)</option>
                    <option value="30">30 دقيقة</option>
                    <option value="60">ساعة واحدة</option>
                    <option value="1440">يوم كامل</option>
                    <option value="10080">أسبوع كامل</option>
                  </select>
                </div>
              )}

              <div className="flex gap-3">
                <button 
                  onClick={() => toggleBlock(selectedUser)}
                  className={`flex-1 py-3 rounded-xl font-bold text-white transition-all ${selectedUser.isBlocked ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}
                >
                  تأكيد
                </button>
                <button 
                  onClick={() => setSelectedUser(null)}
                  className="flex-1 py-3 bg-gray-100 dark:bg-[#3b4a54] text-gray-700 dark:text-gray-200 rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-[#4a5a64] transition-all"
                >
                  إلغاء
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
