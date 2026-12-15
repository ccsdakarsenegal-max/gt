import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ErrorState } from '@/components/ui'
import { BientotPage } from '@/pages/BientotPage'
import { ConnexionPage } from '@/pages/ConnexionPage'
import { DemandeAccesPage } from '@/pages/DemandeAccesPage'

const router = createBrowserRouter([
  {
    errorElement: <ErrorState error={new Error('Page indisponible')} onRetry={() => location.reload()} />,
    children: [
      { path: '/connexion', element: <ConnexionPage /> },
      { path: '/demande-acces', element: <DemandeAccesPage /> },
      { path: '/demande-envoyee', element: <BientotPage titre="Demande envoyée" /> },
      { path: '/', element: <BientotPage titre="Tableau de bord" /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
