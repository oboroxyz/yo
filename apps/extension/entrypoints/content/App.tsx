import "@/assets/content.css";
import { CaretLeftIcon, FilePlusIcon, TextIndentIcon } from '@phosphor-icons/react';

const MENU = [
  { title: "Bookmark", icon: <FilePlusIcon weight="bold" size={22} />, route: '/add' },
  { title: "List", icon: <TextIndentIcon weight="bold" size={22} />, route: '/list' },
];

export default function ContentMenu() {
  return (
    <ul className='-right-16 group fixed top-8 z-[calc(infinity)] border-2 border-black bg-main shadow-lg duration-300 hover:right-0'>
      <div
        className="-left-6 absolute top-1 grid h-8 w-6 place-content-center rounded-l-full border-2 border-black border-r-0 bg-main shadow-lg"
      >
        <CaretLeftIcon weight="bold" size={10} className="duration-500 group-hover:rotate-180"/>
      </div>
      {MENU.map((item, i) => (
        <li className={`grid h-16 w-16 place-content-center ${i > 0 ? 'border-t-2' : ''}`} key={item.title}>
          <button type="button" className="h-full w-full" onClick={() => {
            void browser.runtime.sendMessage({ type: "sidepanel:open", route: item.route });
          }}>{item.icon}</button>
        </li>
      ))}
    </ul>
  );
}
