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
    <div className="sticky top-2 z-40 w-full px-2 bg-transparent">
      <nav className="menu grid h-12 w-full grid-cols-4 rounded-full font-bold opacity-95 shadow-2xl backdrop-blur-sm px-2">
        {MENU.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex items-center justify-center gap-1 after:absolute after:-bottom-px after:left-1/2 after:h-[2.5px] after:w-10 after:-translate-x-1/2 after:rounded-full after:bg-main after:transition-opacity after:duration-200 ${isActive ? 'after:opacity-100' : 'opacity-80 after:opacity-0 hover:opacity-100'}`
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
