import React, { useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { UploadCloud, FileText, Trash2, Calendar, FileCode, CheckCircle, AlertCircle, Loader, MessageSquare, CornerDownRight } from 'lucide-react';

const Dashboard = ({ onSelectHistoryQuery }) => {
  const { user, API_URL } = useContext(AuthContext);
  const [documents, setDocuments] = useState([]);
  const [history, setHistory] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [expandedHistory, setExpandedHistory] = useState({}); // Track expanded history items
  const fileInputRef = useRef(null);

  // Fetch documents and query history
  const fetchData = async () => {
    if (!user) return;
    try {
      const headers = { Authorization: `Bearer ${user.token}` };
      
      const docRes = await fetch(`${API_URL}/documents`, { headers });
      const docs = await docRes.json();
      setDocuments(Array.isArray(docs) ? docs : []);

      const histRes = await fetch(`${API_URL}/chat/history`, { headers });
      const hist = await histRes.json();
      setHistory(Array.isArray(hist) ? hist : []);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  // Set up polling interval to check document processing status
  useEffect(() => {
    const hasProcessing = documents.some(doc => doc.status === 'processing');
    if (!hasProcessing) return;

    const interval = setInterval(() => {
      fetchData();
    }, 3000); // Check every 3 seconds

    return () => clearInterval(interval);
  }, [documents]);

  const formatBytes = (bytes, decimals = 2) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleUpload(files[0]);
    }
  };

  const handleFileSelect = (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      handleUpload(files[0]);
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current.click();
  };

  const handleUpload = async (file) => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setUploadError('Only PDF documents are supported.');
      return;
    }

    setUploadError('');
    setUploading(true);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_URL}/documents/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Upload failed');
      }

      // Add to list and clear uploading state
      setDocuments(prev => [data, ...prev]);
    } catch (error) {
      setUploadError(error.message || 'Error uploading file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDeleteDocument = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this document and all its text embeddings?')) return;
    
    try {
      const response = await fetch(`${API_URL}/documents/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      if (response.ok) {
        setDocuments(prev => prev.filter(doc => doc._id !== id));
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to delete document');
      }
    } catch (error) {
      console.error('Error deleting document:', error);
    }
  };

  const handleDeleteHistory = async (id, e) => {
    e.stopPropagation();
    try {
      const response = await fetch(`${API_URL}/chat/history/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      if (response.ok) {
        setHistory(prev => prev.filter(item => item._id !== id));
      }
    } catch (error) {
      console.error('Error deleting query history:', error);
    }
  };

  const toggleExpandHistory = (id) => {
    setExpandedHistory(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  return (
    <>
      <div className="view-header">
        <div>
          <h2 className="view-title">Dashboard</h2>
          <p className="view-subtitle">Manage legal files and review your query log</p>
        </div>
      </div>

      <div className="view-body">
        <div className="dashboard-grid">
          {/* Document Section */}
          <div className="dash-card">
            <h3 className="dash-card-title">
              <FileText size={20} color="#6366f1" />
              <span>Legal Documents ({documents.length})</span>
            </h3>

            {/* Drag & Drop Area */}
            <div
              className="upload-zone"
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={triggerFileSelect}
            >
              <input
                type="file"
                className="file-input"
                accept=".pdf"
                ref={fileInputRef}
                onChange={handleFileSelect}
                disabled={uploading}
              />
              {uploading ? (
                <>
                  <Loader className="spinner" size={32} />
                  <span className="upload-text">Processing Document...</span>
                  <span className="upload-subtext">Extracting text & writing vectors</span>
                </>
              ) : (
                <>
                  <UploadCloud className="upload-icon" size={36} />
                  <span className="upload-text">Drag & drop your PDF file here</span>
                  <span className="upload-subtext">or click to browse from explorer</span>
                </>
              )}
            </div>

            {uploadError && (
              <div className="auth-error" style={{ marginBottom: '16px', padding: '8px' }}>
                {uploadError}
              </div>
            )}

            {/* Document List */}
            <div className="file-list-container">
              {documents.length === 0 ? (
                <div className="empty-state">
                  <FileCode size={36} style={{ strokeWidth: 1.5 }} />
                  <span>No documents uploaded yet.</span>
                  <span style={{ fontSize: '0.8rem' }}>Upload a PDF to begin legal analysis.</span>
                </div>
              ) : (
                documents.map(doc => (
                  <div className="file-item" key={doc._id}>
                    <div className="file-info">
                      <FileText size={20} color={doc.status === 'processed' ? '#06b6d4' : '#64748b'} />
                      <div className="file-info-text" style={{ overflow: 'hidden' }}>
                        <div className="file-name" title={doc.name}>{doc.name}</div>
                        <div className="file-meta">
                          {formatBytes(doc.size)} • {formatDate(doc.uploadDate)}
                        </div>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span className={`status-badge ${doc.status}`}>
                        {doc.status}
                      </span>
                      <button
                        className="delete-file-btn"
                        onClick={(e) => handleDeleteDocument(doc._id, e)}
                        title="Delete Document"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* History Section */}
          <div className="dash-card">
            <h3 className="dash-card-title">
              <MessageSquare size={20} color="#06b6d4" />
              <span>Query History ({history.length})</span>
            </h3>

            <div className="history-list">
              {history.length === 0 ? (
                <div className="empty-state">
                  <MessageSquare size={36} style={{ strokeWidth: 1.5 }} />
                  <span>No queries in history yet.</span>
                  <span style={{ fontSize: '0.8rem' }}>Navigate to "Legal Chat" to ask questions.</span>
                </div>
              ) : (
                history.map(item => {
                  const isExpanded = !!expandedHistory[item._id];
                  return (
                    <div
                      className="history-item"
                      key={item._id}
                      onClick={() => toggleExpandHistory(item._id)}
                    >
                      <div className="history-query" title={item.query}>{item.query}</div>
                      
                      {!isExpanded ? (
                        <div className="history-response">{item.response}</div>
                      ) : (
                        <div style={{ animation: 'fadeIn 0.2s ease-out' }}>
                          <div style={{ fontSize: '0.85rem', lineHeight: '1.5', color: '#f8fafc', whiteSpace: 'pre-wrap', marginTop: '4px', background: 'rgba(0,0,0,0.2)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            {item.response}
                          </div>
                          
                          {item.sources && item.sources.length > 0 && (
                            <div style={{ marginTop: '12px' }}>
                              <div style={{ fontSize: '0.75rem', fontWeight: '600', textTransform: 'uppercase', color: '#06b6d4', marginBottom: '6px' }}>
                                Matching Sources
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {item.sources.map((src, i) => (
                                  <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: 'rgba(6, 182, 212, 0.08)', border: '1px solid rgba(6, 182, 212, 0.2)', color: '#06b6d4', fontSize: '0.72rem', padding: '2px 8px', borderRadius: '4px' }}>
                                    {src.documentName} (Pg {src.pageNumber})
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectHistoryQuery(item);
                            }}
                            style={{ alignSelf: 'flex-start', marginTop: '12px', background: 'transparent', border: '1px solid var(--color-primary)', color: 'var(--color-primary)', padding: '4px 10px', borderRadius: '4px', fontSize: '0.75rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '500' }}
                          >
                            <CornerDownRight size={12} />
                            Open in Chat
                          </button>
                        </div>
                      )}

                      <div className="history-date">{formatDate(item.createdAt)}</div>
                      
                      <button
                        className="delete-history-btn"
                        onClick={(e) => handleDeleteHistory(item._id, e)}
                        title="Delete Query"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;
