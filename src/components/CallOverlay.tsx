import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, User, Maximize2, Minimize2 } from 'lucide-react';

interface CallOverlayProps {
  isOpen: boolean;
  type: 'audio' | 'video';
  user: any;
  onClose: () => void;
}

export function CallOverlay({ isOpen, type, user, onClose }: CallOverlayProps) {
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(type === 'audio');
  const [callDuration, setCallDuration] = useState(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (isOpen) {
      setCallDuration(0);
      timerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-md">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className={`relative w-full h-full flex flex-col items-center justify-between p-8 ${isFullScreen ? '' : 'max-w-4xl max-h-[80vh] rounded-3xl overflow-hidden shadow-2xl bg-[#111b21]'}`}
      >
        {/* Background/Video Area */}
        <div className="absolute inset-0 z-0 flex items-center justify-center">
          {!isVideoOff && type === 'video' ? (
            <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-500">
               <Video size={120} className="opacity-10" />
               <p className="absolute bottom-10">جاري الاتصال بالفيديو...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-6">
              <motion.div 
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="w-32 h-32 rounded-full border-4 border-indigo-500 overflow-hidden shadow-2xl"
              >
                <img src={user?.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${user?.name}`} className="w-full h-full" alt="" />
              </motion.div>
              <div className="text-center">
                <h2 className="text-2xl font-bold text-white mb-2">{user?.name}</h2>
                <p className="text-indigo-400 font-mono">{formatDuration(callDuration)}</p>
                <p className="text-gray-400 text-sm mt-4">جاري الاتصال...</p>
              </div>
            </div>
          )}
        </div>

        {/* Top Controls */}
        <div className="w-full flex items-center justify-between z-10">
          <button onClick={() => setIsFullScreen(!isFullScreen)} className="p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all">
            {isFullScreen ? <Minimize2 size={24} /> : <Maximize2 size={24} />}
          </button>
          <div className="flex items-center gap-2 bg-black/40 px-4 py-2 rounded-full border border-white/10">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
            <span className="text-white text-xs font-bold uppercase tracking-widest">Live Call</span>
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="flex items-center gap-6 z-10 mb-8 bg-white/10 backdrop-blur-xl px-10 py-5 rounded-full border border-white/20 shadow-2xl">
          <button 
            onClick={() => setIsMuted(!isMuted)} 
            className={`p-5 rounded-full transition-all hover:scale-110 active:scale-95 ${isMuted ? 'bg-red-500 text-white shadow-lg shadow-red-500/30' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {isMuted ? <MicOff size={28} /> : <Mic size={28} />}
          </button>
          
          <button 
            onClick={onClose} 
            className="p-8 bg-red-600 text-white rounded-full hover:bg-red-700 hover:scale-110 active:scale-95 transition-all shadow-2xl shadow-red-900/60 ring-4 ring-red-600/20"
          >
            <PhoneOff size={40} />
          </button>

          {type === 'video' && (
            <button 
              onClick={() => setIsVideoOff(!isVideoOff)} 
              className={`p-5 rounded-full transition-all hover:scale-110 active:scale-95 ${isVideoOff ? 'bg-red-500 text-white shadow-lg shadow-red-500/30' : 'bg-white/10 text-white hover:bg-white/20'}`}
            >
              {isVideoOff ? <VideoOff size={28} /> : <Video size={28} />}
            </button>
          )}

          {type === 'audio' && (
             <button 
              className="p-5 bg-white/10 text-white hover:bg-white/20 rounded-full transition-all hover:scale-110 active:scale-95"
            >
              <Maximize2 size={28} />
            </button>
          )}
        </div>

        {/* Floating Mini Window (Self View) */}
        {!isVideoOff && type === 'video' && (
          <motion.div 
            drag
            dragConstraints={{ left: -100, right: 100, top: -100, bottom: 100 }}
            className="absolute top-24 right-8 w-32 h-44 bg-gray-900 rounded-xl border border-white/20 shadow-2xl overflow-hidden cursor-move"
          >
            <div className="w-full h-full flex items-center justify-center text-gray-700 bg-gray-800">
              <User size={32} />
            </div>
            <div className="absolute bottom-2 left-2 text-[10px] text-white bg-black/40 px-1 rounded">أنت</div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
