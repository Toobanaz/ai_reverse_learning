// Dashboard.tsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { v4 as uuidv4 } from 'uuid'
import { DraggableSidebar } from '../components/DraggableSidebar'
import ChatInterface from '../components/ChatInterface'
import { AudienceLevel, Mode } from '../types'
import { useTheme } from '@/contexts/ThemeContext'
import { authenticatedRequest } from '../utils/apiService'

type SavedChat = { id: string; title: string; mode: Mode; audienceLevel: AudienceLevel }

const Dashboard = () => {
  const [audienceLevel, setAudienceLevel] = useState<AudienceLevel>('Beginner')
  const [mode, setMode] = useState<Mode>('Explain')
  const [savedChats, setSavedChats] = useState<SavedChat[]>([])
  const { sidebarPosition } = useTheme()
  

  // 1️⃣ Generate your own sessionId
  const [sessionId, setSessionId] = useState<string>('')
  useEffect(() => {
    if (!sessionId) {
      setSessionId(uuidv4()); // Only set it once on initial load
    }
  }, []);
  
  const handleNewSession = () => {
    setSessionId(uuidv4());
  };

  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await authenticatedRequest('/chats', { signal: controller.signal });
        if (response.ok) setSavedChats(await response.json());
      } catch (error) {
        if (!controller.signal.aborted) console.error('Could not load chats', error);
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 10000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  const getContentStyle = () => {
    switch (sidebarPosition) {
      case 'left': return { marginLeft: '16rem' }
      case 'right': return { marginRight: '16rem' }
      case 'top': return { marginTop: '16rem' }
      case 'bottom': return { marginBottom: '16rem' }
      default: return {}
    }
  }

  return (
    <div className="flex h-dvh flex-col">
      <header className="z-50 flex h-14 shrink-0 items-center border-b bg-background px-4">
        <Link to="/" className="rounded-sm text-lg font-bold text-primary hover:underline" aria-label="AI Reverse Learning home">
          AI Reverse Learning
        </Link>
      </header>
      <div className="flex min-h-0 flex-1">
      <DraggableSidebar
        audienceLevel={audienceLevel}
        mode={mode}
        onAudienceLevelChange={(level) => {
          setAudienceLevel(level);
          setSessionId(uuidv4()); // 🔥 create new session when changing level
        }}
        
        onModeChange={(mode) => {
          setMode(mode);
          setSessionId(uuidv4()); // 🔥 create new session when changing mode
        }}
        
        // 2️⃣ “New Session” just makes a fresh UUID
        onNewSession={handleNewSession}
        onChatSelect={() => {}}
        currentChatId={sessionId}
      />

      <div className="flex min-w-0 flex-grow flex-col" style={getContentStyle()}>
        {savedChats.length > 0 && (
          <select aria-label="Saved sessions" value={savedChats.some(chat => chat.id === sessionId) ? sessionId : ''}
            onChange={event => {
              const chat = savedChats.find(item => item.id === event.target.value);
              if (!chat) return;
              setAudienceLevel(chat.audienceLevel);
              setMode(chat.mode);
              setSessionId(chat.id);
            }}>
            <option value="" disabled>Open a saved session</option>
            {savedChats.map(chat => <option key={chat.id} value={chat.id}>{chat.title}</option>)}
          </select>
        )}
        <ChatInterface
          key={sessionId}
          audienceLevel={audienceLevel}
          mode={mode}
          sessionId={sessionId}         // pass it along
        />
      </div>
      </div>
    </div>
  )
}

export default Dashboard
