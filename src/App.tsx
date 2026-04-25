import { useState, useEffect } from 'react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { LogIn, MessageSquare, LogOut, Search, Plus, User, MoreVertical, Send, Smile, Paperclip } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ChatList } from './components/ChatList';
import { ChatRoom } from './components/ChatRoom';
import { ProfileSettings } from './components/ProfileSettings';
import { StoryList } from './components/StoryList';
import { UserSearch } from './components/UserSearch';
import { AdminPanel } from './components/AdminPanel';
import { Shield, AlertCircle } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showMainMenu, setShowMainMenu] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedUntil, setBlockedUntil] = useState<any>(null);

  const startPrivateChat = async (otherUid: string) => {
    if (!user) return;
    const ids = [user.uid, otherUid].sort();
    const chatId = ids[0] + '_' + ids[1];
    
    const chatRef = doc(db, 'chats', chatId);
    const chatSnap = await getDoc(chatRef);
    
    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        id: chatId,
        type: 'private',
        members: { [user.uid]: true, [otherUid]: true },
        lastMessage: '',
        lastMessageTime: serverTimestamp(),
        lastMessageSender: '',
        createdAt: serverTimestamp()
      });
    }
    setActiveChatId(chatId);
    setShowSearch(false);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (authUser) => {
      if (authUser) {
        setIsAdmin(authUser.email === 'elpoppr2010@gmail.com');
        const userRef = doc(db, 'users', authUser.uid);
        
        try {
          const userDoc = await getDoc(userRef);
          if (userDoc.exists()) {
            const data = userDoc.data();
            
            // Check if blocked
            if (data.isBlocked) {
              if (data.blockedUntil) {
                const now = new Date();
                const until = data.blockedUntil.toDate();
                if (now < until) {
                  setIsBlocked(true);
                  setBlockedUntil(data.blockedUntil);
                } else {
                  // Block expired
                  await setDoc(userRef, { isBlocked: false, blockedUntil: null }, { merge: true });
                  setIsBlocked(false);
                }
              } else {
                // Permanent block
                setIsBlocked(true);
                setBlockedUntil(null);
              }
            } else {
              setIsBlocked(false);
            }

            await setDoc(userRef, { online: true, lastSeen: serverTimestamp() }, { merge: true });
          } else {
            const newUser = {
              uid: authUser.uid,
              name: authUser.displayName || 'Anonymous',
              email: authUser.email,
              avatarUrl: authUser.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${authUser.uid}`,
              online: true,
              lastSeen: serverTimestamp(),
              status: "Available",
              username: authUser.email?.split('@')[0],
              phone: '',
              bio: 'أهلاً بي في EXA Chat!',
              isAdmin: authUser.email === 'elpoppr2010@gmail.com',
              isBlocked: false,
              blockedUntil: null
            };
            await setDoc(userRef, newUser);
          }
          setUser(authUser);
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${authUser.uid}`);
        }
      } else {
        setUser(null);
        setIsAdmin(false);
        setIsBlocked(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = async () => {
    if (user) {
      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, { online: false, lastSeen: serverTimestamp() }, { merge: true });
    }
    await signOut(auth);
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#f0f2f5]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (isBlocked && !isAdmin) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-50 p-8 text-center" dir="rtl">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full bg-white p-10 rounded-2xl shadow-xl border border-red-100"
        >
          <div className="flex justify-center mb-6">
            <div className="bg-red-100 p-6 rounded-full text-red-600">
              <Shield size={64} />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-gray-800 mb-4">تم حظر حسابك</h1>
          <p className="text-gray-600 mb-8 leading-relaxed">
            لقد تم حظر حسابك من استخدام EXA Chat لمخالفة سياسات الاستخدام.
            {blockedUntil && (
              <span className="block mt-4 font-bold text-red-600">
                مدة الحظر تنتهي في: {new Date(blockedUntil.toDate()).toLocaleString('ar-EG')}
              </span>
            )}
            {!blockedUntil && <span className="block mt-4 font-bold text-red-600">هذا الحظر نهائي.</span>}
          </p>
          <button 
            onClick={handleLogout}
            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold transition-all"
          >
            تسجيل الخروج
          </button>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#f0f2f5] flex flex-col items-center justify-center p-4 text-[#1c1e21]">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full text-center space-y-8 bg-white p-10 rounded-2xl shadow-xl border border-gray-100"
        >
          <div className="flex justify-center">
            <div className="p-2">
              <img src="https://ais-pre-ya5em76qgzw45ponuoblif-342367672572.europe-west2.run.app/exa_logo.png" className="w-32 h-auto" alt="EXA Logo" />
            </div>
          </div>
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-gray-900">EXA Chat</h1>
            <p className="mt-4 text-gray-500 text-lg">أهلاً بك في الجيل القادم من المراسلة الذكية</p>
            <p className="mt-2 text-indigo-600 text-sm font-medium">ملاحظة: الذكاء الاصطناعي مدمج داخل المحادثات والترجمة</p>
            <p className="mt-8 text-gray-400 text-xs">جميع الحقوق محفوظة لصالح EXA Group 2026</p>
          </div>
          <button
            onClick={handleLogin}
            className="w-full py-4 px-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-3 transition-all duration-200 shadow-md"
          >
            <LogIn size={20} />
            تسجيل الدخول باستخدام Google
          </button>
          <p className="text-xs text-gray-400 leading-relaxed font-light">
            بالتسجيل، أنت توافق على شروط الخدمة وسياسة الخصوصية الخاصة بنا.
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`h-screen w-screen flex overflow-hidden font-sans transition-colors ${darkMode ? 'bg-[#0b141a] text-white dark' : 'bg-[#f0f2f5] text-gray-800'}`} dir="rtl">
      {/* Sidebar */}
      <div className={`w-full md:w-[450px] flex-shrink-0 border-l border-gray-200 bg-white dark:bg-[#111b21] dark:border-[#222d34] flex flex-col relative ${activeChatId ? 'hidden md:flex' : 'flex'}`}>
        <AnimatePresence>
          {showSettings && <ProfileSettings onClose={() => setShowSettings(false)} />}
        </AnimatePresence>
        <AnimatePresence>
          {showAdminPanel && <AdminPanel onClose={() => setShowAdminPanel(false)} />}
        </AnimatePresence>
        <AnimatePresence>
          {showSearch && <UserSearch onClose={() => setShowSearch(false)} onStartChat={startPrivateChat} />}
        </AnimatePresence>

        <header className="h-[60px] bg-[#f0f2f5] dark:bg-[#202c33] px-4 flex items-center justify-between border-b border-gray-200 dark:border-[#222d34] z-10">
          <div className="flex items-center gap-3">
            <img 
              src={user.photoURL || `/avatar.png`} 
              onClick={() => setShowSettings(true)}
              className="w-10 h-10 rounded-full cursor-pointer hover:ring-2 hover:ring-indigo-500 transition-all border border-gray-300" 
              alt="Me" 
            />
            {isAdmin && <span className="bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">المبرمج 👑</span>}
          </div>
          <div className="flex items-center gap-3 text-gray-500 dark:text-[#aebac1]">
            <button onClick={() => setShowSearch(true)} className="p-2 hover:bg-gray-200 dark:hover:bg-[#374248] rounded-full transition-colors"><Plus size={20} title="إضافة صديق" /></button>
            <div className="relative">
              <button onClick={() => setShowMainMenu(!showMainMenu)} className="p-2 hover:bg-gray-200 dark:hover:bg-[#374248] rounded-full transition-colors"><MoreVertical size={20} /></button>
              <AnimatePresence>
                {showMainMenu && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="absolute left-0 top-full mt-2 w-48 bg-white dark:bg-[#233138] shadow-xl rounded-lg border border-gray-100 dark:border-[#222d34] py-2 z-50 flex flex-col"
                  >
                    <button onClick={() => { setShowSettings(true); setShowMainMenu(false); }} className="px-4 py-2 hover:bg-gray-50 dark:hover:bg-[#111b21] flex items-center gap-3 text-sm text-gray-700 dark:text-[#e9edef]">الملف الشخصي</button>
                    {isAdmin && (
                      <button onClick={() => { setShowAdminPanel(true); setShowMainMenu(false); }} className="px-4 py-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 flex items-center gap-3 text-sm text-indigo-600 font-bold">
                        <Shield size={16} /> لوحة التحكم
                      </button>
                    )}
                    <button onClick={() => { setDarkMode(!darkMode); setShowMainMenu(false); }} className="px-4 py-2 hover:bg-gray-50 dark:hover:bg-[#111b21] flex items-center gap-3 text-sm text-gray-700 dark:text-[#e9edef]">
                      {darkMode ? 'الوضع النهاري' : 'الوضع الليلي'}
                    </button>
                    <button onClick={handleLogout} className="px-4 py-2 hover:bg-gray-50 dark:hover:bg-[#111b21] border-t border-gray-100 dark:border-[#222d34] flex items-center gap-3 text-sm text-red-500">تسجيل الخروج</button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        <StoryList />

        <div className="p-2 bg-white dark:bg-[#111b21]">
          <div className="relative group/search">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within/search:text-indigo-600 transition-colors" />
            <input 
              type="text" 
              placeholder="البحث أو بدء دردشة جديدة"
              className="w-full bg-[#f0f2f5] dark:bg-[#202c33] dark:text-[#e9edef] pl-10 pr-4 py-2 rounded-lg text-sm outline-none placeholder-gray-400 focus:ring-0 font-light"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar dark:bg-[#111b21]">
          <ChatList activeChatId={activeChatId} onSelectChat={setActiveChatId} />
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={`flex-1 flex flex-col bg-[#efeae2] relative ${!activeChatId ? 'hidden md:flex' : 'flex'}`}>
        {activeChatId ? (
          <ChatRoom chatId={activeChatId} onBack={() => setActiveChatId(null)} />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center text-center p-8 bg-[#f0f2f5] dark:bg-[#0b141a]">
            <div className="mb-6 opacity-30">
              <img src="https://ais-pre-ya5em76qgzw45ponuoblif-342367672572.europe-west2.run.app/exa_logo.png" className="w-48 h-auto grayscale" alt="EXA Logo" />
            </div>
            <h2 className="text-3xl font-light text-gray-800 dark:text-[#e9edef] mb-2">EXA Chat للمتصفح</h2>
            <p className="max-w-md text-gray-500 dark:text-[#8696a0] leading-relaxed font-light">
              قم بإرسال واستقبال الرسائل دون الحاجة إلى إبقاء هاتفك متصلاً بالإنترنت.
              استخدم EXA Chat على ما يصل إلى 4 أجهزة مرتبطة وهاتف واحد في نفس الوقت.
            </p>
            <div className="mt-12 flex flex-col items-center gap-4 text-gray-400 dark:text-[#8696a0] text-sm">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 bg-indigo-500 rounded-full animate-pulse"></span>
                مشفر تماماً بين الطرفين
              </div>
              <p className="text-[10px] opacity-70">جميع الحقوق محفوظة لصالح EXA Group 2026</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
