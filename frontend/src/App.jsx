import { useState } from 'react'
import ScooterList from './components/ScooterList'
import Chat from './components/Chat'

function App() {
  const [userId, setUserId] = useState('')

  return (
    <div className="min-h-screen bg-gray-100 font-sans text-gray-900">
      <nav className="bg-white shadow-md p-4 mb-6">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold text-blue-600">⚡️ EcoScoot</h1>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-500">User ID:</span>
            <input
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={userId}
              onChange={e => setUserId(e.target.value)}
              placeholder="Enter ID..."
            />
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <ScooterList userId={userId} />
          </div>
          <div className="lg:col-span-1">
            <div className="sticky top-6">
              <Chat userId={userId} />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
