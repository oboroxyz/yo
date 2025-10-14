
import { FolderSimplePlusIcon, FolderUserIcon, ListChecksIcon, UserGearIcon } from '@phosphor-icons/react'
import Toast from '@yo-box/libs/components/ui/Toast'
import { NavLink, Outlet } from 'react-router'

export default function Layout() {
  return (
    <div className="mx-auto h-screen min-h-screen max-w-screen-xs">
      <Toast />
      <Outlet />
    </div>
  )
}

export const HeaderNav = () => {
  return (
    <nav className="fixed top-0 z-40 grid h-14 w-full max-w-screen-xs grid-cols-4 bg-main font-bold shadow-xl">
      <NavLink
        to="/"
        className={({ isActive }) =>
          `flex items-center justify-center gap-1 ${isActive ? 'text-black' : 'text-black/60'}`
        }
      >
        <FolderSimplePlusIcon size={24} weight="bold" />
      </NavLink>
      <NavLink
        to="/list"
        className={({ isActive }) =>
          `col-span-1 flex items-center justify-center gap-1 ${isActive ? 'text-black' : 'text-black/60'}`
        }
      >
        <ListChecksIcon size={24} weight="bold" />
      </NavLink>
      <NavLink
        to="/me"
        className={({ isActive }) =>
          `col-span-1 flex items-center justify-center gap-1 ${isActive ? 'text-black' : 'text-black/60'}`
        }
      >
        <FolderUserIcon size={24} weight="bold" />
      </NavLink>
      <NavLink
        to="/setting"
        className={({ isActive }) =>
          `col-span-1 flex items-center justify-center gap-1 ${isActive ? 'text-black' : 'text-black/60'}`
        }
      >
        <UserGearIcon size={24} weight="bold" />
      </NavLink>
    </nav>
  )
}
