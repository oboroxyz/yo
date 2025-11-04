import { HashRouter, Route, Routes } from 'react-router'

import '@/assets/sidepanel.css'

import Layout from '@/components/Layout'
import Providers from '@/components/Providers'
import Add from '@/components/pages/Add'
import Feed from '@/components/pages/Feed'
import Home from '@/components/pages/Home'
import Setting from '@/components/pages/Setting'
import Start from '@/components/pages/Start'
import Edit from '@/components/pages/Edit'

export default function SidepanelApp() {
  return (
    <Providers>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Start />} />
            <Route path="/home" element={<Home />} />
            <Route path="/add" element={<Add />} />
            <Route path="/edit" element={<Edit />} />
            <Route path="/feed" element={<Feed />} />
            <Route path="/setting" element={<Setting />} />
          </Route>
        </Routes>
      </HashRouter>
    </Providers>
  )
}
