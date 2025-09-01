import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import './Files.css'

const Files = ({ token }) => {
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    console.log('Files component mounted. Token:', token ? 'Token present' : 'No token')
    fetchFiles()
  }, [token])

  const fetchFiles = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('http://localhost:8000/files/', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (!response.ok) {
        throw new Error('Failed to fetch files')
      }

      const data = await response.json()
      setFiles(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleFileClick = async (file) => {
    try {
      const response = await fetch(`http://localhost:8000/files/${file.id}/download`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Failed to download file: ${response.status} ${response.statusText} - ${errorText}`)
      }

      const blob = await response.blob()
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = file.filename;
      if (contentDisposition && contentDisposition.includes('filename=')) {
          const filenameMatch = contentDisposition.match(/filename\*?=['"]?(?:UTF-8'')?([^;"']+)['"]?/);
          if (filenameMatch && filenameMatch[1]) {
              filename = decodeURIComponent(filenameMatch[1]);
          }
      }

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)

    } catch (err) {
      console.error('Error downloading file:', err)
      setError(`Error downloading file: ${err.message}`)
    }
  }

  if (loading) {
    return <div className="loading">Loading files...</div>
  }

  if (error) {
    return <div className="error-message">{error}</div>
  }

  return (
    <div className="files-container">
      <div className="files-header">
        <h2>Files</h2>
        <button onClick={() => navigate('/chat')} className="back-to-chat-button">
          Back to Chat
        </button>
      </div>
      {files.length === 0 ? (
        <p className="no-files">No files yet</p>
      ) : (
        <div className="files-list">
          {files.map((file) => (
            <div key={file.id} className="file-item" onClick={() => handleFileClick(file)} style={{ cursor: 'pointer' }}>
              <div className="file-info">
                <span className="file-icon">📄</span>
                <span className="file-name">{file.filename}</span>
              </div>
              <span className="file-date">
                {new Date(file.uploaded_at).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default Files 