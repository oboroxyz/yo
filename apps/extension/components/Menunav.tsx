import { FolderSimplePlusIcon, FolderUserIcon, ListChecksIcon, UserGearIcon } from '@phosphor-icons/react'
import { NavLink } from 'react-router'

const MENU = [
  { name: 'Home', to: '/home', icon: ListChecksIcon },
  { name: 'Add', to: '/add', icon: FolderSimplePlusIcon },
  { name: 'Feed', to: '/feed', icon: FolderUserIcon },
  { name: 'Setting', to: '/setting', icon: UserGearIcon }
]

export default function MenuNav() {
  return (
    <div className="sticky top-2 z-40 w-full px-2">
      <nav className='grid h-12 w-full grid-cols-4 rounded-full bg-main font-bold opacity-95 shadow-2xl backdrop-blur'>
        {MENU.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-center gap-1 ${isActive ? 'text-black' : 'text-black/60'}`
              }
            >
              <Icon size={22} weight="bold" />
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
