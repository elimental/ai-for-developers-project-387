import { Route, Routes } from 'react-router-dom'
import AdminPage from './pages/AdminPage'
import HomePage from './pages/HomePage'
import MeetingTypePage from './pages/MeetingTypePage'
import MeetingTypesPage from './pages/MeetingTypesPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/meeting-types" element={<MeetingTypesPage />} />
      <Route path="/meeting-types/:id" element={<MeetingTypePage />} />
      <Route path="/admin" element={<AdminPage />} />
    </Routes>
  )
}

export default App
