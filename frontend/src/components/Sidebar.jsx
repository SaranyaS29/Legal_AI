import React, { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { LayoutDashboard, MessageSquareShare, LogOut, Scale } from 'lucide-react';

const Sidebar = ({ activeView, setActiveView }) => {
  const { user, logout } = useContext(AuthContext);

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.charAt(0).toUpperCase();
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div style={{ color: '#6366f1' }}>
          <Scale size={26} />
        </div>
        <span className="sidebar-logo">LexiBot</span>
      </div>

      <nav className="sidebar-menu">
        <button
          className={`menu-item ${activeView === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveView('dashboard')}
        >
          <LayoutDashboard size={20} />
          <span>Dashboard</span>
        </button>

        <button
          className={`menu-item ${activeView === 'chat' ? 'active' : ''}`}
          onClick={() => setActiveView('chat')}
        >
          <MessageSquareShare size={20} />
          <span>Legal Chat</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <div className="user-profile">
          <div className="user-avatar">
            {getInitials(user?.username)}
          </div>
          <div className="user-info">
            <span className="user-name">{user?.username || 'User'}</span>
            <span className="user-role">Legal Professional</span>
          </div>
        </div>

        <button className="logout-btn" onClick={logout}>
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
