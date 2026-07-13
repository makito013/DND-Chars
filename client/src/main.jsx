import React from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Home from './pages/Home.jsx';
import Character from './pages/Character.jsx';
import './styles.css';

// Rotas: home com seletor + rota propria por personagem (:id).
// Extensivel: um 3o personagem aparece automaticamente vindo da API.
const router = createBrowserRouter([
  { path: '/', element: <Home /> },
  { path: '/personagem/:id', element: <Character /> },
]);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
