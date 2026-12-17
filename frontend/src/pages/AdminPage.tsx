import { useState } from 'react'
import MeetingTypesTab from '../admin/MeetingTypesTab'
import MeetingsTab from '../admin/MeetingsTab'

type Tab = 'meetings' | 'types'

function AdminPage() {
  const [tab, setTab] = useState<Tab>('meetings')

  return (
    <main className="page page-wide">
      <h1>Владелец</h1>
      <div role="tablist" className="tabs">
        <button
          role="tab"
          id="tab-meetings"
          aria-selected={tab === 'meetings'}
          aria-controls="panel-meetings"
          onClick={() => setTab('meetings')}
        >
          Встречи
        </button>
        <button
          role="tab"
          id="tab-types"
          aria-selected={tab === 'types'}
          aria-controls="panel-types"
          onClick={() => setTab('types')}
        >
          Типы встреч
        </button>
      </div>
      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
      >
        {tab === 'meetings' ? <MeetingsTab /> : <MeetingTypesTab />}
      </div>
    </main>
  )
}

export default AdminPage
