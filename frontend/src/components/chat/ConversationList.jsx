const ConversationList = ({
  conversations,
  currentConversation,
  onSelectConversation,
  onNewConversation
}) => {
  return (
    <div className="conversation-list">
      <div className="conversation-list-header">
        <h2>Conversations</h2>
        <button onClick={onNewConversation} className="new-chat-btn">
          New Chat
        </button>
      </div>
      <div className="conversations">
        {conversations.map((conversation) => (
          <div
            key={conversation.id}
            className={`conversation-item ${
              currentConversation?.id === conversation.id ? 'active' : ''
            }`}
            onClick={() => onSelectConversation(conversation)}
          >
            <div className="conversation-title">{conversation.title}</div>
            <div className="conversation-date">
              {new Date(conversation.updated_at).toLocaleDateString()}
            </div>
          </div>
        ))}
        {conversations.length === 0 && (
          <div className="no-conversations">
            No conversations yet. Start a new chat!
          </div>
        )}
      </div>
    </div>
  )
}

export default ConversationList 