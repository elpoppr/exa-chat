import React, { useState, useEffect, useRef } from 'react';
import { db, auth, storage, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, doc, setDoc, limit, getDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { Send, Smile, Paperclip, MoreVertical, Search, ArrowRight, Mic, Phone, Video, ShieldAlert, UserMinus, Image as ImageIcon, Film, File as FileIcon, Loader2, Check, X, Square } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { CallOverlay } from './CallOverlay';

interface Message {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: any;
  type: 'text' | 'image' | 'video' | 'file' | 'ai' | 'audio';
  fileUrl?: string;
  fileName?: string;
  duration?: number;
  readBy?: Record<string, any>;
}

export function ChatRoom({ chatId, onBack }: { chatId: string, onBack: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [chatData, setChatData] = useState<any>(null);
  const [otherUser, setOtherUser] = useState<any>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isBlockedByOther, setIsBlockedByOther] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [callType, setCallType] = useState<'audio' | 'video'>('audio');
  const [isCallOpen, setIsCallOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingTimerRef = useRef<any>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [hasBlockedOther, setHasBlockedOther] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const chatRef = doc(db, 'chats', chatId);
    const unsubscribeChat = onSnapshot(chatRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setChatData(data);
        
        if (data && data.type === 'private') {
          const otherUid = Object.keys(data.members).find(uid => uid !== auth.currentUser?.uid);
          if (otherUid) {
            onSnapshot(doc(db, 'users', otherUid), (userDoc) => {
              if (userDoc.exists()) {
                const userData = userDoc.data();
                setOtherUser(userData);
                
                if (userData.blockedUsers?.[auth.currentUser!.uid]) {
                  setIsBlockedByOther(true);
                } else {
                  setIsBlockedByOther(false);
                }
              }
            });

            onSnapshot(doc(db, 'users', auth.currentUser!.uid), (myDoc) => {
              if (myDoc.exists()) {
                const myData = myDoc.data();
                if (myData.blockedUsers?.[otherUid]) {
                  setHasBlockedOther(true);
                } else {
                  setHasBlockedOther(false);
                }
              }
            });
          }
        }
      }
    });

    const messagesQuery = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('timestamp', 'asc'),
      limit(100)
    );

    const unsubscribeMessages = onSnapshot(messagesQuery, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Message));
      setMessages(msgs);
      scrollToBottom();
      
      msgs.forEach(async (msg) => {
        if (msg.senderId !== auth.currentUser?.uid && (!msg.readBy || !msg.readBy[auth.currentUser!.uid])) {
          try {
            const msgRef = doc(db, 'chats', chatId, 'messages', msg.id);
            await setDoc(msgRef, {
              readBy: {
                ...(msg.readBy || {}),
                [auth.currentUser!.uid]: serverTimestamp()
              }
            }, { merge: true });
          } catch (e) {
            console.error("Error updating read status", e);
          }
        }
      });
    });

    return () => {
      unsubscribeChat();
      unsubscribeMessages();
    };
  }, [chatId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await uploadAudio(audioBlob, recordingTime);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      console.error("Recording error", err);
      alert("فشل الوصول إلى الميكروفون.");
    }
  };

  const stopRecording = (cancel = false) => {
    if (mediaRecorderRef.current && isRecording) {
      if (cancel) {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      } else {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
      clearInterval(recordingTimerRef.current);
    }
  };

  const uploadAudio = async (blob: Blob, duration: number) => {
    if (!auth.currentUser) return;
    setUploadProgress(0);
    const storageRef = ref(storage, `chats/${chatId}/audio_${Date.now()}.webm`);
    const uploadTask = uploadBytesResumable(storageRef, blob);

    uploadTask.on('state_changed', 
      (snapshot) => setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
      (err) => { setUploadProgress(null); console.error(err); },
      async () => {
        const url = await getDownloadURL(uploadTask.snapshot.ref);
        setUploadProgress(null);
        try {
          const msgData = {
            chatId,
            text: 'صوتية',
            fileUrl: url,
            duration,
            senderId: auth.currentUser!.uid,
            senderName: auth.currentUser!.displayName || 'Me',
            timestamp: serverTimestamp(),
            type: 'audio',
            readBy: { [auth.currentUser!.uid]: serverTimestamp() }
          };
          await addDoc(collection(db, 'chats', chatId, 'messages'), msgData);
          await setDoc(doc(db, 'chats', chatId), {
            lastMessage: 'رسالة صوتية 🎤',
            lastMessageTime: serverTimestamp(),
            lastMessageSender: auth.currentUser!.displayName
          }, { merge: true });
        } catch (e) { console.error(e); }
      }
    );
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || !auth.currentUser) return;

    if (isBlockedByOther) {
      alert("عذراً، هذا المستخدم قام بحظرك.");
      setInputText('');
      return;
    }

    if (hasBlockedOther) {
      alert("عذراً، لا يمكنك الإرسال لأنك حظرت هذا المستخدم.");
      return;
    }

    const text = inputText;
    setInputText('');

    try {
      const msgData = {
        chatId,
        text,
        senderId: auth.currentUser.uid,
        senderName: auth.currentUser.displayName || 'Me',
        timestamp: serverTimestamp(),
        type: 'text',
        readBy: { [auth.currentUser.uid]: serverTimestamp() }
      };

      await addDoc(collection(db, 'chats', chatId, 'messages'), msgData);
      
      await setDoc(doc(db, 'chats', chatId), {
        lastMessage: text,
        lastMessageTime: serverTimestamp(),
        lastMessageSender: auth.currentUser.displayName
      }, { merge: true });
      
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages`);
    }
  };

  const handleBlock = async () => {
    if (!auth.currentUser || !otherUser) return;
    const otherUid = otherUser.uid;
    const myRef = doc(db, 'users', auth.currentUser.uid);
    try {
      const currentBlocked = (await getDoc(myRef)).data()?.blockedUsers || {};
      await setDoc(myRef, {
        blockedUsers: {
          ...currentBlocked,
          [otherUid]: !hasBlockedOther
        }
      }, { merge: true });
      setShowMenu(false);
    } catch (error) {
      console.error("Error blocking", error);
    }
  };

  const handleReport = async () => {
    if (!auth.currentUser || !otherUser) return;
    try {
      const reportRef = collection(db, 'reports');
      await addDoc(reportRef, {
        reporterId: auth.currentUser.uid,
        reportedUserId: otherUser.uid,
        chatId,
        messages: messages.slice(-10).map(m => ({ text: m.text, senderId: m.senderId })),
        timestamp: serverTimestamp()
      });
      alert("شكراً لك، تم إرسال البلاغ للمراجعة.");
      setShowMenu(false);
    } catch (error) {
      console.error("Error reporting", error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;

    if (isBlockedByOther || hasBlockedOther) {
      alert("لا يمكنك إرسال ملفات حالياً.");
      return;
    }

    const fileType = file.type.split('/')[0];
    let type: Message['type'] = 'file';
    if (fileType === 'image') type = 'image';
    else if (fileType === 'video') type = 'video';

    const storageRef = ref(storage, `chats/${chatId}/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    setShowAttachmentMenu(false);

    uploadTask.on('state_changed', 
      (snapshot) => setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100), 
      (error) => {
        console.error("Upload error", error);
        setUploadProgress(null);
        alert("فشل رفع الملف.");
      }, 
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        setUploadProgress(null);
        try {
          const msgData = {
            chatId,
            text: type === 'image' ? 'Sent a photo' : type === 'video' ? 'Sent a video' : `Sent a file: ${file.name}`,
            fileUrl: downloadURL,
            fileName: file.name,
            senderId: auth.currentUser!.uid,
            senderName: auth.currentUser!.displayName || 'Me',
            timestamp: serverTimestamp(),
            type
          };
          await addDoc(collection(db, 'chats', chatId, 'messages'), msgData);
          await setDoc(doc(db, 'chats', chatId), {
            lastMessage: msgData.text,
            lastMessageTime: serverTimestamp(),
            lastMessageSender: auth.currentUser!.displayName
          }, { merge: true });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages`);
        }
      }
    );
  };

  const displayName = chatData?.type === 'group' ? chatData.name : otherUser?.name || 'Chat';
  const avatarUrl = chatData?.type === 'group' 
    ? `https://api.dicebear.com/7.x/initials/svg?seed=${chatData.name}` 
    : otherUser?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${chatId}`;

  return (
    <div className="h-full flex flex-col min-w-0">
      <header className="h-[60px] bg-white px-4 flex items-center justify-between border-b border-gray-200 flex-shrink-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="md:hidden p-2 -mr-2 text-gray-400 hover:bg-gray-100 rounded-full">
            <ArrowRight size={20} />
          </button>
          <img src={avatarUrl} className="w-10 h-10 rounded-full border border-gray-200" alt={displayName} />
          <div className="flex flex-col">
            <h3 className="text-[14px] font-semibold text-gray-800 leading-none mb-0.5 flex items-center gap-1">
              {displayName}
              {otherUser?.email === 'elpoppr2010@gmail.com' && <span className="text-[10px] bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-full">المبرمج 👑</span>}
            </h3>
            <span className={`text-[10px] ${otherUser?.online ? 'text-green-500 font-medium' : 'text-gray-400 font-light'}`}>
              {otherUser?.online ? 'متصل الآن' : otherUser?.lastSeen ? 'آخر ظهور ' + format(otherUser.lastSeen.toDate(), 'HH:mm', { locale: ar }) : ''}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4 text-gray-400">
          <button onClick={() => { setCallType('audio'); setIsCallOpen(true); }} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><Phone size={18} /></button>
          <button onClick={() => { setCallType('video'); setIsCallOpen(true); }} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><Video size={20} /></button>
          <div className="relative">
            <button onClick={() => setShowMenu(!showMenu)} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><MoreVertical size={18} /></button>
            <AnimatePresence>
              {showMenu && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute left-0 top-full mt-2 w-48 bg-white shadow-xl rounded-lg border border-gray-100 py-2 z-50 flex flex-col"
                >
                  <button onClick={handleBlock} className="px-4 py-2 hover:bg-gray-50 flex items-center gap-3 text-red-500 text-sm">
                    <UserMinus size={16} /> {hasBlockedOther ? 'إلغاء حظر المستخدم' : 'حظر المستخدم'}
                  </button>
                  <button onClick={handleReport} className="px-4 py-2 hover:bg-gray-50 flex items-center gap-3 text-orange-500 text-sm">
                    <ShieldAlert size={16} /> إبلاغ عن المستخدم
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-4 bg-[#efeae2] relative chat-bg custom-scrollbar">
        {messages.map((msg, index) => {
          const isMe = msg.senderId === auth.currentUser?.uid;
          const showDate = index === 0 || 
            (msg.timestamp?.toDate && messages[index-1].timestamp?.toDate && 
             format(msg.timestamp.toDate(), 'yyyy-MM-dd') !== format(messages[index-1].timestamp.toDate(), 'yyyy-MM-dd'));

          return (
            <div key={msg.id} className="flex flex-col">
              {showDate && msg.timestamp && (
                <div className="flex justify-center my-6">
                  <span className="px-3 py-1 bg-white/80 rounded-md text-[10px] text-gray-500 uppercase tracking-widest shadow-sm border border-gray-100">
                    {format(msg.timestamp.toDate(), 'MMMM d, yyyy', { locale: ar })}
                  </span>
                </div>
              )}
              <div className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`max-w-[75%] px-3 py-1.5 rounded-lg shadow-sm relative group border transition-all ${
                    isMe 
                    ? 'bg-[#dcf8c6] text-gray-800 rounded-tr-none border-[#c5e4ae]' 
                    : 'bg-white text-gray-800 rounded-tl-none border-gray-100'
                  }`}
                >
                  {msg.type === 'image' && (
                    <div className="mb-2 max-w-sm rounded-lg overflow-hidden border border-gray-100">
                      <img src={msg.fileUrl} className="w-full h-auto object-cover max-h-72" alt="Sent" />
                    </div>
                  )}

                  {msg.type === 'video' && (
                    <div className="mb-2 max-w-sm rounded-lg overflow-hidden border border-gray-100 bg-black">
                      <video src={msg.fileUrl} controls className="w-full max-h-72" />
                    </div>
                  )}

                  {msg.type === 'file' && (
                    <a href={msg.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg mb-2 text-indigo-600">
                      <FileIcon size={24} />
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-medium truncate">{msg.fileName}</span>
                        <span className="text-[10px] text-gray-400">ملف</span>
                      </div>
                    </a>
                  )}

                  {msg.type === 'audio' && (
                    <div className="mb-2 p-2 bg-gray-50 rounded-lg border border-gray-100 min-w-[200px]">
                      <audio src={msg.fileUrl} controls className="h-10 w-full" />
                    </div>
                  )}

                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words font-light">{msg.text}</p>
                  
                  <div className={`flex justify-end items-center gap-1 mt-1 ${isMe ? 'text-gray-500' : 'text-gray-400'}`}>
                    <span className="text-[9px] font-light">
                      {msg.timestamp ? format(msg.timestamp.toDate(), 'HH:mm') : '--:--'}
                    </span>
                    {isMe && (
                      <span className={`${msg.readBy && Object.keys(msg.readBy).length > 1 ? 'text-blue-500' : 'text-gray-400'}`}>
                        <div className="flex -space-x-1">
                          <Check size={10} />
                          <Check size={10} />
                        </div>
                      </span>
                    )}
                  </div>
                </motion.div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      <footer className="bg-[#f0f2f5] p-3 flex flex-col gap-2 border-t border-gray-200 relative">
        {showEmojiPicker && (
          <div className="absolute bottom-full mb-2 right-0 z-50">
            <EmojiPicker 
              onEmojiClick={(emojiData) => {
                setInputText(prev => prev + emojiData.emoji);
                setShowEmojiPicker(false);
              }}
              theme={Theme.LIGHT}
              lazyLoadEmojis={true}
            />
          </div>
        )}

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-gray-400">
            <button 
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className={`p-2 hover:bg-gray-200 rounded-full transition-colors ${showEmojiPicker ? 'text-indigo-600 bg-gray-200' : ''}`}
            >
              <Smile size={22} />
            </button>
            <div className="relative">
              <button 
                onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
                className={`p-2 hover:bg-gray-200 rounded-full transition-colors ${showAttachmentMenu ? 'text-indigo-600 bg-gray-200' : ''}`}
              >
                <Paperclip size={22} />
              </button>
              <AnimatePresence>
                {showAttachmentMenu && (
                  <motion.div initial={{ scale: 0.8, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.8, opacity: 0, y: 10 }} className="absolute bottom-full mb-4 right-0 w-48 bg-white shadow-2xl rounded-2xl border border-gray-100 p-2 z-50 flex flex-col gap-1">
                    <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-3 p-3 hover:bg-indigo-50 rounded-xl transition-colors text-gray-700 hover:text-indigo-600">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600"><ImageIcon size={20} /></div>
                      <span className="text-sm font-medium">صور وفيديو</span>
                    </button>
                    <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-3 p-3 hover:bg-indigo-50 rounded-xl transition-colors text-gray-700 hover:text-indigo-600">
                      <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center text-purple-600"><FileIcon size={20} /></div>
                      <span className="text-sm font-medium">مستند</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
          </div>
          
          {uploadProgress !== null && (
            <div className="absolute top-0 left-0 right-0 h-1 bg-gray-200 z-50">
              <motion.div className="h-full bg-indigo-600" initial={{ width: 0 }} animate={{ width: `${uploadProgress}%` }} />
            </div>
          )}
          
          <form onSubmit={handleSend} className="flex-1">
            {isRecording ? (
              <div className="w-full bg-white text-red-600 rounded-lg px-4 py-2 flex items-center justify-between shadow-sm border border-red-100">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
                  <span className="text-xs font-bold font-mono">{Math.floor(recordingTime / 60)}:{(recordingTime % 60).toString().padStart(2, '0')}</span>
                </div>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => stopRecording(true)} className="text-gray-400 hover:text-red-500"><X size={18} /></button>
                  <span className="text-xs text-gray-500">جاري تسجيل...</span>
                </div>
              </div>
            ) : (
              <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="اكتب رسالتك هنا..." className="w-full bg-white text-gray-800 rounded-lg px-4 py-2.5 outline-none text-sm shadow-sm focus:ring-1 focus:ring-indigo-100 font-light" />
            )}
          </form>

          <button type="button" onClick={() => { if (inputText.trim()) handleSend(); else if (isRecording) stopRecording(); else startRecording(); }} className={`p-2.5 rounded-full transition-all shadow-md active:scale-95 ${isRecording ? 'bg-red-600 text-white animate-pulse' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>
            {inputText.trim() ? <Send size={20} className="transform rotate-90" /> : isRecording ? <Square size={20} /> : <Mic size={20} />}
          </button>
        </div>
      </footer>
      
      <CallOverlay isOpen={isCallOpen} type={callType} user={otherUser} onClose={() => setIsCallOpen(false)} />
    </div>
  );
}
