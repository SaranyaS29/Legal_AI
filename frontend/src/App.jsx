import React, { useState, useContext } from 'react';
import { AuthProvider, AuthContext } from './context/AuthContext';
import Auth from './components/Auth';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import ChatInterface from './components/ChatInterface';
import { Loader2 } from 'lucide-react';

const AppContent = () => {
  const { user, loading } = useContext(AuthContext);
  const [activeView, setActiveView] = useState('dashboard'); // 'dashboard' or 'chat'
  const [preloadedQuery, setPreloadedQuery] = useState(null);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', width: '100vw', backgroundColor: '#0b0f19', color: '#f8fafc', gap: '16px' }}>
        <Loader2 className="spinner" size={40} style={{ borderTopColor: '#6366f1' }} />
        <span style={{ fontSize: '0.95rem', fontWeight: 500, letterSpacing: '0.5px' }}>Initializing LexiBot Session...</span>
      </div>
    );
  }

  if (!user) {
    return <Auth />;
  }

  const handleSelectHistoryQuery = (historyItem) => {
    setPreloadedQuery(historyItem);
    setActiveView('chat');
  };

  const clearPreloadedQuery = () => {
    setPreloadedQuery(null);
  };

  return (
    <div className="app-container">
      <Sidebar activeView={activeView} setActiveView={setActiveView} />
      
      <main className="main-content">
        {activeView === 'dashboard' ? (
          <Dashboard onSelectHistoryQuery={handleSelectHistoryQuery} />
        ) : (
          <ChatInterface 
            preloadedQuery={preloadedQuery} 
            clearPreloadedQuery={clearPreloadedQuery} 
          />
        )}
      </main>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
