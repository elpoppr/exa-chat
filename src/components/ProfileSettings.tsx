import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { X, Camera, Check, User, Phone, Info, Hash } from 'lucide-react';
import { motion } from 'motion/react';

export function ProfileSettings({ onClose }: { onClose: () => void }) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState({
    name: '',
    username: '',
    phone: '',
    bio: '',
    avatarUrl: ''
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      if (!auth.currentUser) return;
      const userRef = doc(db, 'users', auth.currentUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data();
          setProfile({
            name: data.name || '',
            username: data.username || '',
            phone: data.phone || '',
            bio: data.bio || '',
            avatarUrl: data.avatarUrl || ''
          });
        }
      } catch (error) {
        console.error("Error loading profile", error);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setSaving(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await setDoc(userRef, {
        ...profile,
        lastUpdated: serverTimestamp()
      }, { merge: true });
      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${auth.currentUser.uid}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      className="absolute inset-0 bg-[#f0f2f5] z-50 flex flex-col"
    >
      <header className="h-[108px] bg-[#008069] text-white flex items-end p-5">
        <div className="flex items-center gap-6 mb-2">
          <button onClick={onClose} className="p-1 hover:bg-black/10 rounded-full transition-colors">
            <X size={24} />
          </button>
          <h2 className="text-xl font-medium">الملف الشخصي</h2>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-8 flex flex-col items-center gap-8 bg-[#f0f2f5]">
        <div className="relative group">
          <div className="w-52 h-52 rounded-full overflow-hidden border-4 border-white shadow-lg">
            <img 
              src={profile.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${auth.currentUser?.uid}`} 
              className="w-full h-full object-cover" 
              alt="Profile" 
            />
          </div>
          <div className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
            <Camera className="text-white" size={40} />
          </div>
        </div>

        <form onSubmit={handleSave} className="w-full max-w-sm space-y-6">
          <div className="space-y-1">
            <label className="text-xs text-[#008069] flex items-center gap-2 px-1">
              <User size={14} /> الاسم
            </label>
            <input 
              type="text" 
              value={profile.name}
              onChange={e => setProfile({...profile, name: e.target.value})}
              className="w-full bg-white px-3 py-3 border-b-2 border-transparent focus:border-[#008069] outline-none transition-all shadow-sm rounded"
              placeholder="اسمك الظاهر"
              required
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#008069] flex items-center gap-2 px-1">
              <Hash size={14} /> اسم المستخدم
            </label>
            <input 
              type="text" 
              value={profile.username}
              onChange={e => setProfile({...profile, username: e.target.value})}
              className="w-full bg-white px-3 py-3 border-b-2 border-transparent focus:border-[#008069] outline-none transition-all shadow-sm rounded"
              placeholder="مثال: ahmed_dev"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#008069] flex items-center gap-2 px-1">
              <Phone size={14} /> رقم الهاتف
            </label>
            <input 
              type="text" 
              value={profile.phone}
              onChange={e => setProfile({...profile, phone: e.target.value})}
              className="w-full bg-white px-3 py-3 border-b-2 border-transparent focus:border-[#008069] outline-none transition-all shadow-sm rounded"
              placeholder="+966 50 000 0000"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#008069] flex items-center gap-2 px-1">
              <Info size={14} /> النبذة التعريفية (البايو)
            </label>
            <textarea 
              value={profile.bio}
              onChange={e => setProfile({...profile, bio: e.target.value})}
              className="w-full bg-white px-3 py-3 border-b-2 border-transparent focus:border-[#008069] outline-none transition-all shadow-sm rounded resize-none h-24"
              placeholder="أخبر الآخرين شيئاً عنك..."
            />
          </div>

          <button 
            type="submit" 
            disabled={saving}
            className="w-full bg-[#008069] text-white py-3 rounded shadow-md hover:bg-[#006f5b] transition-colors flex items-center justify-center gap-2 font-medium"
          >
            {saving ? <div className="w-5 h-5 border-2 border-white/20 border-t-white animate-spin rounded-full" /> : <Check size={20} />}
            حفظ التغييرات
          </button>
        </form>
      </div>
    </motion.div>
  );
}
