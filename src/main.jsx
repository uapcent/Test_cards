import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// first, so that a page's own styles win over the shared ones
import "./styles/app.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
