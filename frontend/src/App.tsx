import { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  Cpu, 
  Terminal,
  Calculator,
  Search,
  AlertCircle,
  Plus,
  MessageSquare,
  Trash2,
  Copy,
  Check
} from 'lucide-react';
import './App.css';

interface ToolStep {
  tool: string;
  input: any;
  output: string;
  log?: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  steps?: ToolStep[];
  isError?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
}

const BACKEND_URL = 'https://honest-frogs-switch.loca.lt/api/chat';

// A modern pre-formatted code block with custom Copy button
function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  return (
    <div className="code-block-container">
      <div className="code-block-header">
        <span>{language.toUpperCase() || 'CODE'}</span>
        <button className="code-copy-btn" onClick={handleCopy}>
          {copied ? (
            <>
              <Check size={12} style={{ color: '#10a37f' }} />
              <span style={{ color: '#10a37f' }}>Copied!</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});
  
  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load sessions from localStorage on startup
  useEffect(() => {
    const savedSessions = localStorage.getItem('aether_agent_sessions');
    const savedActiveId = localStorage.getItem('aether_agent_active_id');

    if (savedSessions && savedActiveId) {
      try {
        const parsedSessions = JSON.parse(savedSessions);
        setSessions(parsedSessions);
        setActiveSessionId(savedActiveId);
        return;
      } catch (e) {
        console.error('Failed to parse saved sessions:', e);
      }
    }

    // Default empty session
    const defaultSessionId = Date.now().toString();
    const defaultSession: ChatSession = {
      id: defaultSessionId,
      title: 'New Conversation',
      messages: []
    };
    setSessions([defaultSession]);
    setActiveSessionId(defaultSessionId);
  }, []);

  // Save sessions to localStorage when updated
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem('aether_agent_sessions', JSON.stringify(sessions));
    }
  }, [sessions]);

  // Save activeSessionId to localStorage when updated
  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem('aether_agent_active_id', activeSessionId);
    }
  }, [activeSessionId]);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];
  const messages = activeSession ? activeSession.messages : [];

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Auto-grow textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const toggleSteps = (messageId: string) => {
    setExpandedSteps(prev => ({
      ...prev,
      [messageId]: !prev[messageId]
    }));
  };

  const handleNewChat = () => {
    const newSessionId = Date.now().toString();
    const newSession: ChatSession = {
      id: newSessionId,
      title: 'New Conversation',
      messages: []
    };
    setSessions(prev => [...prev, newSession]);
    setActiveSessionId(newSessionId);
    setInput('');
  };

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid switching session
    const remaining = sessions.filter(s => s.id !== sessionId);

    if (remaining.length === 0) {
      const defaultId = Date.now().toString();
      const defaultSession: ChatSession = {
        id: defaultId,
        title: 'New Conversation',
        messages: []
      };
      setSessions([defaultSession]);
      setActiveSessionId(defaultId);
      return;
    }

    setSessions(remaining);
    if (activeSessionId === sessionId) {
      setActiveSessionId(remaining[0].id);
    }
  };

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    const userMessageText = textToSend;
    setInput('');
    setIsLoading(true);

    const userMsgId = Date.now().toString();
    const newUserMessage: Message = {
      id: userMsgId,
      role: 'user',
      content: userMessageText
    };

    // Update active session messages & dynamic title renaming on first message
    setSessions(prev => 
      prev.map(s => {
        if (s.id === activeSessionId) {
          const isFirstMessage = s.messages.length === 0;
          const firstLine = userMessageText.split('\n')[0];
          const newTitle = isFirstMessage 
            ? (firstLine.length > 22 ? firstLine.substring(0, 22) + '...' : firstLine)
            : s.title;
          return {
            ...s,
            title: newTitle,
            messages: [...s.messages, newUserMessage]
          };
        }
        return s;
      })
    );

    try {
      const historyPayload = messages.map(msg => ({
        role: msg.role,
        content: msg.content
      }));

      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: userMessageText,
          history: historyPayload
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to get response from agent server.');
      }

      const agentMsgId = (Date.now() + 1).toString();
      const newAgentMessage: Message = {
        id: agentMsgId,
        role: 'assistant',
        content: data.output,
        steps: data.steps
      };

      setSessions(prev => 
        prev.map(s => {
          if (s.id === activeSessionId) {
            return {
              ...s,
              messages: [...s.messages, newAgentMessage]
            };
          }
          return s;
        })
      );

      if (data.steps && data.steps.length > 0) {
        setExpandedSteps(prev => ({ ...prev, [agentMsgId]: true }));
      }
    } catch (error: any) {
      console.error('Chat error:', error);
      const errorMsgId = (Date.now() + 1).toString();
      const errorMsg: Message = {
        id: errorMsgId,
        role: 'assistant',
        content: `Error: ${error.message || 'Unable to connect to the agent backend server.'}`,
        isError: true
      };
      setSessions(prev => 
        prev.map(s => {
          if (s.id === activeSessionId) {
            return {
              ...s,
              messages: [...s.messages, errorMsg]
            };
          }
          return s;
        })
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(input);
    }
  };

  const getToolIcon = (toolName: string) => {
    if (toolName.toLowerCase().includes('calculator')) {
      return <Calculator size={12} />;
    }
    return <Search size={12} />;
  };

  const formatInputObject = (inputObj: any): string => {
    if (typeof inputObj === 'object') {
      return JSON.stringify(inputObj);
    }
    return String(inputObj);
  };

  // Safe client-side markdown formatter parsing bolding & codeblocks
  const parseMarkdown = (text: string) => {
    const parts = text.split(/(```[\s\S]*?```)/g);
    
    return parts.map((part, index) => {
      if (part.startsWith('```')) {
        const match = part.match(/```(\w*)\n([\s\S]*?)```/);
        const language = match ? match[1] : 'code';
        const code = match ? match[2] : part.slice(3, -3);
        return (
          <CodeBlock key={index} language={language} code={code} />
        );
      }
      
      return (
        <span 
          key={index} 
          dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(part) }} 
        />
      );
    });
  };

  const formatInlineMarkdown = (text: string): string => {
    let formatted = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    
    // Format bold (**text**)
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Format inline code (`code`)
    formatted = formatted.replace(/`(.*?)`/g, '<code class="inline-code">$1</code>');
    
    return formatted;
  };

  const quickActions = [
    { 
      title: "Say Hello", 
      desc: "Introduce yourself and explain your tools",
      text: "Hello! Who are you and what tools do you have?" 
    },
    { 
      title: "Calculate 1523 * 45", 
      desc: "Run standard arithmetic via the Calculator tool",
      text: "Calculate 1523 * 45" 
    },
    { 
      title: "Solve Equation", 
      desc: "Run multi-step algebra calculation",
      text: "Calculate (450 + 23) * (18 / 3) + 72" 
    },
    { 
      title: "SpaceX Starship News", 
      desc: "Search the web using Tavily Search API",
      text: "Search Tavily for the latest news about SpaceX Starship launches" 
    }
  ];

  return (
    <div className="app-wrapper">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <button className="new-chat-btn" onClick={handleNewChat}>
          <Plus size={16} />
          New Chat
        </button>

        <div className="history-section">
          <div className="history-label">Recent Chats</div>
          {sessions.map(s => (
            <div 
              key={s.id} 
              className={`history-item-container ${s.id === activeSessionId ? 'active' : ''}`}
              onClick={() => setActiveSessionId(s.id)}
            >
              <div className="history-item">
                <MessageSquare size={14} style={{ marginRight: '6px', flexShrink: 0 }} />
                <span>{s.title}</span>
              </div>
              <button 
                className="delete-session-btn" 
                onClick={(e) => handleDeleteSession(s.id, e)}
                title="Delete Chat"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="avatar">U</div>
            <div className="user-name">Developer Account</div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="main-chat">
        {/* Header */}
        <header className="main-header">
          <div className="header-model">
            <Cpu size={16} style={{ color: '#10a37f' }} />
            <span>Llama 3.3 70B (Groq)</span>
            <ChevronDown size={14} style={{ color: '#8e8e8f' }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: '#10a37f' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#10a37f', display: 'inline-block' }}></span>
            Online
          </div>
        </header>

        {/* Messages */}
        <div className="messages-container">
          {messages.length === 0 ? (
            <div className="welcome-container">
              <div className="welcome-logo">
                <Sparkles size={24} color="white" />
              </div>
              <h2>How can I help you today?</h2>
              <p className="welcome-subtitle">
                Powered by LangChain, Groq, and custom execution tools
              </p>
              
              <div className="welcome-grid">
                {quickActions.map((action, idx) => (
                  <div 
                    key={idx} 
                    className="welcome-card"
                    onClick={() => handleSendMessage(action.text)}
                  >
                    <div className="welcome-card-title">{action.title}</div>
                    <div className="welcome-card-desc">{action.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            messages.map(msg => (
              <div key={msg.id} className={`message-row ${msg.role}`}>
                <div className="message-inner">
                  {/* Avatar */}
                  <div className={`avatar ${msg.role === 'assistant' ? 'bot' : ''}`}>
                    {msg.role === 'user' ? 'U' : <Sparkles size={16} color="white" />}
                  </div>

                  {/* Body Content */}
                  <div className="message-body">
                    <div className="sender-title">
                      {msg.role === 'user' ? 'You' : "Sohanul's GPT"}
                    </div>

                    <div className="message-text">
                      {msg.isError && <AlertCircle size={16} style={{ display: 'inline', marginRight: '6px', color: '#ef4444', verticalAlign: 'text-bottom' }} />}
                      {parseMarkdown(msg.content)}
                    </div>

                    {/* Agent Steps execution visualizer */}
                    {msg.steps && msg.steps.length > 0 && (
                      <div className="thought-card">
                        <div className={`thought-header ${expandedSteps[msg.id] ? 'expanded' : ''}`} onClick={() => toggleSteps(msg.id)}>
                          <div className="thought-title">
                            <Terminal size={12} style={{ color: '#a855f7' }} />
                            <span>Thought Process ({msg.steps.length} {msg.steps.length === 1 ? 'action' : 'actions'})</span>
                          </div>
                          {expandedSteps[msg.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </div>

                        {expandedSteps[msg.id] && (
                          <div className="thought-body">
                            {msg.steps.map((step, idx) => (
                              <div key={idx} className="tool-run">
                                <div className="tool-header">
                                  {getToolIcon(step.tool)}
                                  <span style={{ marginLeft: '4px' }}>Tool Call: {step.tool}</span>
                                </div>
                                <div className="tool-io">
                                  <span>&gt;_ Input:</span> {formatInputObject(step.input)}
                                </div>
                                <div className="tool-io">
                                  <span>&gt;_ Output:</span> {step.output}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}

          {isLoading && (
            <div className="message-row assistant">
              <div className="message-inner">
                <div className="avatar bot">
                  <Sparkles size={16} color="white" />
                </div>
                <div className="message-body">
                  <div className="sender-title">Sohanul's GPT</div>
                  <div className="thought-card" style={{ marginTop: '0', display: 'inline-block', maxWidth: '300px' }}>
                    <div className="thought-header" style={{ borderBottom: 'none' }}>
                      <div className="thought-title">
                        <div className="thought-spinner"></div>
                        <span>Thinking & using tools...</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Bar */}
        <div className="input-area-fixed">
          <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: '768px' }}>
            <div className="input-box-wrapper">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message Sohanul's GPT..."
                disabled={isLoading}
                rows={1}
              />
              <div className="input-actions">
                <button 
                  type="submit" 
                  className={`input-action-btn ${input.trim() ? 'send-active' : ''}`}
                  disabled={isLoading || !input.trim()}
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </form>
          <div className="disclaimer-text">
            Sohanul's GPT can make mistakes. Verify important info.
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
