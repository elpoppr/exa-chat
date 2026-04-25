import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, where, onSnapshot, orderBy, doc } from 'firebase/firestore';
import { formatDistanceToNow } from 'date-fns';
import { ar } from 'date-fns/locale';

interface Chat {
  id: string;
  name?: string;
  type: 'private' | 'group';
  lastMessage?: string;
  lastMessageTime?: any;
  lastMessageSender?: string;
  members: Record<string, boolean>;
}

interface ChatCardProps {
  chat: Chat;
  isActive: boolean;
  onClick: () => void;
}

export function ChatList({ activeChatId, onSelectChat }: { activeChatId: string | null, onSelectChat: (id: string) => void }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'chats'),
      where(`members.${auth.currentUser.uid}`, '==', true),
      orderBy('lastMessageTime', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let chatData: Chat[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Chat));

      // Separate pinned chats
      const pinned: Chat[] = [];
      const others: Chat[] = [];

      chatData.forEach(chat => {
        const otherUid = Object.keys(chat.members).find(uid => uid !== auth.currentUser?.uid);
        if (otherUid === 'ADMIN_UID' || otherUid === 'AI_BOT_UID') {
          pinned.push(chat);
        } else {
          others.push(chat);
        }
      });

      setChats([...pinned, ...others]);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) return null;

  return (
    <div className="bg-white">
      {chats.map((chat) => (
        <ChatCard 
          key={chat.id} 
          chat={chat} 
          isActive={activeChatId === chat.id} 
          onClick={() => onSelectChat(chat.id)} 
        />
      ))}
      {chats.length === 0 && (
        <div className="p-12 text-center text-gray-400 text-sm font-light">
          لا توجد محادثات نشطة بعد. ابدأ واحدة جديدة!
        </div>
      )}
    </div>
  );
}

const ChatCard: React.FC<ChatCardProps> = ({ chat, isActive, onClick }) => {
  const [otherUser, setOtherUser] = useState<any>(null);

  useEffect(() => {
    if (chat.type === 'private') {
      const otherUid = Object.keys(chat.members).find(uid => uid !== auth.currentUser?.uid);
      if (otherUid) {
        onSnapshot(doc(db, 'users', otherUid), (doc) => {
          setOtherUser(doc.data());
        });
      }
    }
  }, [chat]);

  const isProgrammer = otherUser?.email === 'elpoppr2010@gmail.com';
  const displayName = chat.type === 'group' ? chat.name : (isProgrammer ? `${otherUser?.name} 👑` : otherUser?.name || 'Loading...');
  const avatarUrl = chat.type === 'group' 
    ? `https://api.dicebear.com/7.x/initials/svg?seed=${chat.name}` 
    : otherUser?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${chat.id}`;

  const timeLabel = chat.lastMessageTime 
    ? formatDistanceToNow(chat.lastMessageTime.toDate(), { addSuffix: false, locale: ar })
    : '';

  return (
    <div 
      onClick={onClick}
      className={`flex items-center gap-4 p-4 cursor-pointer transition-all border-b border-gray-100 ${isActive ? 'bg-[#f0f2f5]' : 'hover:bg-gray-50'}`}
    >
      <div className="relative flex-shrink-0">
        <img src={avatarUrl} className="w-12 h-12 rounded-full shadow-sm" alt={displayName} />
        {otherUser?.online && (
          <div className="absolute bottom-0 left-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
        )}
      </div>
      <div className="flex-1 min-width-0 h-full flex flex-col justify-center">
        <div className="flex justify-between items-baseline mb-0.5">
          <h3 className="font-semibold text-gray-800 truncate text-sm">{displayName}</h3>
          <span className="text-[10px] text-gray-400 font-light">{timeLabel}</span>
        </div>
        <div className="flex items-center gap-1">
          <p className={`text-xs truncate flex-1 font-light ${isActive ? 'text-gray-600' : 'text-gray-500'}`}>
            {chat.lastMessageSender && chat.type === 'group' && (
              <span className="font-medium text-gray-700">{chat.lastMessageSender}: </span>
            )}
            {chat.lastMessage || 'ابدأ المحادثة الآن...'}
          </p>
        </div>
      </div>
    </div>
  );
}


