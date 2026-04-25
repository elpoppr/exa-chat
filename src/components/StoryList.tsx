import React, { useState, useEffect } from 'react';
import { db, auth } from '../lib/firebase';
import { collection, query, where, onSnapshot, limit, orderBy } from 'firebase/firestore';
import { Plus, Play } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function StoryList() {
  const [stories, setStories] = useState<any[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, 'stories'),
      where('expiresAt', '>', new Date().getTime()),
      orderBy('timestamp', 'desc'),
      limit(10)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setStories(data);
    });

    return () => unsubscribe();
  }, []);

  return (
    <div className="p-4 bg-white border-b border-gray-100 flex gap-4 overflow-x-auto no-scrollbar items-center">
      <motion.button 
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="flex flex-col items-center gap-1 flex-shrink-0"
      >
        <div className="w-14 h-14 rounded-full border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 relative">
          <img src={auth.currentUser?.photoURL || ''} className="w-12 h-12 rounded-full object-cover grayscale opacity-50" alt="Me" />
          <div className="absolute bottom-0 right-0 bg-[#25D366] rounded-full p-1 border-2 border-white text-white">
            <Plus size={10} strokeWidth={4} />
          </div>
        </div>
        <span className="text-[10px] font-medium text-gray-500">حالتي</span>
      </motion.button>

      {stories.map(story => (
        <button key={story.id} className="flex flex-col items-center gap-1 flex-shrink-0">
          <div className="w-14 h-14 rounded-full border-2 border-[#25D366] p-0.5 shadow-sm">
            <img 
              src={story.imageUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${story.userName}`} 
              className="w-full h-full rounded-full object-cover" 
              alt={story.userName} 
            />
          </div>
          <span className="text-[10px] font-medium text-gray-500 truncate w-14 text-center">{story.userName}</span>
        </button>
      ))}
    </div>
  );
}
