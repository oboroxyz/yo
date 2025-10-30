import '@/assets/content.css'
import { CaretLeftIcon, FolderSimplePlusIcon, HouseSimpleIcon } from '@phosphor-icons/react'

const MENU = [
  { title: 'Add', icon: <FolderSimplePlusIcon weight="bold" size={22} />, route: '/add' },
  { title: 'Home', icon: <HouseSimpleIcon weight="bold" size={22} />, route: '/home' }
]

export default function ContentMenu() {
  return (
    <ul className="content-menu">
      <div className="content-menu__toggle">
        <CaretLeftIcon weight="bold" size={12} className="content-menu__icon" />
      </div>
      {MENU.map((item) => (
        <li className="content-menu__list-item" key={item.title}>
          <button
            type="button"
            className="content-menu__button"
            onClick={() => {
              void browser.runtime.sendMessage({ type: 'sidepanel:open', route: item.route })
            }}
          >
            {item.icon}
          </button>
        </li>
      ))}
    </ul>
  )
}
