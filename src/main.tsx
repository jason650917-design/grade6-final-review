import {PrivateGate} from "./components/Cloud";
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PrivateGate><App /></PrivateGate>
  </StrictMode>,
);
