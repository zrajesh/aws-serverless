import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "react-oidc-context";
import { oidcConfig } from "./auth/config.js";
import { AuthGate } from "./auth/AuthGate.jsx";
import { CoffeeList } from "./features/coffee/CoffeeList.jsx";
import { CoffeeDetails } from "./features/coffee/CoffeeDetails.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider {...oidcConfig}>
      <BrowserRouter>
        <AuthGate>
          <Routes>
            <Route path="/" element={<CoffeeList />} />
            <Route path="/details/:id" element={<CoffeeDetails />} />
          </Routes>
        </AuthGate>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
);
