"use client";
import { Tabs } from '@base-ui-components/react/tabs';
import DarkModeButton from "@yo-box/libs/components/DarkModeButton";

export default function UserPage({ params }: { params: { uid: string } }) {
  const { uid } = params;
  return (
    <div>
      <DarkModeButton />
      <div className="flex flex-col items-center justify-center gap-4 p-8">
        <div className="h-16 w-16 rounded-full border-2 border-black bg-main"></div>
        <p className="font-bold">{uid}</p>
      </div>
      <div>
      <Tabs.Root>
        <Tabs.List className="relative z-10 border-black border-b">
          <Tabs.Tab value="bookmarks" className="flex min-h-12 items-center justify-center px-2">Bookmarks</Tabs.Tab>
          <Tabs.Tab value="comments" className="flex min-h-12 items-center justify-center px-2">Comments</Tabs.Tab>
          <Tabs.Indicator className="-translate-y-1/2 absolute top-1/2 left-0 z-[-1] h-6 w-[var(--active-tab-width)] translate-x-[var(--active-tab-left)] rounded-sm bg-gray-100 transition-all duration-200 ease-in-out" />
        </Tabs.List>
        <Tabs.Panel />
      </Tabs.Root>
      </div>
    </div>
  );
}