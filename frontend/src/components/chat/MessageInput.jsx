import { useState, useRef } from 'react'
import './MessageInput.css'

const MessageInput = ({ onSendMessage, disabled, token, onFileUpload }) => {
  const [message, setMessage] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const fileInputRef = useRef(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (disabled) return; // Prevent submission if disabled

    let messageToSend = message.trim();
    let fileToUpload = selectedFile;

    if (!messageToSend && !fileToUpload) return; // Nothing to send

    // Clear inputs immediately for better UX
    setMessage('')
    setSelectedFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }

    let uploadedFileId = null;

    if (fileToUpload) {
      console.log('Attempting to upload file:', fileToUpload.name)
      const formData = new FormData()
      formData.append('file', fileToUpload)

      try {
        const response = await fetch('http://localhost:8000/upload/', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Failed to upload file: ${response.status} ${response.statusText} - ${errorText}`)
        }
        const data = await response.json();
        uploadedFileId = data.id; // Get the ID of the uploaded file

        console.log('File uploaded successfully! ID:', uploadedFileId)
        if (onFileUpload) {
          onFileUpload() // Notify parent to refresh files list
        }
      } catch (error) {
        console.error('Error uploading file:', error)
        // Optionally, display an error message to the user in the UI
        // You could set an error state here and display it
        alert(`Error uploading file: ${error.message}`); // Simple alert for now
        return; // Stop if file upload fails
      }
    }

    if (messageToSend || uploadedFileId) {
      console.log('Sending message and/or file:', { message: messageToSend, fileId: uploadedFileId })
      onSendMessage(messageToSend, uploadedFileId) // Pass uploadedFileId to onSendMessage
    }
  }

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      console.log('File selected:', file.name)
      setSelectedFile(file)
    } else {
      console.log('No file selected.')
      setSelectedFile(null)
    }
    // fileInputRef.current.value = '' is now handled in handleSubmit or handleRemoveFile
  }

  const handleRemoveFile = () => {
    console.log('Removing selected file.')
    setSelectedFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = '' // Clear the hidden input value
    }
  }

  return (
    <form className="message-input" onSubmit={handleSubmit}>
      <div className="message-input-container">
        {selectedFile && (
          <div className="uploaded-file-preview">
            <div className="file-info">
              <span className="file-icon">📄</span> {/* Simple document icon */}
              <span className="file-name">{selectedFile.name}</span>
            </div>
            <button type="button" className="remove-file-button" onClick={handleRemoveFile}>×</button>
          </div>
        )}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder={selectedFile ? 'Add a message or send file...' : 'Type your message...'}
          disabled={disabled}
          rows={1}
        />
        <div className="message-input-buttons">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: 'none' }}
            id="file-upload"
            accept=".doc,.docx,.pdf,.txt,.jpeg,.jpg,.png" // Restrict file types
          />
          <label htmlFor="file-upload" className="file-upload-label">
            +
          </label>
          <button type="submit" disabled={(!message.trim() && !selectedFile) || disabled}>
            <span className="send-icon"></span>
          </button>
        </div>
      </div>
    </form>
  )
}

export default MessageInput 