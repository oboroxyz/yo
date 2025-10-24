import '@/assets/content.css'
import { CaretLeftIcon, FolderSimplePlusIcon, HouseSimpleIcon } from '@phosphor-icons/react'

const MENU = [
  { title: 'Add', icon: <FolderSimplePlusIcon weight="bold" size={22} />, route: '/add' },
  { title: 'Home', icon: <HouseSimpleIcon weight="bold" size={22} />, route: '/home' }
]

export default function ContentMenu() {
  return (
    <ul className="-right-[47px] group fixed top-[32px] z-[calc(infinity)] border-black border-y-2 border-l-2 bg-main shadow-lg duration-300 hover:right-0">
      <div className="-left-[18px] absolute top-[4px] grid h-[22px] w-[18px] place-content-center rounded-l-full border-2 border-black border-r-0 bg-main">
        <CaretLeftIcon weight="bold" size={12} className="-mr-[2px] duration-450 group-hover:rotate-180" />
      </div>
      {MENU.map((item, i) => (
        <li
          className={`grid h-[45px] w-[45px] place-content-center ${i > 0 ? 'border-black border-t-2' : ''}`}
          key={item.title}
        >
          <button
            type="button"
            className="h-full w-full"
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
