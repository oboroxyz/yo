import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { useAccount } from 'wagmi'

import Loading from '@/components/Loading'
import Toast from '@/components/ui/Toast'

export default function Layout() {
  const { isConnecting, isConnected } = useAccount()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    // If not connected and not already on the home page, redirect to home
    if (!isConnected && location.pathname !== '/') {
      navigate('/')
    }
    if (isConnected && location.pathname === '/') {
      navigate('/home')
    }
  }, [isConnected, location.pathname, navigate])

  return (
    <div className="mx-auto h-screen min-h-screen max-w-screen-xs">
      {!isConnecting ? (
        <>
          <Toast />
          <Outlet />
        </>
      ) : (
        <div className="grid min-h-160 w-full place-items-center">
          <Loading />
        </div>
      )}
    </div>
  )
}
