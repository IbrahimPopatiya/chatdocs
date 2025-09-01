import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Login from './components/auth/Login'
import Register from './components/auth/Register'
import Chat from './components/chat/Chat'
import Files from './components/files/Files'
import Navbar from './components/layout/Navbar'
import './App.css'

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [token, setToken] = useState(localStorage.getItem('token'))

  // Check token validity on mount and when token changes
  useEffect(() => {
    const checkTokenValidity = async () => {
      if (!token) {
        setIsAuthenticated(false)
        return
      }

      try {
        const response = await fetch('http://localhost:8000/users/me/', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })

        if (response.ok) {
          setIsAuthenticated(true)
        } else {
          // If token is invalid, clear it
          handleLogout()
        }
      } catch (error) {
        handleLogout()
      }
    }

    checkTokenValidity()
  }, [token])

  const handleLogin = (newToken) => {
    setToken(newToken)
    setIsAuthenticated(true)
    localStorage.setItem('token', newToken)
  }

  const handleLogout = () => {
    setToken(null)
    setIsAuthenticated(false)
    localStorage.removeItem('token')
  }

  return (
    <Router>
      <div className="app">
        <Navbar isAuthenticated={isAuthenticated} onLogout={handleLogout} />
        <main className="main-content">
          <Routes>
            <Route 
              path="/login" 
              element={!isAuthenticated ? <Login onLogin={handleLogin} /> : <Navigate to="/chat" />} 
            />
            <Route 
              path="/register" 
              element={!isAuthenticated ? <Register onLogin={handleLogin} /> : <Navigate to="/chat" />} 
            />
            <Route 
              path="/chat" 
              element={isAuthenticated ? <Chat token={token} /> : <Navigate to="/login" />} 
            />
            <Route 
              path="/files" 
              element={isAuthenticated ? <Files token={token} /> : <Navigate to="/login" />} 
            />
            <Route path="/" element={<Navigate to="/chat" />} />
          </Routes>
        </main>
      </div>
    </Router>
  )
}

export default App