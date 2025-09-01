const MessageList = ({ messages, loading, messagesEndRef, isSending }) => {
  if (loading) {
    return (
      <div className="message-list loading">
        <div className="loading-indicator">Loading messages...</div>
      </div>
    )
  }

  return (
    <div className="message-list">
      {messages.map((message) => (
        <div
          key={message.id}
          className={`message ${message.is_user ? 'user' : 'ai'}`}
        >
          {message.image_url && (
            <div className="message-image-container">
              <img src={message.image_url} alt="Uploaded" className="message-image" />
            </div>
          )}
          <div className="message-content">
            {message.content}
          </div>
          <div className="message-timestamp">
            {new Date(message.timestamp).toLocaleTimeString()}
          </div>
        </div>
      ))}
      {isSending && (
        <div className="ai-message typing-indicator">
          <div className="message-content">
            ...
          </div>
        </div>
      )}
      {messages.length === 0 && !isSending && (
        <div className="no-messages">
          No messages yet. Start the conversation!
        </div>
      )}
      <div ref={messagesEndRef} />
    </div>
  )
}

export default MessageList 