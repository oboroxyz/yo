// import React from 'react'
// import ReactDOM from 'react-dom/client'
// import App from './App.tsx'

// ReactDOM.createRoot(document.getElementById('root')!).render(
//   <React.StrictMode>
//     <App />
//   </React.StrictMode>
// )

import "@/assets/sidepanel.css";
import BookmarkForm from "@/components/BookmarkForm";
import Layout from "@/components/Layout";
import Providers from "@/components/Providers";
import Home from "@/components/pages/Home";
import MyList from "@/components/pages/MyList";
import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router";

// biome-ignore lint/style/noNonNullAssertion: ok
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <HashRouter>
      <Providers>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/list" element={<MyList />} />
            <Route path="/add" element={<BookmarkForm />} />
            {/* <Route path="/list" element={<List />} />
            <Route path="/me" element={<MyList />} />
            <Route path="/setting" element={<Setting />} /> */}
          </Route>
        </Routes>
      </Providers>
    </HashRouter>
  </React.StrictMode>,
);
