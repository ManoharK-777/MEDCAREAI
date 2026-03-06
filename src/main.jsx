import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

const Root = () => {
  try {
    return (
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  } catch (error) {
    console.error("Critical Application Error:", error);
    return (
      <div style={{ padding: '20px', textAlign: 'center', background: '#f8d7da', color: '#721c24', height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold' }}>⚠️ Application Error</h1>
        <p>Something went wrong while starting the application.</p>
        <p style={{ fontSize: '14px', marginTop: '10px' }}><strong>Error:</strong> {error.message}</p>
        <p style={{ marginTop: '20px' }}>If you are the developer, check the browser console and ensure all environment variables are correctly set.</p>
      </div>
    );
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root />);
