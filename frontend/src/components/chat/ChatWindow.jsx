import { useState, useEffect, useRef } from 'react'
import MessageList from './MessageList'
import MessageInput from './MessageInput'

const ChatWindow = ({ conversation, onSendMessage, token, isSending, error, onFileUpload }) => {
  const messagesEndRef = useRef(null)

  // Messages are now derived directly from the conversation prop
  const messages = conversation?.messages || []

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (messagesEndRef.current) {
          messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 0); // Small delay to ensure DOM update
    });
  };

  useEffect(() => {
    console.log('ChatWindow useEffect triggered.');
    console.log('Messages count:', messages.length, 'Is Sending:', isSending);
    scrollToBottom();
  }, [messages, isSending]);

  const handleSendMessage = async (message) => {
    if (!message.trim()) return
    
    // The isSending prop from Chat.jsx will control the typing indicator.
    // No need to manipulate local messages state here for typing indicator.
    
    try {
      await onSendMessage(message) // This will trigger AI response and update conversation prop in parent (Chat.jsx)
    } catch (err) {
      console.error('Error sending message:', err)
    }
  }

  if (!conversation) {
    return (
      <div className="chat-window empty">
        <div className="welcome-message">
          <h2>Welcome to AI Chatbot</h2>
          <p>Start a new conversation by typing a message below</p>
        </div>
        <MessageInput 
          onSendMessage={handleSendMessage} 
          disabled={isSending} 
          token={token}
          onFileUpload={onFileUpload}
        />
      </div>
    )
  }

  return (
    <div className="chat-window">
      <div className="chat-header">
        <h2>{conversation.title}</h2>
      </div>
      {error && <div className="error-message">{error}</div>}
      <MessageList messages={messages} loading={false} messagesEndRef={messagesEndRef} isSending={isSending} />
      <MessageInput 
        onSendMessage={handleSendMessage} 
        disabled={isSending} 
        token={token}
        onFileUpload={onFileUpload}
      />
    </div>
  )
}

export default ChatWindow 