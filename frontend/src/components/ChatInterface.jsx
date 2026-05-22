import React, { useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Send, Scale, FileText, ArrowRight, CornerDownRight, X, Sparkles, MessageCircle } from 'lucide-react';

const ChatInterface = ({ preloadedQuery, clearPreloadedQuery }) => {
  const { user, API_URL } = useContext(AuthContext);
  const [messages, setMessages] = useState([
    {
      sender: 'assistant',
      text: 'Hello! I am your AI Legal Assistant. Select a document below or search across all uploads. Ask me to find termination clauses, summarize terms, or answer specific legal questions.',
      sources: [],
    },
  ]);
  const [query, setQuery] = useState('');
  const [documents, setDocuments] = useState([]);
  const [selectedDoc, setSelectedDoc] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeSource, setActiveSource] = useState(null); // Selected source for popover modal

  const chatEndRef = useRef(null);

  // Fetch list of documents for selector dropdown
  const fetchDocuments = async () => {
    if (!user) return;
    try {
      const response = await fetch(`${API_URL}/documents`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await response.json();
      if (Array.isArray(data)) {
        // Only allow searching across fully processed files
        setDocuments(data.filter(doc => doc.status === 'processed'));
      }
    } catch (error) {
      console.error('Error fetching documents for selector:', error);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [user]);

  // Load query passed from Dashboard
  useEffect(() => {
    if (preloadedQuery) {
      // 1. Set document scope if query details a document ID
      if (preloadedQuery.documentId) {
        setSelectedDoc(preloadedQuery.documentId);
      }
      
      // 2. Append history message
      const historyUserMsg = {
        sender: 'user',
        text: preloadedQuery.query,
      };
      const historyAssistantMsg = {
        sender: 'assistant',
        text: preloadedQuery.response,
        sources: preloadedQuery.sources || [],
      };

      setMessages([
        {
          sender: 'assistant',
          text: 'Hello! Here is the response retrieved from your history log.',
        },
        historyUserMsg,
        historyAssistantMsg
      ]);
      
      clearPreloadedQuery();
    }
  }, [preloadedQuery]);

  // Scroll to bottom whenever messages change
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!query.trim() || loading) return;

    const userQuery = query.trim();
    setQuery('');
    setLoading(true);

    // Add user message to UI
    setMessages(prev => [...prev, { sender: 'user', text: userQuery }]);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          query: userQuery,
          documentId: selectedDoc || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Error executing search query');
      }

      // Add assistant response to UI
      setMessages(prev => [
        ...prev,
        {
          sender: 'assistant',
          text: data.response,
          sources: data.sources || [],
        },
      ]);
    } catch (error) {
      setMessages(prev => [
        ...prev,
        {
          sender: 'assistant',
          text: `⚠️ Error matching RAG chunks: ${error.message}. Please verify your server connection and Gemini API config.`,
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSourceClick = (source) => {
    setActiveSource(source);
  };

  const closeSourcePopover = () => {
    setActiveSource(null);
  };

  return (
    <div className="chat-layout">
      {/* Scope Selector Bar */}
      <div className="chat-controls">
        <label className="control-label" htmlFor="doc-scope-select">Search Scope:</label>
        <select
          id="doc-scope-select"
          className="doc-select"
          value={selectedDoc}
          onChange={(e) => setSelectedDoc(e.target.value)}
        >
          <option value="">All Uploaded Documents</option>
          {documents.map((doc) => (
            <option key={doc._id} value={doc._id}>
              📄 {doc.name}
            </option>
          ))}
        </select>
        
        {documents.length === 0 && (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            (Upload files on Dashboard first to unlock specific document scopes)
          </span>
        )}
      </div>

      {/* Messages Feed */}
      <div className="chat-messages">
        {messages.map((msg, index) => (
          <div className={`msg-wrapper ${msg.sender}`} key={index}>
            <div className="msg-header">
              {msg.sender === 'user' ? 'You' : 'LexiBot Assistant'}
            </div>
            
            <div className="msg-bubble">
              {msg.text}
              
              {/* Sources displays */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="sources-section">
                  <div className="sources-title">
                    <Sparkles size={12} style={{ color: '#06b6d4' }} />
                    <span>Sources Found ({msg.sources.length})</span>
                  </div>
                  <div className="sources-list">
                    {msg.sources.map((src, idx) => (
                      <button
                        className="source-tag"
                        key={idx}
                        onClick={() => handleSourceClick(src)}
                        title="Click to view extracted clause text"
                      >
                        {src.documentName} (Page {src.pageNumber})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {loading && (
          <div className="msg-wrapper assistant">
            <div className="msg-header">LexiBot Assistant</div>
            <div className="msg-bubble" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div className="loading-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Searching clauses and writing answer...</span>
            </div>
          </div>
        )}
        
        <div ref={chatEndRef} />
      </div>

      {/* Input Form */}
      <div className="chat-input-area">
        <form className="chat-form" onSubmit={handleSubmit}>
          <textarea
            className="chat-input"
            placeholder="Type a legal query (e.g. 'What is the privacy policy?' or 'Find the termination clause')..."
            rows="1"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />
          <button
            type="submit"
            className="chat-submit-btn"
            disabled={!query.trim() || loading}
          >
            <Send size={18} color="#ffffff" />
          </button>
        </form>
      </div>

      {/* Source Popover Modal */}
      {activeSource && (
        <div className="source-popover-overlay" onClick={closeSourcePopover}>
          <div className="source-popover" onClick={(e) => e.stopPropagation()}>
            <div className="popover-header">
              <span className="popover-title">
                {activeSource.documentName} — Page {activeSource.pageNumber}
              </span>
              <button className="popover-close" onClick={closeSourcePopover}>
                <X size={20} />
              </button>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginBottom: '12px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <CornerDownRight size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>Matching text extracted from original document:</span>
            </div>
            
            <div className="popover-content">
              {activeSource.text}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatInterface;
