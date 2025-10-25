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
    <div className='sticky top-2 z-40 w-full bg-transparent px-2 backdrop-blur-sm'>
      <nav className="grid h-12 w-full grid-cols-4 rounded-full border-1 border-slate-400/10 bg-main font-bold opacity-95 shadow-2xl">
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
