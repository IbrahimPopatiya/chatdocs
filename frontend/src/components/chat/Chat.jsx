import { useState, useEffect } from 'react'
import ConversationList from './ConversationList'
import ChatWindow from './ChatWindow'
import './Chat.css'

const Chat = ({ token }) => {
  const [conversations, setConversations] = useState([])
  const [currentConversation, setCurrentConversation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)

  useEffect(() => {
    fetchConversations()
  }, [])

  const fetchConversations = async () => {
    try {
      const response = await fetch('http://localhost:8000/conversations/', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (!response.ok) {
        throw new Error('Failed to fetch conversations')
      }

      const data = await response.json()
      setConversations(data)
      if (data.length > 0 && !currentConversation) {
        setCurrentConversation(data[0])
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleNewConversation = () => {
    setCurrentConversation(null)
    setError('')
  }

  const handleSelectConversation = (conversation) => {
    setCurrentConversation(conversation)
    setError('')
  }

  const handleNewMessage = async (message, fileId = null) => {
    if (!message.trim() && !fileId) return

    setIsSending(true)
    setError('')
    
    // Optimistically add user message to current conversation
    const newUserMessage = { 
      content: message, 
      is_user: true, 
      timestamp: new Date().toISOString(), 
      id: `temp-user-${Date.now()}` 
    };
    
    if (fileId) {
      // For optimistic UI, we also need to include the image URL in the message
      // This URL is generally available from the backend's /files/{file_id}/download endpoint
      // However, we don't have the full path here directly. For now, we'll add a placeholder
      // The real message with image_url will come from fetchConversations() later.
      newUserMessage.image_url = `http://localhost:8000/files/${fileId}/download`; // Placeholder for optimistic UI
    }

    let updatedConversation;

    if (currentConversation) {
      updatedConversation = {
        ...currentConversation,
        messages: [...currentConversation.messages, newUserMessage],
      };
    } else {
      // For a new conversation, create a temporary one for immediate display
      updatedConversation = {
        id: 'temp-new-conv',
        title: 'New Chat', // Temporary title
        messages: [newUserMessage],
        user_id: -1, // Placeholder
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }
    setCurrentConversation(updatedConversation);

    // Add a temporary AI typing indicator
    const aiTypingIndicator = { 
      content: '...', 
      is_user: false, 
      id: 'ai-typing-indicator', 
      timestamp: new Date().toISOString() 
    };
    setCurrentConversation(prev => ({ 
      ...prev, 
      messages: [...(prev?.messages || []), aiTypingIndicator] 
    }));

    try {
      const response = await fetch('http://localhost:8000/chat/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message,
          conversation_id: currentConversation?.id,
          file_id: fileId // Pass the fileId to the backend
        })
      })

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Failed to send message');
      }

      const responseData = await response.json(); // This is the AI's message
      
      // Replace the typing indicator with the actual AI response
      setCurrentConversation(prev => {
        const newMessages = (prev?.messages || []).filter(msg => msg.id !== 'ai-typing-indicator');
        return {
          ...prev,
          messages: [...newMessages, responseData]
        };
      });

      // Only re-fetch conversations if it was a new conversation to ensure the sidebar updates correctly
      if (!currentConversation) {
        await fetchConversations();
      } else {
        // For existing conversations, just ensure the conversation list in the sidebar is up-to-date
        // This means re-sorting if updated_at changed.
        setConversations(prevConversations => {
          const updatedConvIndex = prevConversations.findIndex(conv => conv.id === currentConversation.id);
          if (updatedConvIndex !== -1) {
            const updatedConv = { ...prevConversations[updatedConvIndex], updated_at: new Date().toISOString() };
            const newConversations = [...prevConversations];
            newConversations[updatedConvIndex] = updatedConv;
            // Re-sort the array
            return newConversations.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
          }
          return prevConversations; // No change needed if conversation not found (shouldn't happen)
        });
      }

    } catch (err) {
      setError(err.message)
      console.error("Error in handleNewMessage:", err);
      // Remove typing indicator on error
      setCurrentConversation(prev => ({ 
        ...prev, 
        messages: (prev?.messages || []).filter(msg => msg.id !== 'ai-typing-indicator') 
      }));
    } finally {
      setIsSending(false)
    }
  }

  const handleFileUpload = () => {
    // No action needed here, as the Files component will refetch on mount
    // and we don't want to display a chat message for file uploads.
  }

  if (loading) {
    return <div className="loading">Loading conversations...</div>
  }

  return (
    <div className="chat-container">
      <ConversationList
        conversations={conversations}
        currentConversation={currentConversation}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
      />
      <ChatWindow
        conversation={currentConversation}
        onSendMessage={handleNewMessage}
        token={token}
        isSending={isSending}
        error={error}
        onFileUpload={handleFileUpload}
      />
    </div>
  )
}

export default Chat 