import "@/assets/sidepanel.css";
import Layout from "@/components/Layout";
import { HashRouter, Route, Routes } from "react-router";

const HOME1 = () => <div>Home1</div>
const HOME2 = () => <div>Home2</div>
const HOME3 = () => <div>Home3</div>

export default function SidepanelApp() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HOME1 />} />
          <Route path="/list" element={<HOME2 />} />
          <Route path="/add" element={<HOME3 />} />
          {/* <Route path="/list" element={<List />} />
          <Route path="/me" element={<MyList />} />
          <Route path="/setting" element={<Setting />} /> */}
        </Route>
      </Routes>
    </HashRouter>
  )
}
