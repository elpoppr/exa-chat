import React, { useState } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, where, getDocs, limit, or } from 'firebase/firestore';
import { X, Search, UserPlus, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

export function UserSearch({ onClose, onStartChat }: { onClose: () => void, onStartChat: (uid: string) => void }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setSearching(true);
    try {
      const usersRef = collection(db, 'users');
      // Search by email, username, or phone
      const q = query(
        usersRef,
        or(
          where('email', '==', searchTerm),
          where('username', '==', searchTerm),
          where('phone', '==', searchTerm)
        ),
        limit(5)
      );
      
      const snap = await getDocs(q);
      const foundUsers = snap.docs
        .map(doc => doc.data())
        .filter(u => u.uid !== auth.currentUser?.uid);
      setUsers(foundUsers);
    } catch (error) {
      console.error("Search error", error);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
      >
        <header className="p-4 border-b border-gray-100 flex justify-between items-center bg-[#f0f2f5]">
          <h3 className="font-bold text-gray-800">بحث عن مستخدمين</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </header>

        <form onSubmit={handleSearch} className="p-4 border-b border-gray-100">
          <div className="relative">
            <input 
              type="text" 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="ابحث بالبريد، اسم المستخدم أو الهاتف"
              className="w-full bg-[#f0f2f5] px-4 py-3 pr-10 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
            <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              {searching ? <Loader2 size={20} className="animate-spin text-indigo-600" /> : <Search size={20} />}
            </button>
          </div>
        </form>

        <div className="max-h-[400px] overflow-y-auto p-2">
          {users.map(user => (
            <div key={user.uid} className="flex items-center gap-4 p-3 hover:bg-gray-50 rounded-xl cursor-default group transition-colors">
              <img src={user.avatarUrl} className="w-12 h-12 rounded-full border border-gray-100" alt={user.name} />
              <div className="flex-1">
                <h4 className="font-semibold text-gray-800">{user.name}</h4>
                <p className="text-xs text-gray-500">@{user.username || 'بدون اسم مستخدم'}</p>
              </div>
              <button 
                onClick={() => {
                   onStartChat(user.uid);
                   onClose();
                }}
                className="bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
              >
                <UserPlus size={18} />
              </button>
            </div>
          ))}
          {users.length === 0 && !searching && searchTerm && (
            <div className="p-12 text-center text-gray-500 font-light">لا توجد نتائج</div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
