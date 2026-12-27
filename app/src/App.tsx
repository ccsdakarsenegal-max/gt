import { createHashRouter, Navigate, RouterProvider } from 'react-router-dom'
import { ErrorState } from '@/components/ui'
import { AppLayout } from '@/features/salle/AppLayout'
import { AdminPage } from '@/pages/AdminPage'
import { BriefingPage } from '@/pages/BriefingPage'
import { ConnexionPage } from '@/pages/ConnexionPage'
import { DemandeAccesPage } from '@/pages/DemandeAccesPage'
import { DemandeEnvoyeePage } from '@/pages/DemandeEnvoyeePage'
import { DetressePage } from '@/pages/DetressePage'
import { FeuillePage } from '@/pages/FeuillePage'
import { JournalPage } from '@/pages/JournalPage'
import { PostePage } from '@/pages/PostePage'
import { RadiosPage } from '@/pages/RadiosPage'
import { RapportPage } from '@/pages/RapportPage'
import { RelevePage } from '@/pages/RelevePage'
import { TableauPage } from '@/pages/TableauPage'
import { VolsPage } from '@/pages/VolsPage'

// Routes en # : GitHub Pages ne sait pas renvoyer index.html pour /gt/app/vols (pas de réécriture d'URL).
const router = createHashRouter([
  {
    errorElement: <ErrorState error={new Error('Page indisponible')} onRetry={() => location.reload()} />,
    children: [
      { path: '/connexion', element: <ConnexionPage /> },
      { path: '/demande-acces', element: <DemandeAccesPage /> },
      { path: '/demande-envoyee', element: <DemandeEnvoyeePage /> },
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <TableauPage /> },
          { path: '/poste', element: <PostePage /> },
          { path: '/vols', element: <VolsPage /> },
          { path: '/radios', element: <RadiosPage /> },
          { path: '/journal', element: <JournalPage /> },
          { path: '/admin', element: <AdminPage /> },
          { path: '/detresse', element: <DetressePage /> },
          { path: '/releve', element: <RelevePage /> },
          { path: '/briefing', element: <BriefingPage /> },
          { path: '/feuille', element: <FeuillePage /> },
          { path: '/rapport', element: <RapportPage /> },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
