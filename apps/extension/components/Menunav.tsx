import { FolderSimplePlusIcon, GearIcon, HouseSimpleIcon, NewspaperIcon } from '@phosphor-icons/react'
import { NavLink } from 'react-router'

const MENU = [
  { name: 'Home', to: '/home', icon: HouseSimpleIcon },
  { name: 'Add', to: '/add', icon: FolderSimplePlusIcon },
  { name: 'Feed', to: '/feed', icon: NewspaperIcon },
  { name: 'Setting', to: '/setting', icon: GearIcon }
]

export default function MenuNav() {
  return (
    <div className="sticky top-2 z-40 w-full px-2">
      <nav className="grid h-12 w-full grid-cols-4 rounded-full border border-slate-400/10 bg-slate-800 dark:bg-black text-zinc-50 font-bold opacity-95 shadow-2xl backdrop-blur-sm">
        {MENU.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-center gap-1 ${isActive ? '' : 'opacity-80 hover:opacity-100'}`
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
