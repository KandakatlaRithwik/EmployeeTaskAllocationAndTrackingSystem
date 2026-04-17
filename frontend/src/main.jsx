import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";   // base reset — must come FIRST so App.css theme vars override it
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
